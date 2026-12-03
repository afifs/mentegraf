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

test('splitBlock: the first part keeps the id, the second gets the next free suffix', () => {
  assert.deepStrictEqual(T.splitBlock('Bir. İki. ^abc123', 5, new Set(['abc123'])), { first: 'Bir. ^abc123', second: 'İki. ^abc123-2' })
  assert.deepStrictEqual(T.splitBlock('Bir. İki. ^abc123', 5, new Set(['abc123', 'abc123-2'])).second, 'İki. ^abc123-3')
})

test('splitBlock: a merged block keeps its first id in the first part, the others in the second', () => {
  assert.deepStrictEqual(T.splitBlock('A. B. ^abc123 ^def456', 3, new Set(['abc123', 'def456'])), { first: 'A. ^abc123', second: 'B. ^def456' })
})

test('splitBlock: at the end the second part is empty, at the start the first is', () => {
  assert.deepStrictEqual(T.splitBlock('Bir. ^abc123', 4, new Set(['abc123'])), { first: 'Bir. ^abc123', second: ' ^abc123-2' })
  assert.deepStrictEqual(T.splitBlock('Bir. ^abc123', 0, new Set(['abc123'])), { first: ' ^abc123-2', second: 'Bir. ^abc123' })
  assert.strictEqual(T.blocks(' ^abc123-2')[0].ids[0], 'abc123-2')
})

test('mergeBlocks: words joined with a space, ids kept in order at the end', () => {
  assert.strictEqual(T.mergeBlocks('A ^x1x1x1', 'B ^y2y2y2'), 'A B ^x1x1x1 ^y2y2y2')
  assert.strictEqual(T.mergeBlocks('A ^abc123', 'B ^abc123-2'), 'A B ^abc123')
  assert.strictEqual(T.mergeBlocks('A ^abc123-2', 'B ^abc123-3'), 'A B ^abc123-2')
  assert.strictEqual(T.mergeBlocks(' ^abc123-2', 'B ^abc123'), 'B ^abc123')
})

test('bodyOf: the text of a block without its ids', () => {
  assert.strictEqual(T.bodyOf('A b. ^abc123 ^def456-2'), 'A b.')
  assert.strictEqual(T.bodyOf(' ^abc123'), '')
})

test('maskUntranslated: paragraphs still the same as their Original are blanked, places kept', () => {
  const orig = '# Başlık ^h1h1h1\n\nBir paragraf. ^abc123\n\nİkinci paragraf. ^def456\n'
  const tr = '# Heading ^h1h1h1\n\nBir paragraf. ^abc123\n\nSecond   paragraph. ^def456\n\nEk. ^def456-2\n'
  const m = T.maskUntranslated(tr, orig)
  assert.strictEqual(m.length, tr.length)
  assert.strictEqual(m.split('\n').length, tr.split('\n').length)
  assert.ok(!m.includes('Bir paragraf'), m)
  assert.ok(m.includes('# Heading') && m.includes('Second   paragraph.') && m.includes('Ek.'))
  assert.strictEqual(m.indexOf('Second'), tr.indexOf('Second'))
})

test('maskUntranslated: spaces and line breaks inside a paragraph do not make it translated', () => {
  const m = T.maskUntranslated('Bir\nparagraf.  ^abc123', 'Bir paragraf. ^abc123')
  assert.ok(!/[^\s]/.test(m), JSON.stringify(m))
})

test('untranslatedRanges: the blocks still the same as their Original', () => {
  const tr = 'Aynı. ^abc123\n\nChanged. ^def456'
  const r = T.untranslatedRanges(tr, 'Aynı. ^abc123\n\nDeğişti. ^def456')
  assert.deepStrictEqual(r.map(x => tr.slice(x.from, x.to)), ['Aynı. ^abc123'])
})

// ───────── part 2: progress, as is, omitted ─────────
const ORIG = '# Başlık ^hhhh01\n\nBir. ^aaaa01\n\nİki. ^bbbb02\n\nÜç. ^cccc03\n\nDört. ^dddd04\n'
const none = { same: [], omit: [] }

test('progress: translated, untranslated and missing paragraphs; headings do not count', () => {
  const tr = '# Heading ^hhhh01\n\nOne. ^aaaa01\n\nİki. ^bbbb02\n\nDört. ^dddd04\n'
  const p = T.progress(tr, ORIG, none)
  assert.strictEqual(p.total, 4)
  assert.strictEqual(p.done, 1)
  assert.deepStrictEqual(p.untranslated.map(u => u.id), ['bbbb02', 'dddd04'])
  assert.strictEqual(tr.slice(p.untranslated[0].from, p.untranslated[0].to), 'İki. ^bbbb02')
  assert.deepStrictEqual(p.missing.map(m => m.id), ['cccc03'])
  assert.strictEqual(p.missing[0].at, tr.indexOf('İki. ^bbbb02') + 'İki. ^bbbb02'.length)
})

test('progress: as is and omitted count as done; split and merged translations count', () => {
  const tr = '# H ^hhhh01\n\nOne. ^aaaa01\n\nTwo, part one. ^bbbb02\n\nPart two. ^bbbb02-2\n\nThree and four. ^cccc03 ^dddd04\n'
  assert.strictEqual(T.progress(tr, ORIG, none).done, 4)
  const tr2 = '# H ^hhhh01\n\nBir. ^aaaa01\n\nİki. ^bbbb02\n'
  const p = T.progress(tr2, ORIG, { same: ['aaaa01'], omit: ['cccc03', 'dddd04'] })
  assert.deepStrictEqual([p.done, p.total], [3, 4])
  assert.deepStrictEqual(p.untranslated.map(u => u.id), ['bbbb02'])
  assert.deepStrictEqual(p.missing, [])
  assert.deepStrictEqual(p.omitted, ['cccc03', 'dddd04'])
  assert.deepStrictEqual(p.same, ['aaaa01'])
})

test('progress: an omitted mark counts only while the paragraph is really absent (undo, bring back)', () => {
  const tr = '# H ^hhhh01\n\nOne. ^aaaa01\n\nİki. ^bbbb02\n\nÜç. ^cccc03\n\nFour. ^dddd04\n'
  const p = T.progress(tr, ORIG, { same: [], omit: ['cccc03'] })
  assert.deepStrictEqual(p.omitted, [])
  assert.deepStrictEqual(p.untranslated.map(u => u.id), ['bbbb02', 'cccc03'])
})

test('progress: a paragraph whose words were deleted is missing, never done; even when marked as is', () => {
  const tr = '# H ^hhhh01\n\nOne. ^aaaa01\n\n ^bbbb02\n\nThree. ^cccc03\n\nFour. ^dddd04\n'
  const p = T.progress(tr, ORIG, { same: [], omit: [] })
  assert.deepStrictEqual(p.missing.map(m => m.id), ['bbbb02'])
  assert.strictEqual(p.missing[0].at, tr.indexOf(' ^bbbb02'))
  assert.strictEqual(p.done, 3)
  const gone = '# H ^hhhh01\n\nOne. ^aaaa01\n\nThree. ^cccc03\n\nFour. ^dddd04\n'
  const q = T.progress(gone, ORIG, { same: ['bbbb02'], omit: [] })
  assert.deepStrictEqual(q.missing.map(m => m.id), ['bbbb02'])
  assert.strictEqual(q.done, 3)
})

test('omitBlocks: every part of the paragraph goes, with its blank lines; a merged block stays', () => {
  const tr = 'One. ^aaaa01\n\nTwo. ^bbbb02\n\nMore. ^bbbb02-2\n\nThree. ^cccc03\n'
  assert.strictEqual(T.omitBlocks(tr, 'bbbb02'), 'One. ^aaaa01\n\nThree. ^cccc03\n')
  assert.strictEqual(T.omitBlocks('A ^aaaa01 ^bbbb02\n', 'bbbb02'), 'A ^aaaa01 ^bbbb02\n')
  assert.strictEqual(T.omitBlocks('Only. ^aaaa01\n', 'aaaa01'), '')
})

test('restoreBlock: the Original paragraph comes back after the one before it in the Original', () => {
  const tr = '# H ^hhhh01\n\nOne. ^aaaa01\n\nFour. ^dddd04\n'
  assert.strictEqual(T.restoreBlock(tr, ORIG, 'cccc03'), '# H ^hhhh01\n\nOne. ^aaaa01\n\nÜç. ^cccc03\n\nFour. ^dddd04\n')
  assert.strictEqual(T.restoreBlock('Four. ^dddd04\n', ORIG, 'hhhh01'), '# Başlık ^hhhh01\n\nFour. ^dddd04\n')
  assert.strictEqual(T.restoreBlock('', ORIG, 'bbbb02'), 'İki. ^bbbb02\n')
  const back = T.restoreBlock(tr, ORIG, 'cccc03')
  assert.deepStrictEqual(T.progress(back, ORIG, none).untranslated.map(u => u.id), ['cccc03'])
})

console.log(passed + ' passed')
