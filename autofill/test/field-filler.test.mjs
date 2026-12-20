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

test("does not let an unrelated input id override its visible label", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <label for="email">Work authorization</label>
    <input id="email" name="email">
  `);

  const result = await fillVisibleFields(page, profile);
  assert.equal(await page.locator("#email").inputValue(), "");
  assert.equal(result.filled.length, 0);
  assert.equal(result.skipped.length, 1);
  await page.close();
});

test("uses the ARIA label instead of a conflicting native label", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <label for="work-auth">Email address</label>
    <input id="work-auth" aria-label="Work authorization">
  `);

  const result = await fillVisibleFields(page, profile);
  assert.equal(await page.locator("#work-auth").inputValue(), "");
  assert.equal(result.filled.length, 0);
  assert.equal(result.skipped.length, 1);
  await page.close();
});

test("recognizes camel-cased field names when no accessible label exists", async () => {
  const page = await browser.newPage();
  await page.setContent('<input name="emailAddress">');

  const result = await fillVisibleFields(page, profile);
  assert.equal(
    await page.locator('[name="emailAddress"]').inputValue(),
    profile.email,
  );
  assert.equal(result.filled.length, 1);
  await page.close();
});

test("preserves values already entered in the form", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <label for="email">Email address</label>
    <input id="email" type="email" value="existing@example.net">
    <label for="phone">Phone number</label>
    <input id="phone" type="tel">
  `);

  const result = await fillVisibleFields(page, profile);
  assert.equal(
    await page.locator("#email").inputValue(),
    "existing@example.net",
  );
  assert.equal(await page.locator("#phone").inputValue(), profile.phone);
  assert.equal(result.filled.length, 1);
  assert.equal(result.skipped.length, 1);
  await page.close();
});

test("skips read-only fields and continues with writable matches", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <label for="email">Email address</label>
    <input id="email" type="email" readonly value="already@example.com">
    <label for="phone">Phone number</label>
    <input id="phone" type="tel">
  `);

  const result = await fillVisibleFields(page, profile);
  assert.equal(
    await page.locator("#email").inputValue(),
    "already@example.com",
  );
  assert.equal(await page.locator("#phone").inputValue(), profile.phone);
  assert.equal(result.filled.length, 1);
  assert.equal(result.skipped.length, 1);
  await page.close();
});

test("leaves multiple-select choices unchanged", async () => {
  const page = await browser.newPage();
  await page.setContent(`
    <label for="degree">Degree</label>
    <select id="degree" multiple>
      <option value="be" selected>B.E. in Example Engineering</option>
      <option value="other" selected>Other</option>
    </select>
  `);

  const result = await fillVisibleFields(page, profile);
  assert.deepEqual(
    await page.locator("#degree option:checked").evaluateAll((options) =>
      options.map((option) => option.value),
    ),
    ["be", "other"],
  );
  assert.equal(result.filled.length, 0);
  assert.equal(result.skipped.length, 1);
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

test("detects common robot-check wording", async () => {
  const page = await browser.newPage();
  await page.setContent("<p>I'm not a robot</p>");

  assert.equal(await hasSecurityChallenge(page), true);
  await page.close();
});

test("detects embedded challenge widgets", async () => {
  const page = await browser.newPage();
  await page.setContent(
    '<iframe title="Cloudflare challenge" src="about:blank"></iframe>',
  );

  assert.equal(await hasSecurityChallenge(page), true);
  await page.close();
});

test("fails closed if the page cannot be inspected for a challenge", async () => {
  const timeout = new Error("Could not inspect page text.");
  timeout.name = "TimeoutError";
  const page = {
    locator(selector) {
      if (selector === "body") {
        return { innerText: async () => { throw timeout; } };
      }
      return { count: async () => 0 };
    },
  };

  await assert.rejects(hasSecurityChallenge(page), timeout);
});
