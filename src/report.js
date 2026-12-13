import { createHash } from 'node:crypto'
import { readFile, mkdir, writeFile, lstat } from 'node:fs/promises'
import path from 'node:path'
import { layouts } from './layouts.js'
import { strokeLabel } from './matrix.js'
import { exercise } from './page.js'

const asset = async relative => (await readFile(new URL(relative, import.meta.url), 'utf8')).replaceAll('\r\n', '\n')
const asData = value => JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026')

async function exampleReplay() {
  const [before, after, notes, replay] = await Promise.all([
    asset('../examples/notes/before.html'), asset('../examples/notes/after.html'),
    asset('../examples/notes/notes.js'), asset('./report/replay.js')
  ])
  const matcher = source => source.match(/<script>installSearch\((.+)\)<\/script>/)[1]
  const markup = before.match(/<main>[\s\S]*?<\/main>/)[0]
  return [
    'const notesMarkup = ' + asData(markup),
    'const beforeMatch = ' + matcher(before), 'const afterMatch = ' + matcher(after),
    exercise.toString(), notes, replay
  ].join('\n')
}

export async function renderHTML(report, { demo = false } = {}) {
  const [template, style, app, replay, license, thirdParty] = await Promise.all([
    asset('./report/template.html'), asset('./report/style.css'), asset('./report/client.js'), demo ? exampleReplay() : '',
    asset('../LICENSE'), asset('../THIRD_PARTY_NOTICES.md')
  ])
  const script = (app + '\n' + replay).replaceAll('\r\n', '\n')
  const digest = createHash('sha256').update(script).digest('base64')
  const ids = [...new Set(report.rows.map(row => row.layout))]
  const body = asData({
    report, keymaps: Object.fromEntries(ids.map(id => [id, layouts[id]])), isDemo: demo,
    exerciseSource: exercise.toString(), timing: report.timing
  })
  const notices = '<!--\n' + (license + '\n' + thirdParty).replaceAll('--', '- -') + '\n-->'
  return template.replace('<!--NOTICES-->', () => notices).replace('__HASH__', () => digest).replace('/*STYLE*/', () => style)
    .replace('/*JS*/', () => script).replace('/*DATA*/', () => body)
}

function escaped(value) {
  return String(value).replace(/[\r\n\t]/g, ' ').replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/[\\|*_~`[\]]/g, ch => '\\' + ch)
}
function describe(outcome) {
  if (!outcome) return 'Unmapped'
  if (outcome.error) return 'Error · ' + outcome.error
  return (outcome.pass ? 'Pass' : 'Fail (' + outcome.failures.join(', ') + ')') +
    ' · ' + outcome.focus + (outcome.prevented ? ' · canceled' : '') +
    (outcome.transient ? ' · temporary change in ' + outcome.transient.join(', ') : '')
}
export function summaryText({ summary: s }) {
  return [
    [s.regression, 'regression'], [s.fixed, 'fixed'], [s.existing, 'existing'],
    [s.error, 'error'], [s.unmapped, 'unmapped'], [s.pass, 'passed']
  ].map(([n, word]) => n + ' ' + word + (n !== 1 && ['regression', 'error'].includes(word) ? 's' : '')).join(' · ')
}

export function renderMarkdown(report) {
  const { base, head, suite, browser, version, rows } = report
  const lines = [
    '<!-- shortcut-drift/1 -->', '# ' + escaped(suite), '',
    escaped(base) + ' → ' + escaped(head) + ' · ' + escaped(browser) + ' ' + escaped(version), '',
    '**' + summaryText(report) + '**', ''
  ]
  const attention = rows.filter(row => row.status !== 'pass')
  if (attention.length) {
    lines.push('| Case | Layout | Key | Position | Before | After | Result |',
      '| --- | --- | --- | --- | --- | --- | --- |')
    for (const row of attention) {
      const cols = [row.label + (row.kind === 'guard' ? ' (other key)' : ''), row.layoutName,
        row.stroke ? JSON.stringify(row.stroke.key) : (row.binding.key ? JSON.stringify(row.binding.key) : row.binding.code),
        row.stroke ? strokeLabel(row.stroke) : 'Unmapped' + (row.reference ? ' at ' + row.reference + ' position' : ''),
        describe(row.base), describe(row.head), row.status]
      lines.push('| ' + cols.map(escaped).join(' | ') + ' |')
    }
    lines.push('')
  } else lines.push('All ' + rows.length + ' comparisons passed.', '')
  lines.push('Synthetic DOM events only. Physical keyboard behavior, native text insertion and system shortcuts remain unverified.', '')
  return lines.join('\n')
}

// Reject collisions with unrelated files, directories or links before writing
// any part of the report. Repeating the command updates its own three files.
async function checkDestination(file, marker) {
  try {
    const info = await lstat(file)
    if (info.isFile() && info.nlink === 1 && (await readFile(file, 'utf8')).slice(0, 2048).includes(marker)) return
    throw new Error('Choose a different output directory to avoid replacing ' + file)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export async function writeReport(report, directory, options = {}) {
  const out = path.resolve(directory)
  const files = [
    ['report.json', JSON.stringify(report, null, 2) + '\n', '"format": "shortcut-drift/1"'],
    ['report.md', renderMarkdown(report), '<!-- shortcut-drift/1 -->'],
    ['report.html', await renderHTML(report, options), '<title>Shortcut Drift · Keyboard comparison</title>']
  ]
  await mkdir(out, { recursive: true })
  for (const [name, , marker] of files) await checkDestination(path.join(out, name), marker)
  for (const [name, contents] of files) await writeFile(path.join(out, name), contents)
  return path.join(out, 'report.html')
}
