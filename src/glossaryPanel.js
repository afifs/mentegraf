// glossaryPanel.js — the glossary of a translation project (design part 4a): a list under the
// book plan (Original term → its translation), a form to add, edit and delete a term, and a window
// of suggestions (concept and term nodes of the Original's map, "(İng. …)" pairs of its texts).
// The list lives in translation/glossary.json (translationStore.js); every change is written at
// once through the main process, which also sorts it. Nothing of this shows in other projects.
// (Not to be confused with glossary.js, the glossary and index export.)
/* global L, Translation */
var GlossaryPanel = (function () {
  'use strict'

  var terms = [], on = false, built = false, editing = null, sugg = []
  var OPEN_KEY = 'mentegraf.glossaryOpen'

  function $(id) { return document.getElementById(id) }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function api() { return window.mentegraf || {} }
  function isOpen() { try { return localStorage.getItem(OPEN_KEY) !== '0' } catch (e) { return true } }
  function setOpen(v) { try { localStorage.setItem(OPEN_KEY, v ? '1' : '0') } catch (e) { /* no storage: stays open */ } }

  function build() {
    if (built) return
    built = true
    var form = document.createElement('div')
    form.className = 'modal-overlay'
    form.id = 'glossFormModal'
    form.innerHTML =
      '<div class="modal gform" style="width:440px">' +
      '<h2 id="gfTitle"></h2>' +
      '<label class="gfl"><span>' + esc(L('glTermOriginal')) + '</span><input id="gfOrig" type="text" spellcheck="false"></label>' +
      '<label class="gfl"><span>' + esc(L('glTermTarget')) + '</span><input id="gfTarget" type="text" spellcheck="false"><small>' + esc(L('glTermTargetHint')) + '</small></label>' +
      '<label class="gfl"><span>' + esc(L('glTermNote')) + '</span><textarea id="gfNote" rows="2"></textarea></label>' +
      '<label class="gfx"><input id="gfExact" type="checkbox"> <span>' + esc(L('glTermExact')) + '</span></label>' +
      '<div class="gfbtns"><button class="bt bp" id="gfSave">' + esc(L('glSave')) + '</button><button class="bt bg" id="gfCancel">' + esc(L('cancel')) + '</button><span style="flex:1"></span><button class="bt bg gfdel" id="gfDelete">' + esc(L('glDelete')) + '</button></div>' +
      '</div>'
    document.body.appendChild(form)
    $('gfSave').addEventListener('click', saveForm)
    $('gfCancel').addEventListener('click', closeForm)
    $('gfDelete').addEventListener('click', deleteTerm)
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeForm()
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); saveForm() }
    })

    var sw = document.createElement('div')
    sw.className = 'modal-overlay'
    sw.id = 'glossSugModal'
    sw.innerHTML =
      '<div class="modal gsugm" style="width:640px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h2>' + esc(L('glSuggestTitle')) + '</h2><button class="bt bg" id="gsClose" aria-label="close">✕</button></div>' +
      '<div class="gnote">' + esc(L('glSuggestHelp')) + '</div>' +
      '<div id="gsList" class="gslist"></div>' +
      '<div style="display:flex;gap:8px;margin-top:14px"><button class="bt bp" id="gsAdd">' + esc(L('glSuggestAdd')) + '</button><button class="bt bg" id="gsCancel">' + esc(L('cancel')) + '</button></div>' +
      '</div>'
    document.body.appendChild(sw)
    $('gsClose').addEventListener('click', closeSuggest)
    $('gsCancel').addEventListener('click', closeSuggest)
    $('gsAdd').addEventListener('click', addSuggested)
  }

  // ───────── the list ─────────

  function show(v) {
    on = !!v
    var box = $('glossaryPanel')
    if (!box) return
    box.style.display = on ? 'flex' : 'none'
    if (!on) { terms = []; box.innerHTML = ''; return }
    build()
    load()
  }

  async function load() {
    if (!on || !api().glossaryGet) return
    var r = await api().glossaryGet()
    terms = (r && r.terms) || []
    render()
  }

  function render() {
    var box = $('glossaryPanel')
    if (!box || !on) return
    var open = isOpen()
    var rows = terms.map(function (t, i) {
      var target = t.target ? esc(t.target) : '<span class="gempty">—</span>'
      return '<div class="grow" data-i="' + i + '" title="' + esc(t.note || '') + '"><span class="gorig">' + esc(t.original) + '</span><span class="garrow">→</span><span class="gtarget">' + target + '</span>' +
        '<button class="gfind" data-i="' + i + '" title="' + esc(L('glSearch')) + '">🔍</button></div>'
    }).join('')
    box.innerHTML =
      '<div class="ghead"><button class="gtoggle" id="gToggle">' + (open ? '▾' : '▸') + ' ' + esc(L('glTitle')) + ' (' + terms.length + ')</button>' +
      '<span style="flex:1"></span><button class="gbtn" id="gAdd" title="' + esc(L('glAdd')) + '">+</button>' +
      '<button class="gbtn" id="gSuggest">' + esc(L('glSuggest')) + '</button></div>' +
      (open ? '<div class="glist">' + (rows || '<div class="gempty gnone">' + esc(L('glEmpty')) + '</div>') + '</div>' : '')
    $('gToggle').addEventListener('click', function () { setOpen(!isOpen()); render() })
    $('gAdd').addEventListener('click', function () { openForm({}) })
    $('gSuggest').addEventListener('click', suggest)
    box.querySelectorAll('.grow').forEach(function (row) {
      row.addEventListener('click', function () { openForm(terms[+row.getAttribute('data-i')]) })
    })
    // the term searched in the whole book (concordance.js)
    box.querySelectorAll('.gfind').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation()
        var t = terms[+btn.getAttribute('data-i')]
        if (t && window.Concordance) Concordance.open(t.original, 'orig')
      })
    })
  }

  // Write the whole list; the main process sorts it and drops duplicates. Then the checks again.
  async function save(list) {
    if (!api().glossarySet) return
    var r = await api().glossarySet(list)
    if (r && r.error) { if (window.showMsg) showMsg(r.error); return }
    terms = (r && r.terms) || []
    render()
    if (window.Translation && Translation.refreshProgress) Translation.refreshProgress()
  }

  // ───────── the form ─────────

  function openForm(term) {
    if (!on) return
    build()
    term = term || {}
    editing = term.id ? term : null
    $('gfTitle').textContent = L(editing ? 'glEditTitle' : 'glAddTitle')
    $('gfOrig').value = term.original || ''
    $('gfTarget').value = term.target || ''
    $('gfNote').value = term.note || ''
    $('gfExact').checked = !!term.exact
    $('gfDelete').style.display = editing ? '' : 'none'
    $('glossFormModal').style.display = 'flex'
    setTimeout(function () { (term.original ? $('gfTarget') : $('gfOrig')).focus() }, 0)
  }
  function closeForm() { var m = $('glossFormModal'); if (m) m.style.display = 'none'; editing = null }

  function saveForm() {
    var t = { original: $('gfOrig').value.trim(), target: $('gfTarget').value.trim(), note: $('gfNote').value, exact: $('gfExact').checked }
    if (!t.original) { $('gfOrig').focus(); return }
    var list = terms.slice()
    if (editing) {
      t.id = editing.id
      list = list.map(function (x) { return x.id === editing.id ? t : x })
    } else {
      // the same term again: edit that one rather than add a second
      var fold = window.TranslationCore ? TranslationCore.fold : function (s) { return String(s).toLowerCase() }
      var same = list.filter(function (x) { return fold(x.original) === fold(t.original) })[0]
      if (same) { t.id = same.id; list = list.map(function (x) { return x === same ? t : x }) } else list.push(t)
    }
    closeForm()
    save(list)
  }

  function deleteTerm() {
    if (!editing) return
    var id = editing.id
    closeForm()
    save(terms.filter(function (x) { return x.id !== id }))
  }

  // ───────── suggestions ─────────

  async function suggest() {
    if (!on || !api().glossarySuggest) return
    build()
    var r = await api().glossarySuggest()
    sugg = (r && r.items) || []
    $('gsList').innerHTML = sugg.length ? sugg.map(function (s, i) {
      return '<div class="gsrow">' +
        '<input type="checkbox" class="gscheck" data-i="' + i + '">' +
        '<input type="text" class="gsorig" data-i="' + i + '" value="' + esc(s.original) + '" spellcheck="false">' +
        '<span class="garrow">→</span>' +
        '<input type="text" class="gstarget" data-i="' + i + '" value="' + esc(s.target) + '" spellcheck="false">' +
        '<span class="gssrc">' + esc(L(s.source === 'map' ? 'glFromMap' : 'glFromText')) + '</span>' +
        (s.context ? '<div class="gsctx">' + esc(s.context) + '</div>' : '') +
        '</div>'
    }).join('') : '<div class="gempty gnone">' + esc(L('glSuggestNone')) + '</div>'
    $('glossSugModal').style.display = 'flex'
  }
  function closeSuggest() { var m = $('glossSugModal'); if (m) m.style.display = 'none' }

  function addSuggested() {
    var list = terms.slice()
    document.querySelectorAll('#gsList .gscheck').forEach(function (c) {
      if (!c.checked) return
      var i = c.getAttribute('data-i')
      var o = document.querySelector('#gsList .gsorig[data-i="' + i + '"]').value.trim()
      var t = document.querySelector('#gsList .gstarget[data-i="' + i + '"]').value.trim()
      if (o) list.push({ original: o, target: t, note: '', exact: false })
    })
    closeSuggest()
    if (list.length !== terms.length) save(list)
  }

  // "Add to the glossary" from the Original pane's menu (main.js)
  if (window.mentegraf && window.mentegraf.onGlossaryAdd) window.mentegraf.onGlossaryAdd(function (word) { openForm({ original: word }) })

  return { show: show, render: render, load: load, openForm: openForm, suggest: suggest, terms: function () { return terms.slice() } }
})()
