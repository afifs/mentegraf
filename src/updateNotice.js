// updateNotice.js — the "a new Mentegraf is out" notice, bottom right: version, the headings of its
// release notes, Download (the release page in the browser), Later, Skip this version. The main
// process checks (main.js, updateCheck.js) and sends what it found; one notice at a time.
/* global L, showMsg */
var UpdateNotice = (function () {
  'use strict'

  var box = null

  function api() { return window.mentegraf || {} }
  function close() { if (box && box.parentNode) box.parentNode.removeChild(box); box = null }

  function button(cls, text, onClick) {
    var b = document.createElement('button')
    b.className = 'bt ' + cls
    b.textContent = text
    b.addEventListener('click', function () { onClick(); close() })
    return b
  }

  function show(r) {
    if (box || !r || !r.version) return
    box = document.createElement('div')
    box.className = 'update-notice'
    box.setAttribute('role', 'status')
    var x = document.createElement('button')
    x.className = 'update-x'
    x.setAttribute('aria-label', 'close')
    x.textContent = '✕'
    x.addEventListener('click', close)
    var title = document.createElement('div')
    title.className = 'update-title'
    title.textContent = L('updNew').replace('%v', r.version)
    box.appendChild(x)
    box.appendChild(title)
    if (r.headings && r.headings.length) {
      var notes = document.createElement('div')
      notes.className = 'update-notes'
      notes.textContent = r.headings.join(' · ')
      box.appendChild(notes)
    }
    var acts = document.createElement('div')
    acts.className = 'update-acts'
    acts.appendChild(button('bp', L('updDownload'), function () { if (api().updateOpen) api().updateOpen(r.url) }))
    acts.appendChild(button('bg', L('updLater'), function () {}))
    acts.appendChild(button('bg', L('updSkip'), function () { if (api().updateSkip) api().updateSkip(r.version) }))
    box.appendChild(acts)
    document.body.appendChild(box)
  }

  if (api().onUpdateAvailable) api().onUpdateAvailable(show)
  if (api().onUpdateResult) api().onUpdateResult(function (x) { showMsg(L(x === 'current' ? 'updCurrent' : 'updFailed')) })

  return { show: show, close: close }
})()
