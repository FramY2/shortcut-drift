import { buildMatrix, compare, exitCode, strokeForKey, strokeLabel, validateSuite, writeReport, type Suite } from '@framy2/shortcut-drift'

const valid: Suite = {
  name: 'Search', layouts: ['us','it'],
  cases: [
    { id: 'search', key: '/', from: '#start', guard: {layout:'us',expect:{focus:'#start'}}, expect: {focus:'#search'} },
    { id: 'brush', code: 'KeyY', modifiers: ['Control'], from: '#start', expect: {prevented:true} }
  ]
}
const matrix = buildMatrix(validateSuite(valid))
strokeLabel(matrix[0].stroke)
strokeLabel(strokeForKey('de','/'))
const report = await compare(valid,{base:'old',head:'new',browser:'chromium'})
const code: 0|1|2 = exitCode(report)
await writeReport(report, 'reports/demo')
// @ts-expect-error a shortcut has either a key or a code
valid.cases.push({ id: 'x', key: '/', code: 'Slash', from: 'p', expect: {focus:'q'} })
// @ts-expect-error at least one assertion is required
valid.cases.push({ id: 'y', key: '/', from: 'p', expect: {} })
