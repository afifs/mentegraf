// Run: node test/translation.test.js
// The editor rules of a translation project (src/translation.js), driven through a real
// CodeMirror state; the view and the rest of the app are stand-ins.
'use strict'
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { EditorState, EditorSelection } = require('@codemirror/state')
const TC = require('../src/translationCore')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

// Load translation.js in a sandbox and collect the extension it gives the writer.
let ext = null, flashed = '', view = null, spellSkip = null
// one chapter node, as cy gives it
const chapter = { _d: { fragment: 'manuscript/a.md' }, data(k, v) { if (v === undefined) return this._d[k]; this._d[k] = v }, removeData(k) { delete this._d[k] } }
const chapters = [chapter]
const originals = { 'original/manuscript/a.md': 'Bir paragraf. ^abc123\n\nİkinci. ^def456\n' }
const facet = { of: x => x }
const ctx = {
  console, setTimeout: f => f(), clearTimeout() {}, WeakMap, Set, Map, L: k => k, TranslationCore: TC,
  CM: {
    EditorState: { transactionFilter: { of: f => ({ txFilter: f }) }, readOnly: EditorState.readOnly },
    EditorView: { atomicRanges: facet, updateListener: facet, domEventHandlers: x => x, scrollIntoView: () => null },
    EditorSelection,
    keymap: facet, ViewPlugin: { fromClass: () => ({}) }, Decoration: { none: null }
  },
  document: { getElementById: () => ({ classList: { add() {} }, textContent: '', querySelector: () => true }), body: { classList: { toggle() {} } }, addEventListener() {} },
  Writer: { addExtension: e => { ext = e }, setSpellSkip: f => { spellSkip = f }, originalText: p => originals[p] || null, spellRefresh() {}, onOpen() {}, viewFor: () => view, mainPath: () => 'manuscript/a.md', flash: t => { flashed = t }, closeOriginal() {}, dirtyFragments: () => [] },
  Binder: { isOpen: () => true, get: () => ({ items: [] }) },
  cy: { getElementById: () => ({ length: 0 }), nodes: () => ({ forEach: f => chapters.forEach(f) }) },
  snapshot() {}, setDirty() {}
}
ctx.window = ctx
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/translation.js'), 'utf8') + ';this.Translation = Translation', ctx)
ctx.Translation.apply('translation', {})
const filters = ext.filter(x => x && x.txFilter).map(x => x.txFilter)
const keys = ext.find(x => Array.isArray(x) && x[0] && x[0].key)
const key = k => keys.find(x => x.key === k).run

function editor(doc, pos) {
  let state = EditorState.create({ doc, selection: { anchor: pos } })
  view = {
    get state() { return state },
    dispatch(spec) {
      let tr = state.update(spec)
      for (const f of filters) {
        const r = f(tr)
        if (Array.isArray(r) && !r.length) return
        if (Array.isArray(r)) tr = state.update(...r)
      }
      state = tr.state
    }
  }
  return view
}
const select = (v, pos, event) => v.dispatch({ selection: EditorSelection.cursor(pos), userEvent: event || 'select.pointer' })
const type = (v, text) => { const h = v.state.selection.main.head; v.dispatch({ changes: { from: h, insert: text }, selection: { anchor: h + text.length }, userEvent: 'input.type' }) }

test('a click at the end of a paragraph puts the cursor before its hidden id', () => {
  const v = editor('First para ^abc123\n\nNext ^def456', 0)
  select(v, 18)
  assert.strictEqual(v.state.selection.main.head, 10)
})

test('typing after End goes into the words, the id stays at the end', () => {
  const v = editor('First para ^abc123', 0)
  select(v, 18, 'select')
  type(v, ' more')
  assert.strictEqual(v.state.doc.toString(), 'First para more ^abc123')
  assert.deepStrictEqual(TC.blocks(v.state.doc.toString())[0].ids, ['abc123'])
})

test('moving right from the end of a paragraph goes on to the next line', () => {
  const v = editor('One ^abc123\n\nTwo ^def456', 0)
  select(v, 3)
  v.dispatch({ selection: EditorSelection.cursor(11), userEvent: 'select' })
  assert.strictEqual(v.state.selection.main.head, 12)
})

test('Backspace at the start of a paragraph does not pull it into the heading above', () => {
  const v = editor('# Başlık ^hhhh11\n\nGövde ^bbbb22', 18)
  assert.strictEqual(key('Backspace')(v), false)
  assert.strictEqual(v.state.doc.toString(), '# Başlık ^hhhh11\n\nGövde ^bbbb22')
})

test('Backspace does not merge a paragraph into a footnote definition', () => {
  const v = editor('[^1]: Not ^ffff11\n\nMetin ^bbbb22', 19)
  assert.strictEqual(key('Backspace')(v), false)
})

test('Enter in a footnote definition does not split it into a paragraph', () => {
  const v = editor('[^1]: Bir not. İki. ^ffff11', 14)
  assert.strictEqual(key('Enter')(v), false)
})

test('paragraphs still split and merge', () => {
  let v = editor('Bir. İki. ^abc123', 5)
  assert.strictEqual(key('Enter')(v), true)
  assert.strictEqual(v.state.doc.toString(), 'Bir. ^abc123\n\nİki. ^abc123-2')
  v = editor('A ^aaaa11\n\nB ^bbbb22', 11)
  assert.strictEqual(key('Backspace')(v), true)
  assert.strictEqual(v.state.doc.toString(), 'A B ^aaaa11 ^bbbb22')
})

test('deleting an id is refused with a message', () => {
  const v = editor('A ^aaaa11\n\nB ^bbbb22', 0)
  flashed = ''
  v.dispatch({ changes: { from: 0, to: 9 }, userEvent: 'delete.selection' })
  assert.strictEqual(v.state.doc.toString(), 'A ^aaaa11\n\nB ^bbbb22')
  assert.strictEqual(flashed, 'trIdKept')
})

test('the spell check leaves out paragraphs not yet translated, and only in the Translation', () => {
  const doc = 'Bir paragraf. ^abc123\n\nSecond. ^def456\n'
  const state = EditorState.create({ doc })
  const r = spellSkip(state, 'manuscript/a.md')
  assert.deepStrictEqual(r.map(x => doc.slice(x.from, x.to)), ['Bir paragraf. ^abc123'])
  assert.strictEqual(spellSkip(state, 'original/manuscript/a.md'), null)
  assert.strictEqual(spellSkip(state, 'manuscript/b.md'), null)
})

test('a translation project is written in the Translation\'s language, whatever its settings say', () => {
  ctx.exportSettings = { language: 'tr', csl: 'apa' }
  ctx.Translation.apply('translation', { originalLang: 'tr', targetLang: 'en' })
  assert.strictEqual(ctx.exportSettings.language, 'en')
  assert.strictEqual(ctx.exportSettings.csl, 'apa')
  ctx.Translation.apply('translation', {})
})

// ───────── part 2: as is, omit, bring back ─────────
const ORIG = 'Bir. ^aaaa01\n\nİki. ^bbbb02\n\nÜç. ^cccc03\n'
function chapterWith(doc, pos) { chapter._d = { fragment: 'manuscript/a.md' }; originals['original/manuscript/a.md'] = ORIG; return editor(doc, pos) }

test('spelling leaves out untranslated headings too', () => {
  chapterWith('# Başlık ^hhhh01\n\nOne. ^aaaa01\n', 0)
  originals['original/manuscript/a.md'] = '# Başlık ^hhhh01\n\nBir. ^aaaa01\n'
  const doc = '# Başlık ^hhhh01\n\nOne. ^aaaa01\n'
  const r = spellSkip(EditorState.create({ doc }), 'manuscript/a.md')
  assert.deepStrictEqual(r.map(x => doc.slice(x.from, x.to)), ['# Başlık ^hhhh01'])
})

test('as is: the paragraph at the cursor is marked, and unmarked when pressed again', () => {
  chapterWith('Bir. ^aaaa01\n\nTwo. ^bbbb02\n', 0)
  ctx.Translation.toggleSame()
  assert.strictEqual(JSON.stringify(chapter.data('trMarks')), JSON.stringify({ same: ['aaaa01'], omit: [] }))
  ctx.Translation.toggleSame()
  assert.strictEqual(chapter.data('trMarks'), undefined)
})

test('omit: the paragraph and its split-off parts leave the Translation; the omission is recorded', () => {
  const v = chapterWith('One. ^aaaa01\n\nTwo. ^bbbb02\n\nMore. ^bbbb02-2\n\nThree. ^cccc03\n', 16)
  ctx.Translation.omit()
  assert.strictEqual(v.state.doc.toString(), 'One. ^aaaa01\n\nThree. ^cccc03\n')
  assert.strictEqual(JSON.stringify(chapter.data('trMarks')), JSON.stringify({ same: [], omit: ['bbbb02'] }))
})

test('omit: a merged paragraph is not omitted', () => {
  const v = chapterWith('One and two. ^aaaa01 ^bbbb02\n', 2)
  flashed = ''
  ctx.Translation.omit()
  assert.strictEqual(v.state.doc.toString(), 'One and two. ^aaaa01 ^bbbb02\n')
  assert.strictEqual(flashed, 'trOmitMerged')
})

test('bring back: the paragraph clicked in the Original returns after the one before it', () => {
  const v = chapterWith('One. ^aaaa01\n\nThree. ^cccc03\n', 0)
  const handlers = ext.find(x => x && x.mousedown)
  const origView = { state: EditorState.create({ doc: ORIG, extensions: [EditorState.readOnly.of(true)] }), posAtCoords: () => ORIG.indexOf('İki'), dispatch() {} }
  handlers.mousedown({ clientX: 0, clientY: 0 }, origView)
  ctx.Translation.restore()
  assert.strictEqual(v.state.doc.toString(), 'One. ^aaaa01\n\nİki. ^bbbb02\n\nThree. ^cccc03\n')
})

// ───────── part 3: changed Original ─────────
test('updated: the record of a changed Original goes; other marks stay', () => {
  chapterWith('One. ^aaaa01\n\nTwo. ^bbbb02\n', 0)
  chapter._d.trMarks = { same: [], omit: [], stale: { aaaa01: 'Eski bir.', bbbb02: 'Eski iki.' } }
  ctx.Translation.toggleSame()
  assert.strictEqual(JSON.stringify(chapter.data('trMarks').stale), JSON.stringify({ aaaa01: 'Eski bir.', bbbb02: 'Eski iki.' }), 'as is keeps the records')
  ctx.Translation.updated()
  assert.strictEqual(JSON.stringify(chapter.data('trMarks').stale), JSON.stringify({ bbbb02: 'Eski iki.' }))
  flashed = ''
  ctx.Translation.updated()
  assert.strictEqual(flashed, 'trNotStale')
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
