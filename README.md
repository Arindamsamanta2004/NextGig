# Job Application Assistant

A three-stage, human-reviewed workflow for discovering jobs, tailoring
application materials, preparing form answers, and tracking application
status. It consists of an agent skill and an optional local Playwright helper.

The workflow is designed to keep claims factual: it does not invent resume
details or screening answers, submit applications, bypass CAPTCHAs, or evade
platform controls.

## System design

The diagrams below show the full workflow and the optional browser helper.
The detailed, zoomable HTML version is [system-design-flow.html](system-design-flow.html).

![Three-stage job discovery, resume tailoring, and tracker workflow](docs/images/job-assistant-overview.png)

![Optional Playwright helper flow and its safety boundary](docs/images/browser-helper-flow.png)

## Workflow

1. **Discover and shortlist:** Search permitted public listings, compare them
   with resume evidence, show fit, strengths, gaps, verdict, source, and link.
   You choose which roles to pursue. Selected rows are added to the tracker as
   `Shortlisted`.
2. **Tailor materials:** Produce an ATS-friendly resume, a covered/missing
   keyword checklist, and a recruiter note under 150 words using verified
   facts. The selected tracker rows become `Resume Tailored`.
3. **Prepare the application:** Map known form fields from the resume and
   confirmed details, ask only for `[MISSING]` information, and return a
   copy-paste-ready set for review. The tracker becomes `Ready to Submit` only
   after missing answers are resolved. It becomes `Applied` with a seven-day
   follow-up only after you confirm you submitted the application.

The tracker avoids duplicate rows by matching Company + Role + Job Link. If
the assistant host cannot edit the workbook, the skill provides a single
CSV row and matching Markdown row instead.

## Disclaimer

This project is a work in progress and may be incomplete or fail on some
resumes, job listings, or application forms. Job information can change, and
resume extraction or field matching can be inaccurate. Verify listings,
eligibility, and every generated or filled answer yourself. The helper does
not submit applications.

## Use the agent skill

The workflow instructions are in [`skill/SKILL.md`](skill/SKILL.md). Use them
with an agent that supports project skills/instructions, or provide the file
to your coding assistant as its project guidance. Skill installation and
activation commands differ by host; follow that host's documentation.

The skill relies on the host's permitted public-search and file-access
capabilities. It is not a background crawler and does not guarantee exhaustive
coverage of every job site.

## Use the local form helper

The helper is optional and is for one user-selected form at a time. It does
not submit the application.

### Requirements

- Node.js 20 or newer
- Poppler (`pdftotext` and `pdftohtml`)
- Playwright Chromium

### Setup and test

```sh
cd autofill
npm install
npx playwright install chromium
npm test
```

### Fill a form

Run this command from the `autofill/` directory:

```sh
npm run fill -- --url "https://example.com/application" --resume "/path/to/your/resume.pdf"
```

On Windows PowerShell, pass a Windows path:

```powershell
npm run fill -- --url "https://example.com/application" --resume "C:\Users\you\Documents\resume.pdf"
```

The helper opens a fresh visible browser. You sign in and navigate to the form
yourself. It stops on detected verification or access blocks, fills only
confident matches, and preserves existing values. Unknown fields, unsupported
choices, read-only fields, and file uploads are left untouched. Review all
values and submit manually.

See [`autofill/README.md`](autofill/README.md) for setup details and safety
limits.

## Privacy and repository hygiene

Personal resumes, exported application trackers, environment files, and
installed dependencies are excluded by [`.gitignore`](.gitignore). Do not
force-add personal documents or credentials to a public repository. The PDF
parser runs locally, but any values filled into a web page are visible to that
site before submission.

## Repository layout

```text
.
├── autofill/                  # Local Playwright helper and tests
├── docs/images/               # PNG previews used in this README
├── skill/                     # Agent workflow instructions
├── system-design-flow.html    # Zoomable, self-contained diagram source
├── README.md
├── LICENSE
└── THIRD_PARTY_NOTICES.md
```

## License

This project is released under the MIT License. See [`LICENSE`](LICENSE) and
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for third-party components
and attribution.
