import assert from "node:assert/strict";
import { test } from "node:test";
import { extractProfile } from "../src/resume-profile.mjs";

test("extracts supported fields from a generic resume layout", () => {
  const text = `
Jordan Example
jordan@example.com | +1 (555) 010-1234

EDUCATION:
B.Sc. Computer Science
Example University
CGPA: 3.8 / 4.0

EXPERIENCE
Example Analytics | Data Analyst Intern | 2024 – Present

TECHNICAL SKILLS:
Python
SQL

PROJECTS
Sample project
`;
  const html = `
    <a href="https://www.linkedin.com/in/jordan-example/">LinkedIn</a>
    <a href="https://github.com/jordan-example">GitHub</a>
  `;

  assert.deepEqual(extractProfile(text, html), {
    fullName: "Jordan Example",
    email: "jordan@example.com",
    phone: "+1 (555) 010-1234",
    linkedin: "https://www.linkedin.com/in/jordan-example/",
    github: "https://github.com/jordan-example",
    degree: "B.Sc. Computer Science",
    school: "Example University",
    cgpa: "3.8 / 4.0",
    employer: "Example Analytics",
    jobTitle: "Data Analyst Intern",
    skillsText: "Python; SQL",
  });
});

test("ignores section names mentioned in prose when extracting profile fields", () => {
  const text = `
Jordan Example
Summary: Strong technical skills in Python and analytics.
jordan@example.com | +1 (555) 010-1234

EDUCATION:
B.Sc. Computer Science
Example University

EXPERIENCE
Example Analytics | Data Analyst Intern | 2024 – Present

TECHNICAL SKILLS:
Python
SQL
`;

  const profile = extractProfile(text, "");
  assert.equal(profile.email, "jordan@example.com");
  assert.equal(profile.phone, "+1 (555) 010-1234");
  assert.equal(profile.skillsText, "Python; SQL");
  assert.equal(profile.employer, "Example Analytics");
});
