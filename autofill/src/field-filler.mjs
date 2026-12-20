const FIELD_SELECTOR =
  'input:not([type="hidden"]), textarea, select';

function normalize(value) {
  return value
    .trim()
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[_\s]+/g, " ")
    .trim();
}

export function suggestValue(label, profile) {
  const normalizedLabel = normalize(label);
  if (!normalizedLabel) {
    return null;
  }

  const mappings = [
    [/\b(?:full name|candidate name|your name)\b|^name$/, "fullName"],
    [/\b(?:e-?mail|email address)\b/, "email"],
    [/\b(?:phone|mobile|telephone)\b/, "phone"],
    [/\blinked[\s-]?in\b/, "linkedin"],
    [/\bgithub\b/, "github"],
    [/\b(?:degree|highest education|qualification)\b/, "degree"],
    [/\b(?:college|university|institution)\b/, "school"],
    [/\b(?:cgpa|cumulative gpa|grade point average)\b/, "cgpa"],
    [/\b(?:current employer|current company|employer name)\b/, "employer"],
    [/\b(?:current job title|current role|job title)\b/, "jobTitle"],
    [/^(?:skills|technical skills|technologies)$/, "skillsText"],
  ];

  for (const [pattern, profileKey] of mappings) {
    if (pattern.test(normalizedLabel) && profile[profileKey]) {
      return {
        value: profile[profileKey],
        source: profileKey,
      };
    }
  }

  return null;
}

function describeFields(elements) {
  return elements
    .map((element, index) => {
      if (!element.getClientRects().length || element.disabled) {
        return null;
      }

      const labelledByLabels = [];
      const labelledBy = element.getAttribute("aria-labelledby");
      if (labelledBy) {
        for (const id of labelledBy.split(/\s+/)) {
          const labelledElement = document.getElementById(id);
          if (labelledElement) {
            labelledByLabels.push(labelledElement.innerText);
          }
        }
      }
      const ariaLabel = element.getAttribute("aria-label");
      let labels = [];
      if (labelledByLabels.some((label) => label.trim())) {
        labels = labelledByLabels;
      } else if (ariaLabel?.trim()) {
        labels = [ariaLabel];
      } else if (element.labels) {
        labels = [...element.labels].map((label) => label.innerText);
      }

      const workdayField = element.closest(
        '[data-automation-id$="-field"]',
      );
      const hasLabel = () => labels.some((label) => label.trim());
      if (!hasLabel() && workdayField) {
        labels.push(workdayField.innerText);
      }
      if (!hasLabel() && element.placeholder) {
        labels.push(element.placeholder);
      }
      if (!hasLabel() && element.name) {
        labels.push(element.name);
      }
      if (!hasLabel() && element.id) {
        labels.push(element.id);
      }

      return {
        index,
        id: element.id,
        name: element.name,
        tagName: element.tagName.toLowerCase(),
        type: (element.getAttribute("type") ?? "").toLowerCase(),
        multiple: element.multiple,
        readOnly: element.readOnly,
        label: [...new Set(labels.map((label) => label.trim()).filter(Boolean))]
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      };
    })
    .filter(Boolean);
}

function locatorFor(page, descriptor, allFields) {
  if (descriptor.id) {
    return page.locator(`[id=${JSON.stringify(descriptor.id)}]`);
  }
  if (descriptor.name) {
    return page.locator(
      `${descriptor.tagName}[name=${JSON.stringify(descriptor.name)}]`,
    );
  }
  return allFields.nth(descriptor.index);
}

async function exactSelectOption(locator, value) {
  const options = await locator.locator("option").evaluateAll((elements) =>
    elements.map((option) => ({
      value: option.value,
      label: option.label.trim(),
    })),
  );
  const match = options.find(
    (option) =>
      normalize(option.value) === normalize(value) ||
      normalize(option.label) === normalize(value),
  );
  return match ?? null;
}

export async function fillVisibleFields(page, profile) {
  const fields = page.locator(FIELD_SELECTOR);
  const descriptors = await fields.evaluateAll(describeFields);
  const result = { filled: [], skipped: [] };

  for (const descriptor of descriptors) {
    if (descriptor.readOnly) {
      result.skipped.push({
        label: descriptor.label || `field ${descriptor.index + 1}`,
        reason: "Read-only field requires manual review.",
      });
      continue;
    }

    if (descriptor.multiple) {
      result.skipped.push({
        label: descriptor.label || `field ${descriptor.index + 1}`,
        reason: "Multiple selections require manual review.",
      });
      continue;
    }

    if (
      ["submit", "button", "reset", "checkbox", "radio", "file"].includes(
        descriptor.type,
      )
    ) {
      result.skipped.push({
        label: descriptor.label || `field ${descriptor.index + 1}`,
        reason: "Interactive choice or file field requires manual review.",
      });
      continue;
    }

    const suggestion = suggestValue(descriptor.label, profile);
    if (!suggestion) {
      result.skipped.push({
        label: descriptor.label || `field ${descriptor.index + 1}`,
        reason: "No exact resume/profile match; left unchanged.",
      });
      continue;
    }

    const locator = locatorFor(page, descriptor, fields);
    const isSelect = descriptor.tagName === "select";
    const isTextField =
      descriptor.tagName === "textarea" ||
      ["", "text", "email", "tel", "url", "search"].includes(descriptor.type);
    if (!isSelect && !isTextField) {
      result.skipped.push({
        label: descriptor.label,
        reason: `Input type "${descriptor.type}" is not auto-filled.`,
      });
      continue;
    }

    if ((await locator.inputValue()).trim()) {
      result.skipped.push({
        label: descriptor.label,
        reason: "Field already has a value; left unchanged.",
      });
      continue;
    }

    if (isSelect) {
      const option = await exactSelectOption(locator, suggestion.value);
      if (!option) {
        result.skipped.push({
          label: descriptor.label,
          reason: "No exact dropdown option matches the resume value.",
        });
        continue;
      }
      await locator.selectOption(option.value);
    } else {
      await locator.fill(suggestion.value);
    }

    result.filled.push({
      label: descriptor.label,
      source: suggestion.source,
    });
  }

  return result;
}

export async function hasSecurityChallenge(page) {
  const challengeFrame = page.locator(
    [
      'iframe[src*="captcha" i]',
      'iframe[title*="captcha" i]',
      'input[name*="captcha" i]',
      'iframe[src*="challenges.cloudflare.com" i]',
      'iframe[title*="challenge" i]',
      'input[name*="turnstile" i]',
      ".cf-turnstile",
      ".g-recaptcha",
      ".h-captcha",
    ].join(", "),
  );
  if ((await challengeFrame.count()) > 0) {
    return true;
  }

  const bodyText = await page.locator("body").innerText();
  return /\b(?:captcha|hcaptcha|turnstile|verify you(?:'re| are) human|i['’]m not a robot|robot check|unusual activity|access denied|security challenge)\b/i.test(
    bodyText,
  );
}

export { FIELD_SELECTOR };
