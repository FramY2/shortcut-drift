import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { compare, exitCode } from '../src/index.js'

const passive = { id: 'editor', key: '/', from: '#start', expect: { focus: '#start', hidden: '#dialog', prevented: false } }

async function serverFor(t) {
  const server = createServer((request, response) => {
    const route = request.url
    if (route === '/dropped.js') return request.socket.destroy()
    const external = route === '/dropped' ? '<script src="/dropped.js"></script>' : ''
    const setup = route === '/throw' ? 'throw new Error("not installed")' : ''
    response.setHeader('content-type', 'text/html;charset=utf-8')
    response.end(`<!doctype html><meta charset="utf-8">${external}
      <button id="ready">Ready</button><button id="start">Start</button><input id="query">
      <aside id="dialog" hidden>Help</aside><output id="text">Empty</output><div id="no-focus">Visible but not focusable</div>
      <script>
      ${setup}
      const get = id => document.getElementById(id)
      const route = location.pathname
      let text = []
      let clicked = false
      get('ready').onclick = () => { clicked = true }
      document.addEventListener('keydown', e => {
        if (route === '/late' && e.key === '/' && clicked) {
          e.preventDefault()
          setTimeout(() => { get('query').focus(); get('dialog').hidden=false }, 50)
        }
        if (route === '/flash' && e.key === '-') {
          get('query').focus()
          get('start').focus()
          get('dialog').hidden = false
          setTimeout(() => { get('dialog').hidden = true }, 12)
        }
        if (route === '/frozen') window.setTimeout = () => 1
        if (route === '/order' && e.key === '/') get('query').focus()
      })
      for (const type of ['keydown', 'keyup']) {
        document.addEventListener(type, ev => {
          if (route !== '/order') return
          text.push([ev.type,ev.code,ev.key,ev.target.id,Number(ev.ctrlKey),Number(ev.shiftKey),Number(ev.isTrusted)].join('/'))
          get('text').textContent = text.join(' ')
        })
      }
      </script>`)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  const origin = 'http://127.0.0.1:' + server.address().port
  return async (base, head, spec = passive, options = {}, filters = {}) => {
    const suite = { name: 'Local behavior', layouts: ['it'], ready: '#ready', timeoutMs: 480,
      settleMs: 75, cases: [spec], ...options }
    return compare(suite, {base: origin + base, head: origin + head, ...filters})
  }
}

test('loopback app handles a setup click, delayed focus, visibility, default prevention and a fix', async t => {
  const run = await serverFor(t)
  const report = await run('/idle','/late',{
    ...passive, setup: [{ click:'#ready' }], expect: { focus:'#query', visible:'#dialog', prevented:true }
  })
  assert.equal(report.rows[0].status,'fixed')
  assert.deepEqual(report.rows[0].base.failures,['focus','visible','prevented'])
  assert.deepEqual(report.rows[0].head.failures,[])
  assert.equal(report.rows[0].head.focus,'#query')
})

test('modifiers are pressed in order and released in reverse against the current focus', async t => {
  const run = await serverFor(t)
  const expected = [
    'keydown/ControlLeft/Control/start/1/0/0', 'keydown/ShiftLeft/Shift/start/1/1/0',
    'keydown/Digit7///start/1/1/0', 'keyup/Digit7///query/1/1/0',
    'keyup/ShiftLeft/Shift/query/1/0/0', 'keyup/ControlLeft/Control/query/0/0/0'
  ].join(' ')
  const report = await run('/order','/order',{...passive,modifiers:['Control'],
    expect:{focus:'#query',text:{selector:'#text',value:expected}}})
  assert.equal(report.rows[0].status,'pass', JSON.stringify(report.rows[0]))
})

test('a guard catches an accidental focus excursion even when the editor regains focus', async t => {
  const run = await serverFor(t)
  const spec = { ...passive, guard: {layout:'us',expect:passive.expect} }
  const report = await run('/idle','/flash',spec,{settleMs:150},{kind:'guard'})
  const result = report.rows[0]
  assert.equal(result.status,'regression')
  assert.equal(result.head.focus,'#start')
  assert.deepEqual(result.head.transient, ['focus','hidden'])
})

test('a script that never loads or throws cannot yield a passing passive case', async t => {
  const run = await serverFor(t)
  const report = await run('/dropped','/throw')
  assert.equal(exitCode(report),2)
  assert.match(report.rows[0].base.error,/script request failed/)
  assert.match(report.rows[0].head.error,/JavaScript error/)
})

test('invalid selectors and unfocusable elements are setup errors', async t => {
  const run = await serverFor(t)
  const report = await run('/idle','/idle',passive,{cases:[
    {...passive, id:'ambiguous',expect:{focus:'button'}},
    {...passive, id:'unfocusable',from:'#no-focus'},
    {...passive, id:'invalid',expect:{visible:'['}}
  ]})
  assert.equal(report.summary.error,3)
  assert.match(report.rows[0].head.error,/Ambiguous/)
  assert.match(report.rows[1].head.error,/focus/)
  assert.match(report.rows[2].head.error,/shortcut/)
})

test('a page that stops running timers fails within a host-side deadline', {timeout:30000}, async t => {
  const run = await serverFor(t)
  const report = await run('/idle','/frozen',passive,{timeoutMs:250})
  assert.equal(report.summary.error,1)
  assert.match(report.rows[0].head.error,/host deadline/)
})
