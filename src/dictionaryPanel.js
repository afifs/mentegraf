// dictionaryPanel.js — two small windows of the "Look up in" menu of a translation project
// (main.js, lookup.js): the author's list of dictionaries (which appear, their addresses), and
// TDK's meanings of a word, read by the main process and shown here without a browser.
/* global L */
var DictionaryPanel = (function () {
  'use strict'

  var items = [], defaults = [], built = false

  function $(id) { return document.getElementById(id) }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function api() { return window.mentegraf || {} }
  function goodUrl(u) { return u === 'tdk:app' || (/^https?:\/\/[^\s]+$/i.test(u) && u.indexOf('{q}') >= 0) }

  function build() {
    if (built) return
    built = true
    var ed = document.createElement('div')
    ed.className = 'modal-overlay'
    ed.id = 'dictEditModal'
    ed.innerHTML =
      '<div class="modal dictm" style="width:720px">' +
      '<h2>' + esc(L('dictTitle')) + '</h2>' +
      '<div class="gnote">' + esc(L('dictHelp')) + '</div>' +
      '<div id="dictRows" class="dictrows"></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button class="bt bg" id="dictAdd">' + esc(L('dictAdd')) + '</button><button class="bt bg" id="dictReset">' + esc(L('dictReset')) + '</button></div>' +
      '<div style="display:flex;gap:8px;margin-top:16px"><button class="bt bp" id="dictSave">' + esc(L('glSave')) + '</button><button class="bt bg" id="dictCancel">' + esc(L('cancel')) + '</button></div>' +
      '</div>'
    document.body.appendChild(ed)
    $('dictAdd').addEventListener('click', function () { read(); items.push({ id: 'd' + Date.now().toString(36), label: '', lang: 'en', url: 'https://', on: true }); render() })
    $('dictReset').addEventListener('click', function () { items = defaults.map(function (d) { return Object.assign({}, d) }); render() })
    $('dictSave').addEventListener('click', save)
    $('dictCancel').addEventListener('click', close)
    ed.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() })

    var tw = document.createElement('div')
    tw.className = 'modal-overlay'
    tw.id = 'tdkModal'
    tw.innerHTML =
      '<div class="modal tdkm" style="width:560px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><h2 id="tdkWord"></h2><button class="bt bg" id="tdkClose" aria-label="close">✕</button></div>' +
      '<div id="tdkBody" class="tdkbody"></div>' +
      '<div style="margin-top:12px"><a href="#" id="tdkPage">' + esc(L('tdkOpenPage')) + '</a></div>' +
      '</div>'
    document.body.appendChild(tw)
    $('tdkClose').addEventListener('click', function () { $('tdkModal').style.display = 'none' })
    tw.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('tdkModal').style.display = 'none' })
    tw.addEventListener('click', function (e) { if (e.target === tw) tw.style.display = 'none' })
  }

  // ───────── the list ─────────

  async function open() {
    if (!api().dictionariesGet) return
    build()
    var r = await api().dictionariesGet()
    items = (r && r.items) || []
    defaults = (r && r.defaults) || []
    render()
    $('dictEditModal').style.display = 'flex'
    $('dictCancel').focus()                  // so that Escape closes it
  }
  function close() { var m = $('dictEditModal'); if (m) m.style.display = 'none' }

  var LANG_KEYS = { '*': 'dictLangAny', tr: 'dictLangTr', en: 'dictLangEn', de: 'dictLangDe', es: 'dictLangEs', fr: 'dictLangFr' }
  function render() {
    $('dictRows').innerHTML = items.map(function (d, i) {
      var langs = Object.keys(LANG_KEYS).map(function (k) { return '<option value="' + k + '"' + (d.lang === k ? ' selected' : '') + '>' + esc(L(LANG_KEYS[k])) + '</option>' }).join('')
      return '<div class="dictrow' + (goodUrl(d.url) ? '' : ' dictbad') + '" data-i="' + i + '">' +
        '<input type="checkbox" class="don"' + (d.on !== false ? ' checked' : '') + ' title="' + esc(L('dictOn')) + '">' +
        '<input type="text" class="dlabel" value="' + esc(d.label) + '" placeholder="' + esc(L('dictName')) + '">' +
        '<select class="dlang">' + langs + '</select>' +
        '<input type="text" class="durl" value="' + esc(d.url) + '" spellcheck="false" placeholder="https://…{q}"' + (d.url === 'tdk:app' ? ' readonly title="' + esc(L('dictInApp')) + '"' : '') + '>' +
        '<button class="bt bg ddel" title="' + esc(L('glDelete')) + '">✕</button></div>'
    }).join('')
    document.querySelectorAll('#dictRows .ddel').forEach(function (b) {
      b.addEventListener('click', function () { read(); items.splice(+b.parentNode.getAttribute('data-i'), 1); render() })
    })
    document.querySelectorAll('#dictRows .durl').forEach(function (inp) {
      inp.addEventListener('input', function () { inp.parentNode.classList.toggle('dictbad', !goodUrl(inp.value.trim())) })
    })
  }
  // the rows as they stand in the window
  function read() {
    document.querySelectorAll('#dictRows .dictrow').forEach(function (row) {
      var d = items[+row.getAttribute('data-i')]
      if (!d) return
      d.on = row.querySelector('.don').checked
      d.label = row.querySelector('.dlabel').value.trim()
      d.lang = row.querySelector('.dlang').value
      d.url = row.querySelector('.durl').value.trim()
    })
  }
  async function save() {
    read()
    // an address that may not be opened is not saved: the row stays red
    if (items.some(function (d) { return !goodUrl(d.url) })) { render(); return }
    var r = await api().dictionariesSet(items.map(function (d) { return { id: d.id, label: d.label, lang: d.lang, url: d.url, on: d.on !== false } }))
    if (r && r.error && window.showMsg) showMsg(r.error)
    close()
  }

  // ───────── TDK ─────────

  var pageUrl = ''
  function showTdk(o) {
    if (!o) return
    build()
    $('tdkWord').textContent = o.word || ''
    pageUrl = o.page || ''
    var body = $('tdkBody')
    if (o.loading) body.innerHTML = '<div class="gempty">' + esc(L('tdkLoading')) + '</div>'
    else if (o.error) body.innerHTML = '<div class="tdkerr">' + esc(L(o.error === 'timeout' ? 'tdkTimeout' : 'tdkError')) + '</div>'
    else if (!o.entries || !o.entries.length) body.innerHTML = '<div class="gempty">' + esc(L('tdkNone')) + '</div>'
    else {
      body.innerHTML = o.entries.map(function (e) {
        return (o.entries.length > 1 ? '<div class="tdkhead">' + esc(e.word) + '</div>' : '') + '<ol class="tdklist">' + e.meanings.map(function (m) {
          return '<li>' + (m.kinds.length ? '<span class="tdkkind">' + esc(m.kinds.join(', ')) + '</span> ' : '') + esc(m.text) +
            m.examples.map(function (x) { return '<div class="tdkex">' + esc(x) + '</div>' }).join('') + '</li>'
        }).join('') + '</ol>'
      }).join('')
    }
    $('tdkModal').style.display = 'flex'
    $('tdkClose').focus()                    // so that Escape closes it
  }

  if (api().onDictionariesEdit) api().onDictionariesEdit(open)
  if (api().onTdkShow) api().onTdkShow(showTdk)
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'tdkPage') { e.preventDefault(); if (pageUrl && api().openExternal) api().openExternal(pageUrl) }
  })

  return { open: open, showTdk: showTdk }
})()
