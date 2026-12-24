// Run: node test/guideSite.test.js
'use strict'
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const G = require('../tools/build-guide-site')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

const MAN = { items: [
  { kind: 'part', title: 'Başlarken', children: [
    { kind: 'node', node: 'ch01', include: true, children: [] },
    { kind: 'node', node: 'ch02', include: false, children: [] }
  ] },
  { kind: 'node', node: 'ch03', include: true, children: [] }
] }
const NODES = {
  ch01: { label: 'Mentegraf nedir?', fragment: 'manuscript/01-mentegraf-nedir.md' },
  ch02: { label: 'Gizli', fragment: 'manuscript/02-gizli.md' },
  ch03: { label: 'Kısayollar', fragment: 'manuscript/12-kisayollar.md' }
}

test('flattenPlan: an excluded chapter hides its children; empty or repeated slugs get a usable id', () => {
  const man = { items: [
    { kind: 'node', node: 'x', include: false, children: [{ kind: 'node', node: 'y', include: true, children: [] }] },
    { kind: 'node', node: 'n1', include: true, children: [] },
    { kind: 'node', node: 'n2', include: true, children: [] },
    { kind: 'node', node: 'n3', include: true, children: [] }
  ] }
  const nodes = { x: { label: 'X', fragment: 'x.md' }, y: { label: 'Y', fragment: 'y.md' }, n1: { label: 'G', fragment: 'manuscript/01-giris.md' }, n2: { label: 'G2', fragment: 'notes/giris.md' }, n3: { label: 'S', fragment: 'manuscript/01.md' } }
  const r = G.flattenPlan(man, id => nodes[id])
  assert.deepStrictEqual(r.items.map(i => i.id), ['giris', 'giris-2', 'n3'])
})

test('flattenPlan: included chapters in order, as level-1 items, grouped by part', () => {
  const r = G.flattenPlan(MAN, id => NODES[id])
  assert.deepStrictEqual(r.items, [
    { kind: 'node', title: 'Mentegraf nedir?', level: 1, path: 'manuscript/01-mentegraf-nedir.md', id: 'mentegraf-nedir', node: 'ch01' },
    { kind: 'node', title: 'Kısayollar', level: 1, path: 'manuscript/12-kisayollar.md', id: 'kisayollar', node: 'ch03' }
  ])
  assert.deepStrictEqual(r.groups, [{ title: 'Başlarken', ids: ['mentegraf-nedir'] }, { title: null, ids: ['kisayollar'] }])
})

test('flattenPlan: with slug "label" (the English guide), page names come from the chapter titles', () => {
  const nodes = { ch01: { label: 'What is Mentegraf?', fragment: 'manuscript/01-mentegraf-nedir.md' }, ch03: { label: 'Appendix A — Shortcuts', fragment: 'manuscript/12-kisayollar.md' } }
  const r = G.flattenPlan(MAN, id => nodes[id], { slug: 'label' })
  assert.deepStrictEqual(r.items.map(i => i.id), ['what-is-mentegraf', 'appendix-a-shortcuts'])
  assert.deepStrictEqual(r.items.map(i => i.node), ['ch01', 'ch03'])
})

test('switchLink: the other language\'s page for the same chapter, else its contents page', () => {
  const html = '<a class="mg-other" href="../en/MG-OTHER-PAGE" hreflang="en">English</a>'
  assert.strictEqual(G.switchLink(html, 'what-is-mentegraf.html'), '<a class="mg-other" href="../en/what-is-mentegraf.html" hreflang="en">English</a>')
  assert.strictEqual(G.switchLink(html, null), '<a class="mg-other" href="../en/" hreflang="en">English</a>')
})

test('tagHeading: adds the id, merges into an attribute block, keeps an id that is already there', () => {
  assert.deepStrictEqual(G.tagHeading('# Mentegraf nedir?', 'mentegraf-nedir'), { line: '# Mentegraf nedir? {#mentegraf-nedir}', id: 'mentegraf-nedir' })
  assert.deepStrictEqual(G.tagHeading('# Önsöz {.unnumbered}', 'onsoz'), { line: '# Önsöz {#onsoz .unnumbered}', id: 'onsoz' })
  assert.deepStrictEqual(G.tagHeading('# Önsöz {-}', 'onsoz'), { line: '# Önsöz {#onsoz -}', id: 'onsoz' })
  assert.deepStrictEqual(G.tagHeading('# Var {#eski .c}', 'yeni'), { line: '# Var {#eski .c}', id: 'eski' })
})

test('assembleWithIds: every chapter starts with a level-1 heading carrying its id, even without a heading of its own', () => {
  const texts = {
    'a.md': '---\nmentegraf-node: a\n---\n\n# Birinci\n\nMetin.[^1]\n\n[^1]: Not.\n',
    'b.md': 'Başlıksız metin.[^1]\n\n[^1]: Başka not.\n',
    'c.md': '## İkinci düzeyle başlayan\n\nMetin.\n',
    'd.md': '# Kendi kimliği {#kendi .x}\n\nMetin.\n'
  }
  const items = [
    { kind: 'node', title: 'Birinci', level: 1, path: 'a.md', id: 'a' },
    { kind: 'node', title: 'Başlıksız', level: 1, path: 'b.md', id: 'b' },
    { kind: 'node', title: 'C', level: 1, path: 'c.md', id: 'c' },
    { kind: 'node', title: 'D', level: 1, path: 'd.md', id: 'd' }
  ]
  const r = G.assembleWithIds(items, p => texts[p])
  assert.deepStrictEqual(r.ids, ['a', 'b', 'c', 'kendi'])
  assert.ok(r.markdown.includes('# Birinci {#a}'))
  assert.ok(r.markdown.includes('# Başlıksız {#b}'))
  assert.ok(r.markdown.includes('# İkinci düzeyle başlayan {#c}'))
  assert.ok(r.markdown.includes('# Kendi kimliği {#kendi .x}'))
  assert.ok(r.markdown.includes('[^c1-1]') && r.markdown.includes('[^c2-1]'), 'footnote labels stay apart per chapter')
})

test('navHtml: parts as groups, the current chapter marked, titles escaped', () => {
  const pages = { 'mentegraf-nedir': { path: '1-mentegraf-nedir.html', title: 'Mentegraf <nedir>?' }, kisayollar: { path: '2-kisayollar.html', title: 'Kısayollar' } }
  const groups = [{ title: 'Başlarken', ids: ['mentegraf-nedir'] }, { title: null, ids: ['kisayollar'] }]
  const html = G.navHtml(groups, pages, '2-kisayollar.html')
  assert.ok(html.includes('<p class="mg-part">Başlarken</p>'))
  assert.ok(html.includes('<a href="1-mentegraf-nedir.html">Mentegraf &lt;nedir&gt;?</a>'))
  assert.ok(html.includes('<a href="2-kisayollar.html" aria-current="page">Kısayollar</a>'))
})

test('feedbackHtml: e-mail with the page title and address, GitHub issue with the title', () => {
  const html = G.feedbackHtml('Çeviri & sözlük', 'https://afifs.github.io/mentegraf/tr/12-ceviri.html', 'tr')
  assert.ok(html.includes('mailto:afif@afifsay.org?subject=' + encodeURIComponent('Mentegraf kılavuzu: Çeviri & sözlük')))
  assert.ok(html.includes(encodeURIComponent('https://afifs.github.io/mentegraf/tr/12-ceviri.html')))
  assert.ok(html.includes('https://github.com/afifs/mentegraf/issues/new?title=' + encodeURIComponent('Kılavuz: Çeviri & sözlük')))
  assert.ok(!/<[^>]*Çeviri & sözlük/.test(html.replace(/href="[^"]*"/g, '')), 'no raw title inside a tag')
  assert.ok(G.feedbackHtml('X', 'u', 'en').includes('Feedback on this page'))
})

test('pandocVersion: parses the first line; chunkedhtml needs 3.0', () => {
  assert.deepStrictEqual(G.pandocVersion('pandoc 3.1.3\nFeatures: +server'), [3, 1, 3])
  assert.strictEqual(G.pandocVersion('nonsense'), null)
})

// The whole build, where a Pandoc 3 is installed (the cloud and GitHub Actions; not the old Pandoc on some PCs).
const pv = G.pandocVersion(G.pandocVersionText())
if (pv && pv[0] >= 3) {
  test('build: the real guide becomes a site with chapters, pictures, navigation and feedback', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'))
    const r = G.build({ guideDir: path.join(__dirname, '..', 'docs', 'kilavuz', 'Mentegraf-Kilavuzu'), outDir: out, baseUrl: 'https://example.org/g/' })
    assert.ok(r.pages >= 10, 'pages: ' + r.pages)
    const tr = path.join(out, 'tr')
    assert.ok(fs.existsSync(path.join(tr, 'index.html')))
    assert.ok(fs.existsSync(path.join(tr, 'mentegraf-nedir.html')))
    assert.ok(fs.existsSync(path.join(tr, 'assets', 'ana-ekran.png')))
    assert.ok(fs.existsSync(path.join(out, 'guide.css')) && fs.existsSync(path.join(out, 'logo.png')) && fs.existsSync(path.join(out, 'icon.png')))
    assert.ok(fs.existsSync(path.join(out, 'index.html')))
    assert.ok(fs.existsSync(path.join(out, 'en', 'index.html')))
    const ch = fs.readFileSync(path.join(tr, 'mentegraf-nedir.html'), 'utf8')
    assert.ok(ch.includes('aria-current="page"'), 'current chapter marked')
    assert.ok(ch.includes('mailto:afif@afifsay.org'), 'feedback')
    assert.ok(ch.includes(encodeURIComponent('https://example.org/g/tr/mentegraf-nedir.html')), 'page address in the e-mail')
    assert.ok(!/\^ilke1/.test(ch), 'passage ids removed')
    assert.ok(/Şekil 1/.test(ch), 'figures numbered')
    assert.ok(!/MG-(TOC|FEEDBACK)/.test(ch), 'placeholders filled')
    assert.ok(fs.existsSync(path.join(tr, 'ceviri.html')) && fs.readFileSync(path.join(tr, 'index.html'), 'utf8').includes('href="ceviri.html"'), 'every chapter in the contents, by its stable name')
    fs.rmSync(out, { recursive: true, force: true })
  })

  test('build: with the English translation project, en/ is the English guide and each page links to its counterpart', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'))
    const kil = path.join(__dirname, '..', 'docs', 'kilavuz')
    const r = G.build({ guideDir: path.join(kil, 'Mentegraf-Kilavuzu'), enDir: path.join(kil, 'Mentegraf-Kilavuzu - Çeviri (EN)'), outDir: out, baseUrl: 'https://example.org/g/' })
    assert.ok(r.pages >= 20, 'pages: ' + r.pages)
    const en = path.join(out, 'en')
    const ch = fs.readFileSync(path.join(en, 'what-is-mentegraf.html'), 'utf8')
    assert.ok(/<html lang="en/.test(ch), 'English page')
    assert.ok(ch.includes('>Contents<') && !ch.includes('İçindekiler'), 'English labels')
    assert.ok(ch.includes('href="../tr/mentegraf-nedir.html"'), 'link to the Turkish counterpart')
    assert.ok(ch.includes(encodeURIComponent('https://example.org/g/en/what-is-mentegraf.html')), 'page address in the e-mail')
    assert.ok(ch.includes('Feedback on this page'), 'English feedback')
    assert.ok(/Figure 1/.test(ch), 'English figure label')
    assert.ok(!/\^[a-z0-9]{6}\b/.test(ch.replace(/<[^>]*>/g, '')), 'paragraph ids removed')
    assert.ok(fs.existsSync(path.join(en, 'assets', 'ana-ekran.png')))
    assert.ok(fs.readFileSync(path.join(en, 'index.html'), 'utf8').includes('href="translation.html"'), 'contents by English names')
    assert.ok(!fs.readFileSync(path.join(en, 'index.html'), 'utf8').includes('being written'), 'not the placeholder')
    const trch = fs.readFileSync(path.join(out, 'tr', 'mentegraf-nedir.html'), 'utf8')
    assert.ok(trch.includes('href="../en/what-is-mentegraf.html"'), 'Turkish page links to the English one')
    assert.ok(/<html lang="tr/.test(trch))
    fs.rmSync(out, { recursive: true, force: true })
  })
} else console.log('  skip build (Pandoc 3 not found)')

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
