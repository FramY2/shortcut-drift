import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Local browser recording of the bundled example only. No account or network.
const out = path.resolve(process.argv[2] || 'reports/showcase')
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
try {
  const size = { width:1280, height:1280 }
  const context = await browser.newContext({viewport:size, offline:true, recordVideo:{dir:out,size}})
  const page = await context.newPage()
  const video = page.video()
  const errors = []
  page.on('pageerror',error => errors.push(error.message))
  page.on('request',req => { if (/^https?:/.test(req.url())) errors.push(req.url()) })
  await page.goto(pathToFileURL(path.resolve('reports/demo/report.html')).href)
  assert.equal(await page.locator('.result').count(),28)
  await page.locator('#layout').selectOption('us')
  await page.evaluate(() => {
    const header = document.createElement('div')
    header.id = 'caption'
    const title = document.createElement('div')
    const subtitle = document.createElement('p')
    title.id = 'line1'
    subtitle.id = 'line2'
    header.append(title,subtitle)
    document.body.prepend(header)
    const style = document.createElement('style')
    style.textContent = [
      '#caption{height:198px;padding:38px 64px 32px;background:#143d35;display:flex;flex-direction:column;justify-content:center;gap:12px}',
      '#line1{font-size:45px;font-weight:690;letter-spacing:-.032em;line-height:1.13;color:#f8fff8}',
      '#line2{font-size:26px;letter-spacing:-.012em;line-height:1.4;color:#daf78f}',
      '.detail{min-height:360px}.intro{margin-block:24px 20px}.actions{margin-top:5px}',
      '#matrix{margin-top:21px}footer{margin-top:19px;padding-block:12px}',
      '.feedback{min-height:1.3rem;margin-top:.7rem}.bar{min-height:67px}',
      'body{overflow:hidden}'
    ].join('')
    document.head.append(style)
  })
  const chapter = async (title,subtitle,ms) => {
    await page.evaluate(([title,subtitle])=>{
      document.querySelector('#line1').textContent=title
      document.querySelector('#line2').textContent=subtitle
      window.scrollTo(0,0)
    },[title,subtitle])
    const fits = await page.evaluate(() => {
      const bound = id=> document.getElementById(id).getBoundingClientRect()
      return [bound('line1').height<62,bound('line2').height<46,bound('grid').bottom<=innerHeight,document.documentElement.scrollWidth<=innerWidth]
    })
    assert.deepEqual(fits,[true,true,true,true],title)
    await page.waitForTimeout(ms)
  }
  async function replay() {
    await page.locator('#replay').click()
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.startsWith('Reproduced'))
  }
  await chapter('One line changed. The US test still passed.', "I swapped event.key === '/' for event.code === 'Slash'.", 1200)
  await replay()
  await page.waitForTimeout(2750)
  await page.locator('#layout').selectOption('it')
  await chapter('On an Italian keyboard, / stopped working.', 'Shift + 7 produces the same character from a different physical key.', 1300)
  await replay()
  await page.waitForTimeout(2850)
  await page.locator('#next').click()
  assert.equal(await page.locator('#key').textContent(),'"-"')
  await chapter('The minus key opened search instead.', 'It occupies the same physical position as the US slash key.', 1000)
  await replay()
  await page.waitForTimeout(3100)
  await page.locator('#layout').selectOption('fr')
  await page.locator('#prev').click()
  assert.equal(await page.locator('#code').textContent(),'Period')
  await chapter('French AZERTY needs another combination.', 'Shift and the colon key produce /. The event code is Period.', 1100)
  await replay()
  await page.waitForTimeout(3000)
  await page.locator('#filter').selectOption('regression')
  await page.locator('#layout').selectOption('it')
  await chapter('Four affected layouts. Eight regressions.', 'Each lost a shortcut and gained an unintended one.', 3450)
  await page.locator('#filter').selectOption('all')
  await chapter('Shortcut Drift checks both sides of a change.', '28 comparisons in this demo. Synthetic key events, real browser behavior.', 3600)
  assert.deepEqual(errors,[])
  await context.close()
  const file = await video.path()
  await writeFile(path.join(out,'recording-path.txt'),file)
  console.log(file)
} finally { await browser.close() }
