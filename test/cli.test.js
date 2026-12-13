import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { scratch } from './support/temp-dir.js'

const run = (...args) => {
  const proc = spawnSync(process.execPath,['bin/shortcut-drift.js',...args],{ encoding:'utf8',timeout:45000 })
  assert.ifError(proc.error)
  return proc
}
const example = 'examples/notes/suite.json'
const start = 'examples/notes/before.html'
const modified = 'examples/notes/after.html'

test('matrix runs without launching a browser and filters one physical position', () => {
  const result = run('matrix',example,'--layout','it','--kind','guard','--json')
  assert.equal(result.status,0,result.stderr)
  const rows = JSON.parse(result.stdout)
  assert.equal(rows.length,1)
  assert.equal(rows[0].stroke.key,'-')
  assert.match(run('--help').stdout,/Exit codes/)
  assert.match(run('--version').stdout,/^0\.1\.0/)
})

test('incomplete and mistyped commands return an input error', () => {
  for (const args of [
    ['compare',example], ['compare',example,'--bogus'], ['matrix',example,'--case','misspelled'],
    ['matrix',example,'--jobs','0'], ['demo','--strict'], ['matrix','package.json']
  ]) {
    const result = run(...args)
    assert.equal(result.status,2,JSON.stringify(args))
    assert.ok(result.stderr)
  }
})

test('real CLI exit status distinguishes new, existing, strict and fixed outcomes', async t => {
  const dir = await scratch(t)
  const compare = (base, head, ...args) => run('compare',example,'--case','search','--layout','it',
    '--base',base,'--head',head,'--out',dir,'--json',...args)
  const changed = compare(start,modified)
  assert.equal(changed.status,1,changed.stderr)
  const json = JSON.parse(changed.stdout)
  assert.equal(json.summary.regression,2)
  assert.deepEqual(JSON.parse(await readFile(join(dir,'report.json'),'utf8')), json)
  assert.match(await readFile(join(dir,'report.md'),'utf8'), /2 regressions/)
  assert.match(await readFile(join(dir,'report.html'),'utf8'),/Test matrix/)
  assert.equal(compare(modified,modified).status,0)
  assert.equal(compare(modified,modified,'--strict').status,1)
  const fixed = compare(modified,start,'--strict')
  assert.equal(fixed.status,0)
  assert.equal(JSON.parse(fixed.stdout).summary.fixed,2)
})

test('an unsupported binding is explained, even if both files are valid', async t => {
  const dir = await scratch(t)
  const file = join(dir,'keys.json')
  await writeFile(file, JSON.stringify({name:'Symbols',layouts:['it'],cases:[
    { id:'euro',key:'€',from:'#home',expect:{focus:'#search'} }
  ]}))
  const result = run('compare',file,'--base',start,'--head',modified,'--out',dir)
  assert.equal(result.status,2)
  assert.match(result.stdout,/€/u)
  assert.match(await readFile(join(dir,'report.md'),'utf8'), /€/u)
  assert.equal(run('matrix',file).status,2)
})
