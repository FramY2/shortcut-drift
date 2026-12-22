# One character, two shortcut integrations

Both sample apps promise that typing `/` outside an editor opens a control. A US-only test passes before and after **both** changes. Adding Italian and German exposes a fix in one app and a regression in the other.

Run `npm run test:integrations` from a checkout with the development dependencies and Playwright's Chromium installed. The [tests](https://github.com/FramY2/shortcut-drift/blob/v0.1.0/test/libraries.test.js) load the installed MIT-licensed browser modules in temporary local pages. Each comparison changes only the binding string. Neither test visits a live site.

## What changed

| App and library | Base binding | Head binding | US | Italian | German |
| --- | --- | --- | --- | --- | --- |
| Documentation search, [@github/hotkey 4.0.1](https://www.npmjs.com/package/@github/hotkey/v/4.0.1) | `/` | `/,Shift+/` | Pass | Fixed | Fixed |
| Notebook commands, [tinykeys 4.0.1](https://www.npmjs.com/package/tinykeys/v/4.0.1) | `[Shift]+/` | `/` | Pass | Regression | Regression |

The [documentation page](https://github.com/FramY2/shortcut-drift/blob/v0.1.0/test/support/hotkey.html) registers its search field with `install()`. Adding a second [hotkey alias](https://github.com/github/hotkey#hotkey-string-format) lets the library focus that field for either form of slash.

The [notebook](https://github.com/FramY2/shortcut-drift/blob/v0.1.0/test/support/tinykeys.html) uses a window callback to open a native dialog and focus its command field. Removing the [optional Shift modifier](https://github.com/jamiebuilds/tinykeys#keybinding-syntax) leaves only unshifted slash eligible. The regression belongs to the sample app's binding change. Both libraries keep the same version throughout.

## What Chromium observed

With Playwright 1.63.0 and headless Chromium 153.0.8010.12, each integration produced eight comparisons across the [three layout mappings](layouts.md).

- **Three shortcut checks.** US slash uses `code: Slash`. Italian and German slash use `Shift` with `Digit7`. Successful actions moved focus and canceled the keydown. The notebook also showed its dialog.
- **Two position guards.** The unshifted US slash position produces `-` on both Italian and German. Neither app intercepted it or moved focus in either build.
- **Three editing checks.** Slash left focus in the feedback textarea or editable note and the keydown stayed uncanceled. The notebook dialog stayed closed.

The tests replay synthetic keyboard events. They measure application handlers and DOM state. They leave native text insertion, operating-system shortcuts and physical keyboard behavior unverified. An app that deliberately assigns a separate action to shifted slash needs a different contract.
