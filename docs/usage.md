# Using Shortcut Drift

## First run

From the repository root, install the locked dependencies with `npm ci`. Install the [Playwright browser](https://playwright.dev/docs/browsers) you plan to exercise with `npx playwright install chromium`. You can also select an installed Chrome or Edge with `--browser chrome` or `--browser msedge`. Node.js 22.14 or newer is required.

In your own application, run `npm install --save-dev @framy2/shortcut-drift` and use `npx shortcut-drift` in place of `node bin/shortcut-drift.js`. You can also install the archive from a release with `npm install --save-dev ./framy2-shortcut-drift-0.1.0.tgz`.

## Commands

```sh
node bin/shortcut-drift.js --help
node bin/shortcut-drift.js demo --out reports/demo
node bin/shortcut-drift.js matrix examples/notes/suite.json --case search --json
node bin/shortcut-drift.js compare examples/notes/suite.json --base examples/notes/before.html --head examples/notes/after.html --out reports/change
node bin/shortcut-drift.js compare examples/notes/suite.json --base examples/notes/after.html --head examples/notes/before.html --case search --layout it --strict
```

`matrix` expands the planned keyboard events without starting a browser. `compare` loads two already built versions with one suite. The first example compares the intentional break. The second runs the fix in reverse. `demo` uses the same runner but checks for the exact expected outcome of each fixture row, so a successful demo exits 0.

| Option | Meaning |
| --- | --- |
| `--base` and `--head` | Paths or loopback URLs for the before and after builds. Relative paths start at the current working directory. |
| `--base-label` and `--head-label` | Short display names such as commit identifiers. Otherwise the label is the entry filename or host and path. |
| `--case`, `--layout`, `--kind` | Filter by exact case ID, layout ID or `primary`/`guard`. Empty selections are errors. |
| `--browser` | `chromium` by default, or `chrome`, `msedge`, `firefox`, `webkit`. Install the matching engine first. Each command runs one engine. |
| `--jobs` | One to eight concurrent page contexts. Default 3. Use 1 for a dev server with shared state. |
| `--out` | Output folder. Default `reports/shortcut-drift` for compare and `reports/demo` for demo. Choose a different folder per browser. |
| `--strict` | Fail if a case is still broken on both builds. Applies to compare. |
| `--json` | Print only JSON on standard output. Input errors go to standard error. Compare and demo still write the reports. |

For a single build, use that target for both sides with `--strict`. The runner opens fresh contexts on each side so this still exercises each event twice.

## Targets

- Supply an HTML file or a directory containing `index.html`. For a static page, the directory containing the entry file is the site root. The runner serves files inside that root to a virtual origin using [Playwright request routing](https://playwright.dev/docs/network). There is no listening port. Keep HTML, JS, CSS and assets below that root. Missing scripts and stylesheets count as errors. Use a dev server for custom routing or APIs.
- Alternatively use `http://127.0.0.1:4173/` and `http://127.0.0.1:4174/`, or other local ports. Supported hosts are `localhost`, `127.0.0.1` and `[::1]`. The runner does not start, build or shut down your servers. The application may send same-origin requests. Use disposable test data.
- Use only builds and local services that you trust. Each side and row get a new browser context, with service workers blocked, WebSockets closed, downloads disabled and normal cross-origin HTTP requests blocked. This setup targets deterministic application testing. It does not sandbox arbitrary code. Host-side data and server state can still persist.
- Reports contain selectors, expected text, element IDs, labels, selected layout data and short error details. Review them before sharing. They exclude the page source and actual text of unrelated elements. Custom reports have no offline app replay.

## Define the expected behavior

Use [schema.json](../schema.json) for editor assistance and the [Notes suite](../examples/notes/suite.json) as a starting point. The same schema is exported as `@framy2/shortcut-drift/schema.json`.

```json
{
  "name": "Command palette",
  "layouts": ["us", "it", "de", "fr", "es", "gb"],
  "ready": "#workspace[data-ready]",
  "timeoutMs": 1800,
  "settleMs": 120,
  "cases": [
    {
      "id": "palette",
      "label": "Open the command palette",
      "setup": [{ "click": "#dismiss-intro" }],
      "from": "#workspace",
      "key": "/",
      "expect": { "visible": "#dialog", "focus": "#query", "prevented": true },
      "guard": {
        "layout": "us",
        "expect": { "hidden": "#dialog", "focus": "#workspace", "prevented": false }
      }
    },
    {
      "id": "notes",
      "from": "#editor",
      "key": "/",
      "expect": { "focus": "#editor", "hidden": "#dialog", "prevented": false }
    },
    {
      "id": "physical",
      "from": "#workspace",
      "code": "KeyY",
      "modifiers": ["Control"],
      "expect": { "text": { "selector": "#active-tool", "value": "Brush" } }
    }
  ]
}
```

This example describes an imagined workspace. Adapt its selectors to your application. The bundled Notes suite runs as written.

The top level requires a name, a unique list of layouts and 1–250 cases. `ready` is an optional visible CSS selector checked before setup. A case requires a unique short `id`, a focusable `from` selector, one binding and at least one assertion. A case can select a subset of the suite's `layouts`. The optional `setup` runs up to eight clicks in order before focusing `from`. Each CSS selector should match a single element in the main document. Shadow roots, frames, navigations and application shortcuts relying on a trusted gesture are outside this version.

### Binding intent

Use `key` for one printable character, including a space. Case matters. The [six Windows tables](layouts.md) find the associated physical code and infer Shift. Use `code` for a physical printable position and set `shift: true` if desired. Set `modifiers` to a list containing any of `Control`, `Alt` and `Meta`. These set modifier flags in the app. They do not synthesize AltGr or platform-specific character composition.

A guard is optional and applies only to character bindings. The runner takes that character's stroke on a reference layout, then looks up the output of the same position and Shift level on each test layout. A matching character already has a primary check, so the guard is omitted there. A different character gets its own expected behavior. On IT the US `Slash` key produces `-`, while on FR it produces `!`. Decide whether those keys legitimately trigger their own commands in your app.

### Assertions and time

| Field | Observation |
| --- | --- |
| `focus` | The selected element is `document.activeElement`. When `focus` equals `from`, any observed loss of initial focus also fails the test. |
| `visible` | One matching element has positive width and height and visible CSS visibility. Opacity, clipping and occlusion are not measured. |
| `hidden` | The element is absent or fails that visibility check. For guards, a sampled appearance also fails even if the element disappears again. |
| `text` | Trimmed `textContent` of one selected element equals the expected string. |
| `prevented` | The main keydown's `defaultPrevented` flag equals the expected boolean. |

The browser sends modifier keydowns, the main keydown and keyup, then releases modifiers in reverse order. Keyup follows any focus change. The runner samples declared effects at about 20 ms intervals, waits at least `settleMs` (default 90 ms), then accepts a passing observation or waits up to `timeoutMs` (default 1,800 ms). Cancellation and a witnessed guard violation cannot be undone. `settleMs` can be 0–5,000, no greater than `timeoutMs` at 100–30,000. Preparation has a separate minimum deadline of 5 seconds. A host-side timer limits a stalled evaluation.

Choose a settle period long enough to cover delayed actions. Effects after the observation window and changes entirely between samples can be missed. Fast focus changes are also monitored through `focusout`. A guard alone cannot prove the main handler was installed. Always pair it with a positive action and a readiness condition that reflects the app's initialization.

### Result and exit status

| Status | Meaning |
| --- | --- |
| `pass` | All expectations pass on both builds. |
| `regression` | At least one expectation that passed before now fails. |
| `fixed` | A previously failing row now passes completely. |
| `existing` | The head still fails, with no newly failing expectation names. |
| `unmapped` | A required stroke is outside the available layout levels. No page receives that stroke. |
| `error` | Preparation, resource loading, execution or inspection failed. |

Exit 2 takes precedence whenever any row is unmapped or errored. Otherwise a regression exits 1. Strict mode also exits 1 on existing failures. A clean comparison exits 0. Compare failed assertion names, not an assumed severity. For instance, two builds that focus different wrong elements both fail `focus`. Inspect the recorded element IDs to tell them apart.

## Node API

```js
import { readFile } from 'node:fs/promises'
import { compare, exitCode, validateSuite, writeReport } from '@framy2/shortcut-drift'

const suite = validateSuite(JSON.parse(await readFile('shortcuts.json', 'utf8')))
const report = await compare(suite, {
  base: './build-before/index.html',
  head: './build-after/index.html',
  browser: 'chromium',
  jobs: 2
})
await writeReport(report, './reports/search')
process.exitCode = exitCode(report)
```

The ESM entry point has [TypeScript declarations](../src/index.d.ts). `buildMatrix` expands a suite before launching a browser. `strokeForKey` and `strokeForCode` return a stroke or `null` for unavailable characters. An unknown layout throws. `renderHTML` generates an offline viewer. `renderMarkdown` returns a compact table of rows that need attention.

## What the simulation leaves out

A synthetic [KeyboardEvent](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent) has `isTrusted === false`. Playback does not change the OS keyboard. It does not generate native text editing, keypress, IME composition, dead key sequences, browser menu commands or legacy keyCode values. A passing editor guard means the observed handlers left focus and cancellation as expected. Test actual typing and reserved shortcuts separately.
