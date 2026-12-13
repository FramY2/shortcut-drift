export function classify(base, head) {
  if (base?.error || head?.error) return 'error'
  if (base === null || head === null) return 'unmapped'
  if (base.pass) return head.pass ? 'pass' : 'regression'
  if (head.pass) return 'fixed'
  // Previously failing assertions must not mask a newly broken expectation.
  return head.failures.some(name => !base.failures.includes(name)) ? 'regression' : 'existing'
}

export function summarize(rows) {
  const summary = { total: rows.length, pass: 0, regression: 0, fixed: 0, existing: 0, error: 0, unmapped: 0 }
  for (const row of rows) summary[row.status]++
  return summary
}

export function exitCode(report, { strict = false } = {}) {
  const { error, unmapped, regression, existing } = report.summary
  if (error || unmapped) return 2
  return regression || (strict && existing) ? 1 : 0
}

export function makeReport({ suite, browser, version, base, head, timing, rows }) {
  const results = rows.map(row => ({ ...row, status: classify(row.base, row.head) }))
  return {
    format: 'shortcut-drift/1',
    suite, browser, version, base, head, timing, rows: results, summary: summarize(results)
  }
}
