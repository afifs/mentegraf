// translation.js — the translation mode of Mentegraf (a project whose manifest says
// "kind": "translation"; built by translationStore.js).
//
// In such a project the map and everything that belongs to it are hidden: the book plan is on
// the left, the Original (read only, original/<path>) in the middle, the Translation on the right.
// Every block of both texts ends with a hidden id (^abc123, translationCore.js); the paragraph
// under the cursor in the Translation is paired with its Original paragraph.
// Ordinary projects never see any of this: apply('') removes it all.
/* global L, cy, Binder, Writer, TranslationCore, snapshot, setDirty */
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
    if (window.GlossaryPanel) GlossaryPanel.show(on)
    if (!on && window.Concordance) Concordance.hide()
    if (!on) { if (window.Writer) Writer.closeOriginal(); return }
    // The book is in the Translation's language: spelling, checks and export follow it (projects
    // made before this rule kept the Original's language in their settings).
    if (info.targetLang && window.exportSettings && exportSettings.language !== info.targetLang) {
      exportSettings.language = info.targetLang
      if (window.Spell) Spell.apply()
    }
    if (window.Binder && !Binder.isOpen()) Binder.toggle()
    openFirst()
    progressAll = {}
    scheduleProgress()
  }

  function bind() {
    bound = true
    addButtons()
    // a right click in either pane: the main process's menu gets the word to look up (the
    // selection, or the word under the pointer) and the pane it is in
    document.addEventListener('contextmenu', function (e) {
      if (!on || !window.mentegraf || !window.mentegraf.lookupContext) return
      var ed = e.target && e.target.closest ? e.target.closest('.cm-editor') : null
      var view = ed ? CM.EditorView.findFromDOM(ed) : null
      if (!view) return
      var st = view.state, sel = st.selection.main, word = ''
      if (!sel.empty) word = st.sliceDoc(sel.from, sel.to)
      else {
        var pos = view.posAtCoords({ x: e.clientX, y: e.clientY }), r = pos != null ? st.wordAt(pos) : null
        if (r) word = st.sliceDoc(r.from, r.to)
      }
      word = TC.stripIds(TC.plain(word)).replace(/\s+/g, ' ').trim().slice(0, 100)
      window.mentegraf.lookupContext({ word: word, side: st.readOnly ? 'orig' : 'trans' })
    }, true)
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
    stateDecorations(view, ranges)
    if (pairRoot) {
      blocksOf(view.state).forEach(function (b) {
        if (!b.ids.some(function (id) { return TC.rootOf(id) === pairRoot })) return
        for (var p = b.from; p <= b.to;) { var l = doc.lineAt(p); ranges.push(pair.range(l.from)); p = l.to + 1 }
      })
    }
    return { all: CM.Decoration.set(ranges, true), hidden: CM.Decoration.set(hidden, true) }
  }

  // ───────── paragraph states: translated, as is, omitted, untranslated, missing (part 2) ─────────
  // "As is" and "omitted" are marks on the chapter node: trMarks { same: [root], omit: [root] }.
  // An omitted mark holds only while the paragraph is absent (translationCore.progress), so undoing
  // the omission in the editor, or bringing the paragraph back, ends it by itself.

  function chapterNode(path) {
    var n = null
    if (window.cy && path) cy.nodes().forEach(function (x) { if (!n && x.data('fragment') === path) n = x })
    return n
  }
  // stale: { root: the Original's words before a re-import } (part 3, translationStore.reimport)
  function marksOf(path) {
    var n = chapterNode(path), m = (n && n.data('trMarks')) || {}
    return { same: (m.same || []).slice(), omit: (m.omit || []).slice(), stale: Object.assign({}, m.stale || {}) }
  }
  function setMarks(path, m) {
    var n = chapterNode(path)
    if (!n) return
    var stale = m.stale || {}, out = { same: m.same, omit: m.omit }
    if (Object.keys(stale).length) out.stale = stale
    if (!m.same.length && !m.omit.length && !out.stale) n.removeData('trMarks')
    else n.data('trMarks', out)
    if (typeof snapshot === 'function') snapshot()
    if (typeof setDirty === 'function') setDirty(true)
    marksChanged()
  }
  function marksChanged() { refreshPanes(); if (Writer.spellRefresh) Writer.spellRefresh(); scheduleProgress() }

  // The state of the open chapter, computed in the editor (cached per text and marks).
  var stateCache = new WeakMap()
  function stateOf(path, transState) {
    if (!path) return null
    var orig = Writer.originalText(originalPath(path))
    if (orig == null) return null
    var marks = marksOf(path), key = orig.length + '|' + JSON.stringify(marks)
    var hit = stateCache.get(transState.doc)
    if (hit && hit.key === key && hit.orig === orig) return hit.value
    var value = TC.progress(transState.doc.toString(), orig, marks)
    stateCache.set(transState.doc, { key: key, orig: orig, value: value })
    return value
  }
  function mainState() { var v = Writer.viewFor(Writer.mainPath()); return v ? v.state : null }

  // Line marks: untranslated (grey) and "as is" (green) in the Translation; omitted (faded,
  // struck through) in the Original.
  function stateDecorations(view, ranges) {
    var path = Writer.mainPath(), ms = mainState()
    if (!path || !ms) return
    var st = stateOf(path, ms)
    if (!st) return
    var doc = view.state.doc
    function lines(from, to, cls, title) {
      var d = CM.Decoration.line(title ? { class: cls, attributes: { title: title } } : { class: cls })
      for (var p = from; p <= to;) { var l = doc.lineAt(p); ranges.push(d.range(l.from)); p = l.to + 1 }
    }
    if (isTranslation(view)) {
      st.untranslated.forEach(function (u) { lines(u.from, u.to, 'tr-untrans') })
      // the Original changed after the paragraph was translated: the old words in the tip
      var was = marksOf(path).stale
      st.stale.forEach(function (u) { lines(u.from, u.to, 'tr-stale', L('trStaleTip').replace('%s', was[u.id] || '')) })
      st.removed.forEach(function (u) { lines(u.from, u.to, 'tr-removed', L('trRemovedTip')) })
      var same = new Set(st.same)
      blocksOf(view.state).forEach(function (b) { if (b.ids.some(function (id) { return same.has(TC.rootOf(id)) })) lines(b.from, b.to, 'tr-same') })
    } else if (view.state.readOnly) {
      var omitted = new Set(st.omitted)
      var stale = new Set(st.stale.map(function (u) { return u.id })), old = marksOf(path).stale
      blocksOf(view.state).forEach(function (b) {
        if (!b.ids.length) return
        var r = TC.rootOf(b.ids[0])
        if (omitted.has(r)) lines(b.from, b.to, 'tr-omit')
        if (stale.has(r)) lines(b.from, b.to, 'tr-stale', L('trStaleTip').replace('%s', old[r] || ''))
      })
    }
  }

  function rootAtCursor(view) {
    var at = blockAt(view.state, view.state.selection.main.head)
    if (!at || !at.block.ids.length) return null
    var roots = []
    at.block.ids.forEach(function (id) { var r = TC.rootOf(id); if (roots.indexOf(r) < 0) roots.push(r) })
    return roots
  }

  // As is: the paragraph at the cursor is right as it stands (a name, a formula, a quotation kept
  // in its own language). Again: no longer.
  function toggleSame() {
    var path = Writer.mainPath(), view = Writer.viewFor(path)
    if (!on || !view) return
    var roots = rootAtCursor(view)
    if (!roots) { Writer.flash(L('trNoParagraph')); return }
    var m = marksOf(path), was = m.same.indexOf(roots[0]) >= 0
    roots.forEach(function (r) { m.same = m.same.filter(function (x) { return x !== r }); if (!was) m.same.push(r) })
    setMarks(path, m)
    Writer.flash(L(was ? 'trSameOff' : 'trSameOn'))
  }

  // Updated: the translation of the paragraph at the cursor now follows its changed Original.
  function updated() {
    var path = Writer.mainPath(), view = Writer.viewFor(path)
    if (!on || !view) return
    var roots = rootAtCursor(view)
    if (!roots) { Writer.flash(L('trNoParagraph')); return }
    var m = marksOf(path), had = false
    roots.forEach(function (r) { if (r in m.stale) { delete m.stale[r]; had = true } })
    if (!had) { Writer.flash(L('trNotStale')); return }
    setMarks(path, m)
    Writer.flash(L('trUpdated'))
  }

  // Omit in translation: the paragraph at the cursor (with every part split off it) leaves the
  // Translation, and the omission is recorded. Ctrl+Z brings it back.
  function omit() {
    var path = Writer.mainPath(), view = Writer.viewFor(path)
    if (!on || !view) return
    var roots = rootAtCursor(view)
    if (!roots) { Writer.flash(L('trNoParagraph')); return }
    if (roots.length > 1) { Writer.flash(L('trOmitMerged')); return }
    var text = view.state.doc.toString(), next = TC.omitBlocks(text, roots[0])
    if (next === text) return
    var at = Math.min(view.state.selection.main.head, next.length)
    var m = marksOf(path)
    if (m.omit.indexOf(roots[0]) < 0) m.omit.push(roots[0])
    view.dispatch({ changes: { from: 0, to: text.length, insert: next }, selection: { anchor: at }, userEvent: 'translation.omit' })
    setMarks(path, m)
    Writer.flash(L('trOmitted'))
  }

  // Bring back: the paragraph chosen in the Original (click it), if the Translation does not have
  // it, comes back as a copy of the Original, after the paragraph before it.
  function restore() {
    var path = Writer.mainPath(), view = Writer.viewFor(path)
    if (!on || !view) return
    var orig = Writer.originalText(originalPath(path)), root = pairRoot
    if (orig == null || !root) { Writer.flash(L('trRestoreNone')); return }
    if (blocksOf(view.state).some(function (b) { return b.ids.some(function (id) { return TC.rootOf(id) === root }) })) { Writer.flash(L('trRestoreThere')); return }
    var text = view.state.doc.toString(), next = TC.restoreBlock(text, orig, root)
    if (next === text) return
    view.dispatch({ changes: { from: 0, to: text.length, insert: next }, userEvent: 'translation.restore' })
    marksChanged()
    reveal(view, root)
    Writer.flash(L('trRestored'))
  }

  // The commands on the Translation pane's toolbar (hidden outside translation projects, style.css).
  function addButtons() {
    var bar = $('wToolbar')
    if (!bar || bar.querySelector('.tr-cmd')) return
    var anchor = bar.querySelector('.wgrow')
    ;[['same', '≡', 'trSameTip', toggleSame], ['omit', '⊘', 'trOmitTip', omit], ['restore', '↶', 'trRestoreTip', restore], ['updated', '⟳', 'trUpdatedTip', updated]].forEach(function (c) {
      var b = document.createElement('button')
      b.className = 'tr-cmd'
      b.dataset.tr = c[0]
      b.textContent = c[1]
      b.title = L(c[2])
      b.addEventListener('mousedown', function (e) { e.preventDefault() })
      b.addEventListener('click', function () { c[3]() })
      bar.insertBefore(b, anchor)
    })
  }

  // ───────── progress of every chapter (the main process reads them all) ─────────
  var progressAll = {}, progressTimer = null
  function scheduleProgress() { clearTimeout(progressTimer); progressTimer = setTimeout(loadProgress, 400) }
  async function loadProgress() {
    if (!on || !window.mentegraf || !window.mentegraf.translationProgress) return
    var overrides = {}, marks = {}
    Writer.dirtyFragments().forEach(function (f) { overrides[f.path] = f.text })
    if (window.cy) cy.nodes().forEach(function (n) { var p = n.data('fragment'); if (p) marks[p] = marksOf(p) })
    var r = await window.mentegraf.translationProgress({ overrides: overrides, marks: marks })
    progressAll = (r && r.chapters) || {}
    if (window.Binder && Binder.render) Binder.render()
    // only the translation items of the work queue: the other checks keep their own schedule
    if (window.Audit && Audit.refreshTrans) Audit.refreshTrans()
  }
  // the TDK word list arrived (main.js): the checks again, with it
  if (window.mentegraf && window.mentegraf.onTranslationWordsLoaded) window.mentegraf.onTranslationWordsLoaded(function () { if (on) scheduleProgress() })

  // What the main process needs to search the book as it stands: the unsaved texts and the marks.
  function searchContext() {
    var overrides = {}, marks = {}
    Writer.dirtyFragments().forEach(function (f) { overrides[f.path] = f.text })
    if (window.cy) cy.nodes().forEach(function (n) { var p = n.data('fragment'); if (p) marks[p] = marksOf(p) })
    return { overrides: overrides, marks: marks }
  }
  // Open a chapter's Translation at a line, its Original paired at `root` (concordance.js).
  async function openAt(path, line, root) {
    if (!on || !window.cy) return false
    var n = cy.nodes().filter(function (x) { return x.data('fragment') === path })[0]
    if (!n) return false
    if (typeof selNode === 'function') selNode(n)
    await Writer.openForNode(n, { focus: true })
    if (line) Writer.reveal(line, 0, 0)
    if (root) { pairRoot = root; refreshPanes(); reveal(Writer.viewFor(originalPath(path)), root) }
    return true
  }
  // Show the Original paragraph of `root` (a missing one, from the work queue), ready to bring back.
  function showOriginal(root) {
    if (!on || !root) return
    pairRoot = root
    refreshPanes()
    reveal(Writer.viewFor(originalPath(Writer.mainPath() || '')), root)
  }

  function percent(done, total) { return total ? Math.floor(done * 100 / total) + '%' : '' }
  function percentFor(path) { var p = progressAll[path]; return p ? percent(p.done, p.total) : '' }
  function totalLabel() {
    var d = 0, t = 0
    Object.keys(progressAll).forEach(function (k) { d += progressAll[k].done; t += progressAll[k].total })
    return percent(d, t)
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
      CM.EditorView.updateListener.of(function (u) {
        if (u.selectionSet && isTranslation(u.view)) pairFromTranslation(u.state)
        if (u.docChanged && isTranslation(u.view)) scheduleProgress()
      }),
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
    var mk = JSON.stringify(marksOf(path))
    if (hit && hit.orig === orig && hit.marks === mk) return hit.ranges
    // not yet translated (headings too), and kept "as is" (in the Original's language on purpose):
    // the same blocks the work-queue checks leave out (translationCore.maskUntranslated)
    var same = new Set(marksOf(path).same)
    var ranges = TC.untranslatedRanges(state.doc.toString(), orig)
    blocksOf(state).forEach(function (b) { if (b.ids.some(function (id) { return same.has(TC.rootOf(id)) })) ranges.push({ from: b.from, to: b.to }) })
    untranslatedCache.set(state.doc, { orig: orig, marks: mk, ranges: ranges })
    return ranges
  }

  if (window.Writer && window.CM && TC) { Writer.addExtension(extension()); Writer.setSpellSkip(untranslated) }

  return { apply: apply, active: active, info: function () { return info }, originalPath: originalPath,
    toggleSame: toggleSame, omit: omit, restore: restore, updated: updated, marksOf: marksOf, marksChanged: marksChanged, showOriginal: showOriginal,
    percentFor: percentFor, totalLabel: totalLabel, progress: function () { return progressAll }, refreshProgress: scheduleProgress,
    searchContext: searchContext, openAt: openAt }
})()
