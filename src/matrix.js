import Ajv from 'ajv'
import schema from '../schema.json' with { type: 'json' }
import { layouts, strokeForCode, strokeForKey } from './layouts.js'

const validate = new Ajv({ allErrors: true, strictRequired: false, ownProperties: true }).compile(schema)
const modifierOrder = ['Control', 'Alt', 'Meta']

export function validateSuite(suite) {
  if (!validate(suite)) {
    const details = validate.errors.slice(0, 5).map(error => {
      const field = error.params.additionalProperty || error.params.missingProperty || ''
      return [error.instancePath || '/', error.message, field].filter(Boolean).join(' ')
    })
    throw new TypeError('Invalid shortcut suite. ' + [...new Set(details)].join('. '))
  }
  if ((suite.settleMs ?? 90) > (suite.timeoutMs ?? 1800)) {
    throw new TypeError('settleMs cannot exceed timeoutMs')
  }
  const ids = new Set()
  for (const spec of suite.cases) {
    if (ids.has(spec.id)) throw new TypeError('Duplicate case id ' + spec.id)
    ids.add(spec.id)
    if (spec.layouts?.some(id => !suite.layouts.includes(id))) {
      throw new TypeError(spec.id + ' uses a layout outside the suite')
    }
    if (spec.guard && !strokeForKey(spec.guard.layout, spec.key)) {
      throw new TypeError(spec.id + ' has no reference stroke in ' + spec.guard.layout)
    }
    for (const expectation of [spec.expect, spec.guard?.expect]) {
      if (expectation?.visible && expectation.visible === expectation.hidden) {
        throw new TypeError(spec.id + ' expects the same element to be both visible and hidden')
      }
    }
  }
  return suite
}

export function buildMatrix(suite) {
  validateSuite(suite)
  const matrix = []
  for (const spec of suite.cases) {
    const reference = spec.guard && strokeForKey(spec.guard.layout, spec.key)
    for (const layout of spec.layouts ?? suite.layouts) {
      const primary = spec.key !== undefined
        ? strokeForKey(layout, spec.key)
        : strokeForCode(layout, spec.code, spec.shift ?? false)

      function add(kind, event, expect) {
        const modifiers = modifierOrder.filter(key => spec.modifiers?.includes(key))
        const stroke = event && { ...event, modifiers }
        matrix.push({
          id: spec.id, label: spec.label ?? spec.id, layout, layoutName: layouts[layout].name,
          kind, from: spec.from, setup: spec.setup ?? [], expect, stroke,
          binding: spec.key !== undefined ? { key: spec.key } : { code: spec.code, shift: spec.shift ?? false },
          ...(kind === 'guard' && { reference: spec.guard.layout })
        })
      }
      add('primary', primary, spec.expect)
      if (reference) {
        const alternate = strokeForCode(layout, reference.code, reference.shiftKey)
        // The same character on the reference key is already a positive case.
        // Unavailable keys stay visible as gaps instead of quietly passing.
        if (alternate?.key !== spec.key) add('guard', alternate, spec.guard.expect)
      }
    }
  }
  return matrix
}

export function strokeLabel(stroke) {
  if (!stroke) return 'Unmapped'
  return [...(stroke.modifiers ?? []), ...(stroke.shiftKey ? ['Shift'] : []), stroke.code].join(' + ')
}

export function filterMatrix(matrix, { caseId, layout, kind } = {}) {
  const tests = matrix.filter(row => (!caseId || caseId === row.id) &&
    (!layout || layout === row.layout) && (!kind || kind === row.kind))
  if (!tests.length) throw new RangeError('No matching tests. Check the case, layout and kind filters.')
  return tests
}
