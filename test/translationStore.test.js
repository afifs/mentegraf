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
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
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

// ───────── part 3: re-importing the Original ─────────
test('reimport: changes come in, translations are never overwritten, the Original is only read', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  // the translator translated the second paragraph
  fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('İkinci paragraf.', 'Second paragraph.'))
  // the author revises the Original: both paragraphs changed a little, one new paragraph
  Store.writeFragments(orig, [{ path: rel, text: '# Giriş\n\nİlk paragraf, düzeltildi. ^keep01\n\nİkinci paragraf, düzeltildi.\n\nYepyeni bir düşünce burada.\n' }])
  const before = snapshot(orig)
  const r = TS.reimport(dir, {})
  assert.deepStrictEqual(snapshot(orig), before, 'nothing written to the Original')
  assert.deepStrictEqual([r.summary.changed, r.summary.added, r.summary.removed], [2, 1, 0])
  const t = read(dir, rel)
  assert.ok(t.includes('[İlk paragraf, düzeltildi.]{.orig} ^keep01'), t)
  assert.ok(t.includes('Second paragraph. ^'), 'the translation is untouched')
  assert.ok(/\[Yepyeni bir düşünce burada\.\]\{\.orig\} \^[a-z0-9]+/.test(t))
  const o = read(dir, 'original/' + rel)
  assert.ok(o.includes('İkinci paragraf, düzeltildi. ^') && T.blocks(o).every(b => b.ids.length === 1))
  const node = Store.readProject(dir).project.elements.nodes.find(n => n.data.id === 'c1').data
  assert.deepStrictEqual(Object.values(node.trMarks.stale), ['İkinci paragraf.'])
  assert.ok(fs.readdirSync(path.join(dir, '.mentegraf', 'backups')).length > 0, 'a backup was made')
})

test('reimport: a chapter added to the Original comes in, a chapter left out stays but out of the book', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const p = Store.readProject(orig).project
  p.manuscript.items[0].children = [p.manuscript.items[0].children[1]]          // Giriş left out
  p.manuscript.items.find(it => it.node === 'c3').include = true                    // Taslak now in
  Store.writeProject(orig, p)
  const r = TS.reimport(dir, {})
  assert.deepStrictEqual([r.summary.chaptersAdded, r.summary.chaptersRemoved], [1, 1])
  const q = Store.readProject(dir).project
  const items = []; (function walk(list) { list.forEach(it => { if (it.kind === 'node') items.push([it.node, it.include]); walk(it.children || []) }) })(q.manuscript.items)
  assert.deepStrictEqual(items.sort(), [['c1', false], ['c2', true], ['c3', true]])
  assert.ok(read(dir, 'manuscript/taslak.md').includes('[Yok.]{.orig}'))
  assert.ok(read(dir, 'original/manuscript/taslak.md').includes('Yok. ^'))
})

test('reimport: refuses when the Original cannot be found; another place can be given', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const moved = path.join(tmp(), 'Kitap-taşındı')
  fs.cpSync(orig, moved, { recursive: true })
  fs.rmSync(orig, { recursive: true, force: true })
  assert.throws(() => TS.reimport(dir, {}), e => e.code === 'no-original')
  const r = TS.reimport(dir, { originPath: moved })
  assert.deepStrictEqual(r.summary.changed, 0)
  assert.strictEqual(path.resolve(dir, JSON.parse(read(dir, 'original/original.json')).origin.path), path.resolve(moved))
})

test('reimport from Markdown: chapters matched by title', () => {
  const src = path.join(tmp(), 'book.md')
  fs.writeFileSync(src, '## Eins\n\nA.\n\n## Zwei\n\nB.\n')
  const dir = path.join(tmp(), 'Kitap')
  TS.fromMarkdown(src, dir, { level: 2, originalLang: 'de', targetLang: 'tr', title: 'Buch' })
  fs.writeFileSync(src, '## Zwei\n\nB, verbessert.\n\n## Drei\n\nC.\n')
  const r = TS.reimport(dir, {})
  assert.deepStrictEqual([r.summary.changed, r.summary.chaptersAdded, r.summary.chaptersRemoved], [1, 1, 1])
})

test('progress lists paragraphs changed in the Original and paragraphs gone from it', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('İkinci paragraf.', 'Second paragraph.'))
  Store.writeFragments(orig, [{ path: rel, text: '# Giriş\n\nİkinci paragraf, düzeltildi.\n' }])
  TS.reimport(dir, {})
  const c = TS.progress(dir, {}).chapters[rel]
  assert.strictEqual(c.stale.length, 1)
  assert.strictEqual(c.removed.length, 1)
})

test('reimport: a chapter left out and later put back in keeps its translation, its marks and its notes', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  fs.writeFileSync(path.join(dir, rel), '# Introduction ^' + T.blocks(read(dir, rel))[0].ids[0] + '\n\nFirst paragraph. ^keep01\n\n' + T.blocks(read(dir, rel))[2].text.replace('İkinci paragraf.', 'Second paragraph.') + '\n')
  const q = Store.readProject(dir).project
  const n = q.elements.nodes.find(x => x.data.id === 'c1')
  n.data.notes = 'my note'; n.data.trMarks = { same: ['keep01'] }
  Store.writeProject(dir, q)
  const translated = read(dir, rel)
  const p = Store.readProject(orig).project
  const giris = p.manuscript.items[0].children[0]
  giris.include = false; Store.writeProject(orig, p)
  TS.reimport(dir, {})
  giris.include = true; Store.writeProject(orig, p)
  const r = TS.reimport(dir, {})
  assert.strictEqual(read(dir, rel), translated, 'the translation is untouched')
  const after = Store.readProject(dir).project
  assert.strictEqual(after.elements.nodes.filter(x => x.data.id === 'c1').length, 1, 'one node')
  const d = after.elements.nodes.find(x => x.data.id === 'c1').data
  assert.deepStrictEqual([d.notes, d.trMarks.same], ['my note', ['keep01']])
  const items = []; (function walk(list) { list.forEach(it => { if (it.kind === 'node') items.push([it.node, it.include]); walk(it.children || []) }) })(after.manuscript.items)
  assert.deepStrictEqual(items.filter(x => x[0] === 'c1'), [['c1', true]])
  assert.strictEqual(r.summary.chaptersAdded, 1)
})

test('reimport: a chapter with no text at first that has one now gets it, on the same node', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  const p = Store.readProject(orig).project
  p.elements.nodes.find(x => x.data.id === 'c2').data.fragment = null
  Store.writeProject(orig, p)
  TS.fromProject(orig, dir, { targetLang: 'en' })
  p.elements.nodes.find(x => x.data.id === 'c2').data.fragment = 'manuscript/sezgi.md'
  Store.writeProject(orig, p)
  TS.reimport(dir, {})
  const after = Store.readProject(dir).project
  assert.strictEqual(after.elements.nodes.filter(x => x.data.id === 'c2').length, 1)
  assert.strictEqual(after.elements.nodes.find(x => x.data.id === 'c2').data.fragment, 'manuscript/sezgi.md')
  assert.ok(read(dir, 'manuscript/sezgi.md').includes('{.orig}'))
})

test('reimport from Markdown: a renamed chapter at the same place is the same chapter; the front matter whatever its title', () => {
  const src = path.join(tmp(), 'book.md')
  fs.writeFileSync(src, 'Vorwort.\n\n## Eins\n\nA.\n\n## Zwei\n\nB.\n')
  const dir = path.join(tmp(), 'Kitap')
  TS.fromMarkdown(src, dir, { level: 2, originalLang: 'de', targetLang: 'tr', title: 'Buch', preTitle: 'Ön metin' })
  const info = JSON.parse(read(dir, 'original/original.json'))
  const eins = info.chapters[1].file
  fs.writeFileSync(path.join(dir, eins), read(dir, eins).replace('A.', 'Bir.'))
  fs.writeFileSync(src, 'Vorwort.\n\n## Eins (revidiert)\n\nA.\n\n## Zwei\n\nB.\n')
  const r = TS.reimport(dir, { preTitle: 'Front matter' })
  assert.deepStrictEqual([r.summary.chaptersAdded, r.summary.chaptersRemoved], [0, 0])
  assert.ok(read(dir, eins).includes('Bir.'))
  const items = Store.readProject(dir).project.manuscript.items
  assert.ok(items.every(it => it.include !== false) && items.length === 3)
})

test('reimport: when writing fails half way, the next re-import still finds the changes', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('İkinci paragraf.', 'Second paragraph.'))
  Store.writeFragments(orig, [{ path: rel, text: '# Giriş\n\nİlk paragraf. ^keep01\n\nİkinci paragraf, düzeltildi.\n' }])
  const keep = Store.writeProject
  Store.writeProject = () => { throw new Error('disk full') }
  try { assert.throws(() => TS.reimport(dir, {}), /disk full/) } finally { Store.writeProject = keep }
  const r = TS.reimport(dir, {})
  assert.strictEqual(r.summary.changed, 1)
  const node = Store.readProject(dir).project.elements.nodes.find(n => n.data.id === 'c1').data
  assert.deepStrictEqual(Object.values(node.trMarks.stale), ['İkinci paragraf.'])
})

test('reimport: the old copy of the Original is backed up before it is replaced', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  Store.writeFragments(orig, [{ path: rel, text: '# Giriş\n\nİlk paragraf. ^keep01\n\nİkinci paragraf, düzeltildi.\n' }])
  TS.reimport(dir, {})
  const names = fs.readdirSync(path.join(dir, '.mentegraf', 'backups', 'text'))
  assert.ok(names.some(n => n.startsWith('original__manuscript__giris--')), names.join(','))
})

test('reimport: ids an older project left on ::: lines and rules are dropped, not reported as removed', () => {
  const src = path.join(tmp(), 'book.md')
  fs.writeFileSync(src, '## Eins\n\n::: {.note}\n\nA.\n\n:::\n\n* * *\n')
  const dir = path.join(tmp(), 'Kitap')
  TS.fromMarkdown(src, dir, { level: 2, originalLang: 'de', targetLang: 'tr', title: 'Buch' })
  const rel = JSON.parse(read(dir, 'original/original.json')).chapters[0].file
  const legacy = t => t.replace('::: {.note}', '::: {.note} ^aaaa01').replace(/^:::$/m, '::: ^cccc03').replace('* * *', '* * * ^dddd04')
  fs.writeFileSync(path.join(dir, 'original', rel), legacy(read(dir, 'original/' + rel)))
  fs.writeFileSync(path.join(dir, rel), legacy(read(dir, rel)))
  const r = TS.reimport(dir, {})
  assert.strictEqual(r.summary.removed, 0)
  assert.ok(!/\^(aaaa01|cccc03|dddd04)/.test(read(dir, rel)), read(dir, rel))
  assert.strictEqual(TS.progress(dir, {}).chapters[rel].removed.length, 0)
})

test('reimport, an older project: a heading with the first paragraph right under it', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  Store.writeFragments(orig, [{ path: 'manuscript/giris.md', text: '# Giriş\nİlk paragraf.\n\nİkinci paragraf.\n' }])
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  // as older versions wrote it: one id, at the end of the paragraph under the heading
  fs.writeFileSync(path.join(dir, 'original', rel), '# Giriş\nİlk paragraf. ^aaaa01\n\nİkinci paragraf. ^bbbb02\n')
  fs.writeFileSync(path.join(dir, rel), '# Introduction\nFirst paragraph. ^aaaa01\n\nİkinci paragraf. ^bbbb02\n')
  Store.writeFragments(orig, [{ path: rel, text: '# Giriş\nİlk paragraf, düzeltildi.\n\nİkinci paragraf.\n' }])
  const r = TS.reimport(dir, {})
  assert.deepStrictEqual([r.summary.changed, r.summary.added, r.summary.stale], [1, 0, 1])
  const t = read(dir, rel)
  assert.ok(/^# Introduction \^[a-z0-9]+\nFirst paragraph\. \^aaaa01\n/.test(t), t)
  assert.strictEqual((t.match(/Giriş/g) || []).length, 0, 'no second heading')
  assert.deepStrictEqual(TS.progress(dir, {}).chapters[rel].stale.map(s => s.id), ['aaaa01'])
})

test('reimport, an older project: a heading with a picture right under it is not added a second time', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/sezgi.md'
  const old = '# Sezgi\n![Resim](assets/x.png){#res:x} ^g7y5sj\n\nEhven olanı seçeriz.[^1] ^aaaa01\n\n[^1]: Simon. ^bbbb02\n'
  fs.writeFileSync(path.join(dir, 'original', rel), old)
  fs.writeFileSync(path.join(dir, rel), old)
  Store.writeFragments(orig, [{ path: rel, text: '# Sezgi\n![Resim](assets/x.png){#res:x}\n\nEhven olanı seçeriz.[^1]\n\n[^1]: Simon.\n' }])
  const r = TS.reimport(dir, {})
  assert.deepStrictEqual([r.summary.added, r.summary.changed, r.summary.removed], [0, 0, 0])
  assert.ok(/^# Sezgi \^[a-z0-9]+\n!\[Resim\]\(assets\/x\.png\)\{#res:x\}\n/.test(read(dir, rel)), read(dir, rel))
})

test('glossary: an absent file is empty; writing sorts, drops duplicates, keeps a backup of the old file', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  assert.deepStrictEqual(TS.readGlossary(dir), { version: 1, terms: [] })
  TS.writeGlossary(dir, [{ original: 'Sezgi', target: 'intuition' }, { original: 'ehven', target: 'satisficing', exact: 1 }, { original: 'EHVEN', target: 'x' }])
  const g = TS.readGlossary(dir)
  assert.deepStrictEqual(g.terms.map(t => [t.original, t.target, t.exact]), [['ehven', 'satisficing', true], ['Sezgi', 'intuition', false]])
  assert.ok(g.terms.every(t => /^g[a-z0-9]+$/.test(t.id) && t.note === ''))
  TS.writeGlossary(dir, g.terms.slice(1))
  assert.ok(fs.readdirSync(path.join(dir, '.mentegraf', 'backups', 'text')).some(n => n.startsWith('translation__glossary')))
  fs.writeFileSync(path.join(dir, 'translation', 'glossary.json'), '{ broken')
  assert.deepStrictEqual(TS.readGlossary(dir).terms, [])
})

test('glossary suggestions: concept and term nodes of the Original, "(İng. …)" pairs, nothing already there, the Original only read', () => {
  const orig = original()
  const p = Store.readProject(orig).project
  p.elements.nodes.push({ data: { id: 'k1', label: 'Bedensel işaret', type: 'concept', description: '', notes: '', tags: [] } })
  p.elements.nodes.push({ data: { id: 'k2', label: 'Ehven', type: 'term', description: '', notes: '', tags: [] } })
  Store.writeProject(orig, p)
  Store.writeFragments(orig, [{ path: 'manuscript/sezgi.md', text: '# Sezgi\n\nBuna bedensel işaret (İng. *somatic marker*) denir; buna yokluksal (İng. _absential_) da.\n' }])
  const dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  TS.writeGlossary(dir, [{ original: 'ehven', target: 'satisficing' }])
  const before = snapshot(orig)
  const s = TS.glossarySuggestions(dir).items
  assert.deepStrictEqual(snapshot(orig), before)
  assert.deepStrictEqual(s.map(x => [x.original, x.target, x.source]), [['bedensel işaret', 'somatic marker', 'text'], ['yokluksal', 'absential', 'text']])
  assert.ok(s[0].context.includes('Buna bedensel işaret'))
})

test('progress: number, footnote, citation and glossary hits of translated paragraphs', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  Store.writeFragments(orig, [{ path: 'manuscript/giris.md', text: '# Giriş\n\n1847 yılında ehven olanı seçtik.\n' }])
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const rel = 'manuscript/giris.md'
  fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('1847 yılında ehven olanı seçtik.', 'In 1848 we chose the good enough.'))
  TS.writeGlossary(dir, [{ original: 'ehven', target: 'satisficing' }])
  const c = TS.progress(dir, {}).chapters[rel]
  assert.deepStrictEqual(c.numbers.map(h => [h.line, h.missing, h.extra]), [[3, ['1847'], ['1848']]])
  assert.deepStrictEqual(c.glossary.map(h => h.missing), [['ehven → satisficing']])
  assert.deepStrictEqual([c.footnotes, c.citations], [[], []])
  assert.deepStrictEqual(TS.progress(dir, { glossary: [] }).chapters[rel].glossary, [])
  // the checks of a chapter that did not change are not made again
  const keep = T.checks
  let calls = 0
  T.checks = function () { calls++; return keep.apply(this, arguments) }
  try {
    TS.progress(dir, {}); const first = calls
    TS.progress(dir, {})
    assert.strictEqual(calls, first, 'nothing changed: no checks again')
    TS.progress(dir, { overrides: { [rel]: read(dir, rel).replace('1848', '1849') } })
    assert.strictEqual(calls, first + 1, 'one chapter changed: its checks only')
  } finally { T.checks = keep }
})

test('translationSearch: chapters in order, unsaved text, hidden untranslated, the glossary line', () => {
  const orig = original(), dir = path.join(tmp(), 'Book')
  Store.writeFragments(orig, [{ path: 'manuscript/giris.md', text: '# Giriş\n\nEhven olan ilk.\n\nEhven olan ikinci.\n' }])
  TS.fromProject(orig, dir, { targetLang: 'en' })
  TS.writeGlossary(dir, [{ original: 'ehven', target: 'satisficing' }])
  const rel = 'manuscript/giris.md'
  const unsaved = read(dir, rel).replace('Ehven olan ilk.', 'The first satisficing one.')
  const r = TS.translationSearch(dir, 'ehven', { overrides: { [rel]: unsaved } })
  assert.deepStrictEqual(r.results.map(x => [x.path, x.title, x.state, x.trans]), [[rel, 'Giriş', 'done', ['The first satisficing one.']]])
  assert.strictEqual(r.results[0].line, 3)
  assert.deepStrictEqual([r.total, r.hidden, r.truncated], [1, 2, false])
  assert.deepStrictEqual(r.glossary, [{ original: 'ehven', target: 'satisficing' }])
  const all = TS.translationSearch(dir, 'ehven', { overrides: { [rel]: unsaved }, onlyTranslated: false })
  assert.deepStrictEqual(all.results.map(x => [x.path, x.state]), [[rel, 'done'], [rel, 'untranslated'], ['manuscript/sezgi.md', 'untranslated']])
  const t = TS.translationSearch(dir, 'satisficing', { side: 'trans', overrides: { [rel]: unsaved } })
  assert.deepStrictEqual([t.results.length, t.glossary], [1, [{ original: 'ehven', target: 'satisficing' }]])
  assert.deepStrictEqual(TS.translationSearch(dir, 'e', {}).results, [])
  // the kept groups follow the text: without the unsaved text the paragraph is untranslated again
  assert.deepStrictEqual([TS.translationSearch(dir, 'ehven', {}).results.length, TS.translationSearch(dir, 'ehven', {}).hidden], [0, 3])
  // and the marks: "as is" shows it again, with its label
  const asIs = TS.translationSearch(dir, 'ehven', { marks: { [rel]: { same: [T.blocks(read(dir, rel))[1].ids[0]] } } })
  assert.deepStrictEqual(asIs.results.map(x => x.state), ['same'])
})

test('TDK word list: better suggestions; vowel drop in the checks; nothing without it', () => {
  const orig = original()
  Store.writeFragments(orig, [{ path: 'manuscript/sezgi.md', text: "# Sezgi\n\nKazlarda damgalanmayı (İng. *imprinting*) gördü; Deacon'ın yokluksal (İng. *absential*) yapıları.\n" },
    { path: 'manuscript/giris.md', text: '# Giriş\n\nZihni karışık.\n' }])
  const dir = path.join(tmp(), 'Book')
  TS.fromProject(orig, dir, { targetLang: 'en' })
  const before = TS.glossarySuggestions(dir).items.filter(x => x.source === 'text').map(x => x.original)
  assert.deepStrictEqual(before, ['Kazlarda damgalanmayı', "Deacon'ın yokluksal"], 'without the list: the guess as before')
  TS.setTurkishWords(['damgalanma', 'kaz', 'zihin', 'karışık'])
  try {
    assert.deepStrictEqual(TS.glossarySuggestions(dir).items.filter(x => x.source === 'text').map(x => x.original), ['damgalanma', 'yokluksal'])
    const rel = 'manuscript/giris.md'
    fs.writeFileSync(path.join(dir, rel), read(dir, rel).replace('Zihni karışık.', 'Confused.'))
    TS.writeGlossary(dir, [{ original: 'zihin', target: 'mind' }])
    assert.deepStrictEqual(TS.progress(dir, {}).chapters[rel].glossary.map(h => h.missing), [['zihin → mind']])
  } finally { TS.setTurkishWords(null) }
  assert.deepStrictEqual(TS.progress(dir, {}).chapters['manuscript/giris.md'].glossary, [], 'without the list: zihni is not zihin')
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
