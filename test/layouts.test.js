import assert from 'node:assert/strict'
import test from 'node:test'
import { layouts, strokeForCode, strokeForKey } from '../src/layouts.js'

const punctuation = {
  us: [['Slash', false], ['Minus', false], ['Slash', true]],
  it: [['Digit7', true], ['Slash', false], ['Minus', true]],
  de: [['Digit7', true], ['Slash', false], ['Minus', true]],
  fr: [['Period', true], ['Digit6', false], ['KeyM', true]],
  es: [['Digit7', true], ['Slash', false], ['Minus', true]],
  gb: [['Slash', false], ['Minus', false], ['Slash', true]],
}

test('slash, hyphen, question mark and every top-row digit match the Windows layouts', () => {
  assert.deepEqual(Object.keys(layouts).sort(), Object.keys(punctuation).sort())
  for (const [id, positions] of Object.entries(punctuation)) {
    for (const [i, [code, shiftKey]] of positions.entries()) {
      const key = '/-?'[i]
      assert.deepEqual(strokeForKey(id, key), { key, code, shiftKey }, id)
    }
    for (const key of '0123456789') {
      assert.deepEqual(strokeForKey(id, key), { key, code: `Digit${key}`, shiftKey: id === 'fr' }, id)
    }
  }
})

test('letter positions, case, accented characters and British symbols are layout-specific', () => {
  for (const [id, key, code, shiftKey] of [
    ['de', 'z', 'KeyY', false], ['de', 'Y', 'KeyZ', true], ['de', 'Ö', 'Semicolon', true],
    ['fr', 'a', 'KeyQ', false], ['fr', 'Z', 'KeyW', true], ['fr', 'm', 'Semicolon', false],
    ['fr', 'é', 'Digit2', false], ['it', 'é', 'BracketLeft', true], ['it', '^', 'Equal', true],
    ['es', 'ñ', 'Semicolon', false], ['es', '¿', 'Equal', true],
    ['gb', '@', 'Quote', true], ['gb', '£', 'Digit3', true], ['gb', '\\', 'IntlBackslash', false],
    ['us', '\\', 'Backslash', false], ['us', '@', 'Digit2', true],
  ]) {
    assert.deepEqual(strokeForKey(id, key), { key, code, shiftKey }, id)
  }
})

test('every printable position round-trips except for the two ways to produce a space', () => {
  const counts = { us: 96, it: 98, de: 95, fr: 95, es: 94, gb: 98 }
  for (const [id, { keys }] of Object.entries(layouts)) {
    let count = 0
    for (const [code, pair] of Object.entries(keys)) {
      assert.equal(pair.length, 2)
      for (const [i, key] of pair.entries()) {
        const shiftKey = Boolean(i)
        const stroke = strokeForCode(id, code, shiftKey)
        if (key === null) {
          assert.equal(stroke, null)
          continue
        }
        count++
        assert.equal([...key].length, 1)
        assert.deepEqual(stroke, { key, code, shiftKey })
        assert.deepEqual(strokeForKey(id, key), { key, code, shiftKey: key === ' ' ? false : shiftKey })
      }
    }
    assert.equal(count, counts[id], id)
    assert.deepEqual(strokeForCode(id, 'Space'), { key: ' ', code: 'Space', shiftKey: false })
  }
})

test('dead and blank positions do not produce a character', () => {
  for (const [id, code] of [['de', 'Equal'], ['fr', 'BracketLeft'], ['es', 'BracketLeft'], ['es', 'Quote']]) {
    assert.equal(strokeForCode(id, code), null)
    assert.equal(strokeForCode(id, code, true), null)
  }
  assert.equal(strokeForCode('de', 'Backquote'), null)
  assert.equal(strokeForCode('de', 'Backquote', true).key, '°')
  assert.equal(strokeForCode('fr', 'Backquote', true), null)
  assert.equal(strokeForCode('fr', 'Backquote').key, '²')
  for (const id of ['de', 'fr', 'es']) assert.equal(strokeForKey(id, '^'), null)
})

test('unsupported inputs return null and unknown layouts throw', () => {
  for (const key of ['@', '€', 'Enter', 'Dead', '', 'e\u0301', null, undefined]) {
    assert.equal(strokeForKey('it', key), null)
  }
  for (const code of ['IntlBackslash', 'Numpad7', 'Enter', 'constructor', '__proto__', null]) {
    assert.equal(strokeForCode('us', code), null)
  }
  assert.equal(strokeForCode('it', 'Digit7', 'false'), null)
  for (const id of ['unknown', 'constructor', '__proto__', null]) {
    assert.throws(() => strokeForKey(id, '/'), RangeError)
    assert.throws(() => strokeForCode(id, 'Slash'), RangeError)
  }
})
