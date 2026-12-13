// Windows mappings adapted from Microsoft VS Code, MIT. See THIRD_PARTY_NOTICES.md
// and docs/layouts.md for the source revision, hardware assumptions and dead keys.

const digitRow = '1234567890'

function layout(name, plainDigits, shiftedDigits, overrides) {
  const keys = { Space: [' ', ' '] }
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    keys[`Key${letter}`] = [letter.toLowerCase(), letter]
  }
  for (const [i, digit] of [...digitRow].entries()) {
    keys[`Digit${digit}`] = [plainDigits[i], shiftedDigits[i]]
  }
  Object.assign(keys, overrides)
  for (const pair of Object.values(keys)) Object.freeze(pair)
  return Object.freeze({ name, keys: Object.freeze(keys) })
}

export const layouts = Object.freeze({
  us: layout('US', digitRow, '!@#$%^&*()', {
    Backquote: ['`', '~'],
    Minus: ['-', '_'],
    Equal: ['=', '+'],
    BracketLeft: ['[', '{'],
    BracketRight: [']', '}'],
    Backslash: ['\\', '|'],
    Semicolon: [';', ':'],
    Quote: ["'", '"'],
    Comma: [',', '<'],
    Period: ['.', '>'],
    Slash: ['/', '?'],
  }),
  it: layout('Italian', digitRow, '!"£$%&/()=', {
    Backquote: ['\\', '|'],
    Minus: ["'", '?'],
    Equal: ['ì', '^'],
    BracketLeft: ['è', 'é'],
    BracketRight: ['+', '*'],
    Backslash: ['ù', '§'],
    Semicolon: ['ò', 'ç'],
    Quote: ['à', '°'],
    Comma: [',', ';'],
    Period: ['.', ':'],
    Slash: ['-', '_'],
    IntlBackslash: ['<', '>'],
  }),
  de: layout('German', digitRow, '!"§$%&/()=', {
    KeyY: ['z', 'Z'],
    KeyZ: ['y', 'Y'],
    Backquote: [null, '°'],
    Minus: ['ß', '?'],
    Equal: [null, null],
    BracketLeft: ['ü', 'Ü'],
    BracketRight: ['+', '*'],
    Backslash: ['#', "'"],
    Semicolon: ['ö', 'Ö'],
    Quote: ['ä', 'Ä'],
    Comma: [',', ';'],
    Period: ['.', ':'],
    Slash: ['-', '_'],
    IntlBackslash: ['<', '>'],
  }),
  fr: layout('French (Legacy, AZERTY)', "&é\"'(-è_çà", digitRow, {
    KeyA: ['q', 'Q'],
    KeyQ: ['a', 'A'],
    KeyW: ['z', 'Z'],
    KeyZ: ['w', 'W'],
    KeyM: [',', '?'],
    Backquote: ['²', null],
    Minus: [')', '°'],
    Equal: ['=', '+'],
    BracketLeft: [null, null],
    BracketRight: ['$', '£'],
    Backslash: ['*', 'µ'],
    Semicolon: ['m', 'M'],
    Quote: ['ù', '%'],
    Comma: [';', '.'],
    Period: [':', '/'],
    Slash: ['!', '§'],
    IntlBackslash: ['<', '>'],
  }),
  es: layout('Spanish (Spain)', digitRow, '!"·$%&/()=', {
    Backquote: ['º', 'ª'],
    Minus: ["'", '?'],
    Equal: ['¡', '¿'],
    BracketLeft: [null, null],
    BracketRight: ['+', '*'],
    Backslash: ['ç', 'Ç'],
    Semicolon: ['ñ', 'Ñ'],
    Quote: [null, null],
    Comma: [',', ';'],
    Period: ['.', ':'],
    Slash: ['-', '_'],
    IntlBackslash: ['<', '>'],
  }),
  gb: layout('United Kingdom', digitRow, '!"£$%^&*()', {
    Backquote: ['`', '¬'],
    Minus: ['-', '_'],
    Equal: ['=', '+'],
    BracketLeft: ['[', '{'],
    BracketRight: [']', '}'],
    Backslash: ['#', '~'],
    Semicolon: [';', ':'],
    Quote: ["'", '@'],
    Comma: [',', '<'],
    Period: ['.', '>'],
    Slash: ['/', '?'],
    IntlBackslash: ['\\', '|'],
  }),
})

function keysFor(layoutId) {
  if (typeof layoutId !== 'string' || !Object.hasOwn(layouts, layoutId)) {
    throw new RangeError(`Unknown layout "${String(layoutId)}"`)
  }
  return layouts[layoutId].keys
}

export function strokeForKey(layoutId, character) {
  const keys = keysFor(layoutId)
  if (typeof character !== 'string') return null

  // Check all plain positions first so Space resolves without Shift.
  const codes = Object.keys(keys)
  for (const shiftKey of [false, true]) {
    const code = codes.find(code => keys[code][Number(shiftKey)] === character)
    if (code) return { key: character, code, shiftKey }
  }
  return null
}

export function strokeForCode(layoutId, code, shiftKey = false) {
  const keys = keysFor(layoutId)
  if (typeof code !== 'string' || !Object.hasOwn(keys, code) || typeof shiftKey !== 'boolean') {
    return null
  }
  const key = keys[code][Number(shiftKey)]
  return key === null ? null : { key, code, shiftKey }
}
