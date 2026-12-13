'use strict'
const { report, keymaps, timing, isDemo, exerciseSource } = JSON.parse(document.getElementById('payload').textContent)
const { rows, summary } = report
const $ = id => document.getElementById(id)
const titles = { regression: 'Regression', fixed: 'Fixed', pass: 'Pass', existing: 'Existing', unmapped: 'Unmapped', error: 'Error' }
const shapes = {
  regression: 'M10 2 19 18H1ZM10 8v4m0 3v.2',
  fixed: 'M4 16 16 4M5 4h11v11',
  pass: 'm3 10 5 5L17 5',
  existing: 'M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0M6 10h8',
  error: 'M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0M7 7l6 6M13 7l-6 6',
  unmapped: 'M2 10a8 8 0 1 0 16 0 8 8 0 1 0-16 0M8 7a2.25 2.25 0 1 1 3.2 2L10 10v1m0 3v.1'
}
const activeLayouts = [...new Set(rows.map(r => r.layout))]
const statuses = ['error', 'regression', 'unmapped', 'existing', 'fixed', 'pass'].filter(k => summary[k] > 0)
const groups = new Map()
const names = { us: 'US', it: 'IT', de: 'DE', fr: 'FR', es: 'ES', gb: 'GB' }
const singular = { error: 'error', regression: 'regression' }
const plural = { error: 'errors', regression: 'regressions', pass: 'passed', existing: 'existing failures', fixed: 'fixed', unmapped: 'unmapped' }
const compact = new Intl.NumberFormat('en')
const length = n => compact.format(n)
const choice = (status, count) => length(count) + ' ' + ((count === 1 && singular[status]) || plural[status])
const node = (name, text, cls) => {
  const el = document.createElement(name)
  if (text !== undefined) el.textContent = text
  if (cls) el.className = cls
  return el
}
function icon(status) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 20 20')
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', shapes[status])
  svg.append(path)
  return svg
}
function option(parent, value, text) {
  const el = node('option', text)
  el.value = value
  parent.append(el)
}
const layoutName = id => keymaps[id].name
const groupKey = row => row.id + '/' + row.kind
const displayKey = key => key === ' ' ? 'Space' : key
const heading = row => row.kind === 'guard' ? row.label + ' · ' + names[row.reference] + ' position' : row.label
const selectedCells = new Map()
let selected = rows.find(row => row.status === statuses[0])
let filtered = rows
const now = () => filtered.indexOf(selected)

function drawBoard(row) {
  const keys = keymaps[row.layout].keys
  const iso = Object.hasOwn(keys, 'IntlBackslash')
  const alphabet = s => [...s].map(letter => 'Key' + letter)
  const digits = [...'1234567890'].map(n => 'Digit' + n)
  const specials = {
    DeleteKey: ['Backspace', 2], TabKey: ['Tab', 1.5], Caps: ['Caps', 1.8],
    EnterKey: ['Enter', iso ? 1.2 : 2.2], ShiftLeft: ['Shift', iso ? 1.25 : 2.25],
    ShiftRight: ['Shift', 2.75], ControlLeft: ['Ctrl', 1.55], MetaLeft: ['Win', 1.2],
    AltLeft: ['Alt', 1.25], Space: ['', 6], AltRight: ['Alt', 1.25],
    Menu: ['', 1.2], ControlRight: ['Ctrl', 1.55], UpperEnter: ['', 1.4]
  }
  const lines = [
    ['Backquote', ...digits, 'Minus', 'Equal', 'DeleteKey'],
    ['TabKey', ...alphabet('QWERTYUIOP'), 'BracketLeft', 'BracketRight', iso ? 'UpperEnter' : 'Backslash'],
    ['Caps', ...alphabet('ASDFGHJKL'), 'Semicolon', 'Quote', ...(iso ? ['Backslash'] : []), 'EnterKey'],
    ['ShiftLeft', ...(iso ? ['IntlBackslash'] : []), ...alphabet('ZXCVBNM'), 'Comma', 'Period', 'Slash', 'ShiftRight'],
    ['ControlLeft', 'MetaLeft', 'AltLeft', 'Space', 'AltRight', 'Menu', 'ControlRight']
  ]
  const stroke = row.stroke
  const marked = new Set([stroke?.code, ...(stroke?.modifiers ?? []).map(m => m + 'Left')])
  if (stroke?.shiftKey) marked.add('ShiftLeft')
  const board = $('keyboard')
  board.replaceChildren()
  for (const line of lines) {
    const strip = node('div', undefined, 'keyrow')
    for (const code of line) {
      const special = specials[code]
      const chars = keys[code]
      let label = special ? special[0] : chars?.[0]
      if (chars && stroke?.shiftKey && !special) label = chars[1]
      if (typeof label === 'string' && /^[a-z]$/.test(label)) label = label.toUpperCase()
      const cap = node('span', label ?? '', 'cap')
      if (special) {
        cap.classList.add('special')
        cap.style.setProperty('--size', String(special[1]))
      }
      if (marked.has(code)) cap.classList.add('active')
      else if (label == null) cap.classList.add('dim')
      cap.dataset.code = code
      cap.title = code
      strip.append(cap)
    }
    board.append(strip)
  }
  $('layout').value = row.layout
  $('key').textContent = stroke ? JSON.stringify(stroke.key) : '—'
  $('code').textContent = stroke ? stroke.code : '—'
  $('shift').textContent = stroke ? String(stroke.shiftKey) : '—'
  const chord = $('chord')
  chord.replaceChildren()
  if (!stroke) {
    chord.textContent = 'No mapped key'
    return
  }
  const cap = displayKey(keys[stroke.code]?.[0] ?? stroke.code)
  const parts = [...stroke.modifiers.map(x => x === 'Control' ? 'Ctrl' : x), ...(stroke.shiftKey ? ['Shift'] : []), cap]
  chord.append(node('span', parts.join(' + ')))
  if (stroke.shiftKey || stroke.modifiers.length) chord.append(node('span', '→'), node('strong', displayKey(stroke.key)))
}

function describeExpectation(row) {
  const x = row.expect
  const words = []
  if (x.focus) words.push(x.focus === row.from ? 'keep focus on ' + x.focus : 'focus ' + x.focus)
  if (x.visible) words.push('show ' + x.visible)
  if (x.hidden) words.push('hide ' + x.hidden)
  if (x.text) words.push('set ' + x.text.selector + ' to “' + x.text.value + '”')
  if (x.prevented !== undefined) words.push(x.prevented ? 'cancel keydown' : 'leave keydown uncanceled')
  return words.join(' and ')
}

function explanation(row) {
  if (!row.stroke) {
    const target = row.binding.key ? JSON.stringify(row.binding.key) : (row.binding.shift ? 'Shift + ' : '') + row.binding.code
    const position = row.reference ? ' at its ' + names[row.reference] + ' position' : ''
    return target + position + ' is outside the plain and Shift mappings for ' + row.layoutName + '. No event was sent.'
  }
  const key = '“' + displayKey(row.stroke.key) + '”'
  if (row.kind === 'guard') {
    return 'The ' + names[row.reference] + ' key for “' + displayKey(row.binding.key) + '” produces ' + key +
      ' here. It should ' + describeExpectation(row) + '.'
  }
  const subject = row.binding.code ? 'Physical ' + row.binding.code : key
  return subject + ' should ' + describeExpectation(row) + '.'
}
function renderSide(title, result) {
  const line = node('div', undefined, 'side')
  const detail = node('dd')
  const verdict = !result ? 'Unmapped' : result.error ? 'Error' : result.pass ? 'Pass' : 'Fail'
  if (!result) detail.textContent = 'No event sent'
  else if (result.error) detail.textContent = result.error
  else {
    detail.append('Focus ', node('code', result.focus))
    const changes = []
    if (selected.expect.prevented !== undefined) changes.push(result.prevented ? 'canceled' : 'uncanceled')
    for (const key of ['visible', 'hidden', 'text']) {
      if (!Object.hasOwn(selected.expect, key)) continue
      changes.push(key + (result.failures.includes(key) ? ' failed' : ' matched'))
    }
    if (result.transient?.length) changes.push('temporary change in ' + result.transient.join(', '))
    if (changes.length) detail.append(' · ' + changes.join(' · '))
  }
  const cls = !result ? 'unmapped' : result.error ? 'error' : result.pass ? 'pass' : 'regression'
  line.append(node('dt', title), detail, node('dd', verdict, cls))
  return line
}
function makeSnippet(row) {
  const json = x => JSON.stringify(x)
  const code = [
    '// Requires page and expect from @playwright/test. Run on a fresh page.',
    '// ' + row.id + ' / ' + row.layout + ' / ' + row.kind,
    'const input = ' + JSON.stringify({
      stroke: row.stroke, from: row.from, kind: row.kind, expect: row.expect,
      settleMs: timing.settleMs, timeoutMs: timing.timeoutMs
    }, null, 2)
  ]
  if (timing.ready) code.push('await page.locator(' + json('css=' + timing.ready) + ').waitFor({state:"visible"})')
  for (const item of row.setup) code.push('await page.locator(' + json('css=' + item.click) + ').click()')
  code.push('const start = page.locator(' + json('css=' + row.from) + ')',
    'await start.waitFor({state:"visible"})', 'await start.focus()', 'await expect(start).toBeFocused()',
    'const result = await page.evaluate(' + exerciseSource + ', input)',
    'expect(result.failures).toEqual([])')
  return code.join('\n')
}

function select(row, reveal = false) {
  selected = row
  $('feedback').textContent = ''
  $('copyState').textContent = ''
  $('keyboard').classList.remove('strike')
  const template = [...groups.get(groupKey(row)).values()]
  $('layout').replaceChildren()
  for (const item of template) if (filtered.includes(item)) option($('layout'), item.layout, item.layoutName)
  $('layout').disabled = $('layout').options.length < 2
  drawBoard(row)
  $('position').textContent = (now() + 1) + ' / ' + filtered.length
  $('announcement').textContent = [
    $('position').textContent, row.layoutName, row.stroke ? $('chord').textContent : 'No mapped key', titles[row.status]
  ].join(', ')
  $('prev').disabled = $('next').disabled = filtered.length <= 1
  $('verdict').className = row.status
  $('verdict').replaceChildren(icon(row.status), titles[row.status])
  $('caseTitle').textContent = heading(row)
  $('explain').textContent = explanation(row)
  $('sides').replaceChildren(renderSide('Before', row.base), renderSide('After', row.head))
  $('testCode').textContent = row.stroke ? makeSnippet(row) : ''
  $('snippet').disabled = !row.stroke
  if (!row.stroke) toggleCode(false)
  $('replay').hidden = !isDemo || !row.stroke
  for (const [r, btn] of selectedCells) {
    btn.setAttribute('aria-pressed', String(row === r))
    btn.closest('tr').classList.toggle('selected', groupKey(r) === groupKey(row))
  }
  if (reveal && $('explorer').getBoundingClientRect().top < -80) {
    $('explorer').scrollIntoView({ block: 'start' })
    $('caseTitle').tabIndex = -1
    $('caseTitle').focus({ preventScroll: true })
  }
}
function toggleCode(on) {
  $('repro').hidden = !on
  $('snippet').setAttribute('aria-expanded', String(on))
}

function renderTable() {
  const table = node('table')
  table.setAttribute('aria-label', 'Keyboard shortcuts by layout')
  table.style.setProperty('--columns', activeLayouts.length)
  const tr = table.createTHead().insertRow()
  for (const text of ['Case', ...activeLayouts.map(layoutName)]) {
    const th = node('th', text)
    th.scope = 'col'
    tr.append(th)
  }
  const body = table.createTBody()
  selectedCells.clear()
  const matching = new Set(filtered)
  for (const group of groups.values()) {
    if (![...group.values()].some(row => matching.has(row))) continue
    const row = group.values().next().value
    const line = body.insertRow()
    const headingCell = node('th', heading(row))
    headingCell.scope = 'row'
    line.append(headingCell)
    for (const id of activeLayouts) {
      const td = line.insertCell()
      td.dataset.id = names[id]
      const item = group.get(id)
      if (!item || !matching.has(item)) {
        const na = node('span', '—', 'na')
        na.title = item ? 'Filtered out' : 'Not applicable'
        na.setAttribute('aria-label', names[id] + ' ' + na.title)
        td.append(na)
        continue
      }
      const button = node('button', undefined, 'result ' + item.status)
      button.type = 'button'
      button.setAttribute('aria-label', [heading(item), item.layoutName, titles[item.status]].join(', '))
      button.title = button.getAttribute('aria-label')
      button.append(icon(item.status), node('span', titles[item.status]))
      button.onclick = () => select(item, true)
      td.append(button)
      selectedCells.set(item, button)
    }
  }
  $('grid').replaceChildren(table)
}
function init() {
  document.title = report.suite + ' · Shortcut Drift'
  $('suite').textContent = report.suite
  $('baseName').textContent = report.base
  $('headName').textContent = report.head
  const engine = report.browser[0].toUpperCase() + report.browser.slice(1) + ' ' + report.version.split('.')[0]
  $('engine').textContent = engine
  $('identity').textContent = engine + ' · ' + length(summary.total) + (summary.total === 1 ? ' comparison' : ' comparisons')
  option($('filter'), 'all', 'All results (' + summary.total + ')')
  for (const key of statuses) {
    const count = choice(key, summary[key])
    $('summary').append(node(key === statuses[0] ? 'strong' : 'span', count, key === 'regression' || key === 'error' ? 'bad' : ''))
    option($('filter'), key, titles[key] + ' (' + summary[key] + ')')
    const entry = node('span', undefined, 'legend-item ' + key)
    entry.append(icon(key), titles[key])
    $('legend').append(entry)
  }
  $('legend').append(node('span', '—  Not applicable or filtered'))
  $('summary').append(node('span', activeLayouts.length + (activeLayouts.length === 1 ? ' layout' : ' layouts')))
  for (const row of rows) {
    if (!groups.has(groupKey(row))) groups.set(groupKey(row), new Map())
    groups.get(groupKey(row)).set(row.layout, row)
  }
  $('filter').onchange = () => {
    const filter = $('filter').value
    filtered = rows.filter(r => filter === 'all' || filter === r.status)
    renderTable()
    select(filtered.includes(selected) ? selected : filtered[0])
  }
  $('layout').onchange = () => select(groups.get(groupKey(selected)).get($('layout').value))
  $('prev').onclick = () => select(filtered[(now() + filtered.length - 1) % filtered.length])
  $('next').onclick = () => select(filtered[(now() + 1) % filtered.length])
  $('snippet').onclick = () => {
    toggleCode($('repro').hidden)
    if (!$('repro').hidden) $('repro').scrollIntoView({block: 'nearest'})
  }
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('testCode').textContent)
      $('copyState').textContent = 'Test copied.'
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('testCode'))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      $('copyState').textContent = 'The code is selected. Use your system copy command.'
    }
  }
  $('save').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + '\n'], {type: 'application/json'}))
    const a = node('a')
    a.href = url
    a.download = 'shortcut-drift.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  renderTable()
  select(selected)
}
init()
