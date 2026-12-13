import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildMatrix, strokeLabel, strokeForKey, validateSuite } from '../src/index.js'
import { filterMatrix } from '../src/matrix.js'
import notes from '../examples/notes/suite.json' with { type: 'json' }

function make(spec, options = {}) {
  return { name: 'Search', layouts: ['us', 'it'], cases: [{ id: 'case', from: '#start', key: '/', expect: { focus: '#query' }, ...spec }], ...options }
}

test('the intended character and the reference position give distinct probes', () => {
  const matrix = buildMatrix(notes)
  assert.equal(matrix.length, 28)
  const search = filterMatrix(matrix, { caseId: 'search' })
  assert.equal(search.length, 10)
  const guards = filterMatrix(search, { kind: 'guard' })
  assert.deepEqual(guards.map(r => [r.layout, r.stroke.key]), [['it', '-'], ['de', '-'], ['fr', '!'], ['es', '-']])
  assert.ok(guards.every(r => r.stroke.code === 'Slash' && r.expect.prevented === false))
  assert.equal(strokeLabel(search[1].stroke), 'Shift + Digit7')
  assert.equal(strokeLabel(null), 'Unmapped')
  assert.equal(strokeLabel(strokeForKey('it', '/')), 'Shift + Digit7')
  assert.throws(() => filterMatrix(matrix, { caseId: 'no-such-case' }), /No matching/)
})

test('physical position semantics and modifier ordering stay stable', () => {
  const matrix = buildMatrix(notes)
  const tools = filterMatrix(matrix, { caseId: 'position' })
  const german = tools.find(row => row.layout === 'de')
  assert.deepEqual(german.stroke, { key: 'z', code: 'KeyY', shiftKey: false, modifiers: ['Control'] })
  assert.equal(strokeLabel(german.stroke), 'Control + KeyY')
  const muted = buildMatrix(make({ key: 'Z', modifiers: ['Meta', 'Alt', 'Control'] }))
  assert.equal(strokeLabel(muted[0].stroke), 'Control + Alt + Meta + Shift + KeyZ')
})

test('a shifted reference can generate a different shifted local guard', () => {
  const rows = buildMatrix(make({ guard: { layout: 'it', expect: { focus: '#start' } } }))
  assert.equal(rows.length, 3)
  assert.deepEqual(rows[1].stroke, { code: 'Digit7', key: '&', shiftKey: true, modifiers: [] })
  assert.equal(rows[1].kind, 'guard')
  assert.equal(rows[1].reference, 'it')
})

test('unsupported layers and absent physical positions remain explicit', () => {
  const rows = buildMatrix(make({ key: '@' }))
  assert.equal(rows[0].stroke.code, 'Digit2')
  assert.equal(rows[1].stroke, null)
  const dead = make({}, { layouts: ['de'], cases: [{id:'dead',from:'#a',code:'Equal',expect:{prevented:false}}] })
  assert.equal(buildMatrix(dead)[0].stroke, null)
  const narrow = buildMatrix(make({ layouts: ['us'] }))
  assert.deepEqual(narrow.map(row => row.layout), ['us'])
})

test('suite validation rejects invalid options and conflicting intent before launch', () => {
  const duplicate = make()
  const bad = [
    null, {}, make({ code:'Slash' }), make({ shift: true }), make({key:'Enter'}), make({key:'\n'}),
    make({ extra: true }), make({ id: '../oops' }), make({ modifiers: ['Shift'] }),
    make({ expect: {} }), make({ expect: { visible:'#a', hidden:'#a' }}),
    make({ layouts: ['fr'] }), make({}, {layouts:['it','it']}), make({}, {layouts:['zz']}),
    make({}, { cases: [] }), make({}, { cases: [...duplicate.cases, ...duplicate.cases] }),
    make({ guard: {layout:'it',expect:{hidden:'#x'}}, key:'@' }),
    make({setup: [{click: ''}]}), make({}, { timeoutMs: 120, settleMs: 121 }),
    make({}, {cases:[{id:'p',code:'KeyW',from:'#a',guard:{layout:'us',expect:{focus:'#a'}},expect:{focus:'#b'}}]})
  ]
  for (const suite of bad) assert.throws(() => validateSuite(suite), TypeError, JSON.stringify(suite))
  for (const key of [' ', 'è', '£', '?', 'A']) validateSuite(make({ key }))
})
