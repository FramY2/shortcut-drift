// Playwright serializes this whole function. Keep it self-contained so a copied
// test and the live example use exactly the same dispatch and observation logic.
export async function exercise({ stroke, from, expect, kind, timeoutMs, settleMs }, doc = document) {
  const view = doc.defaultView
  const held = { ctrlKey: false, altKey: false, metaKey: false, shiftKey: false }
  const modifiers = [...stroke.modifiers, ...(stroke.shiftKey ? ['Shift'] : [])]
  const flag = { Control: 'ctrlKey', Alt: 'altKey', Meta: 'metaKey', Shift: 'shiftKey' }
  const witnessed = new Set()
  const keepFocus = expect.focus === from
  const startElement = doc.activeElement
  const guard = kind === 'guard'

  function one(selector) {
    const nodes = doc.querySelectorAll(selector)
    if (nodes.length > 1) throw new Error('Ambiguous selector ' + selector)
    return nodes[0]
  }
  function visible(element) {
    if (!element) return false
    const style = view.getComputedStyle(element)
    const box = element.getBoundingClientRect()
    return !['hidden', 'collapse'].includes(style.visibility) && box.width > 0 && box.height > 0
  }
  function onFocusOut(event) {
    if (event.target === startElement) witnessed.add('focus')
  }
  function checkGuard() {
    if (keepFocus && doc.activeElement !== startElement) witnessed.add('focus')
    if (guard && expect.hidden && visible(one(expect.hidden))) witnessed.add('hidden')
  }
  function send(type, key, code, location = 0) {
    const event = new view.KeyboardEvent(type, {
      key, code, ...held, location, bubbles: true, cancelable: true, composed: true, view
    })
    // A handler may move focus between keydown and keyup.
    const target = doc.activeElement || doc.body
    target.dispatchEvent(event)
    checkGuard()
    return event.defaultPrevented
  }
  if (keepFocus) doc.addEventListener('focusout', onFocusOut, true)
  try {
    for (const modifier of modifiers) {
      held[flag[modifier]] = true
      send('keydown', modifier, modifier + 'Left', 1)
    }
    const prevented = send('keydown', stroke.key, stroke.code)
    send('keyup', stroke.key, stroke.code)
    for (const modifier of modifiers.reverse()) {
      held[flag[modifier]] = false
      send('keyup', modifier, modifier + 'Left', 1)
    }
    const start = view.performance.now()
    for (;;) {
      checkGuard()
      const current = []
      const active = doc.activeElement
      const focus = active?.id ? '#' + active.id.slice(0, 100) : active?.localName ?? '(none)'
      if (expect.focus && one(expect.focus) !== (active || null)) current.push('focus')
      if (expect.visible && !visible(one(expect.visible))) current.push('visible')
      if (expect.hidden && visible(one(expect.hidden))) current.push('hidden')
      if (expect.text && one(expect.text.selector)?.textContent?.trim() !== expect.text.value) current.push('text')
      if (expect.prevented !== undefined && expect.prevented !== prevented) current.push('prevented')
      const elapsed = view.performance.now() - start
      if (elapsed >= timeoutMs || (elapsed >= settleMs && (!current.length || witnessed.size || current.includes('prevented')))) {
        const transient = [...witnessed].filter(name => !current.includes(name))
        const failures = [...current, ...transient]
        return { pass: !failures.length, failures, focus, prevented, ...(transient.length && { transient }) }
      }
      await new Promise(done => view.setTimeout(done, Math.max(1, Math.min(20, timeoutMs - elapsed))))
    }
  } finally {
    if (keepFocus) doc.removeEventListener('focusout', onFocusOut, true)
  }
}
