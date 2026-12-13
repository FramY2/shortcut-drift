function installSearch(matches, doc = document) {
  const home = doc.getElementById('home')
  const help = doc.getElementById('help')
  const closeHelp = doc.getElementById('close')
  const search = doc.getElementById('search')
  const tool = doc.getElementById('tool')
  function reset() {
    help.hidden = true
    tool.value = 'Pointer'
    home.focus()
  }
  home.onclick = reset
  closeHelp.onclick = reset
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape') return reset()
    if (event.target.matches('textarea, input, [contenteditable]')) return
    if (event.ctrlKey && event.code === 'KeyY') {
      event.preventDefault()
      tool.value = 'Brush'
    } else if (event.key === '?') {
      event.preventDefault()
      help.hidden = false
      closeHelp.focus()
    } else if (matches(event)) {
      event.preventDefault()
      search.focus()
    }
  })
}
