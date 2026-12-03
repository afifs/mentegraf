// Run: node test/translationCore.test.js
'use strict'
const assert = require('assert')
const T = require('../src/translationCore')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
function gen() { let i = 0; return () => 'gen' + String(++i).padStart(3, '0') }

test('blocks: blank lines separate blocks; ids at the end are read', () => {
  const b = T.blocks('A ^abc123\n\nB')
  assert.strictEqual(b.length, 2)
  assert.deepStrictEqual(b[0].ids, ['abc123'])
  assert.deepStrictEqual(b[1].ids, [])
  assert.strictEqual(b[1].text, 'B')
  assert.strictEqual('A ^abc123\n\nB'.slice(b[1].from, b[1].to), 'B')
})

test('blocks: a list is one block; a fenced code block with blank lines is one block', () => {
  assert.strictEqual(T.blocks('- a\n- b\n\nC').length, 2)
  assert.strictEqual(T.blocks('```\nx\n\ny\n```').length, 1)
  assert.strictEqual(T.blocks('- a\n\n- b').length, 1)
})

test('blocks: several ids and suffixed ids', () => {
  assert.deepStrictEqual(T.blocks('Metin ^abc123 ^def456-2')[0].ids, ['abc123', 'def456-2'])
})

test('ensureIds: every block gets an id, the metadata block does not, existing ids are kept', () => {
  const r = T.ensureIds('---\ntitle: x\n---\n\n# Baş\n\nP1\n\nP2 ^keep01', gen())
  const b = T.blocks(r.text)
  assert.ok(b[0].text.startsWith('---') && !/\^/.test(b[0].text))
  assert.ok(/^# Baş \^gen\d{3}$/.test(b[1].text), b[1].text)
  assert.ok(/^P1 \^gen\d{3}$/.test(b[2].text), b[2].text)
  assert.strictEqual(b[3].text, 'P2 ^keep01')
  assert.strictEqual(r.ids.length, 3)
})

test('ensureIds: a duplicate id is renewed', () => {
  const b = T.blocks(T.ensureIds('A ^dup001\n\nB ^dup001', gen()).text)
  assert.deepStrictEqual(b[0].ids, ['dup001'])
  assert.strictEqual(b[1].ids.length, 1)
  assert.notStrictEqual(b[1].ids[0], 'dup001')
})

test('ensureIds: code, tables and picture lines get no id (it would break them)', () => {
  const src = '```\nx\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n![Şekil](assets/x.png){#fig:x}\n\nP'
  const r = T.ensureIds(src, gen())
  const b = T.blocks(r.text)
  assert.deepStrictEqual(b.map(x => x.ids.length), [0, 0, 0, 1])
  assert.strictEqual(r.ids.length, 1)
})

test('ensureIds: quotes, lists and footnote definitions get an id at their end', () => {
  const r = T.ensureIds('> alıntı\n\n- a\n- b\n\n[^1]: not', gen())
  assert.deepStrictEqual(T.blocks(r.text).map(x => x.ids.length), [1, 1, 1])
  assert.ok(/- b \^gen\d{3}$/.test(T.blocks(r.text)[1].text))
})

test('rootOf and stripIds', () => {
  assert.strictEqual(T.rootOf('abc123-2'), 'abc123')
  assert.strictEqual(T.rootOf('abc123'), 'abc123')
  assert.strictEqual(T.stripIds('A ^abc123-2 ^def456\n\nB'), 'A\n\nB')
})

test('splitChapters: chapters at the level, parts one level up, text before the first heading', () => {
  const r = T.splitChapters('Ön\n\n# Kısım\n\n## B1\n\nx\n\n## B2\n\ny', 2)
  assert.strictEqual(r.pre, 'Ön')
  assert.strictEqual(r.chapters.length, 2)
  assert.deepStrictEqual(r.chapters.map(c => c.title), ['B1', 'B2'])
  assert.deepStrictEqual(r.chapters.map(c => c.part), ['Kısım', 'Kısım'])
  assert.strictEqual(r.chapters[0].body, '## B1\n\nx')
})

test('splitChapters: headings inside code are not chapters', () => {
  const r = T.splitChapters('# A\n\n```\n# not\n```\n\n# B', 1)
  assert.deepStrictEqual(r.chapters.map(c => c.title), ['A', 'B'])
})

test('topHeadingLevel', () => {
  assert.strictEqual(T.topHeadingLevel('## a\n\n### b'), 2)
  assert.strictEqual(T.topHeadingLevel('no headings'), 1)
})

console.log(passed + ' passed')
