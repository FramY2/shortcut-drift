import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

async function checkLinks(root) {
  const files = new Set(await readdir(root, { recursive: true }))
  for (const file of files) {
    if (!/\.md$/i.test(file)) continue
    const markdown = (await readFile(join(root, file), 'utf8'))
      .replace(/^```[^\n]*\n[^]*?^```\s*$/gm, '')
    // Inline links and images, plus reference definitions.
    for (const match of markdown.matchAll(/(?:\]\(\s*|^ {0,3}\[[^\]]+\]:\s*)(?:<([^>]+)>|([^\s)]+))/gm)) {
      const href = match[1] ?? match[2]
      if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) continue
      const path = href.split(/[?#]/)[0]
      if (!path) continue
      const target = relative(root, resolve(root, dirname(file), decodeURIComponent(path)))
      assert.ok(!target || files.has(target), `Broken package link in ${file}: ${href}`)
    }
  }
}

async function checkReplay(html) {
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ offline: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
    const errors = []
    context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)))
    context.on('request', request => {
      if (/^https?:/i.test(request.url())) errors.push(request.url())
    })
    await context.routeWebSocket('**/*', socket => {
      errors.push(socket.url())
      return socket.close()
    })
    const page = await context.newPage()
    await page.goto(pathToFileURL(html).href)
    assert.equal(await page.locator('.result').count(), 28)
    await page.locator('#replay').click()
    await page.waitForFunction(() => document.querySelector('#feedback').textContent.length > 0)
    assert.match(await page.locator('#feedback').textContent(), /^Reproduced/)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}

async function checkCli(root, cwd) {
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const cli = join(root, manifest.bin['shortcut-drift'])
  const notes = join(root, 'examples', 'notes')
  const suite = join(notes, 'suite.json')
  function run(expected, ...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 120000, windowsHide: true })
    assert.ifError(result.error)
    assert.equal(result.status, expected, `${args.join(' ')} expected ${expected}, got ${result.status}\n${result.stderr}\n${result.stdout}`)
    return result
  }

  run(0, 'demo', '--out', 'demo', '--jobs', '2')
  const demo = JSON.parse(await readFile(join(cwd, 'demo', 'report.json'), 'utf8'))
  assert.equal(demo.summary.regression, 8)
  const changed = run(1, 'compare', suite, '--case', 'search', '--layout', 'it',
    '--base', join(notes, 'before.html'), '--head', join(notes, 'after.html'), '--out', 'changed', '--json')
  assert.equal(JSON.parse(changed.stdout).summary.regression, 2)
  assert.match(run(2, 'compare', suite).stderr, /requires both --base and --head/)
}

assert.ok(process.argv[2], 'Pass the .tgz produced by npm pack')
const checkout = resolve(import.meta.dirname, '..')
const temp = await mkdtemp(join(tmpdir(), 'shortcut-drift-'))
try {
  assert.ok(!temp.startsWith(checkout + sep), 'Use a temporary directory outside the checkout')
  // The input is the trusted archive produced by this checkout's npm pack step.
  await copyFile(process.argv[2].trimEnd(), join(temp, 'archive.tgz'))
  execFileSync('tar', ['-xzf', 'archive.tgz'], { cwd: temp })
  const root = join(temp, 'package')
  await checkLinks(root)
  await checkReplay(join(root, 'docs', 'demo.html'))
  // Expose installed dependencies only after checking the archive contents.
  const { dependencies } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  for (const name of Object.keys(dependencies)) {
    assert.match(name, /^(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*$/)
    const target = join(temp, 'node_modules', name)
    await mkdir(dirname(target), { recursive: true })
    await symlink(join(checkout, 'node_modules', name), target, 'junction')
  }
  await checkCli(root, temp)
  console.log('Verified extracted links, offline report and CLI exits 0, 1, 2.')
} finally {
  await rm(temp, { recursive: true, force: true, maxRetries: 3 })
}
