import { chromium, firefox, webkit } from 'playwright'
import { buildMatrix, filterMatrix } from './matrix.js'
import { makeReport } from './compare.js'
import { resolveTarget } from './targets.js'
import { observe } from './observe.js'

const engines = { chromium, firefox, webkit, chrome: chromium, msedge: chromium }
const defaultJobs = 3

async function runQueue(count, jobs, run) {
  let index = 0
  async function worker() {
    while (index < count) {
      const current = index++
      await run(current)
    }
  }
  await Promise.all(Array.from({ length: Math.min(count, jobs) }, worker))
}

export async function compare(suite, options = {}) {
  const { base, head, browser = 'chromium', jobs = defaultJobs, baseLabel, headLabel } = options
  if (!Object.hasOwn(engines, browser)) throw new TypeError('Unknown browser. Choose chromium, firefox, webkit, chrome or msedge.')
  if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw new RangeError('jobs must be an integer from 1 to 8')
  for (const label of [baseLabel, headLabel]) {
    if (label !== undefined && (typeof label !== 'string' || !label.trim() || label.length > 120)) {
      throw new TypeError('Build labels must contain 1 to 120 characters')
    }
  }
  const tests = filterMatrix(buildMatrix(suite), options)
  const [before, after] = await Promise.all([resolveTarget(base), resolveTarget(head)])
  const rows = tests.map(row => ({ ...row, base: null, head: null }))
  const queue = rows.filter(row => row.stroke).flatMap(row => [
    { row, target: before, side: 'base' }, { row, target: after, side: 'head' }
  ])
  const instance = await engines[browser].launch({
    headless: true,
    ...(['chrome', 'msedge'].includes(browser) && { channel: browser })
  })
  try {
    await runQueue(queue.length, jobs, async index => {
      const { row, target, side } = queue[index]
      row[side] = await observe(instance, target, row, suite)
    })
    return makeReport({
      suite: suite.name, browser, version: instance.version(),
      timing: { ready: suite.ready ?? null, timeoutMs: suite.timeoutMs ?? 1800, settleMs: suite.settleMs ?? 90 },
      base: baseLabel || before.label, head: headLabel || after.label, rows
    })
  } finally { await instance.close() }
}
