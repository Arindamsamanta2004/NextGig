import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DEFAULT_RESUME = process.env.JOB_ASSISTANT_RESUME;

function findPopplerExecutable(commandName) {
  const executableName =
    process.platform === "win32" ? `${commandName}.exe` : commandName;
  const overrideName =
    commandName === "pdftotext" ? "PDFTOTEXT_PATH" : "PDFTOHTML_PATH";
  const override = process.env[overrideName];
  if (override && fs.existsSync(override)) {
    return override;
  }

  const pathDirectories = (process.env.PATH ?? "").split(path.delimiter);
  for (const directory of pathDirectories) {
    const candidate = path.join(directory, executableName);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    const packagesDirectory = path.join(
      process.env.LOCALAPPDATA,
      "Microsoft",
      "WinGet",
      "Packages",
    );
    if (fs.existsSync(packagesDirectory)) {
      for (const packageName of fs.readdirSync(packagesDirectory)) {
        if (!packageName.startsWith("oschwartz10612.Poppler_")) {
          continue;
        }

        const packageDirectory = path.join(packagesDirectory, packageName);
        for (const versionDirectory of fs.readdirSync(packageDirectory)) {
          const candidate = path.join(
            packageDirectory,
            versionDirectory,
            "Library",
            "bin",
            executableName,
          );
          if (fs.existsSync(candidate)) {
            return candidate;
          }
        }
      }
    }
  }

  throw new Error(
    `${executableName} was not found. Install Poppler or set ${overrideName}.`,
  );
}

function runPoppler(executable, args) {
  try {
    return execFileSync(executable, args, {
      encoding: "utf8",
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
    });
  } catch (error) {
    const details =
      error.stderr?.toString().trim() ||
      error.message ||
      "unknown extraction error";
    throw new Error(`Local PDF extraction failed: ${details}`);
  }
}

function uniqueLinks(html) {
  return [...html.matchAll(/<a\b[^>]*href="([^"]+)"/gi)]
    .map((match) => match[1].replaceAll("&amp;", "&").trim())
    .filter((link) => /^https?:\/\//i.test(link));
}

function personalGitHubUrl(links) {
  return (
    links.find((link) => {
      try {
        const parsed = new URL(link);
        return (
          parsed.hostname.toLowerCase() === "github.com" &&
          parsed.pathname.split("/").filter(Boolean).length === 1
        );
      } catch {
        return false;
      }
    }) ?? ""
  );
}

function extractSection(text, headingPattern, nextHeadingPattern) {
  const heading = headingPattern.exec(text);
  if (!heading) {
    return "";
  }

  const start = heading.index + heading[0].length;
  const remainingText = text.slice(start);
  const nextHeading = nextHeadingPattern.exec(remainingText);
  return nextHeading
    ? remainingText.slice(0, nextHeading.index)
    : remainingText;
}

export function extractProfile(text, html) {
  const nonEmptyLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const firstSection = text.search(
    /^[ \t]*(?:EDUCATION|WORK[ \t]+EXPERIENCE|EXPERIENCE|TECHNICAL[ \t]+SKILLS|SKILLS|PROJECTS)[ \t]*:?[ \t]*$/im,
  );
  const headerText =
    firstSection >= 0 ? text.slice(0, firstSection) : text;
  const links = uniqueLinks(html);
  const email =
    headerText.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0] ?? "";
  const phoneCandidate =
    headerText.match(/(?:\+\s*)?\d[\d\s().-]{7,}\d/)?.[0]?.trim() ?? "";
  const phoneDigits = phoneCandidate.replace(/\D/g, "");
  const phone =
    phoneDigits.length >= 10 && phoneDigits.length <= 15
      ? phoneCandidate
      : "";
  const educationBlock = extractSection(
    text,
    /^[ \t]*EDUCATION[ \t]*:?[ \t]*$/im,
    /^[ \t]*(?:WORK[ \t]+EXPERIENCE|EXPERIENCE|TECHNICAL[ \t]+SKILLS|SKILLS|PROJECTS)[ \t]*:?[ \t]*$/im,
  );
  const educationLines = educationBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const degreeLine =
    educationLines.find(
      (line) =>
        /\b(?:Bachelor(?:'s)?|Master(?:'s)?|Doctor(?:ate)?|Associate|Diploma|Ph\.?D)\b/i.test(
          line,
        ) || /^(?:B|M)\.?\s?(?:E|Tech|Sc|Eng|A|S)\b/i.test(line),
    ) ?? "";
  const degree = degreeLine.replace(/\s+CGPA\s*:.*/i, "").trim();
  const school =
    educationLines.find((line) =>
      /\b(?:university|college|institute|school)\b/i.test(line),
    ) ?? "";
  const cgpa =
    text.match(/\bCGPA\s*:\s*([\d.]+\s*\/\s*[\d.]+)/i)?.[1]?.trim() ?? "";
  const skillsBlock = extractSection(
    text,
    /^[ \t]*(?:TECHNICAL[ \t]+SKILLS|SKILLS|TECHNOLOGIES)[ \t]*:?[ \t]*$/im,
    /^[ \t]*(?:WORK[ \t]+EXPERIENCE|EXPERIENCE|PROJECTS|EDUCATION)[ \t]*:?[ \t]*$/im,
  );
  const skillsText = skillsBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("; ");

  const experienceBlock = extractSection(
    text,
    /^[ \t]*(?:WORK[ \t]+)?EXPERIENCE[ \t]*:?[ \t]*$/im,
    /^[ \t]*(?:EDUCATION|TECHNICAL[ \t]+SKILLS|SKILLS|PROJECTS)[ \t]*:?[ \t]*$/im,
  );
  const roleLine = experienceBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.split("|").length >= 2);
  const roleParts = roleLine?.split("|") ?? [];
  const employer = roleParts[0]?.trim() ?? "";
  const jobTitle = (roleParts[1] ?? "")
    .replace(/\s+20\d{2}\s*[–-]\s*(?:Present|Current).*$/i, "")
    .trim();

  return {
    fullName: nonEmptyLines[0] ?? "",
    email,
    phone,
    linkedin:
      links.find((link) => /linkedin\.com\/in\//i.test(link)) ?? "",
    github: personalGitHubUrl(links),
    degree,
    school,
    cgpa,
    employer,
    jobTitle,
    skillsText,
  };
}

export function readResumeProfile(
  resumePath = DEFAULT_RESUME,
  executableResolver = findPopplerExecutable,
) {
  if (!resumePath) {
    throw new Error(
      "Resume path is required. Pass --resume or set JOB_ASSISTANT_RESUME.",
    );
  }

  const resolvedPath = path.resolve(resumePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Resume file not found: ${resolvedPath}`);
  }

  const textExecutable = executableResolver("pdftotext");
  const htmlExecutable = executableResolver("pdftohtml");
  const text = runPoppler(textExecutable, [
    "-layout",
    "-nopgbrk",
    resolvedPath,
    "-",
  ]);
  const html = runPoppler(htmlExecutable, [
    "-s",
    "-i",
    "-noframes",
    "-stdout",
    "-enc",
    "UTF-8",
    resolvedPath,
  ]);

  return extractProfile(text, html);
}

export { DEFAULT_RESUME };
