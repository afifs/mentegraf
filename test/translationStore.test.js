// Run: node test/translationStore.test.js
'use strict'
const assert = require('assert')
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const Store = require('../src/projectStore')
const TS = require('../src/translationStore')
const T = require('../src/translationCore')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n       ')); process.exitCode = 1 }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-tr-'))
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8')

// Every file under a folder with a hash of its content: nothing may change in the Original.
function snapshot(dir) {
  const out = {}
  ;(function walk(d) {
    fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else out[path.relative(dir, p)] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex') + ':' + fs.statSync(p).mtimeMs
    })
  })(dir)
  return out
}

// A small Original: a part with two chapters, one chapter left out of the book, a picture.
function original() {
  const dir = path.join(tmp(), 'Kitap')
  const node = (id, label, fragment) => ({ data: { id, label, type: 'chapter', fragment, description: '', notes: '', tags: [], status: 'done' } })
  const project = {
    version: '3.0', app: 'Mentegraf', lang: 'tr',
    config: { categories: [{ id: 'chapter', tr: 'Bölüm', en: 'Chapter', color: '#999' }, { id: 'person', tr: 'Kişi', en: 'Person', color: '#777' }], connectionTypes: [], nodeSizing: true, export: { csl: 'apa' } },
    elements: { nodes: [node('c1', 'Giriş', 'manuscript/giris.md'), node('c2', 'Sezgi', 'manuscript/sezgi.md'), node('c3', 'Taslak', 'manuscript/taslak.md'),
      { data: { id: 'p1', label: 'Simon', type: 'person', description: '', notes: '', tags: [] } }], edges: [] },
    manuscript: { title: 'Sezginin Gizli Mantığı', items: [
      { id: 'part-1', kind: 'part', title: 'Birinci Kısım', children: [
        { id: 'c1', kind: 'node', node: 'c1', include: true, children: [] },
        { id: 'c2', kind: 'node', node: 'c2', include: true, children: [] }] },
      { id: 'c3', kind: 'node', node: 'c3', include: false, children: [] }] }
  }
  Store.writeFragments(dir, [
    { path: 'manuscript/giris.md', text: '---\nmentegraf-node: c1\n---\n\n# Giriş\n\nİlk paragraf. ^keep01\n\nİkinci paragraf.\n' },
    { path: 'manuscript/sezgi.md', text: '# Sezgi\n\n![Resim](assets/x.png){#res:x}\n\nEhven olanı seçeriz.[^1]\n\n[^1]: Simon.\n' },
    { path: 'manuscript/taslak.md', text: '# Taslak\n\nYok.\n' }])
  Store.writeProject(dir, project)
  fs.writeFileSync(path.join(dir, 'assets', 'x.png'), 'png')
  return dir
}

test('fromProject: a translation project of the book, chapters in plan order, left-out chapters skipped', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  const r = TS.fromProject(orig, dir, { targetLang: 'en' })
  assert.strictEqual(r.chapters, 2)
  const p = Store.readProject(dir).project
  assert.strictEqual(p.kind, 'translation')
  assert.deepStrictEqual(p.translation, { originalLang: 'tr', targetLang: 'en', originalTitle: 'Sezginin Gizli Mantığı' })
  assert.strictEqual(p.lang, 'en')
  assert.strictEqual(p.manuscript.title, 'Sezginin Gizli Mantığı')
  assert.strictEqual(p.manuscript.items.length, 1)
  assert.strictEqual(p.manuscript.items[0].kind, 'part')
  assert.strictEqual(p.manuscript.items[0].title, 'Birinci Kısım')
  assert.deepStrictEqual(p.manuscript.items[0].children.map(c => c.node), ['c1', 'c2'])
  assert.deepStrictEqual(p.elements.nodes.map(n => n.data.id).sort(), ['c1', 'c2'])
  assert.strictEqual(p.elements.nodes.find(n => n.data.id === 'c1').data.fragment, 'manuscript/giris.md')
  assert.strictEqual(p.elements.nodes.find(n => n.data.id === 'c1').data.status, 'idea')
  assert.deepStrictEqual(p.config.export, { csl: 'apa', language: 'en' }, 'the book language is the Translation\'s')
  assert.ok(fs.existsSync(path.join(dir, 'assets', 'x.png')), 'pictures copied')
})

test('fromProject: every Original block has an id; the Translation starts as the same text', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const o = read(dir, 'original/manuscript/giris.md'), t = read(dir, 'manuscript/giris.md')
  assert.strictEqual(o, t)
  assert.ok(!o.includes('mentegraf-node'), 'metadata block removed')
  const bs = T.blocks(o)
  assert.ok(bs.every(b => b.ids.length === 1), o)
  assert.ok(o.includes('İlk paragraf. ^keep01'))
  const s = T.blocks(read(dir, 'original/manuscript/sezgi.md'))
  assert.deepStrictEqual(s.map(b => b.ids.length), [1, 0, 1, 1])
  const info = JSON.parse(read(dir, 'original/original.json'))
  assert.strictEqual(info.origin.kind, 'mentegraf')
  assert.strictEqual(path.resolve(dir, info.origin.path), path.resolve(orig))
  assert.deepStrictEqual(info.chapters.map(c => [c.key, c.file, c.part]), [['c1', 'manuscript/giris.md', 'Birinci Kısım'], ['c2', 'manuscript/sezgi.md', 'Birinci Kısım']])
})

test('fromProject: nothing in the Original changes', () => {
  const orig = original(), before = snapshot(orig)
  TS.fromProject(orig, path.join(tmp(), 'Book'), { targetLang: 'en' })
  assert.deepStrictEqual(snapshot(orig), before)
})

test('fromProject: refuses a target that is not empty, and a target inside the Original', () => {
  const orig = original(), dir = tmp()
  fs.writeFileSync(path.join(dir, 'x.txt'), 'x')
  assert.throws(() => TS.fromProject(orig, dir, { targetLang: 'en' }), e => e.code === 'not-empty')
  assert.throws(() => TS.fromProject(orig, path.join(orig, 'ceviri'), { targetLang: 'en' }), e => e.code === 'inside-original')
})

test('fromMarkdown: chapters at the chosen level, parts above, text before the first heading kept', () => {
  const src = path.join(tmp(), 'book.md')
  fs.writeFileSync(src, '---\ntitle: Ein Buch\n---\n\nVorwort.\n\n# Teil\n\n## Eins\n\nA.\n\n## Zwei\n\nB.\n')
  const dir = path.join(tmp(), 'Kitap')
  const r = TS.fromMarkdown(src, dir, { level: 2, originalLang: 'de', targetLang: 'tr', title: 'Ein Buch', preTitle: 'Ön metin' })
  assert.strictEqual(r.chapters, 3)
  const p = Store.readProject(dir).project
  assert.strictEqual(p.kind, 'translation')
  assert.deepStrictEqual(p.translation, { originalLang: 'de', targetLang: 'tr', originalTitle: 'Ein Buch' })
  const items = p.manuscript.items
  assert.strictEqual(items.length, 2)
  assert.strictEqual(items[1].kind, 'part')
  assert.strictEqual(items[1].title, 'Teil')
  const label = id => p.elements.nodes.find(n => n.data.id === id).data.label
  assert.deepStrictEqual([label(items[0].node)].concat(items[1].children.map(c => label(c.node))), ['Ön metin', 'Eins', 'Zwei'])
  const frag = p.elements.nodes.find(n => n.data.label === 'Eins').data.fragment
  assert.ok(/^manuscript\/eins-[a-z0-9]{4}\.md$/.test(frag), frag)
  assert.strictEqual(read(dir, 'original/' + frag), read(dir, frag))
  assert.ok(T.blocks(read(dir, frag)).every(b => b.ids.length === 1))
  const info = JSON.parse(read(dir, 'original/original.json'))
  assert.strictEqual(info.origin.kind, 'markdown')
  assert.strictEqual(p.config.export.language, 'tr')
  assert.strictEqual(info.origin.level, 2)
})

test('checks over the texts skip paragraphs not yet translated', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  const text = read(dir, rel).replace('İkinci paragraf.', 'Second paragraph.')
  fs.writeFileSync(path.join(dir, rel), text)
  const c = Store.mentionCounts(dir, ['İlk paragraf', 'Second paragraph']).counts
  assert.ok(!c['İlk paragraf'], 'untranslated text is not counted')
  assert.strictEqual(c['Second paragraph'][rel], 1)
  const all = Store.searchTexts(dir, 'İlk paragraf')
  const skip = Store.searchTexts(dir, 'İlk paragraf', { skipUntranslated: true })
  assert.ok(JSON.stringify(all).includes(rel), 'the text search still finds it')
  assert.ok(!JSON.stringify(skip).includes(rel), 'checks do not')
  const rep = Store.punctuationIssues(dir, {})
  assert.ok(Array.isArray(rep) || typeof rep === 'object')
})

test('ordinary projects: checks see every paragraph', () => {
  const orig = original()
  assert.ok(Store.mentionCounts(orig, ['İlk paragraf']).counts['İlk paragraf'])
})

test('progress per chapter: counts, places of untranslated and missing paragraphs, marks from the editor', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  const text = read(dir, rel).replace('İkinci paragraf.', 'Second paragraph.')
  fs.writeFileSync(path.join(dir, rel), text)
  const p = TS.progress(dir, {}).chapters
  assert.deepStrictEqual([p[rel].done, p[rel].total], [1, 2])
  assert.strictEqual(p[rel].untranslated.length, 1)
  const u = p[rel].untranslated[0], line = text.split('\n')[u.line - 1]
  assert.ok(line.slice(u.col, u.col + u.len).startsWith('İlk paragraf.'), line)
  const withMark = TS.progress(dir, { marks: { [rel]: { same: ['keep01'], omit: [] } } }).chapters[rel]
  assert.deepStrictEqual([withMark.done, withMark.untranslated.length], [2, 0])
  const gone = TS.progress(dir, { overrides: { [rel]: text.replace(/İlk paragraf\. \^keep01\n\n/, '') } }).chapters[rel]
  assert.deepStrictEqual(gone.missing.map(m => m.id), ['keep01'])
})

test('checks leave out paragraphs marked as is (saved marks)', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('İlk paragraf.', 'First paragraph.'))
  const nodeFile = path.join(dir, 'graph', 'nodes', 'c1.json')
  assert.ok(Store.mentionCounts(dir, ['First paragraph']).counts['First paragraph'])
  const n = JSON.parse(fs.readFileSync(nodeFile, 'utf8'))
  n.trMarks = { same: ['keep01'], omit: [] }
  fs.writeFileSync(nodeFile, JSON.stringify(n))
  assert.ok(!Store.mentionCounts(dir, ['First paragraph']).counts['First paragraph'])
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
