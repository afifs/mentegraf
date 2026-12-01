// Run: node test/projectTemplates.test.js
'use strict'
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')
const categories = JSON.parse(src('config/categories.json')).concat([{ id: 'picture', color: '#b07a4f' }])

// projectTemplates.js with a fake map, book plan and category tree
function load(lang) {
  const added = [], calls = {}
  const cy = {
    add: x => { added.push(x.data.source ? { edge: x.data } : { node: x.data, pos: x.position }) },
    elements: () => ({ remove: () => { added.length = 0 } }),
    getElementById: id => { const n = added.find(a => a.node && a.node.id === id); return { position: () => n.pos } },
    fit: () => {}
  }
  const ctx = { console, cy, curLang: lang, L: k => k,
    catById: id => categories.find(c => c.id === id),
    Binder: { load: m => { calls.plan = m } }, Classify: { load: c => { calls.cats = c } },
    Templates: { reset: () => { calls.reset = true } },
    mentegraf: { templatesPending: m => { calls.pending = m } },
    resetHistory: () => { calls.history = true }, setDirty: d => { calls.dirty = d } }
  ctx.window = ctx
  vm.createContext(ctx)
  vm.runInContext(src('projectFormat.js') + ';' + src('projectTemplates.js') + ';this.PT = ProjectTemplates; this.PF = ProjectFormat', ctx)
  return { PT: ctx.PT, added, calls }
}

console.log('project templates')

;['tr', 'en'].forEach(lang => {
  test(lang + ': every template is whole: chapters to hang nodes on exist, types are known, labels are unique', () => {
    const { PT } = load(lang)
    const list = PT.list()
    assert.strictEqual(JSON.stringify(list.map(t => t.id)), JSON.stringify(['empty', 'research', 'paper', 'blog', 'novel', 'mystery', 'story']))
    list.filter(t => t.plan).forEach(t => {
      const chapters = [].concat(...t.plan.map(p => typeof p === 'string' ? [p] : p.chapters))
      assert.strictEqual(new Set(chapters).size, chapters.length, t.id + ': chapter labels repeat')
      ;(t.nodes || []).forEach(n => {
        assert.ok(categories.some(c => c.id === n.type), t.id + ': unknown type ' + n.type)
        if (n.in) assert.ok(chapters.includes(n.in), t.id + ': ' + n.label + ' hangs on a missing chapter ' + n.in)
      })
      Object.keys(t.templates || {}).forEach(k => {
        assert.ok(categories.some(c => c.id === k), t.id + ': template for unknown type ' + k)
        assert.ok(/\{\{(imleç|cursor)\}\}/.test(t.templates[k]), t.id + '/' + k + ': no cursor')
        if (lang === 'tr') assert.ok(!/\{\{(name|description|cursor)\}\}/.test(t.templates[k]), t.id + '/' + k + ': English placeholder in Turkish')
      })
      assert.ok(t.name && t.about && t.title, t.id)
    })
  })
})

test('a novel: nine chapters in three parts, characters and turning points tied to their chapters, templates kept for the first save', () => {
  const { PT, added, calls } = load('tr')
  const novel = PT.list().find(t => t.id === 'novel')
  assert.strictEqual(PT.apply(novel), true)
  const nodes = added.filter(a => a.node).map(a => a.node), edges = added.filter(a => a.edge).map(a => a.edge)
  const chapters = nodes.filter(n => n.type === 'chapter')
  assert.strictEqual(chapters.length, 9)
  assert.ok(chapters.every(n => n.status === 'idea'))
  assert.strictEqual(JSON.stringify(calls.plan.items.map(p => [p.kind, p.title, p.children.length])), JSON.stringify([['part', 'Birinci Kısım', 3], ['part', 'İkinci Kısım', 3], ['part', 'Üçüncü Kısım', 3]]))
  assert.strictEqual(calls.plan.items[1].children[1].node, chapters.find(n => n.label === 'Bölüm 5').id)
  const byLabel = l => nodes.find(n => n.label === l)
  const tie = (from, to) => edges.some(e => e.source === byLabel(from).id && e.target === byLabel(to).id)
  assert.ok(tie('Bölüm 5', 'Orta nokta') && tie('Bölüm 1', 'Ana karakter'), 'nodes tied to chapters')
  assert.ok(!edges.some(e => e.target === byLabel('Karşıt güç').id), 'a node without a chapter stays free')
  assert.strictEqual(byLabel('Ana karakter').color, categories.find(c => c.id === 'person').color)
  assert.strictEqual(JSON.stringify(Object.keys(calls.pending).sort()), JSON.stringify(['event', 'location', 'person']))
  assert.ok(calls.cats.categories.some(c => c.name === 'Ana olay örgüsü' && c.parent === calls.cats.categories.find(p => p.name === 'Olay örgüsü').id))
  assert.ok(calls.reset && calls.history && calls.dirty === false)
})

test('a crime novel: the question and the clues are claims and questions with their statuses', () => {
  const { PT, added } = load('tr')
  PT.apply(PT.list().find(t => t.id === 'mystery'))
  const nodes = added.filter(a => a.node).map(a => a.node)
  assert.strictEqual(nodes.find(n => n.label === 'Katil kim?').argStatus, 'open')
  assert.strictEqual(nodes.find(n => n.label === 'Yanlış iz').argStatus, 'contested')
  const edges = added.filter(a => a.edge).map(a => a.edge)
  assert.strictEqual(edges.find(e => e.target === nodes.find(n => n.label === 'İlk ipucu').id).edgeType, 'contains')
  assert.strictEqual(edges.find(e => e.target === nodes.find(n => n.label === 'Suç mahalli').id).edgeType, 'discusses')
})

test('the empty map changes nothing', () => {
  const { PT, added, calls } = load('tr')
  assert.strictEqual(PT.apply(PT.list()[0]), false)
  assert.strictEqual(added.length, 0)
  assert.strictEqual(calls.plan, undefined)
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
