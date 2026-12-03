// translation.js — the translation mode of Mentegraf (a project whose manifest says
// "kind": "translation"; built by translationStore.js).
//
// In such a project the map and everything that belongs to it are hidden: the book plan is on
// the left, the Original (read only, original/<path>) in the middle, the Translation on the right.
// Every block of both texts ends with a hidden id (^abc123, translationCore.js); the paragraph
// under the cursor in the Translation is paired with its Original paragraph.
// Ordinary projects never see any of this: apply('') removes it all.
/* global L, cy, Binder, Writer, TranslationCore */
var Translation = (function () {
  'use strict'

  var on = false, info = null, bound = false

  function $(id) { return document.getElementById(id) }
  function active() { return on }
  function originalPath(path) { return 'original/' + path }

  function apply(kind, translation) {
    on = kind === 'translation'
    info = on ? (translation || {}) : null
    document.body.classList.toggle('translation', on)
    if (!bound) bind()
    if (!on) { if (window.Writer) Writer.closeOriginal(); return }
    if (window.Binder && !Binder.isOpen()) Binder.toggle()
    openFirst()
  }

  function bind() {
    bound = true
    Writer.onOpen(function (node, path) {
      if (!on) return
      var main = $('main')
      main.classList.add('writer-full')
      $('wTitle').textContent = L('trTranslation') + ': ' + (node.data('label') || '')
      Writer.openOriginal(originalPath(path), L('trOriginal') + ': ' + (node.data('label') || ''))
    })
  }

  // The first chapter of the plan that has a text.
  function openFirst() {
    if (!window.cy || !window.Binder) return
    var first = null
    ;(function walk(items) {
      (items || []).forEach(function (it) {
        if (first) return
        if (it.kind === 'node') { var n = cy.getElementById(it.node); if (n.length && n.data('fragment')) { first = n; return } }
        walk(it.children)
      })
    })((Binder.get() || {}).items)
    if (first) Writer.openForNode(first, { focus: false })
  }

  return { apply: apply, active: active, info: function () { return info }, originalPath: originalPath }
})()
