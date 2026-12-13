// Only the bundled Notes example gets a live replay. Custom reports never embed
// scripts, HTML, or application data from either target page.
async function replayExample(row, matches) {
  const frame = node('iframe')
  frame.title = 'Isolated Notes example'
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;left:-6000px;top:0;width:800px;height:600px'
  document.body.append(frame)
  try {
    const doc = frame.contentDocument
    doc.body.innerHTML = notesMarkup
    installSearch(matches, doc)
    doc.querySelector(row.from).focus()
    const live = await exercise({ ...row, settleMs: timing.settleMs, timeoutMs: timing.timeoutMs }, doc)
    const action = row.expect.text ? doc.querySelector(row.expect.text.selector).textContent.trim() : null
    return { ...live, action }
  } finally { frame.remove() }
}
$('replay').onclick = async () => {
  const row = selected
  $('replay').disabled = true
  const board = $('keyboard')
  board.classList.remove('strike')
  void board.offsetWidth
  board.classList.add('strike')
  try {
    const before = await replayExample(row, beforeMatch)
    const after = await replayExample(row, afterMatch)
    if (row !== selected) return
    const agrees = [[before, selected.base], [after, selected.head]].every(([live, record]) =>
      record && live.pass === record.pass && live.focus === record.focus && live.prevented === record.prevented)
    $('feedback').textContent = (agrees ? 'Reproduced' : 'Different result') + ' · ' +
      (before.action || before.focus) + ' → ' + (after.action || after.focus) + ' · synthetic events'
  } catch {
    $('feedback').textContent = 'Replay unavailable in this viewer. Open the HTML in a browser.'
  } finally {
    $('replay').disabled = false
    if (row === selected && document.activeElement === document.body) $('replay').focus({preventScroll:true})
  }
}
