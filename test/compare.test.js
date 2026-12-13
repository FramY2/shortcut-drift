import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classify, makeReport, exitCode } from '../src/compare.js'
import { renderMarkdown } from '../src/report.js'
import { resolveTarget, localAsset } from '../src/targets.js'
import { compare } from '../src/runner.js'
import suite from '../examples/notes/suite.json' with { type: 'json' }

const yes = { pass: true, failures: [], focus: '#search', prevented: true }
const no = { pass: false, failures: ['focus'], focus: '#home', prevented: true }
const broken = { pass: false, error: 'Page not ready' }
const diff = (base, head) => makeReport({ rows: [{ base, head }] })

test('outcomes distinguish failure, recovery, technical errors and unavailable keys', () => {
  assert.equal(classify(yes, yes), 'pass')
  assert.equal(classify(yes, no), 'regression')
  assert.equal(classify(no, no), 'existing')
  assert.equal(classify(no, yes), 'fixed')
  assert.equal(classify(null, null), 'unmapped')
  assert.equal(classify(broken, yes), 'error')
  assert.equal(classify(no, broken), 'error')
  assert.equal(exitCode(diff(yes, no)), 1)
  assert.equal(exitCode(diff(no, no)), 0)
  assert.equal(exitCode(diff(no, no), {strict:true}), 1)
  assert.equal(exitCode(diff(no, yes), {strict:true}), 0)
  assert.equal(exitCode(diff(yes, yes)), 0)
  assert.equal(exitCode(diff(yes, broken)), 2)
  assert.equal(exitCode(diff(null, null)), 2)
  assert.equal(exitCode(makeReport({rows:[{base:yes,head:no},{base:null,head:null}]})), 2)
})

test('newly broken assertions still fail an already failing case', () => {
  const worse = { ...no, failures: ['focus', 'prevented'] }
  assert.equal(classify(no, worse), 'regression')
  assert.equal(classify(worse, no), 'existing')
  assert.equal(classify(no, { ...no, failures: ['visible'] }), 'regression')
})

test('the local target reader resolves trusted static assets and loopback addresses', async () => {
  const demo = await resolveTarget('examples/notes/before.html')
  assert.equal(demo.url, 'https://shortcut-drift.test/before.html')
  assert.equal((await localAsset(demo.root, '/notes.js')).contentType, 'text/javascript')
  assert.equal((await localAsset(demo.root, '/example.css')).contentType, 'text/css')
  assert.equal(await localAsset(demo.root, '/missing.js'), null)
  for (const local of ['http://localhost:3000/app', 'http://127.0.0.1:9066/', 'http://[::1]:4000/']) {
    assert.equal((await resolveTarget(local)).url, local)
  }
  await assert.rejects(resolveTarget('https://example.com/'), /Only localhost/)
  await assert.rejects(resolveTarget('examples/notes/suite.json'), /HTML/)
})

test('invalid API options fail before the browser starts', async () => {
  for (const jobs of [0, -1, 1.5, 9, '4']) await assert.rejects(compare(suite, {jobs}), /jobs/)
  await assert.rejects(compare(suite, { browser:'unknown' }), /Unknown browser/)
  await assert.rejects(compare(suite, { layout:'unknown' }), /No matching/)
  await assert.rejects(compare(suite, { baseLabel:'  ' }), /labels/)
})

test('Markdown groups attention cases and preserves the table structure', () => {
  const report = makeReport({suite:'Search',browser:'chromium',version:'1',base:'base',head:'head',
    rows: [{ label: 'Open | close', kind: 'guard', layoutName: 'US', stroke: {key:'|',code:'Backslash',modifiers:[],shiftKey:true}, base:yes,head:no }] })
  const md = renderMarkdown(report)
  assert.ok(md.includes('Open \\| close'))
  assert.match(md, /Shift \+ Backslash/)
  assert.match(md, /1 regression/)
  assert.match(md, /\(other key\)/)
})
