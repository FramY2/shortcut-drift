# Windows keyboard layouts

A character and a physical key can identify different shortcuts. On the US layout,
pressing `Slash` produces `/`. On Italian, the same position produces `-`, and
typing `/` takes Shift plus `Digit7`. The table uses DOM `KeyboardEvent.code`
names for the physical positions.

| Layout | To type `/` | To type `-` | To type `?` | To type `0` through `9` |
| --- | --- | --- | --- | --- |
| US, United Kingdom | `Slash` | `Minus` | `Shift+Slash` | `Digit0` through `Digit9` |
| Italian, German, Spanish | `Shift+Digit7` | `Slash` | `Shift+Minus` | `Digit0` through `Digit9` |
| French (Legacy, AZERTY) | `Shift+Period` | `Digit6` | `Shift+KeyM` | `Shift+Digit0` through `Shift+Digit9` |

## Coverage and limits

Each entry in [the layout tables](../src/layouts.js) pairs a plain character
with its Shift character, with Caps Lock off. Case matters. Directly typed
characters such as German `ü` and French `é` are included. AltGr, dead keys,
composed text, input methods, the numeric keypad and named keys such as
`Enter` are outside the model. The tables describe Windows layouts and do
not detect the active keyboard or account for custom remaps.

- A `null` entry indicates a dead key or a position with no character on that
  level. German excludes plain `Backquote` and both levels of `Equal`. French
  excludes both levels of `BracketLeft` and the blank Shift level of
  `Backquote`. Spanish excludes both levels of `BracketLeft` and `Quote`.
- US assumes an ANSI keyboard. It omits the duplicate `IntlBackslash` position
  in the source, so backslash and the vertical bar resolve to `Backslash`.
  The other five layouts include the extra ISO key.
- Both levels of `Space` produce a single ASCII space. Character lookup prefers
  the unshifted stroke. Looking up the physical position preserves Shift.

## Sources

The layout names link to Microsoft's Windows diagrams. The last column links
to the pinned VS Code tables used for plain and Shift output. The diagrams
identify dead keys that appear as accent marks in those tables.

| ID | Windows layout | Windows KLID | VS Code source |
| --- | --- | --- | --- |
| `us` | [US](https://learn.microsoft.com/en-us/globalization/keyboards/kbdus_7) | `00000409` | [en.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/en.win.ts) |
| `it` | [Italian](https://learn.microsoft.com/en-us/globalization/keyboards/kbdit) | `00000410` | [it.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/it.win.ts) |
| `de` | [German](https://learn.microsoft.com/en-us/globalization/keyboards/kbdgr) | `00000407` | [de.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/de.win.ts) |
| `fr` | [French (Legacy, AZERTY)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdfr) | `0000040C` | [fr.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/fr.win.ts) |
| `es` | [Spanish (Spain)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdsp) | `0000040A` | [es.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/es.win.ts) |
| `gb` | [United Kingdom](https://learn.microsoft.com/en-us/globalization/keyboards/kbduk) | `00000809` | [en-uk.win.ts](https://github.com/microsoft/vscode/blob/b282b1ac7d9ade659e4789603d808dba7598f7d8/src/vs/workbench/services/keybinding/browser/keyboardLayouts/en-uk.win.ts) |

See the [Microsoft MIT notice](../THIRD_PARTY_NOTICES.md) for attribution.
Run `node --test test/layouts.test.js` from the repository root to check the
examples, excluded positions and round trips for each layout.
