import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { chromium } from "playwright";
import { fillVisibleFields, hasSecurityChallenge } from "./field-filler.mjs";
import { DEFAULT_RESUME, readResumeProfile } from "./resume-profile.mjs";

function readArguments(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--url" || argument === "--resume") {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`Expected a value after ${argument}.`);
      }
      options[argument.slice(2)] = value;
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  if (!options.url) {
    throw new Error(
      'Usage: npm run fill -- --url "https://job-form-url" [--resume "path-to-resume.pdf"]',
    );
  }
  return options;
}

function validateTargetUrl(rawUrl) {
  const url = new URL(rawUrl);
  const localHttp =
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !localHttp) {
    throw new Error("Use an HTTPS job page URL. HTTP is allowed only for localhost tests.");
  }
  return url;
}

async function main() {
  const options = readArguments(process.argv.slice(2));
  const targetUrl = validateTargetUrl(options.url);
  const resumePath = options.resume ?? DEFAULT_RESUME;
  if (!resumePath) {
    throw new Error(
      'Provide --resume "path-to-resume.pdf" or set JOB_ASSISTANT_RESUME.',
    );
  }
  const profile = readResumeProfile(resumePath);
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  let browser;

  try {
    browser = await chromium.launch({ headless: false });
    const context = await browser.newContext();
    const page = await context.newPage();

    console.log(`Opening one application page: ${targetUrl.origin}`);
    await page.goto(targetUrl.toString(), { waitUntil: "domcontentloaded" });
    console.log(
      "Sign in and navigate to the form manually. This tool does not handle security checks.",
    );
    await terminal.question(
      "When the form is ready, press Enter to fill matching fields: ",
    );

    if (await hasSecurityChallenge(page)) {
      throw new Error(
        "A security challenge or access block is present. Stopping without filling anything.",
      );
    }

    const result = await fillVisibleFields(page, profile);
    console.log(`Filled ${result.filled.length} field(s):`);
    for (const item of result.filled) {
      console.log(`- ${item.label} (from ${item.source})`);
    }
    console.log(`Left ${result.skipped.length} field(s) unchanged:`);
    for (const item of result.skipped) {
      console.log(`- ${item.label}: ${item.reason}`);
    }
    console.log(
      "Review the visible page yourself. No submit button was clicked and no form was submitted.",
    );
    await terminal.question("Press Enter to close the browser: ");
    await context.close();
  } finally {
    terminal.close();
    if (browser) {
      await browser.close();
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
