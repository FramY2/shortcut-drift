import assert from 'node:assert/strict'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { scratch } from './support/temp-dir.js'
import { join } from 'node:path'
import { test } from 'node:test'
import { compare } from '../src/index.js'

async function stage(t, library, template, baseBinding, headBinding) {
  const dir = await scratch(t)

  // Both pinned packages ship standalone ESM entries in dist/.
  const entry = new URL(import.meta.resolve(library))
  await copyFile(entry, join(dir, 'library.js'))
  await copyFile(new URL('../LICENSE', entry), join(dir, 'LICENSE'))
  const html = await readFile(new URL(`./support/${template}.html`, import.meta.url), 'utf8')
  const base = join(dir, 'base.html')
  const head = join(dir, 'head.html')
  await writeFile(base, html.replace('{{binding}}', baseBinding))
  await writeFile(head, html.replace('{{binding}}', headBinding))
  return { base, head, browser: 'chromium' }
}

function suite(name, action, inactive = {}) {
  return {
    name,
    layouts: ['us', 'it', 'de'],
    ready: '#start[data-ready]',
    settleMs: 0, // Both handlers update the DOM synchronously.
    cases: [
      {
        id: 'open', label: name, from: '#start', key: '/',
        expect: { ...action, prevented: true },
        guard: { layout: 'us', expect: { focus: '#start', ...inactive, prevented: false } },
      },
      {
        id: 'edit', label: 'Keep editing', from: '#editor', key: '/',
        expect: { focus: '#editor', ...inactive, prevented: false },
      },
    ],
  }
}

function assertResults({ rows }, change) {
  const statuses = Object.fromEntries(rows.map(({ id, layout, kind, status }) => [
    `${id}/${layout}/${kind}`, status,
  ]))
  assert.equal(rows.length, 8)
  assert.deepEqual(statuses, {
    'open/us/primary': 'pass',
    'open/it/primary': change,
    'open/de/primary': change,
    'open/it/guard': 'pass',
    'open/de/guard': 'pass',
    'edit/us/primary': 'pass',
    'edit/it/primary': 'pass',
    'edit/de/primary': 'pass',
  })
  for (const { id, layout, kind, status, base, head } of rows) {
    const key = `${id}/${layout}/${kind}`
    assert.equal(base.pass, status !== 'fixed', `base ${key}`)
    assert.equal(head.pass, status !== 'regression', `head ${key}`)
  }
}

test('@github/hotkey aliases restore documentation search on shifted slash', async t => {
  const builds = await stage(t, '@github/hotkey', 'hotkey', '/', '/,Shift+/')
  const search = suite('Search guides', { focus: '#search' })
  assertResults(await compare(search, builds), 'fixed')
})

test('tinykeys loses the command dialog on shifted slash when optional Shift is removed', async t => {
  const builds = await stage(t, 'tinykeys', 'tinykeys', '[Shift]+/', '/')
  const commands = suite('Open commands', { visible: '#commands', focus: '#query' }, { hidden: '#commands' })
  assertResults(await compare(commands, builds), 'regression')
})
