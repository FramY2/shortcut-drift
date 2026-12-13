import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { expect } from 'playwright/test'
import { compare, renderHTML, writeReport } from '../src/index.js'
import { scratch } from './support/temp-dir.js'
import suite from '../examples/notes/suite.json' with {type:'json'}

const require = createRequire(import.meta.url)
const base = resolve('examples/notes/before.html')
const head = resolve('examples/notes/after.html')

test('the offline report replays every recorded case and exports the exact source data', { timeout:120000 }, async t => {
  const dir = await scratch(t)
  const report = await compare(suite,{base,head})
  assert.deepEqual(report.summary,{total:28,pass:20,regression:8,fixed:0,existing:0,error:0,unmapped:0})
  const html = await writeReport(report,dir,{demo:true})
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const issues = []
  page.on('pageerror',err=>issues.push(err.message))
  page.on('request',req=>{ if (/^https?:/.test(req.url())) issues.push(req.url()) })
  page.on('console',msg=>{ if (msg.type()==='error') issues.push(msg.text()) })
  await page.goto(pathToFileURL(html).href)
  assert.equal(await page.locator('.result').count(),28)
  assert.equal(await page.locator('#layout').inputValue(),'it')
  assert.equal(await page.locator('#verdict').textContent(),'Regression')
  for (let i=0; i<28; i++) {
    await page.locator('.result').nth(i).click()
    await page.locator('#replay').click()
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.length > 0)
    assert.match(await page.locator('#feedback').textContent(),/^Reproduced/, 'replay button ' + i)
  }
  await page.locator('#filter').selectOption('regression')
  assert.equal(await page.locator('.result').count(),8)
  await page.locator('#next').press('Enter')
  assert.equal(await page.locator('#position').textContent(),'2 / 8')
  await page.locator('#prev').press('Space')
  assert.equal(await page.locator('#position').textContent(),'1 / 8')
  await page.locator('#layout').selectOption('fr')
  assert.equal(await page.locator('#code').textContent(),'Period')
  await page.locator('#snippet').click()
  assert.equal(await page.locator('#repro').isVisible(),true)
  const snippet = await page.locator('#testCode').textContent()
  assert.match(snippet,/start.waitFor/)
  assert.match(snippet,/Period/)
  // Compile only the generated snippet for this repository's own fixture.
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor
  const run = new AsyncFunction('page','expect',snippet)
  const app = await browser.newPage({ offline: true })
  await app.goto(pathToFileURL(base).href)
  await run(app,expect)
  await app.goto(pathToFileURL(head).href)
  await assert.rejects(run(app,expect), /focus|prevented/)
  await app.close()
  await page.locator('#snippet').click()
  const download = page.waitForEvent('download')
  await page.locator('#save').click()
  const saved = await download
  assert.deepEqual(JSON.parse(await readFile(await saved.path(),'utf8')), report)
  await page.locator('#filter').selectOption('all')
  await page.evaluate(await readFile(require.resolve('axe-core/axe.min.js'),'utf8'))
  for (const width of [1366,990,780,390,320]) {
    await page.setViewportSize({width,height:900})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
    if ([1366,390].includes(width)) {
      const flags = await page.evaluate(async () => (await window.axe.run(document,{
        runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}
      })).violations.map(v=>v.id))
      assert.deepEqual(flags,[])
    }
  }
  assert.deepEqual(issues,[])
})

test('custom reports keep suite names as text and do not include the demo application', async t => {
  const report = await compare({ ...suite, name: 'Terms </script> & conditions $&' },
    {base,head,caseId:'search',layout:'us'})
  const result = await renderHTML(report)
  assert.ok(!result.includes('function installSearch('))
  assert.ok(!result.includes(report.suite))
  assert.ok(result.includes('Microsoft Corporation'))
  const dir = await scratch(t)
  await writeFile(join(dir,'report.html'),'Unrelated file')
  await assert.rejects(writeReport(report,dir),/avoid replacing/)
  assert.equal(await readFile(join(dir,'report.html'),'utf8'),'Unrelated file')
  await assert.rejects(readFile(join(dir,'report.json'),'utf8'),{ code:'ENOENT' })
})
