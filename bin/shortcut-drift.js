#!/usr/bin/env node
import { parseArgs, stripVTControlCharacters } from 'node:util'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compare, buildMatrix, exitCode, strokeLabel, summaryText, writeReport } from '../src/index.js'
import { filterMatrix } from '../src/matrix.js'
import metadata from '../package.json' with { type: 'json' }

const help = `Shortcut Drift · compare keyboard behavior across layouts

  shortcut-drift demo [--out reports/demo]
  shortcut-drift matrix suite.json [--json]
  shortcut-drift compare suite.json --base before.html --head after.html [options]

Options
  --base, --head              HTML file, site directory or loopback URL
  --base-label, --head-label  Names for the two builds in the report
  --out DIR                   Write report.html, report.md and report.json
  --browser ENGINE            chromium (default), chrome, msedge, firefox or webkit
  --jobs N                    Parallel pages, from 1 to 8 (default 3)
  --case ID --layout ID       Restrict the comparison or matrix
  --kind primary|guard        Only check the intended key or its alternate
  --strict                    Fail on existing failures as well as regressions
  --json                      Print machine-readable results to stdout
  --help, --version

Exit codes for compare
  0  No new failures
  1  Regression, or an existing failure in strict mode
  2  Invalid input, setup error or an unmapped key

The built-in demo succeeds only when its deliberate regressions are reproduced.
Keyboard events are synthetic. Test trusted local builds only.`
const text = { type: 'string' }
const flag = { type: 'boolean' }
const clean = value => stripVTControlCharacters(String(value)).replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
const demoDir = fileURLToPath(new URL('../examples/notes/', import.meta.url))

function requestedKey(row) {
  const binding = row.binding.key === undefined ? (row.binding.shift ? 'Shift + ' : '') + row.binding.code : JSON.stringify(row.binding.key)
  return binding + (row.reference ? ' at ' + row.reference + ' position' : '')
}

async function readSuite(file) {
  const raw = await readFile(file, 'utf8')
  try { return JSON.parse(raw.replace(/^\uFEFF/, '')) }
  catch (error) { throw new Error('Invalid JSON in ' + file + '. ' + error.message) }
}

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      base: text, head: text, 'base-label': text, 'head-label': text, browser: text, out: text,
      jobs: text, case: text, layout: text, kind: text, strict: flag, json: flag,
      version: { ...flag, short: 'v' }, help: { ...flag, short: 'h' }
    }, allowPositionals: true, strict: true
  })
  if (values.version) { console.log(metadata.version); return 0 }
  if (values.help || (positionals.length === 0 && !Object.keys(values).length)) { console.log(help); return 0 }
  const [command, file] = positionals
  const demo = command === 'demo'
  if (!['demo', 'compare', 'matrix'].includes(command)) throw new Error('Choose demo, matrix or compare. See --help.')
  if (positionals.length !== (demo ? 1 : 2)) throw new Error('Check the suite argument. See --help.')
  const allowed = new Set(['case', 'kind', 'layout', 'json'])
  if (command !== 'matrix') for (const key of ['browser', 'out', 'jobs']) allowed.add(key)
  if (command === 'compare') for (const key of ['base', 'head', 'base-label', 'head-label', 'strict']) allowed.add(key)
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.has(key)) throw new Error('--' + key + ' does not apply to ' + command)
    if (typeof value === 'string' && !value.trim()) throw new Error('--' + key + ' cannot be empty')
  }
  if (command === 'compare' && (!values.base || !values.head)) throw new Error('compare requires both --base and --head')
  const suite = await readSuite(demo ? path.join(demoDir, 'suite.json') : file)
  const filter = { caseId: values.case, layout: values.layout, kind: values.kind }
  if (command === 'matrix') {
    const rows = filterMatrix(buildMatrix(suite), filter)
    if (values.json) console.log(JSON.stringify(rows, null, 2))
    else for (const row of rows) console.log(clean([row.id, row.layout, row.kind, strokeLabel(row.stroke), JSON.stringify(row.stroke?.key) ?? requestedKey(row)].join('  ')))
    return rows.some(row => !row.stroke) ? 2 : 0
  }
  const report = await compare(suite, {
    ...filter, browser: values.browser, jobs: values.jobs === undefined ? undefined : Number(values.jobs),
    base: demo ? path.join(demoDir, 'before.html') : values.base,
    head: demo ? path.join(demoDir, 'after.html') : values.head,
    baseLabel: values['base-label'], headLabel: values['head-label']
  })
  const directory = values.out ?? (demo ? 'reports/demo' : 'reports/shortcut-drift')
  const html = await writeReport(report, directory, { demo })
  if (values.json) console.log(JSON.stringify(report, null, 2))
  else {
    console.log(clean(report.suite + ' · ' + report.browser + ' ' + report.version))
    console.log(summaryText(report))
    for (const row of report.rows.filter(r => r.status !== 'pass')) {
      const reason = row.head?.error || row.base?.error || row.head?.failures?.join(', ') || ''
      console.log(clean([row.status.padEnd(10), row.id, row.layout, row.kind, row.stroke ? strokeLabel(row.stroke) : requestedKey(row), reason].join('  ').trimEnd()))
    }
    console.log('Report  ' + clean(html))
  }
  const code = exitCode(report, { strict: values.strict })
  if (!demo || code === 2) return code
  const matched = report.rows.every(r => r.status ===
    (r.id === 'search' && ['it', 'de', 'fr', 'es'].includes(r.layout) ? 'regression' : 'pass'))
  if (!values.json) console.log(matched ? 'Demo matched the recorded expectations.' : 'Unexpected demo outcome.')
  return matched ? 0 : 1
}

try { process.exitCode = await main() }
catch (error) {
  const message = String(error.message || error)
  console.error('Shortcut Drift · ' + clean(message.split('\n')[0]))
  if (/executable doesn.t exist|playwright install/i.test(message)) {
    console.error('Install your chosen engine with npx playwright install chromium or use --browser chrome.')
  }
  process.exitCode = 2
}
