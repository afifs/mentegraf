// Run: node test/projectStore.test.js
'use strict'
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const Store = require('../src/projectStore')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-test-'))
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8')

function sample() {
  return {
    version: '2.1', app: 'Mentegraf', lang: 'tr',
    config: {
      categories: [{ id: 'book', tr: 'Kitap', en: 'Book', color: '#c5a05e' }, { id: 'person', tr: 'Kişi', en: 'Person', color: '#7b8cc4' }],
      connectionTypes: [{ id: '', tr: 'Genel', en: 'General' }, { id: 'influences', tr: 'Etkiliyor', en: 'Influences' }],
      nodeSizing: false
    },
    elements: {
      nodes: [
        { data: { id: 'n-book', label: 'Cybernetics', type: 'book', color: '#c5a05e', description: 'd', notes: '', tags: ['x'], zoteroKey: 'ABC123', x: 10, y: 20 }, position: { x: 10.04, y: 20 } },
        { data: { id: 'n1', label: 'Wiener', type: 'person', color: '#7b8cc4', description: '', notes: '', tags: [], x: 0, y: 0 }, position: { x: 0, y: 0 } }
      ],
      edges: [{ data: { id: 'e1', source: 'n1', target: 'n-book', weight: 4, edgeType: 'influences', note: 'wrote it' } }]
    }
  }
}

console.log('projectStore')

test('write creates the folder layout', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  for (const rel of ['project.mentegraf', 'graph/edges.json', 'graph/layout.json', 'graph/nodes/n-book.json', 'graph/nodes/n1.json']) {
    assert.ok(fs.existsSync(path.join(dir, rel)), rel + ' missing')
  }
  for (const d of ['manuscript', 'notes', '.mentegraf/backups']) assert.ok(fs.statSync(path.join(dir, d)).isDirectory(), d)
  const m = JSON.parse(read(dir, 'project.mentegraf'))
  assert.strictEqual(m.format, '3.0')
  assert.strictEqual(m.nodeTypes.length, 2)
  assert.strictEqual(m.settings.nodeSizing, false)
  const node = JSON.parse(read(dir, 'graph/nodes/n-book.json'))
  assert.strictEqual(node.zoteroKey, 'ABC123')
  assert.ok(!('x' in node) && !('color' in node), 'position/colour must not be in node files')
})

test('round trip keeps data, positions and types', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  const { project, warnings } = Store.readProject(dir)
  assert.deepStrictEqual(warnings, [])
  const book = project.elements.nodes.find(n => n.data.id === 'n-book')
  assert.strictEqual(book.data.zoteroKey, 'ABC123')
  assert.strictEqual(book.data.color, '#c5a05e')
  assert.deepStrictEqual(book.position, { x: 10, y: 20 })
  assert.strictEqual(project.elements.edges[0].data.note, 'wrote it')
  assert.strictEqual(project.config.nodeSizing, false)
  assert.strictEqual(project.lang, 'tr')
})

test('saving unchanged project writes nothing', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  const again = Store.writeProject(dir, Store.readProject(dir).project)
  assert.deepStrictEqual(again, { written: 0, deleted: 0 })
})

test('moving a node only rewrites layout.json', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  const p = Store.readProject(dir).project
  p.elements.nodes[0].position = { x: 999, y: 999 }
  const r = Store.writeProject(dir, p)
  assert.deepStrictEqual(r, { written: 1, deleted: 0 })
  assert.strictEqual(JSON.parse(read(dir, 'graph/layout.json'))[p.elements.nodes[0].data.id].x, 999)
})

test('deleted node removes its file; backup is made', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  const p = Store.readProject(dir).project
  p.elements.nodes = p.elements.nodes.filter(n => n.data.id !== 'n1')
  p.elements.edges = []
  const r = Store.writeProject(dir, p)
  assert.strictEqual(r.deleted, 1)
  assert.ok(!fs.existsSync(path.join(dir, 'graph/nodes/n1.json')))
  const backups = fs.readdirSync(path.join(dir, '.mentegraf/backups'))
  assert.strictEqual(backups.length, 1)
  const b = JSON.parse(read(dir, '.mentegraf/backups/' + backups[0]))
  assert.strictEqual(b.elements.nodes.length, 2, 'backup holds the state before the save')
})

test('sync conflict copies are reported, not loaded, not deleted', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  const conflict = 'n1 (SFConflict afif 2026-10-23-17-00-00).json'
  fs.writeFileSync(path.join(dir, 'graph/nodes', conflict), JSON.stringify({ id: 'n1', label: 'Wiener (other machine)' }))
  const { project, warnings } = Store.readProject(dir)
  assert.strictEqual(project.elements.nodes.find(n => n.data.id === 'n1').data.label, 'Wiener')
  assert.ok(warnings.some(w => w.kind === 'conflict' && w.file.includes('SFConflict')))
  Store.writeProject(dir, project)
  assert.ok(fs.existsSync(path.join(dir, 'graph/nodes', conflict)), 'conflict copy must be kept')
})

test('unreadable node file is reported and skipped', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  fs.writeFileSync(path.join(dir, 'graph/nodes/n1.json'), '{ broken')
  const { project, warnings } = Store.readProject(dir)
  assert.ok(warnings.some(w => w.kind === 'unreadable'))
  assert.ok(warnings.some(w => w.kind === 'dangling'), 'edge to the lost node is reported')
  assert.strictEqual(project.elements.nodes.length, 1)
})

test('old single-file project converts to a folder next to it, original untouched', () => {
  const root = tmp()
  const file = path.join(root, 'Kitabim.mentegraf')
  const original = JSON.stringify(Object.assign(sample(), { version: '2.0' }))
  fs.writeFileSync(file, original)
  assert.strictEqual(Store.classify(file), 'legacy')
  const dir = Store.convertLegacy(file)
  assert.strictEqual(path.basename(dir), 'Kitabim')
  assert.strictEqual(fs.readFileSync(file, 'utf8'), original)
  assert.strictEqual(Store.classify(path.join(dir, 'project.mentegraf')), 'folder')
  assert.strictEqual(Store.readProject(dir).project.elements.nodes.length, 2)
  assert.strictEqual(path.basename(Store.convertLegacy(file)), 'Kitabim (2)', 'never overwrites an existing folder')
})

test('refuses newer formats and non-projects', () => {
  const dir = path.join(tmp(), 'Future')
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir, 'project.mentegraf'), JSON.stringify({ format: '4.0' }))
  assert.throws(() => Store.readProject(dir), e => e.code === 'too-new')
  const junk = path.join(tmp(), 'x.json')
  fs.writeFileSync(junk, '{"hello":1}')
  assert.throws(() => Store.classify(junk), e => e.code === 'not-a-project')
})

test('a read-only project file stops the save before a backup is made, with a clear message', () => {
  const dir = path.join(tmp(), 'Book'); const p = sample(); Store.writeProject(dir, p)
  const manifest = path.join(dir, 'project.mentegraf'), bdir = path.join(dir, '.mentegraf', 'backups')
  const backups = () => fs.readdirSync(bdir).filter(n => /^backup-/.test(n)).length
  const before = backups()
  fs.chmodSync(manifest, 0o444)
  try {
    p.config.nodeSizing = !p.config.nodeSizing                          // something to write
    assert.throws(() => Store.writeProject(dir, p), e => e.code === 'EPERM' && /read-only/.test(e.message) && /salt okunur/.test(e.message))
    assert.strictEqual(backups(), before, 'no backup for a save that cannot happen')
  } finally { fs.chmodSync(manifest, 0o644) }
  Store.writeProject(dir, p)                                            // writable again: saves
  assert.strictEqual(JSON.parse(fs.readFileSync(manifest, 'utf8')).settings.nodeSizing, p.config.nodeSizing)
})

test('Save As target must be new or empty', () => {
  const root = tmp()
  assert.strictEqual(Store.checkNewProjectDir(path.join(root, 'New')), null)
  fs.writeFileSync(path.join(root, 'file'), 'x')
  assert.strictEqual(Store.checkNewProjectDir(root), 'not-empty')
  assert.strictEqual(Store.checkNewProjectDir(path.join(root, 'file')), 'not-a-folder')
})

test('odd ids give safe file names', () => {
  assert.strictEqual(Store.safeName('n-abc'), 'n-abc')
  assert.strictEqual(Store.safeName('a/b:c'), 'a%2fb%3ac')
  assert.strictEqual(Store.safeName('con'), '_con')
})

test('export settings are kept in the manifest', () => {
  const dir = path.join(tmp(), 'Book'), p = sample()
  p.config.export = { citationStyle: 'styles/apa.csl', wordTemplate: 'default', language: 'tr' }
  Store.writeProject(dir, p)
  assert.deepStrictEqual(JSON.parse(read(dir, 'project.mentegraf')).export, p.config.export)
  assert.deepStrictEqual(Store.readProject(dir).project.config.export, p.config.export)
  const old = path.join(tmp(), 'Old'); Store.writeProject(old, sample())
  assert.deepStrictEqual(Store.readProject(old).project.config.export, {})
})

console.log('manuscript')

test('book structure is saved in graph/manuscript.json and read back', () => {
  const dir = path.join(tmp(), 'Book'), p = sample()
  p.manuscript = { title: 'Bilişimsel Düşünme', items: [
    { id: 'part-a', kind: 'part', title: 'Temeller', children: [
      { id: 'n-book', kind: 'node', node: 'n-book', include: true, children: [{ id: 'n1', kind: 'node', node: 'n1', include: false, children: [] }] }] }] }
  Store.writeProject(dir, p)
  const back = Store.readProject(dir).project.manuscript
  assert.deepStrictEqual(back, p.manuscript)
  assert.deepStrictEqual(JSON.parse(read(dir, 'graph/manuscript.json')), p.manuscript)
})

test('book structure: missing nodes, duplicates, nested parts and too-deep items are dropped', () => {
  const m = Store.normalizeManuscript({ items: [
    { kind: 'node', node: 'a', children: [{ kind: 'part', title: 'nested part' }, { kind: 'node', node: 'b', children: [{ kind: 'node', node: 'c', children: [{ kind: 'node', node: 'd' }] }] }] },
    { kind: 'node', node: 'a' }, { kind: 'node', node: 'gone' }, 'junk' ] }, { a: true, b: true, c: true, d: true })
  assert.deepStrictEqual(m, { title: '', items: [{ id: 'a', kind: 'node', node: 'a', include: true, children: [
    { id: 'b', kind: 'node', node: 'b', include: true, children: [{ id: 'c', kind: 'node', node: 'c', include: true, children: [] }] }] }] })
  assert.deepStrictEqual(Store.normalizeManuscript(null), { title: '', items: [] })
})

test('older projects without a book structure open with an empty one', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  fs.unlinkSync(path.join(dir, 'graph/manuscript.json'))
  assert.deepStrictEqual(Store.readProject(dir).project.manuscript, { title: '', items: [] })
})

console.log('classification')

test('category tree is saved in graph/categories.json; nodes keep their categories', () => {
  const dir = path.join(tmp(), 'Book'), p = sample()
  p.classification = { categories: [{ id: 'c1', name: 'Sibernetik', parent: null }, { id: 'c2', name: 'Geri besleme', parent: 'c1' }, { id: 'c3', name: 'Homeostaz', parent: 'c2' }] }
  p.elements.nodes[0].data.cats = ['c2', 'gone']
  Store.writeProject(dir, p)
  const back = Store.readProject(dir).project
  assert.deepStrictEqual(back.classification, p.classification)
  assert.deepStrictEqual(JSON.parse(read(dir, 'graph/categories.json')), p.classification)
  assert.deepStrictEqual(back.elements.nodes.find(n => n.data.id === p.elements.nodes[0].data.id).data.cats, ['c2'])
})

test('category tree: unknown parents and cycles go to the top level; duplicates dropped', () => {
  const c = Store.normalizeClassification({ categories: [
    { id: 'a', name: 'A', parent: 'b' }, { id: 'b', name: 'B', parent: 'a' }, { id: 'c', name: 'C', parent: 'nope' },
    { id: 'd', name: 'D', parent: 'c' }, { id: 'd', name: 'dup' }, { name: 'no id' }, null] })
  assert.deepStrictEqual(c.categories.map(x => [x.id, x.parent]), [['a', null], ['b', 'a'], ['c', null], ['d', 'c']])
  assert.deepStrictEqual(Store.normalizeClassification(undefined), { categories: [] })
})

test('older projects open with no categories; a node without categories has no cats field', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  fs.unlinkSync(path.join(dir, 'graph/categories.json'))
  const back = Store.readProject(dir).project
  assert.deepStrictEqual(back.classification, { categories: [] })
  assert.ok(back.elements.nodes.every(n => !('cats' in n.data)))
})

console.log('search')

test('search is case- and accent-tolerant and treats ı/i/I/İ alike', () => {
  assert.strictEqual(Store.foldText('İSTANBUL Işık Düşünme ÇAĞ'), 'istanbul isik dusunme cag')
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  Store.writeFragments(dir, [
    { path: 'manuscript/a.md', text: '---\nmentegraf-node: x\n---\n\n# Bilişimsel Düşünme\n\nDüşünmek ve düşünme. İnsan düşünür.' },
    { path: 'notes/b.md', text: 'Hiç düşünme yok burada? Var: DÜŞÜNME.' },
    { path: 'notes/c.md', text: 'Başka bir şey.' }])
  const r = Store.searchTexts(dir, 'dusunme')
  assert.deepStrictEqual(r.files.map(f => [f.path, f.count]), [['manuscript/a.md', 3], ['notes/b.md', 2]])
  assert.strictEqual(r.total, 5)
  const h = r.files[0].hits[0]
  assert.deepStrictEqual([h.line, h.col, h.len, h.match], [5, 13, 7, 'Düşünme'])
  assert.strictEqual(Store.searchTexts(dir, 'insan').files[0].hits[0].match, 'İnsan')
})

test('search: the metadata block is skipped; unsaved texts and "only" are honoured; short queries do nothing', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  Store.writeFragments(dir, [{ path: 'manuscript/a.md', text: '---\nmentegraf-node: wiener\n---\n\nWiener burada.' }, { path: 'notes/b.md', text: 'Wiener orada.' }])
  assert.deepStrictEqual(Store.searchTexts(dir, 'wiener').files.map(f => f.hits[0].line), [5, 1])
  const r = Store.searchTexts(dir, 'wiener', { overrides: { 'notes/b.md': 'Artık yok.', 'notes/new.md': 'Yeni Wiener notu.' } })
  assert.deepStrictEqual(r.files.map(f => f.path), ['manuscript/a.md', 'notes/new.md'])
  assert.deepStrictEqual(Store.searchTexts(dir, 'wiener', { only: ['notes/b.md'] }).files.map(f => f.path), ['notes/b.md'])
  assert.strictEqual(Store.searchTexts(dir, 'w').total, 0)
  assert.strictEqual(Store.searchTexts(null, 'wiener', { overrides: { 'notes/x.md': 'wiener' } }).total, 1)
})

test('search: long lines are cut around the match; many hits are capped but counted', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  Store.writeFragments(dir, [{ path: 'notes/long.md', text: 'x'.repeat(200) + ' hedef ' + 'y'.repeat(200) + '\n' + 'hedef '.repeat(400) }])
  const r = Store.searchTexts(dir, 'hedef', { limit: 50 })
  const h = r.files[0].hits[0]
  assert.ok(h.before.startsWith('…') && h.after.endsWith('…') && h.before.length <= 51 && h.match === 'hedef')
  assert.strictEqual(r.total, 401); assert.strictEqual(r.files[0].hits.length, 50); assert.ok(r.truncated)
})

test('word counts of texts on disk', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  Store.writeFragments(dir, [{ path: 'manuscript/a.md', text: '---\nmentegraf-node: x\n---\n\n# Giriş\n\nÇağdaş düşünce, 1948\'de.' }])
  assert.deepStrictEqual(Store.fragmentStats(dir, ['manuscript/a.md', 'notes/missing.md', '../x.md']), { 'manuscript/a.md': 4 })
})

console.log('text fragments')

test('slugs handle Turkish letters', () => {
  assert.strictEqual(Store.slugify('Bilişimsel Düşünme: Giriş'), 'bilisimsel-dusunme-giris')
  assert.strictEqual(Store.slugify('ÇĞİÖŞÜ çğıöşü'), 'cgiosu-cgiosu')
  assert.strictEqual(Store.slugify('???'), 'metin')
})

test('new text paths: chapters in manuscript/, others in notes/, never reused', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  assert.strictEqual(Store.newFragmentPath(dir, 'Giriş', 'chapter', 'n-abcd1234', []), 'manuscript/giris-1234.md')
  const p1 = Store.newFragmentPath(dir, 'Wiener', 'person', 'n1', [])
  assert.strictEqual(p1, 'notes/wiener-n1.md')
  assert.strictEqual(Store.newFragmentPath(dir, 'Wiener', 'person', 'n1', [p1]), 'notes/wiener-n1-2.md')
  Store.writeFragments(dir, [{ path: p1, text: 'x' }])
  assert.strictEqual(Store.newFragmentPath(dir, 'Wiener', 'person', 'n1', []), 'notes/wiener-n1-2.md', 'existing file counts as taken')
})

test('mention counts: folded, at word start, front matter skipped, open texts win', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  Store.writeFragments(dir, [{ path: 'manuscript/a.md', text: '---\nmentegraf-node: x\n---\n# Peirce\n\nPeirce\'ün abdüksiyonu. Kantçı; Kant. Ekant. İHSAN ihsan.\n' }, { path: 'notes/b.md', text: 'Kant\n' }])
  const r = Store.mentionCounts(dir, ['Peirce', 'Kant', 'ihsan', 'abdüksiyon', 'x'])
  assert.deepStrictEqual(r.counts.Peirce, { 'manuscript/a.md': 2 })
  assert.deepStrictEqual(r.counts.Kant, { 'manuscript/a.md': 2, 'notes/b.md': 1 }, 'Kantçı counts, Ekant does not')
  assert.deepStrictEqual(r.counts.ihsan, { 'manuscript/a.md': 2 })
  assert.strictEqual(r.counts.x, undefined)
  const only = Store.mentionCounts(dir, ['Kant'], { only: ['notes/b.md'], overrides: { 'notes/b.md': 'yok' } })
  assert.deepStrictEqual(only.counts, {})
})

test('backups: newest kept, older thinned to one per 10 minutes', () => {
  const name = (h, m, s) => 'backup-20261027-' + String(h).padStart(2, '0') + String(m).padStart(2, '0') + String(s || 0).padStart(2, '0') + '.json'
  // one save a minute from 10:00 to 11:59 (auto-save)
  const all = []; for (let i = 0; i < 120; i++) all.push(name(10 + Math.floor(i / 60), i % 60))
  const drop = new Set(Store.backupsToDrop(all, 20)), kept = all.filter(n => !drop.has(n))
  assert.strictEqual(kept.length, 14)
  assert.deepStrictEqual(kept.slice(-3), [name(11, 57), name(11, 58), name(11, 59)], 'the newest three stay')
  assert.ok(kept.includes(name(10, 0)) || kept.includes(name(10, 7)), 'the oldest hour is still covered')
  for (let i = 1; i < kept.length - 3; i++) assert.ok(all.indexOf(kept[i]) - all.indexOf(kept[i - 1]) >= 10, 'older ones are 10 minutes apart')
  // few saves: nothing dropped
  assert.deepStrictEqual(Store.backupsToDrop([name(9, 0), name(9, 1), name(12, 0)], 20), [])
  // cap
  const days = []; for (let i = 0; i < 40; i++) days.push('backup-2026' + String(1001 + i).slice(-4) + '-090000.json')
  assert.strictEqual(days.length - Store.backupsToDrop(days, 20).length, 20)
})

test('write and read texts; unchanged texts are not rewritten; old versions kept', () => {
  const dir = path.join(tmp(), 'Book')
  Store.writeProject(dir, sample())
  assert.deepStrictEqual(Store.writeFragments(dir, [{ path: 'notes/a.md', text: 'one' }]), ['notes/a.md'])
  assert.deepStrictEqual(Store.readFragment(dir, 'notes/a.md'), { exists: true, text: 'one' })
  assert.deepStrictEqual(Store.writeFragments(dir, [{ path: 'notes/a.md', text: 'one' }]), [])
  Store.writeFragments(dir, [{ path: 'notes/a.md', text: 'two' }])
  const versions = fs.readdirSync(path.join(dir, '.mentegraf/backups/text'))
  assert.strictEqual(versions.length, 1)
  assert.strictEqual(read(dir, '.mentegraf/backups/text/' + versions[0]), 'one')
  assert.deepStrictEqual(Store.readFragment(dir, 'notes/missing.md'), { exists: false })
})

test('text paths cannot escape the project', () => {
  const dir = path.join(tmp(), 'Book')
  for (const bad of ['../x.md', 'notes/../../x.md', 'graph/nodes/n1.md', 'notes/x.txt', 'C:/x.md', '/etc/x.md']) {
    assert.throws(() => Store.fragmentAbs(dir, bad), e => e.code === 'bad-path', bad)
  }
})

test('Save As copies the text folders', () => {
  const a = path.join(tmp(), 'A'), b = path.join(tmp(), 'B')
  Store.writeProject(a, sample())
  Store.writeFragments(a, [{ path: 'manuscript/ch1.md', text: 'chapter' }, { path: 'notes/n.md', text: 'note' }])
  Store.copyTextFolders(a, b)
  assert.strictEqual(read(b, 'manuscript/ch1.md'), 'chapter')
  assert.strictEqual(read(b, 'notes/n.md'), 'note')
})

console.log('assets')

test('images and CSV files are copied into assets/ with readable, unique names', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const src = path.join(tmp(), 'Geri Besleme Döngüsü.PNG'), png = Buffer.from('89504e470d0a1a0a0000', 'hex')
  fs.writeFileSync(src, png)
  const a = Store.importAsset(dir, { file: src })
  assert.deepStrictEqual(a, { rel: 'assets/geri-besleme-dongusu.png', kind: 'figure', name: 'Geri Besleme Döngüsü' })
  assert.ok(Buffer.compare(fs.readFileSync(path.join(dir, a.rel)), png) === 0, 'bytes copied exactly')
  assert.strictEqual(Store.importAsset(dir, { file: src }).rel, 'assets/geri-besleme-dongusu-2.png')
  const csv = Store.importAsset(dir, { data: Buffer.from('a,b\n1,2\n'), name: 'Nüfus.csv' })
  assert.deepStrictEqual(csv, { rel: 'assets/nufus.csv', kind: 'table', name: 'Nüfus' })
  const pasted = Store.importAsset(dir, { data: new Uint8Array([137, 80, 78, 71]), name: 'yapistirilan.png' })
  assert.strictEqual(fs.readFileSync(path.join(dir, pasted.rel)).length, 4, 'pasted bytes written as binary')
})

test('other file types and empty files are refused', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  assert.throws(() => Store.importAsset(dir, { data: Buffer.from('x'), name: 'virus.exe' }), e => e.code === 'bad-type')
  assert.throws(() => Store.importAsset(dir, { data: Buffer.alloc(0), name: 'bos.png' }), e => e.code === 'empty')
  assert.strictEqual(Store.assetKind('a.SVG'), 'figure'); assert.strictEqual(Store.assetKind('a.txt'), null)
})

test('Save As brings assets along', () => {
  const a = path.join(tmp(), 'A'), b = path.join(tmp(), 'B'); Store.writeProject(a, sample())
  Store.importAsset(a, { data: Buffer.from('a,b\n'), name: 't.csv' })
  Store.copyTextFolders(a, b)
  assert.ok(fs.existsSync(path.join(b, 'assets', 't.csv')))
})

test('spelling variants: joined, spaced and hyphenated forms of one word, and circumflex', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const o = { overrides: {
    'manuscript/a.md': '---\nmentegraf-node: n1\n---\nGeribildirim döngüsü. Olumlu geribildirimler büyütür. Resmî öyle.\n',
    'manuscript/b.md': 'Negatif geri bildirimler söndürür. Bu resmi geçerli, resmi.\n\n[^b-1]: geri bildirim notu sayılmaz.\n'
  } }
  const g = Store.spellingVariants(dir, o).groups
  const sp = g.find(x => x.key === 'sp:geri|geribild')
  assert.ok(sp, 'spacing group found')
  assert.deepStrictEqual(sp.forms.map(f => [f.style, f.n]), [['joined', 2], ['spaced', 1]])
  assert.deepStrictEqual(sp.hits.map(h => [h.path, h.line, h.col, h.len]), [['manuscript/b.md', 1, 8, 16]])
  const cf = g.find(x => x.kind === 'circumflex')
  assert.deepStrictEqual(cf.forms.map(f => [f.form, f.n]), [['resmi', 2], ['resmî', 1]])
  assert.strictEqual(cf.hits[0].line, 4)
})

test('similar paragraphs in different texts are clustered; a paragraph only like its own text is not', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const p1 = 'Termodinamiğin ikinci yasasına göre kapalı bir sistemde entropi zamanla artar ve düzensizlik büyür; canlılar ise çevrelerinden enerji alarak iç düzenlerini korur, çevrelerindeki entropiyi artırır.'
  const p2 = 'Canlılar çevrelerinden enerji alarak iç düzenlerini korurken çevrelerindeki entropiyi artırır; termodinamiğin ikinci yasası kapalı sistemde entropinin zamanla arttığını, düzensizliğin büyüdüğünü söyler.'
  const other = 'Dunbar sayısı yaklaşık yüz elli kişilik bir grubun güvene dayalı ilişkilerle bir arada kalabileceğini öne sürer; bu sınır aşılınca hiyerarşi, kurallar ve ortak öyküler gerekir, ekipler küçülür.'
  const filler = n => Array.from({ length: n }, (_, i) => 'Paragraf ' + i + ' konusu ' + ['deniz', 'orman', 'şehir', 'müzik', 'tarih', 'kimya', 'yazılım', 'mimari'][i % 8] + ' üzerine birbirinden farklı sözcüklerle yazılmış uzunca bir anlatı içeriyor ve burada sayılar ' + (i * 7) + ' ile ' + (i * 13) + ' arasında değişiyor, ayrıca ' + ['kırmızı', 'mavi', 'yeşil', 'sarı'][i % 4] + ' renkler var.').join('\n\n')
  const o = { overrides: { 'manuscript/a.md': p1 + '\n\n' + other + '\n\n' + filler(30), 'manuscript/b.md': filler(30) + '\n\n' + p2 } }
  const c = Store.similarParagraphs(dir, o).clusters.filter(x => x.paras.some(p => /entropi/.test(p.text)))
  assert.strictEqual(c.length, 1)
  assert.deepStrictEqual(c[0].paras.map(p => p.path), ['manuscript/a.md', 'manuscript/b.md'])
  assert.ok(c[0].key.startsWith('rp:'))
  assert.ok(!Store.similarParagraphs(dir, o).clusters.some(x => x.paras.some(p => /Dunbar/.test(p.text))))
})

test('a short repeat inside otherwise different paragraphs is found and its sentences are marked', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const filler = (n, tag) => Array.from({ length: n }, (_, i) => tag + ' ' + i + ' konusu ' + ['deniz', 'orman', 'şehir', 'müzik', 'tarih', 'kimya', 'yazılım', 'mimari', 'tiyatro', 'dağcılık'][i % 10] + ' üzerine farklı sözcüklerle yazılmış bir anlatı; sayılar ' + (i * 7) + ' ile ' + (i * 13) + ' arasında, renkler ' + ['kırmızı', 'mavi', 'yeşil', 'sarı', 'mor'][i % 5] + ' ve ' + ['gümüş', 'bakır', 'demir'][i % 3] + '.').join('\n\n')
  const a = 'Örgütlerde öğrenme üzerine uzun bir giriş yapılıyor, yöneticilerin raporlarına ve toplantı düzenine değiniliyor. Toyota’nın andon kordonu sayesinde herhangi bir hat çalışanı kusur fark ettiğinde tüm montaj hattını durdurabiliyordu. Sonra konu bambaşka bir yöne, bütçe planlamasına ve yıllık hedeflere geçiyor.'
  const b = 'Kriz anlarında haberleşmenin hızı belirleyici oluyor, çünkü merkez her şeyi göremiyor ve yerel bilgi kayboluyor. Toyota’daki andon kordonu, kusur gören her çalışanın montaj hattını durdurmasına izin veriyordu. Bu bölümün geri kalanı ise iklim modellerine ve tahminlerin sınırlarına ayrılmış.'
  const o = { overrides: { 'manuscript/a.md': filler(150, 'Birinci') + '\n\n' + a, 'manuscript/b.md': b + '\n\n' + filler(150, 'İkinci') } }
  const c = Store.similarParagraphs(dir, o).clusters.filter(x => x.kind === 'passage')
  assert.strictEqual(c.length, 1, JSON.stringify(Store.similarParagraphs(dir, o).clusters.map(x => [x.kind, x.score, x.paras.map(p => p.text.slice(0, 30))])))
  assert.ok(c[0].key.startsWith('rs:'))
  const marked = c[0].paras.map(p => (o.overrides[p.path].split('\n')[p.line - 1]).slice(p.col, p.col + p.len))
  assert.ok(marked.every(s => /andon/.test(s) && s.length < 160), JSON.stringify(marked))
  assert.ok(!Store.similarParagraphs(dir, o).clusters.some(x => x.kind === 'paragraph' && x.paras.some(p => /andon/.test(p.text))), 'not a paragraph repeat')
})

test('source entries are not repeats: the same book cited in two chapters', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const filler = (n, tag) => Array.from({ length: n }, (_, i) => tag + ' ' + i + ' konusu ' + ['deniz', 'orman', 'şehir', 'müzik', 'tarih', 'kimya', 'yazılım', 'mimari'][i % 8] + ' üzerine farklı sözcüklerle yazılmış bir anlatı; sayılar ' + (i * 7) + ' ile ' + (i * 13) + ' arasında.').join('\n\n')
  const src = 'Walker, Brian; Salt, David. *Resilience Thinking: Sustaining Ecosystems and People in a Changing World*. Washington: Island Press, 2006.'
  const src2 = 'Brian Walker ve David Salt, *Resilience Thinking: Sustaining Ecosystems and People in a Changing World*, Island Press, 2006.'
  const o = { overrides: { 'manuscript/a.md': filler(20, 'Bir') + '\n\n' + src, 'manuscript/b.md': src2 + '\n\n' + filler(20, 'İki') } }
  assert.ok(!Store.similarParagraphs(dir, o).clusters.some(x => x.paras.some(p => /Resilience/.test(p.text))))
})

test('punctuation: long dash in a sentence, spaces, dots, comma with ve / ya da', () => {
  const dir = path.join(tmp(), 'Book'); Store.writeProject(dir, sample())
  const text = [
    '— Konuşma satırı doğru.',
    'Bir ara söz — burada yanlış. Aralık 1914-1918 doğru.',
    'Boşluk hatası , burada. Dipnot doğru[^a-1]. Sayı 38,6 doğru.',
    'Bitişik,hata. Cümle bitti.Yeni cümle. Kısaltma vb.nin doğru.',
    'İki nokta.. yanlış. Ünlemli!.. doğru. Dört nokta.... yanlış.',
    'Elma, ve armut. Elma ya da armut. Elma, ya da armut.',
    'Bertalanffy, Ludwig. *General System Theory* – 1968.'
  ].join('\n\n')
  const r = Store.punctuationIssues(dir, { overrides: { 'manuscript/a.md': text } }).rules
  const at = rule => (r.find(x => x.rule === rule) || { hits: [] }).hits.map(h => [h.line, h.col])
  assert.deepStrictEqual(at('dash'), [[3, 12]])
  assert.deepStrictEqual(at('spaceBefore'), [[5, 13]])
  assert.deepStrictEqual(at('spaceAfter'), [[7, 7], [7, 25]])
  assert.deepStrictEqual(at('dots'), [[9, 9], [9, 48]])
  assert.deepStrictEqual(at('conj'), [[11, 4], [11, 38]])
})

test('translation projects: kind and translation info go to the manifest and come back', () => {
  const p = Object.assign(sample(), { kind: 'translation', translation: { originalLang: 'tr', targetLang: 'en', originalTitle: 'X' } })
  const f = Store.toFiles(p)
  const m = JSON.parse(f.manifest)
  assert.strictEqual(m.kind, 'translation')
  assert.deepStrictEqual(m.translation, { originalLang: 'tr', targetLang: 'en', originalTitle: 'X' })
  const back = Store.fromFiles({ manifestText: f.manifest, edgesText: f.edges, layoutText: f.layout, manuscriptText: f.manuscript, nodeFiles: Object.keys(f.nodes).map(id => ({ name: id + '.json', text: f.nodes[id] })) }).project
  assert.strictEqual(back.kind, 'translation')
  assert.deepStrictEqual(back.translation, { originalLang: 'tr', targetLang: 'en', originalTitle: 'X' })
})

test('ordinary projects: no kind in the manifest, none in memory', () => {
  const f = Store.toFiles(sample())
  const m = JSON.parse(f.manifest)
  assert.ok(!('kind' in m) && !('translation' in m))
  const back = Store.fromFiles({ manifestText: f.manifest, nodeFiles: [] }).project
  assert.ok(!back.kind && !back.translation)
})

test('original/ texts can be read but never written through the text paths', () => {
  const dir = tmp()
  fs.mkdirSync(path.join(dir, 'original'))
  fs.writeFileSync(path.join(dir, 'original', 'a.md'), 'Orijinal ^abc123\n')
  assert.deepStrictEqual(Store.readFragment(dir, 'original/a.md'), { exists: true, text: 'Orijinal ^abc123\n' })
  assert.throws(() => Store.writeFragments(dir, [{ path: 'original/a.md', text: 'x' }]), e => e.code === 'bad-path')
  assert.throws(() => Store.readFragment(dir, 'original/../x.md'), e => e.code === 'bad-path')
  assert.strictEqual(read(dir, 'original/a.md'), 'Orijinal ^abc123\n')
})

test('Save As brings the Original of a translation project along', () => {
  const from = tmp(), to = tmp()
  fs.mkdirSync(path.join(from, 'original', 'manuscript'), { recursive: true })
  fs.writeFileSync(path.join(from, 'original', 'manuscript', 'a.md'), 'Orijinal ^abc123\n')
  fs.writeFileSync(path.join(from, 'original', 'original.json'), '{}\n')
  Store.copyTextFolders(from, to)
  assert.strictEqual(read(to, 'original/manuscript/a.md'), 'Orijinal ^abc123\n')
  assert.strictEqual(read(to, 'original/original.json'), '{}\n')
})

test('Save As brings the glossary of a translation project along', () => {
  const from = tmp(), to = tmp()
  fs.mkdirSync(path.join(from, 'translation'), { recursive: true })
  fs.writeFileSync(path.join(from, 'translation', 'glossary.json'), '{"version":1,"terms":[]}\n')
  Store.copyTextFolders(from, to)
  assert.strictEqual(read(to, 'translation/glossary.json'), '{"version":1,"terms":[]}\n')
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
