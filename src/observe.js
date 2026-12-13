import { configureTarget } from './targets.js'
import { exercise } from './page.js'

// An app may replace browser timers or stop responding. Keep the final
// deadline in Node so a page cannot hold the comparison open indefinitely.
async function bounded(operation, limit) {
  let timer
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Browser operation exceeded its host deadline')), limit)
      })
    ])
  } finally { clearTimeout(timer) }
}

function briefError(error) {
  return String(error.message || error).replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 240)
}

export async function observe(browser, target, row, { ready, timeoutMs = 1800, settleMs = 90 }) {
  const issues = new Set()
  let context
  let stage = 'initialization'
  try {
    context = await browser.newContext({
      acceptDownloads: false, serviceWorkers: 'block', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 }
    })
    await configureTarget(context, target, issues)
    // Browser startup and focusing are separate from the effect deadline.
    context.setDefaultTimeout(Math.max(5000, timeoutMs))
    const page = await context.newPage()
    page.on('pageerror', () => issues.add('The application raised a JavaScript error'))
    page.on('dialog', dialog => {
      issues.add('The application opened a browser dialog')
      void dialog.dismiss().catch(() => {})
    })
    page.on('requestfailed', request => {
      if (['document', 'script', 'stylesheet'].includes(request.resourceType())) {
        issues.add('A required ' + request.resourceType() + ' request failed')
      }
    })
    page.on('response', response => {
      if (response.status() >= 400 && ['script', 'document', 'stylesheet'].includes(response.request().resourceType())) {
        issues.add('A required resource returned HTTP ' + response.status())
      }
    })
    stage = 'navigation'
    const response = await page.goto(target.url, { waitUntil: 'load', timeout: Math.max(5000, timeoutMs) })
    if (!response?.ok()) throw new Error('Page failed to load')
    if (issues.size) throw new Error([...issues][0])
    stage = 'preparation'
    if (ready) await page.locator('css=' + ready).waitFor({ state: 'visible' })
    for (const step of row.setup) await page.locator('css=' + step.click).click()
    const start = page.locator('css=' + row.from)
    await start.waitFor({ state: 'visible' })
    await start.focus()
    if (!await bounded(start.evaluate(el => el === document.activeElement), Math.max(5000, timeoutMs))) {
      throw new Error('Start element cannot receive focus. Choose a focusable element.')
    }
    if (issues.size) throw new Error([...issues][0])
    stage = 'shortcut'
    const result = await bounded(page.evaluate(exercise, {
      stroke: row.stroke, from: row.from, kind: row.kind, expect: row.expect, settleMs, timeoutMs
    }), timeoutMs + 2000)
    if (issues.size) throw new Error([...issues][0])
    return result
  } catch (error) {
    return { pass: false, error: stage + ' · ' + ([...issues][0] || briefError(error)) }
  } finally {
    await context?.close().catch(() => {})
  }
}
