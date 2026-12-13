# Shortcut Drift

Shortcut Drift compares two web builds across six keyboard layouts. It finds shortcuts that stopped working and the keys that started triggering them by accident.

A one-line change in the [Notes example](examples/notes) switches the search handler from a character to a physical position.

```diff
- installSearch(event => event.key === '/')
+ installSearch(event => event.code === 'Slash')
```

On US keyboards the search test still passes. On Italian keyboards `Shift + 7` produces `/` but no longer opens search. Pressing `-` opens it instead.

![Offline report with Shift and 7 highlighted on the Italian keyboard. The before build focuses search and the after build leaves focus on Home.](https://raw.githubusercontent.com/FramY2/shortcut-drift/v0.1.0/docs/report.png)

[Download the offline demo](https://github.com/FramY2/shortcut-drift/releases/download/v0.1.0/shortcut-drift-demo.html) · [Watch the 27-second recording](https://github.com/FramY2/shortcut-drift/releases/download/v0.1.0/shortcut-drift.mp4) · [Read the example results](docs/results.md)

The full source archive includes the video, test fixtures and CI workflow. The smaller installable archive includes the offline demo, runner, type declarations and guides.

## Try it locally

Use Node.js 22.14 or newer. In an existing project, install the [npm package](https://www.npmjs.com/package/@framy2/shortcut-drift) and run its demo.

```sh
npm install --save-dev @framy2/shortcut-drift
npx playwright install chromium
npx shortcut-drift demo
```

From a checkout or extracted source archive, use the development scripts instead.

```sh
npm ci
npx playwright install chromium
npm run demo
```

Open `reports/demo/report.html` in a browser. Select any cell and press **Replay demo**. The report carries the two small example handlers, runs them in isolated frames and compares the live result with the recording. It works offline without Node.js. The demo command succeeds when it reproduces the intentional failures.

If Chrome is already installed, you can skip the browser download and use `npm run demo -- --browser chrome` after `npm ci`.

## Compare your own builds

Write one [suite](examples/notes/suite.json) for both builds. A minimal `shortcuts.json` might look like this.

```json
{
  "name": "Documentation search",
  "layouts": ["us", "it", "de", "fr", "es", "gb"],
  "cases": [
    {
      "id": "search",
      "from": "#home",
      "key": "/",
      "expect": { "focus": "#search", "prevented": true },
      "guard": {
        "layout": "us",
        "expect": { "focus": "#home", "prevented": false }
      }
    }
  ]
}
```

```sh
node bin/shortcut-drift.js matrix shortcuts.json
node bin/shortcut-drift.js compare shortcuts.json --base examples/notes/before.html --head examples/notes/after.html
```

These commands run from the source checkout. In your own app, replace `node bin/shortcut-drift.js` with `npx shortcut-drift`. The second command deliberately exits **1** on these fixtures. Substitute two local builds or two loopback URLs for your application. Your selectors and expected behavior belong to the suite. A real compare writes `report.html`, `report.md` and `report.json` under `reports/shortcut-drift` by default.

| What you declare | What the runner checks |
| --- | --- |
| `key: "/"` | The combination that produces `/` on each supported layout. |
| `guard.layout: "us"` | The same physical stroke as the US one when it produces a different character. You specify which effects are acceptable. |
| `code: "KeyY"` | The same physical position on every layout. Useful when a tool deliberately follows key position. |
| `expect` | Focus, visibility, hidden state, exact text or cancellation of the main keydown. |

Every row runs on fresh pages in separate browser contexts. A failing assertion that was passing on the base build counts as a regression, even when another assertion already failed. Use `--strict` to fail on existing problems as well. Setup errors and missing mappings exit **2**.

## How to interpret the results

The demo contains 28 comparisons across six Windows layouts. Four layouts lose the intended shortcut and gain an unintended one. The other 20 checks pass. The [library integrations](docs/libraries.md) also compare bindings in small apps built with `@github/hotkey` and `tinykeys`.

The runner sends synthetic DOM keyboard events in a real browser. It exercises application handlers and observes their effects. It cannot change the operating system layout, create trusted key events, test browser-reserved shortcuts or guarantee text insertion. The [mapping notes](docs/layouts.md) cover plain and Shift layers, excluded keys and sources. A physical keyboard check is still useful.

Use local builds you trust. Static files are served to the test page through Playwright routing. Local development servers can still process normal application requests. Custom reports include test selectors, case labels, outcome details and a copyable Playwright test. They leave the target application's code out.

## More

- [CLI, JSON schema and Node API](docs/usage.md)
- [CI workflow and release checks](docs/ci.md)
- [Contributing](CONTRIBUTING.md)
- [MIT license](LICENSE) and [mapping attribution](THIRD_PARTY_NOTICES.md)
