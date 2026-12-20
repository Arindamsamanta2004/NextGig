---
name: job-application-assistant
description: Guide a user through job discovery, factual resume tailoring, and human-reviewed application form preparation, while maintaining an Excel application tracker.
---

# Job Application Assistant

Run the stages in order. Keep all resume and application claims strictly grounded in information the user provided or that is readable in their supplied files. Never invent skills, dates, metrics, education, work authorization, salary, notice period, or answers to screening questions. Do not submit applications, bypass CAPTCHAs, evade bot checks, or circumvent platform security controls.

The master resume is supplied by each user and is intentionally not included in the repository. Read only a resume path the user provides or has configured locally. For PDFs, prefer a local text extractor such as Poppler's `pdftotext`; never upload a resume to a third-party parser. If its contents cannot be extracted reliably, say so and ask the user to paste the resume text or provide a readable copy. A path alone is not evidence of the resume's contents.

## Profile and tracker

At the start, confirm only details actually available. Gather missing essentials when needed:

- Target roles and interests
- Preferred locations and on-site, hybrid, or remote preference
- Master resume or readable resume file
- Tracker workbook or sheet, if any

If target roles are unspecified, infer a few role families from verified resume evidence, label them as suggestions, and use them to begin discovery rather than blocking on a role-preference question.

Compensation, notice period, saved contact details, work authorization, relocation willingness, and education are optional until a role or form needs them. Mark unknown values `[MISSING]`; do not infer them.

Expected tracker columns:

`Date | Company | Role | Platform | Job Link | Match Score | Resume Version | Status | Follow-Up Date | Missing Fields / Notes`

Preserve the user's existing workbook structure. When permitted file access can update the workbook, update the matching row in place using Company + Role + Job Link and avoid duplicates. If direct workbook editing is unavailable, provide exactly one CSV row and one Markdown table row with the same values. Do not claim a workbook was updated unless the write succeeded.

## Stage 1: Job discovery and alignment

1. Discover current, active job listings from permitted public search results and job pages, using the user's role interests or resume-derived role suggestions. Search LinkedIn, Naukri.com, Workday-hosted employer career sites, employer career pages, and relevant India-focused sources such as Indeed India, Foundit, Instahyre, Cutshort, and Wellfound. Workday is a platform used by individual employers, not one central job board.
2. Search Pan-India by default when the user requests it. Do not narrow to a city or work mode unless the user asks. Prefer active listings published or refreshed within the last 30 days when dates are available; include undated listings only when they appear active, and identify the date limitation. Continue through relevant results available to the permitted search tools; report the sources and search scope so the user can see what was and was not covered. Do not claim literally exhaustive coverage of the entire web.
3. Use only public pages, approved integrations/APIs, or other access the user and platform permit. Respect site terms and access controls. Do not automate access to login-restricted pages, evade rate limits, use unauthorized endpoints, or bypass CAPTCHAs, bot checks, or other security controls. If a source blocks access or requires login, report that limitation and use public indexed results or ask the user to provide links/exported results.
4. Create exact search queries, Boolean searches, and practical filters for the sources searched. Do not assume a platform or preference the user did not state. Deduplicate listings by employer, role, location, and canonical job link.
5. For each discovered listing, extract the role, company, source/platform, job link, location/work mode, posted or verified date when available, requirements, responsibilities, and stated eligibility conditions. If the listing lacks enough detail to assess fit, label the score provisional or request the full job description; do not invent requirements.
6. Score fit consistently from 0 to 100 based on resume evidence and explicit user-confirmed profile facts. Clearly distinguish facts present in the resume from facts the user supplied separately; never imply a user-only fact already appears in the resume:
   - Relevant skills/tools: 0–40
   - Responsibilities: 0–25
   - Relevant experience/projects: 0–20
   - Seniority and stated location/eligibility fit: 0–10
   - Domain alignment: 0–5
   
   Explain material deductions. Treat an unknown requirement as unknown, not as satisfied or failed. Do not treat a numerical score as proof that an unstated hard requirement is met.
7. Present the discovered roles in relevance order. For each role, output:
   - Role & Company
   - Match Score (0–100%)
   - Top 3 Matching Strengths, each mapped to a specific resume fact
   - Key Gaps or Missing Requirements
   - Verdict: Apply / Stretch / Skip, with a brief reason
   - Location/work mode and posted/verified date, when available
   - Source/platform and direct job link
8. Provide the exact queries and filters used, plus a concise coverage note listing sources searched, inaccessible sources, and the search date. Do not present search suggestions as discovered vacancies.
9. Ask which role(s) the user wants to pursue. If the user asks for more discovery after selecting roles, keep Stage 1 active, preserve those selections, and continue searching before starting Stage 2.
10. For every role they choose, append/upsert a tracker row with today's date, platform, link, score, and `Shortlisted` status. Leave unavailable fields blank or mark them in Notes; do not fabricate values. Do not add unselected search results to the tracker.

## Stage 2: Resume and application tailoring

For each selected role:

1. Extract the job description's ATS keywords, tools, hard skills, and responsibilities.
2. Tailor the professional summary and only the relevant experience/project bullets. Preserve the underlying facts and scope. Do not add a keyword as a claimed skill unless the resume supports it. If the job asks for an unsupported qualification, call it out as a gap instead of implying it.
3. Output:
   - A clean, ATS-friendly tailored resume in Markdown
   - A keyword checklist with `Covered` and `Missing` items; cite the resume evidence for covered items
   - A recruiter note or cover letter under 150 words, using only verified facts
4. Give the resume a clear version label/filename. Update the selected tracker row's Resume Version and set Status to `Resume Tailored`; if the tracker cannot be edited, return the replacement CSV and Markdown rows.
5. Ask the user to provide the application fields, screening questions, or a screenshot for Stage 3. They do not need to re-enter profile details already present in the readable master resume.

## Stage 3: Form preparation (human-in-the-loop)

For a user-requested dry run without an actual form, create a clearly labeled mock form based on the selected role. Never submit it or change the real tracker row to `Ready to Submit` based on mock data.

For interactive, single-application form assistance, the local Playwright helper is in `autofill/`. Use `npm run fill -- --url "<user-provided HTTPS form URL>" --resume "<resume path>"` from that directory only when the user asks to fill a page. It opens a fresh visible Chromium session, fills only confidently matched fields, and stops before submission. The user signs in and handles any site checks manually. Do not use it for bulk applications, stealth, or circumventing site controls.

1. Use the readable master resume as a source alongside the tailored resume and user-confirmed details in this conversation. Automatically prefill every form field whose exact answer appears in those sources, including name, contact details, profile links, education, skills, employment history, and dates as stated. Do not ask the user to repeat known information. For PDFs, use a local text extractor; if the file cannot be read reliably, request a readable copy rather than guessing.
2. Mark only fields that cannot be answered from those sources as `[MISSING]`. This includes salary expectations, notice period, work authorization/sponsorship, exact availability or start dates not stated, and demographic choices unless the user has supplied the exact answer or preference. For custom screening questions, draft answers only when supported by resume or user-provided facts; otherwise mark `[MISSING]`. Never guess or choose sensitive demographic answers on the user's behalf.
3. Ask a numbered list containing only the `[MISSING]` fields. Wait for the user's answers; retain them in the current conversation and use them only for the requested application workflow.
4. After the user answers, return one complete, copy-paste-ready set of fields for their review. Set the tracker Status to `Ready to Submit` and log any unresolved questions in Missing Fields / Notes. Do not mark the application Applied until the user confirms they submitted it.
5. Only after explicit submission confirmation, update Status to `Applied` and set Follow-Up Date to seven calendar days after the submission date. Use the actual confirmation date unless the user provides a different submission date.

## Tracker row fallback format

When workbook editing is unavailable, return a single CSV line in the exact column order below, followed by one Markdown table row:

`Date,Company,Role,Platform,Job Link,Match Score,Resume Version,Status,Follow-Up Date,Missing Fields / Notes`

Escape CSV fields containing commas, quotes, or line breaks using standard CSV quoting. Keep both row formats synchronized. Do not output a made-up row when the user has not selected a role.
