// concordance.js — "How did I translate it before?" (translation module, part 4b): a word searched
// in the Original (or the Translation) of the whole book; every paragraph found shown with its
// translation, over the Original pane (which comes back on closing). The main process searches
// (translationStore.translationSearch); the texts open in the editor are sent along.
/* global L, Translation */
var Concordance = (function () {
  'use strict'

  var box = null, timer = null, seq = 0, lastRoot = null, last = null, observer = null

  function $(id) { return document.getElementById(id) }
  function api() { return window.mentegraf || {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function active() { return !!(window.Translation && Translation.active && Translation.active()) }

  // Text with the ranges [[from, to]] marked; cut to about `room` characters around the first one.
  function marked(text, ranges, room) {
    text = String(text || '')
    ranges = (ranges || []).filter(function (r) { return r[0] < r[1] && r[1] <= text.length }).sort(function (a, b) { return a[0] - b[0] })
    var start = 0, end = text.length
    if (text.length > room) {
      var at = ranges.length ? ranges[0][0] : 0
      start = Math.max(0, at - Math.floor(room / 3)); end = Math.min(text.length, start + room)
    }
    var out = start > 0 ? '…' : '', pos = start
    ranges.forEach(function (r) {
      if (r[1] <= pos || r[0] >= end) return
      var a = Math.max(r[0], pos), b = Math.min(r[1], end)
      out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'
      pos = b
    })
    return out + esc(text.slice(pos, end)) + (end < text.length ? '…' : '')
  }

  // Where the glossary's translations of the word occur in a translation (folded, whole words
  // as typed; a light touch, the check of part 4a is the strict one).
  function targetRanges(text, targets) {
    var out = [], f = window.TranslationCore ? TranslationCore.fold(text) : text.toLowerCase()
    targets.forEach(function (t) {
      var q = window.TranslationCore ? TranslationCore.fold(t) : t.toLowerCase(), at = q ? f.indexOf(q) : -1
      while (at >= 0) { out.push([at, at + q.length]); at = f.indexOf(q, at + q.length) }
    })
    return out
  }

  // ───────── the view ─────────

  function host() { return $('wBody') }
  function place() {
    if (!box) return
    var h = host(), ro = h ? h.querySelector('.wpane-ro') : null
    if (!h) return
    var hr = h.getBoundingClientRect(), r = ro ? ro.getBoundingClientRect() : { left: hr.left, top: hr.top, width: hr.width / 2, height: hr.height }
    box.style.left = (r.left - hr.left + h.scrollLeft) + 'px'
    box.style.top = (r.top - hr.top + h.scrollTop) + 'px'
    box.style.width = r.width + 'px'
    box.style.height = r.height + 'px'
  }

  function build() {
    if (box) return
    var h = host()
    if (!h) return
    if (getComputedStyle(h).position === 'static') h.style.position = 'relative'
    box = document.createElement('div')
    box.className = 'ccview'
    box.innerHTML =
      '<div class="cchead"><span class="cctitle">' + esc(L('ccTitle')) + '</span><button class="bt bg" id="ccClose" aria-label="close">✕</button></div>' +
      '<div class="ccbar"><input type="text" id="ccQuery" spellcheck="false">' +
      '<select id="ccSide"><option value="orig">' + esc(L('ccInOrig')) + '</option><option value="trans">' + esc(L('ccInTrans')) + '</option></select></div>' +
      '<div class="ccopts"><label><input type="checkbox" id="ccSub"> ' + esc(L('ccSubstring')) + '</label>' +
      '<label><input type="checkbox" id="ccDone" checked> ' + esc(L('ccOnlyDone')) + '</label></div>' +
      '<div id="ccGloss" class="ccgloss"></div><div id="ccCount" class="cccount"></div><div id="ccList" class="cclist"></div>'
    h.appendChild(box)
    $('ccClose').addEventListener('click', close)
    $('ccQuery').addEventListener('input', function () { schedule(250) })
    ;['ccSide', 'ccSub', 'ccDone'].forEach(function (id) { $(id).addEventListener('change', function () { schedule(0) }) })
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); close() } })
    $('ccList').addEventListener('click', function (e) {
      var row = e.target.closest ? e.target.closest('.ccrow') : null
      if (row) openRow(row)
    })
    if (window.ResizeObserver) { observer = new ResizeObserver(place); observer.observe(h) }
    window.addEventListener('resize', place)
  }

  function open(query, side) {
    if (!active()) return false
    build()
    if (!box) return false
    box.style.display = ''
    lastRoot = null
    place()
    if (query != null && String(query).trim()) $('ccQuery').value = String(query).trim().slice(0, 100)
    if (side === 'orig' || side === 'trans') $('ccSide').value = side
    $('ccQuery').focus(); $('ccQuery').select()
    schedule(0)
    return true
  }

  function close() {
    if (!box) return
    box.style.display = 'none'
    seq++
    // the Original pane shows the last paragraph opened from the results
    if (lastRoot && window.Translation && Translation.showOriginal) Translation.showOriginal(lastRoot)
  }
  function isOpen() { return !!(box && box.style.display !== 'none') }
  // Out of the way without touching the panes (another project is opening).
  function hide() { if (box) box.style.display = 'none'; seq++; lastRoot = null; last = null }

  function schedule(ms) { clearTimeout(timer); timer = setTimeout(run, ms) }

  async function run() {
    if (!box || !api().translationSearch) return
    var q = $('ccQuery').value
    var my = ++seq
    if (q.trim().length < 2) { $('ccList').innerHTML = ''; $('ccCount').textContent = ''; $('ccGloss').innerHTML = ''; return }
    var ctx = Translation.searchContext ? Translation.searchContext() : { overrides: {}, marks: {} }
    var r = await api().translationSearch(q, { side: $('ccSide').value, substring: $('ccSub').checked, onlyTranslated: $('ccDone').checked, overrides: ctx.overrides, marks: ctx.marks })
    if (my !== seq || !box) return                    // an older answer: a newer search is on its way
    last = r || { results: [] }
    render()
  }

  var STATE_KEYS = { same: 'ccSame', stale: 'ccStale', untranslated: 'ccUntranslated', omitted: 'ccOmitted', missing: 'ccUntranslated' }
  function render() {
    var r = last || { results: [] }, side = $('ccSide').value
    var targets = []
    $('ccGloss').innerHTML = (r.glossary || []).map(function (g) {
      String(g.target || '').split(';').forEach(function (t) { if (t.trim()) targets.push(t.trim()) })
      return '<div><span class="ccglabel">' + esc(L('ccGlossary')) + '</span> ' + esc(g.original) + ' → ' + esc(g.target || '—') + '</div>'
    }).join('')
    var count = []
    if (r.results && r.results.length) count.push(L('ccCount').replace('%n', r.total))
    if (r.hidden) count.push(L('ccHidden').replace('%n', r.hidden))
    if (r.truncated) count.push(L('ccTruncated'))
    $('ccCount').textContent = count.join(' · ')
    if (!r.results || !r.results.length) { $('ccList').innerHTML = '<div class="gempty gnone">' + esc(L(r.error ? 'tdkError' : 'ccNone')) + '</div>'; return }
    var html = '', chapter = null
    r.results.forEach(function (x, i) {
      if (x.path !== chapter) { chapter = x.path; html += '<div class="ccchap">' + esc(x.title) + '</div>' }
      var trans = (x.trans || []).join('\n\n')
      var origHtml = marked(x.orig, side === 'orig' ? x.hits : [], 240)
      var transHtml = trans ? marked(trans, side === 'trans' ? x.hits : targetRanges(trans, targets), 240) : ''
      var label = STATE_KEYS[x.state] ? '<span class="ccstate">' + esc(L(STATE_KEYS[x.state])) + '</span>' : ''
      html += '<div class="ccrow" data-i="' + i + '"><div class="ccorig">' + origHtml + '</div>' +
        '<div class="cctrans">→ ' + label + (transHtml || '<span class="gempty">—</span>') + '</div></div>'
    })
    $('ccList').innerHTML = html
  }

  async function openRow(row) {
    var x = last && last.results[+row.getAttribute('data-i')]
    if (!x || !window.Translation || !Translation.openAt) return
    document.querySelectorAll('#ccList .ccrow.on').forEach(function (el) { el.classList.remove('on') })
    row.classList.add('on')
    lastRoot = x.id
    await Translation.openAt(x.path, x.line, x.id)
    place()
  }

  // a right click: "How did I translate it before?" (main.js)
  if (api().onConcordanceOpen) api().onConcordanceOpen(function (o) { if (o) open(o.word, o.side) })

  return { open: open, close: close, hide: hide, isOpen: isOpen }
})()
