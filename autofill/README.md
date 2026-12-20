# Local Application Form Helper

This optional Playwright helper reads a user-selected resume locally and fills
only confidently matched fields on one user-selected application page. It
opens a fresh, visible Chromium session. The user signs in, navigates to the
form, reviews the results, and submits manually.

## Requirements

- Node.js 20 or newer
- Poppler with `pdftotext` and `pdftohtml` available on `PATH`
- Chromium installed through Playwright

The helper supports Windows, macOS, and Linux when these dependencies are
available. If Poppler is not on `PATH`, set `PDFTOTEXT_PATH` and
`PDFTOHTML_PATH` to the corresponding executable paths.

## Setup

Run from this directory:

```sh
npm install
npx playwright install chromium
npm test
```

## Run

Pass the path to your own resume. The resume is not included in this repository.

```sh
npm run fill -- --url "https://example.com/application" --resume "/path/to/your/resume.pdf"
```

On Windows, use a Windows path, for example:

```powershell
npm run fill -- --url "https://example.com/application" --resume "C:\Users\you\Documents\resume.pdf"
```

You can set `JOB_ASSISTANT_RESUME` instead of passing `--resume` each time.
The explicit `--resume` argument takes precedence.

## What it does

1. Extracts supported profile fields from the PDF on the local machine.
2. Opens one user-provided HTTPS page in a fresh visible browser context.
3. Waits while the user signs in and navigates to the form manually.
4. Stops if it detects a CAPTCHA or challenge widget, robot or
   human-verification prompt, unusual-activity warning, or access block.
5. Fills only confidently matched text fields and exact dropdown options.
   Existing values, read-only fields, multi-selects, unsupported fields,
   unknown answers, non-exact choices, checkboxes, radio buttons, and file
   uploads are left unchanged.
6. Displays what was filled and skipped, then waits for the user to close the
   browser.

The helper does not automate login, bypass site controls, use stealth or
randomized mouse movement, upload the resume, or click Submit. Although PDF
parsing is local, values it fills are entered into the selected web page and
may be visible to that site's scripts. Review the page and the site's terms
before proceeding.
