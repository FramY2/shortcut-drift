# Contributing to Shortcut Drift

A useful issue starts with a shortcut someone tried, the layout they used, the action they expected and what actually happened. Include browser and OS versions, the smallest public fixture you can share and any relevant accessibility settings. Please leave private recordings, account data and unreleased application code out of the report.

## Development

Use Node.js 22.14 or newer. Install dependencies with `npm ci` and install Chromium with `npx playwright install chromium`.

- `npm run test:unit` covers the mapping tables, case expansion and result classification.
- `npm run test:integrations` checks two small applications using the actual browser modules of `@github/hotkey` and `tinykeys`.
- `npm run test:report` checks every replay, the generated test, offline operation, export, narrow screens and automated accessibility checks.
- `npm test` runs the complete test suite. `npm run test:types` checks TypeScript examples.
- `npm run demo` creates the local HTML, Markdown and JSON reports. `node scripts/record-demo.mjs` records the bundled example in a fresh browser context into `reports/showcase`. The captions are part of the recording only.

## Changes that help

For a new layout, identify the exact OS variant and physical geometry. Link a source that can be redistributed, include the required license, document unsupported levels and test both directions. Add a real example that behaves differently from the current set. Updating a layout also requires updating the suite schema, declarations, report labels and tests.

For a new assertion, test a failure, a fix, an already broken case and an ambiguous observation. A missing dependency should produce a useful setup error. Include an example that can run offline, and say which part still needs a physical browser or device.

A new integration should distinguish a change to the consumer's binding from a bug in the underlying library. State the tested version and the limits of the reproduction. See [the two current examples](docs/libraries.md).
