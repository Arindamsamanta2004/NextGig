# Third-Party Notices

This project is licensed under the MIT License. Third-party software, fonts,
and design references keep their own licenses and terms.

## Playwright

The local form helper depends on Playwright, distributed under the Apache
License 2.0. The dependency version is pinned in
[`autofill/package.json`](autofill/package.json) and
[`autofill/package-lock.json`](autofill/package-lock.json). Playwright's
license is included with its npm package.

## Poppler

Poppler is an optional system dependency used for local PDF text and link
extraction. It is not bundled or redistributed here. Install it from a source
you trust and follow the license terms of that distribution.

## Diagram Design

The system diagrams use layout and visual-design guidance from
[diagram-design](https://github.com/cathrynlavery/diagram-design), an MIT
licensed agent skill by Cathryn Lavery. The diagram HTML and PNG exports in
this repository were created for this project; the skill implementation is
not bundled.

## Fonts

The HTML diagram references Instrument Serif, Geist, and Geist Mono through
Google Fonts. The fonts are not bundled; they are licensed under the SIL Open
Font License. System font fallbacks are provided.
