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
    // The book is in the Translation's language: spelling, checks and export follow it (projects
    // made before this rule kept the Original's language in their settings).
    if (info.targetLang && window.exportSettings && exportSettings.language !== info.targetLang) {
      exportSettings.language = info.targetLang
      if (window.Spell) Spell.apply()
    }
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
      // once the Original is there, the spell check can leave out what is not yet translated
      Promise.resolve(Writer.openOriginal(originalPath(path), L('trOriginal') + ': ' + (node.data('label') || ''))).then(function () { Writer.spellRefresh() })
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

  // ───────── the editor: hidden ids, pairing, split and merge ─────────

  var TC = window.TranslationCore
  var TAIL = new RegExp('(?:[ \\t]' + (TC ? TC.ID_RE_SRC : '\\^[a-z0-9]{4,12}(?:-\\d+)?') + ')+[ \\t]*$')
  var ALL_IDS = new RegExp('\\^([a-z0-9]{4,12}(?:-\\d+)?)(?=[ \\t]|$)', 'gm')
  var pairRoot = null, pairVersion = 0

  function idSet(doc) {
    var set = new Set(), m, text = doc.toString()
    ALL_IDS.lastIndex = 0
    while ((m = ALL_IDS.exec(text))) set.add(m[1])
    return set
  }

  // Blocks of a document, cached per document.
  var cache = new WeakMap()
  function blocksOf(state) {
    var b = cache.get(state.doc)
    if (!b) { b = TC.blocks(state.doc.toString()); cache.set(state.doc, b) }
    return b
  }
  function blockAt(state, pos) {
    var bs = blocksOf(state)
    for (var i = 0; i < bs.length; i++) if (pos >= bs[i].from && pos <= bs[i].to) return { block: bs[i], index: i, list: bs }
    return null
  }
  // Plain paragraphs merge; paragraphs and headings split. Lists, quotes and footnote definitions
  // keep the editor's own Enter and Backspace (their Markdown would break).
  function mergeable(b) { return !!(b && b.ids.length && b.kind === 'text') }
  function splittable(b) { return !!(b && b.ids.length && (b.kind === 'text' || b.kind === 'heading')) }

  // Hidden ids (and atomic: the cursor jumps over them), and the paired paragraph highlighted.
  function decorations(view) {
    var hide = CM.Decoration.replace({}), pair = CM.Decoration.line({ class: 'tr-pair' })
    var ranges = [], hidden = [], doc = view.state.doc
    view.visibleRanges.forEach(function (r) {
      for (var pos = r.from; pos <= r.to;) {
        var line = doc.lineAt(pos), m = TAIL.exec(line.text)
        if (m) { ranges.push(hide.range(line.from + m.index, line.to)); hidden.push(hide.range(line.from + m.index, line.to)) }
        pos = line.to + 1
      }
    })
    if (pairRoot) {
      blocksOf(view.state).forEach(function (b) {
        if (!b.ids.some(function (id) { return TC.rootOf(id) === pairRoot })) return
        for (var p = b.from; p <= b.to;) { var l = doc.lineAt(p); ranges.push(pair.range(l.from)); p = l.to + 1 }
      })
    }
    return { all: CM.Decoration.set(ranges, true), hidden: CM.Decoration.set(hidden, true) }
  }

  var plugin = null
  function makePlugin() {
    plugin = CM.ViewPlugin.fromClass(function (view) {
      var self = this
      function compute(v) {
        var d = on ? decorations(v) : { all: CM.Decoration.none, hidden: CM.Decoration.none }
        self.decorations = d.all; self.hidden = d.hidden; self.v = pairVersion
      }
      compute(view)
      this.update = function (u) { if (u.docChanged || u.viewportChanged || self.v !== pairVersion) compute(u.view) }
    }, { decorations: function (p) { return p.decorations } })
    return plugin
  }

  function refreshPanes() {
    pairVersion++
    ;[Writer.viewFor(Writer.mainPath()), Writer.viewFor(originalPath(Writer.mainPath() || ''))].forEach(function (v) { if (v) v.dispatch({}) })
  }

  // Bring the block of `root` to the middle of a view (without moving its cursor).
  function reveal(view, root) {
    if (!view) return
    var b = blocksOf(view.state).filter(function (x) { return x.ids.some(function (id) { return TC.rootOf(id) === root }) })[0]
    if (b) view.dispatch({ effects: CM.EditorView.scrollIntoView(b.from, { y: 'center' }) })
  }

  function pairFromTranslation(state) {
    var at = blockAt(state, state.selection.main.head)
    var root = at && at.block.ids.length ? TC.rootOf(at.block.ids[0]) : null
    if (root === pairRoot) return
    pairRoot = root
    setTimeout(function () {
      refreshPanes()
      if (root) reveal(Writer.viewFor(originalPath(Writer.mainPath() || '')), root)
    }, 0)
  }

  function pairFromOriginal(view, pos) {
    var at = blockAt(view.state, pos)
    if (!at || !at.block.ids.length) return
    pairRoot = TC.rootOf(at.block.ids[0])
    refreshPanes()
    reveal(Writer.viewFor(Writer.mainPath()), pairRoot)
  }

  function isTranslation(view) { return on && !view.state.readOnly && Writer.viewFor(Writer.mainPath()) === view }

  function enter(view) {
    if (!isTranslation(view)) return false
    var sel = view.state.selection.main
    if (!sel.empty) return false
    var at = blockAt(view.state, sel.head)
    if (!at || !splittable(at.block)) return false
    var b = at.block, parts = TC.splitBlock(b.text, sel.head - b.from, idSet(view.state.doc))
    var insert = parts.first + '\n\n' + parts.second
    var cursor = b.from + parts.first.length + 2
    if (!TC.bodyOf(parts.first)) cursor = b.from               // split at the start: stay on the new empty one
    view.dispatch({ changes: { from: b.from, to: b.to, insert: insert }, selection: { anchor: cursor }, scrollIntoView: true, userEvent: 'translation.split' })
    return true
  }

  function join(view, forward) {
    if (!isTranslation(view)) return false
    var sel = view.state.selection.main
    if (!sel.empty) return false
    var at = blockAt(view.state, sel.head)
    if (!at || !mergeable(at.block)) return false
    var b = at.block
    var a = forward ? b : at.list[at.index - 1], c = forward ? at.list[at.index + 1] : b
    var edge = forward ? b.from + TC.bodyOf(b.text).length : b.from
    if (sel.head !== edge || !mergeable(a) || !mergeable(c)) return false
    var merged = TC.mergeBlocks(a.text, c.text), cursor = a.from + TC.bodyOf(a.text).length + (TC.bodyOf(a.text) && TC.bodyOf(c.text) ? 1 : 0)
    view.dispatch({ changes: { from: a.from, to: c.to, insert: merged }, selection: { anchor: cursor }, userEvent: 'translation.merge' })
    return true
  }

  // The cursor never stays inside or after the hidden ids at the end of a line: a click or End there
  // puts it at the end of the words, so that typing goes into the paragraph; moving on from the
  // end of the words goes to the next line.
  function fixPos(doc, pos, from) {
    var line = doc.lineAt(pos), m = TAIL.exec(line.text)
    if (!m) return pos
    var start = line.from + m.index
    if (pos <= start || pos > line.to) return pos
    if (from === start) return Math.min(line.to + 1, doc.length)
    return start
  }

  function clamp(tr) {
    if (!on || !tr.selection || tr.startState.readOnly) return tr
    var doc = tr.newDoc, from = tr.docChanged ? -1 : tr.startState.selection.main.head, changed = false
    var ranges = tr.selection.ranges.map(function (r) {
      var h = fixPos(doc, r.head, from), a = r.empty ? h : fixPos(doc, r.anchor, -1)
      if (h === r.head && a === r.anchor) return r
      changed = true
      return r.empty ? CM.EditorSelection.cursor(h) : CM.EditorSelection.range(a, h)
    })
    if (!changed) return tr
    return [tr, { selection: CM.EditorSelection.create(ranges, tr.selection.mainIndex), sequential: true }]
  }

  // Typing or deleting may never take an id away (the paragraph would lose its Original).
  function protect(tr) {
    if (!on || !tr.docChanged || tr.startState.readOnly) return tr
    if (!(tr.isUserEvent('input') || tr.isUserEvent('delete') || tr.isUserEvent('move'))) return tr
    var before = idSet(tr.startState.doc), after = idSet(tr.newDoc), lost = false
    before.forEach(function (id) { if (!after.has(id)) lost = true })
    if (!lost) return tr
    setTimeout(function () { Writer.flash(L('trIdKept')) }, 0)
    return []
  }

  function extension() {
    return [
      makePlugin(),
      CM.EditorView.atomicRanges.of(function (view) { var p = view.plugin(plugin); return p ? p.hidden : CM.Decoration.none }),
      CM.EditorState.transactionFilter.of(protect),
      CM.EditorState.transactionFilter.of(clamp),
      CM.keymap.of([
        { key: 'Enter', run: enter },
        { key: 'Backspace', run: function (v) { return join(v, false) } },
        { key: 'Delete', run: function (v) { return join(v, true) } }
      ]),
      CM.EditorView.updateListener.of(function (u) { if (u.selectionSet && isTranslation(u.view)) pairFromTranslation(u.state) }),
      CM.EditorView.domEventHandlers({ mousedown: function (e, view) {
        if (!on || !view.state.readOnly) return false
        var pos = view.posAtCoords({ x: e.clientX, y: e.clientY })
        if (pos != null) setTimeout(function () { pairFromOriginal(view, pos) }, 0)
        return false
      } })
    ]
  }

  // Paragraphs not yet translated (still their Original) are in the Original's language: the
  // spell check of the Translation leaves them alone.
  var untranslatedCache = new WeakMap()
  function untranslated(state, path) {
    if (!on || !path || /^original\//.test(path)) return null
    var orig = Writer.originalText(originalPath(path))
    if (orig == null) return null
    var hit = untranslatedCache.get(state.doc)
    if (hit && hit.orig === orig) return hit.ranges
    var ranges = TC.untranslatedRanges(state.doc.toString(), orig)
    untranslatedCache.set(state.doc, { orig: orig, ranges: ranges })
    return ranges
  }

  if (window.Writer && window.CM && TC) { Writer.addExtension(extension()); Writer.setSpellSkip(untranslated) }

  return { apply: apply, active: active, info: function () { return info }, originalPath: originalPath }
})()
