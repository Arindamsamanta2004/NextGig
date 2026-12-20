import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import {
  fillVisibleFields,
  hasSecurityChallenge,
} from "../src/field-filler.mjs";

const profile = {
  fullName: "Alex Example",
  email: "alex@example.com",
  phone: "+1-555-0100",
  linkedin: "https://www.linkedin.com/in/alex-example/",
  github: "https://github.com/alex-example",
  degree: "B.E. in Example Engineering",
  school: "Example Institute",
  cgpa: "8.1 / 10.0",
  employer: "Example Company",
  jobTitle: "Engineering Intern",
  skillsText: "Python, C++, Example Framework",
};

let browser;

before(async () => {
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  await browser?.close();
});

test("fills exact resume matches and leaves unknown/security fields untouched", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <form id="application">
      <label for="full-name">Full name</label>
      <input id="full-name" name="fullName">
      <label for="email">Email address</label>
      <input id="email" type="email">
      <label for="work-auth">Work authorization</label>
      <input id="work-auth" name="workAuthorization">
      <label for="years">Years of experience</label>
      <input id="years" name="yearsExperience">
      <label for="degree">Degree</label>
      <select id="degree">
        <option value="">Select</option>
        <option value="be">B.E. in Example Engineering</option>
      </select>
      <button type="submit">Submit</button>
    </form>
    <script>
      window.submitted = false;
      document.querySelector("form").addEventListener("submit", (event) => {
        event.preventDefault();
        window.submitted = true;
      });
    </script>
  `);

  const result = await fillVisibleFields(page, profile);
  assert.equal(await page.locator("#full-name").inputValue(), profile.fullName);
  assert.equal(await page.locator("#email").inputValue(), profile.email);
  assert.equal(await page.locator("#degree").inputValue(), "be");
  assert.equal(await page.locator("#work-auth").inputValue(), "");
  assert.equal(await page.locator("#years").inputValue(), "");
  assert.equal(await page.evaluate(() => window.submitted), false);
  assert.deepEqual(
    result.filled.map((field) => field.source),
    ["fullName", "email", "degree"],
  );
  assert.equal(result.skipped.length, 2);
  await page.close();
});

test("detects a human-verification page and leaves it for the user", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <p>Verify you are human</p>
    <label for="email">Email address</label>
    <input id="email">
  `);

  assert.equal(await hasSecurityChallenge(page), true);
  assert.equal(await page.locator("#email").inputValue(), "");
  await page.close();
});
