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

// ───────── part 3: re-importing the Original ─────────
test('Pandoc div lines, rules and indented code get no id', () => {
  const r = T.ensureIds('::: {.note}\n\nMetin.\n\n:::\n\n* * *\n\n    kod satırı\n\nSon.', gen())
  assert.deepStrictEqual(T.blocks(r.text).map(b => b.ids.length), [0, 1, 0, 0, 0, 1])
})

test('a blue-marked paragraph still counts as untranslated', () => {
  const orig = 'Bir. ^aaaa01\n\nİki. ^bbbb02\n'
  const tr = '[Bir.]{.orig} ^aaaa01\n\nTwo. ^bbbb02\n'
  assert.deepStrictEqual(T.untranslatedRanges(tr, orig).map(r => tr.slice(r.from, r.to)), ['[Bir.]{.orig} ^aaaa01'])
  assert.deepStrictEqual(T.progress(tr, orig, {}).untranslated.map(u => u.id), ['aaaa01'])
})

const OLD = 'A first one. ^aaaa01\n\nB second paragraph is here. ^bbbb02\n\nC third one. ^cccc03\n'
test('align: unchanged keep their ids, a small fix is changed, a new paragraph is added', () => {
  const r = T.align(OLD, 'A first one.\n\nB second paragraph is here, slightly fixed.\n\nAn entirely new thought appears.\n\nC third one.\n', gen())
  assert.deepStrictEqual(T.blocks(r.text).map(b => b.ids[0]), ['aaaa01', 'bbbb02', 'gen001', 'cccc03'])
  assert.deepStrictEqual(r.changed, [{ id: 'bbbb02', old: 'B second paragraph is here.' }])
  assert.deepStrictEqual(r.added, ['gen001'])
  assert.deepStrictEqual(r.removed, [])
})

test('align: a removed paragraph, moved paragraphs, ids already in the new Original', () => {
  assert.deepStrictEqual(T.align(OLD, 'A first one.\n\nC third one.\n', gen()).removed, ['bbbb02'])
  const moved = T.align(OLD, 'C third one.\n\nA first one.\n\nB second paragraph is here.\n', gen())
  assert.deepStrictEqual(T.blocks(moved.text).map(b => b.ids[0]), ['cccc03', 'aaaa01', 'bbbb02'])
  assert.deepStrictEqual([moved.changed, moved.added, moved.removed], [[], [], []])
  const own = T.align(OLD, 'Totally rewritten. ^bbbb02\n', gen())
  assert.deepStrictEqual(T.blocks(own.text)[0].ids, ['bbbb02'])
  assert.deepStrictEqual(own.removed, ['aaaa01', 'cccc03'])
})

test('align: two paragraphs with the same words keep their own ids', () => {
  const old = 'Same. ^aaaa01\n\nOther. ^bbbb02\n\nSame. ^cccc03\n'
  const r = T.align(old, 'Same.\n\nOther.\n\nSame.\n', gen())
  assert.deepStrictEqual(T.blocks(r.text).map(b => b.ids[0]), ['aaaa01', 'bbbb02', 'cccc03'])
})

test('applyChanges: untranslated gets the new text in blue; translated is untouched and recorded; added is inserted', () => {
  const r = T.align(OLD, 'A first one, fixed.\n\nB second paragraph is here, slightly fixed.\n\nAn entirely new thought appears.\n\nC third one.\n', gen())
  const trans = 'A first one. ^aaaa01\n\nB is translated. ^bbbb02\n\nC translated. ^cccc03\n'
  const a = T.applyChanges(trans, r.text, r, {})
  assert.strictEqual(a.text, '[A first one, fixed.]{.orig} ^aaaa01\n\nB is translated. ^bbbb02\n\n[An entirely new thought appears.]{.orig} ^gen001\n\nC translated. ^cccc03\n')
  assert.deepStrictEqual(a.stale, { bbbb02: 'B second paragraph is here.' })
  const again = T.applyChanges(trans, r.text, r, { stale: { bbbb02: 'the very first text' } })
  assert.deepStrictEqual(again.stale, {})
})

test('applyChanges: a heading keeps its marks outside the blue; a split translation is recorded, not touched', () => {
  const old = '# Başlık ^hhhh01\n\nBir. ^aaaa01\n'
  const r = T.align(old, '# Yeni başlık\n\nBir, düzeltildi.\n', gen())
  const a = T.applyChanges('# Başlık ^hhhh01\n\nOne, ^aaaa01\n\ncontinued. ^aaaa01-2\n', r.text, r, {})
  assert.strictEqual(a.text, '# [Yeni başlık]{.orig} ^hhhh01\n\nOne, ^aaaa01\n\ncontinued. ^aaaa01-2\n')
  assert.deepStrictEqual(a.stale, { aaaa01: 'Bir.' })
})

test('progress: changed-in-the-Original paragraphs are not done; paragraphs gone from the Original are listed', () => {
  const orig = 'Bir. ^aaaa01\n\nİki. ^bbbb02\n'
  const tr = 'One. ^aaaa01\n\nTwo. ^bbbb02\n\nOld three. ^cccc03\n'
  const p = T.progress(tr, orig, { stale: { aaaa01: 'Eski bir.' } })
  assert.deepStrictEqual([p.done, p.total], [1, 2])
  assert.deepStrictEqual(p.stale.map(x => x.id), ['aaaa01'])
  assert.deepStrictEqual(p.removed.map(x => tr.slice(x.from, x.to)), ['Old three. ^cccc03'])
})

test('applyChanges: a paragraph marked as is is translated work: left alone and recorded', () => {
  const old = 'Quote: lorem ipsum. ^bbbb02\n'
  const r = T.align(old, 'Quote: lorem ipsum dolor sit.\n', gen())
  const trans = 'Quote: lorem ipsum. ^bbbb02\n'
  const a = T.applyChanges(trans, r.text, r, { same: ['bbbb02'] })
  assert.strictEqual(a.text, trans)
  assert.deepStrictEqual(a.stale, { bbbb02: 'Quote: lorem ipsum.' })
})

test('applyChanges: a paragraph of several lines (Pandoc wraps) gets the blue mark on one line', () => {
  const old = 'One two three\nfour five six. ^aaaa01\n'
  const r = T.align(old, 'One two three\nfour five six seven.\n', gen())
  const a = T.applyChanges(old, r.text, r, {})
  assert.strictEqual(a.text, '[One two three four five six seven.]{.orig} ^aaaa01\n')
  const added = T.align('', 'A new\nwrapped one.\n', gen())
  assert.strictEqual(T.applyChanges('', added.text, added, {}).text, '[A new wrapped one.]{.orig} ^gen001\n')
  assert.strictEqual(T.progress(a.text, r.text, {}).untranslated.length, 1)
})

test('dropStrayIds: ids left on ::: lines, rules and code (older projects) go; paragraphs keep theirs', () => {
  const t = '::: {.note} ^aaaa01\n\nText. ^bbbb02\n\n:::  ^cccc03\n\n* * * ^dddd04\n'
  assert.strictEqual(T.dropStrayIds(t), '::: {.note}\n\nText. ^bbbb02\n\n:::\n\n* * *\n')
  const r = T.align(t, '::: {.note}\n\nText.\n\n:::\n\n* * *\n', gen())
  assert.deepStrictEqual([r.removed, r.added, r.changed], [[], [], []])
})

test('align: 300 paragraphs, every one changed, quickly (about 0.3 s; it took 7 s before)', () => {
  const para = i => Array.from({ length: 60 }, (_, k) => 'w' + ((i * 7 + k) % 400)).join(' ') + '.'
  const old = Array.from({ length: 300 }, (_, i) => para(i) + ' ^p' + String(i).padStart(4, '0')).join('\n\n') + '\n'
  const now = Array.from({ length: 300 }, (_, i) => para(i).replace('.', ' extra.')).join('\n\n') + '\n'
  const t0 = Date.now()
  const r = T.align(old, now, gen())
  const ms = Date.now() - t0
  assert.strictEqual(r.changed.length, 300)
  assert.ok(ms < 2000, ms + ' ms')
})

test('blocks: a heading is a block of its own, even with no blank line after it', () => {
  const b = T.blocks('# Önsöz\nHayatımın önemli kısmı. ^vttirb\n\nİkinci. ^aaaa02\n')
  assert.deepStrictEqual(b.map(x => [x.kind, x.text]), [['heading', '# Önsöz'], ['text', 'Hayatımın önemli kısmı. ^vttirb'], ['text', 'İkinci. ^aaaa02']])
  assert.strictEqual(T.ensureIds('# Başlık\nMetin.\n', gen()).text, '# Başlık ^gen001\nMetin. ^gen002\n')
})

test('progress: the first paragraph right under a heading counts, and shows when its Original changed', () => {
  const orig = '# Önsöz\nBir. ^vttirb\n\nİki. ^aaaa02\n'
  const tr = '# Önsöz\nOne. ^vttirb\n\nİki. ^aaaa02\n'
  const p = T.progress(tr, orig, { stale: { vttirb: 'Eski.' } })
  assert.strictEqual(p.total, 2)
  assert.deepStrictEqual(p.stale.map(x => x.id), ['vttirb'])
})

test('pairBareBlocks: a heading with no id in an older project gets the same new id in the Original copy and the Translation', () => {
  const o = '# Önsöz\nBir. ^vttirb\n\nİki. ^aaaa02\n', t = '# Preface\nOne. ^vttirb\n\nTwo. ^aaaa02\n'
  const r = T.pairBareBlocks(o, t, gen())
  assert.deepStrictEqual([r.orig, r.trans], ['# Önsöz ^gen001\nBir. ^vttirb\n\nİki. ^aaaa02\n', '# Preface ^gen001\nOne. ^vttirb\n\nTwo. ^aaaa02\n'])
  const a = T.align(r.orig, '# Önsöz\nBir, düzeltildi.\n\nİki.\n', gen())
  assert.deepStrictEqual([a.added, a.changed.map(c => c.id)], [[], ['vttirb']])
})

test('pairBareBlocks: a heading with a picture right under it (the id was on the picture line)', () => {
  const o = '# Harita\n![Şekil](a.png){#fig:x} ^g7y5sj\n', t = '# Harita\n![Şekil](a.png){#fig:x} ^g7y5sj\n'
  const r = T.pairBareBlocks(o, t, gen())
  assert.strictEqual(T.dropStrayIds(r.trans), '# Harita ^gen001\n![Şekil](a.png){#fig:x}\n')
  const a = T.align(r.orig, '# Harita\n![Şekil](a.png){#fig:x}\n', gen())
  assert.deepStrictEqual([a.added, a.removed, a.changed], [[], [], []])
})

test('align: a block with no id in the old copy and the same words now stays without one (never added twice)', () => {
  const a = T.align('# Harita\n\nBir. ^aaaa01\n', '# Harita\n\nBir.\n', gen())
  assert.deepStrictEqual([a.text, a.added], ['# Harita\n\nBir. ^aaaa01\n', []])
})

const TR = { group: '.', decimal: ',' }, EN = { group: ',', decimal: '.' }
const flat = list => [...new Set(list.map(n => n[0]))].sort()
test('numbersOf: Turkish and English formats agree; ambiguous 1.000; times and ranges split', () => {
  const tr = T.numbersOf('1.000 kişi, %40, 1914–1918, 3,5 kat, saat 10.30', TR, EN)
  const en = T.numbersOf('1,000 people, 40%, 1914–1918, 3.5 times, at 10:30', EN, TR)
  // every number of each side is there on the other (by one of its readings)
  const has = (a, b) => a.every(n => n.some(v => b.some(m => m.includes(v))))
  assert.ok(has(tr, en) && has(en, tr), JSON.stringify([tr, en]))
  assert.deepStrictEqual(flat(en), ['10', '1000', '1914', '1918', '3.5', '40'])
  const amb = T.numbersOf('1.000', EN, TR)
  assert.ok(amb[0].includes('1') && amb[0].includes('1000'), JSON.stringify(amb))
  assert.deepStrictEqual(flat(T.numbersOf("19. yüzyıl ve 19th century", TR, EN)), ['19'])
})

test('numbersOf: digits in footnote labels, citations, ids, links and attributes are not numbers', () => {
  assert.deepStrictEqual(T.numbersOf('Bir[^onsoz-thr6-1] [@kahneman2011] ![x](a1.png){#fig:x2} [y](http://a.b/3) <http://c.d/4> `x5` ^abc123', TR, EN), [])
  assert.deepStrictEqual(flat(T.numbersOf('[Yıl 1847]{.orig} ve [1848]{.mark}', TR, EN)), ['1847', '1848'])
})

test('footnotesOf / citationsOf: references, not definitions; keys, cross references, no e-mails', () => {
  assert.deepStrictEqual([...T.footnotesOf('Bir[^a] iki[^b-2].')].sort(), ['a', 'b-2'])
  assert.deepStrictEqual([...T.footnotesOf('[^a]: Simon, bkz.[^c]')], ['c'])
  assert.deepStrictEqual([...T.citationsOf('Bkz. [@kahneman2011; -@doe2020, s. 3] ve @fig:harita. ali@site.com')].sort(), ['doe2020', 'fig:harita', 'kahneman2011'])
})

test('termFound: Turkish suffix limit, softening, exact; English suffixes', () => {
  const tr = { agglutinative: true, maxSuffix: 5, softening: true, suffixes: [] }
  const en = { agglutinative: false, maxSuffix: 0, softening: false, suffixes: ['s', 'es', "'s", '’s', 'ed', 'd', 'ing'] }
  assert.strictEqual(T.termFound('Tahmin hatasının etkisi', 'tahmin hatası', tr), true)
  assert.strictEqual(T.termFound('bir değerlendirme', 'değer', tr), false)
  assert.strictEqual(T.termFound('değerleri', 'değer', tr), true)
  assert.strictEqual(T.termFound('Peirce’ün abdüksiyonu', 'peirce', tr), true)
  assert.strictEqual(T.termFound('kitabı okudum', 'kitap', tr), true)
  assert.strictEqual(T.termFound('tuzağına düştü', 'Tuzak', tr), true)
  assert.strictEqual(T.termFound('değerleri', 'değer', tr, true), false)
  assert.strictEqual(T.termFound('the prediction errors', 'prediction error', en), true)
  assert.strictEqual(T.termFound('predictions error', 'prediction error', en), false)
  assert.strictEqual(T.termFound('leaping', 'leap', en), true)
  assert.strictEqual(T.termFound('leapfrog', 'leap', en), false)
  assert.strictEqual(T.termFound('İNDEKS', 'indeks', tr), true)
})

const TRR = { agglutinative: true, maxSuffix: 5, softening: true, suffixes: [] }
const ENR = { agglutinative: false, maxSuffix: 0, softening: false, suffixes: ['s', 'es', "'s", '’s', 'ed', 'd', 'ing'] }
const CK = terms => ({ fmt: EN, origFmt: TR, origRules: TRR, transRules: ENR, terms: terms || [] })
test('checks: only translated groups; untranslated, as is, omitted, stale paragraphs give nothing', () => {
  const orig = '1847 yılında. ^aaaa01\n\n1848 yılında. ^bbbb02\n\n1849 yılında. ^cccc03\n\n1850 yılında. ^dddd04\n'
  const tr = '1847 yılında. ^aaaa01\n\nIn 1900. ^bbbb02\n\nIn 1901. ^dddd04\n'
  const c = T.checks(tr, orig, { same: ['bbbb02'], omit: ['cccc03'], stale: { dddd04: 'x' } }, CK())
  assert.deepStrictEqual(c, { numbers: [], footnotes: [], citations: [], glossary: [] })
})

test('checks: a missing number and an extra one; a lost footnote; a lost citation; a glossary term not carried over', () => {
  const orig = 'Viyana 1847, 3.000 kadın.[^1] ^aaaa01\n\nKahneman [@kahneman2011] tahmin hatasından söz eder. ^bbbb02\n'
  const tr = 'Vienna 1848, 3,000 women. ^aaaa01\n\nKahneman speaks of prediction. ^bbbb02\n'
  const c = T.checks(tr, orig, {}, CK([{ original: 'tahmin hatası', target: 'prediction error; predictive error' }, { original: 'Viyana', target: '' }]))
  assert.deepStrictEqual(c.numbers.map(h => [h.id, h.missing, h.extra]), [['aaaa01', ['1847'], ['1848']]])
  assert.deepStrictEqual(c.footnotes.map(h => [h.id, h.missing, h.extra]), [['aaaa01', ['1'], []]])
  assert.deepStrictEqual(c.citations.map(h => [h.id, h.missing]), [['bbbb02', ['kahneman2011']]])
  assert.deepStrictEqual(c.glossary.map(h => [h.id, h.missing]), [['bbbb02', ['tahmin hatası → prediction error; predictive error']]])
  assert.strictEqual(tr.slice(c.numbers[0].from, c.numbers[0].to), 'Vienna 1848, 3,000 women. ^aaaa01')
  const ok = T.checks('Kahneman [@kahneman2011] speaks of predictive errors. ^bbbb02\n', 'Kahneman [@kahneman2011] tahmin hatasından söz eder. ^bbbb02\n', {}, CK([{ original: 'tahmin hatası', target: 'prediction error; predictive error' }]))
  assert.deepStrictEqual([ok.citations, ok.glossary], [[], []])
})

test('checks: split and merged translations are compared as groups', () => {
  const orig = 'Bir 1847 ve 1848. ^aaaa01\n\nİki 1849. ^bbbb02\n\nÜç 1850. ^cccc03\n'
  const tr = 'One 1847, ^aaaa01\n\nand 1848. ^aaaa01-2\n\nTwo 1849 and three 1850. ^bbbb02 ^cccc03\n'
  assert.deepStrictEqual(T.checks(tr, orig, {}, CK()).numbers, [])
  const bad = T.checks('One 1847, ^aaaa01\n\nand 1848. ^aaaa01-2\n\nTwo 1849 and three. ^bbbb02 ^cccc03\n', orig, {}, CK()).numbers
  assert.deepStrictEqual(bad.map(h => [h.id, h.missing]), [['bbbb02', ['1850']]])
})

test('checks: headings are checked; a term with an exact mark', () => {
  const c = T.checks('# Chapter 2 ^hhhh01\n', '# Bölüm 3 ^hhhh01\n', {}, CK())
  assert.deepStrictEqual(c.numbers.map(h => h.missing), [['3']])
  const g = T.checks('Values. ^aaaa01\n', 'Değerlendirme. ^aaaa01\n', {}, CK([{ original: 'değer', target: 'value', exact: true }]))
  assert.deepStrictEqual(g.glossary, [])
  // a term inside a cross reference key or a footnote label is not the term
  const k = T.checks('See @fig:sicrama-x.[^sicrama] ^aaaa01\n', 'Bkz. @fig:sicrama-x.[^sicrama] ^aaaa01\n', {}, CK([{ original: 'sıçrama', target: 'leap' }]))
  assert.deepStrictEqual(k.glossary, [])
})

test('termFound: Turkish takes inflections, not derivations (the language module\'s suffix grammar)', () => {
  const tr = require('../src/languages').termRules('tr')
  const yes = [['sıçrama', 'sıçramasının'], ['sıçrama', 'Sıçraması\'nda'], ['abdüksiyon', 'abdüksiyonuyla'], ['model', 'modelinizi'], ['model', 'modeliydi'],
    ['bilinç', 'bilincimiz'], ['bilinç', 'bilinçten'], ['zihin', 'zihindeki'], ['örüntü', 'örüntüsünün'], ['çerçeve', 'çerçevelerimizden'], ['tuzak', 'tuzağına'], ['anlatı', 'anlatısına']]
  const no = [['sıçrama', 'sıçramak'], ['model', 'modelleme'], ['model', 'modelleyen'], ['zihin', 'zihinsel'], ['anlatı', 'anlatıyor'], ['anlatı', 'anlatılan'],
    ['anlatı', 'anlatıcı'], ['değer', 'değerli'], ['sezgi', 'sezgisel'], ['algı', 'algılama'], ['bilinç', 'bilinçli'], ['bilinç', 'Bilinçsizce']]
  yes.forEach(([t, w]) => assert.strictEqual(T.termFound(w, t, tr), true, t + ' in ' + w))
  no.forEach(([t, w]) => assert.strictEqual(T.termFound(w, t, tr), false, t + ' not in ' + w))
})

test('checks: 700 paragraphs and 200 glossary terms, quickly', () => {
  const para = i => 'Sıçrama ' + i + ' zihin modeli çerçevesinde bir örüntü ve bilinç, tahmin hatasının etkisi; kitabı okudukça anlatı değişir ve sezgi büyür.'
  const orig = Array.from({ length: 700 }, (_, i) => para(i) + ' ^p' + String(i).padStart(5, '0')).join('\n\n') + '\n'
  const tr = Array.from({ length: 700 }, (_, i) => 'Leap ' + i + ' within the mind model frame. ^p' + String(i).padStart(5, '0')).join('\n\n') + '\n'
  const terms = Array.from({ length: 200 }, (_, i) => ({ original: 'terim' + i + ' kavram', target: 'term' + i })).concat([{ original: 'sıçrama', target: 'leap' }, { original: 'zihin', target: 'mind' }, { original: 'tahmin hatası', target: 'prediction error' }])
  const t0 = Date.now()
  const c = T.checks(tr, orig, {}, CK(terms))
  const ms = Date.now() - t0
  assert.strictEqual(c.glossary.length, 700)
  assert.deepStrictEqual(c.glossary[0].missing, ['tahmin hatası → prediction error'])
  assert.ok(ms < 1500, ms + ' ms')     // ~50 ms here, up to ~400 ms on a slow machine; it took 2 s (cloud) before
})

test('numbersOf: decades, section numbers, British times, bare addresses', () => {
  const pair = (a, b) => T.checks('X ' + b + ' ^aaaa01\n', 'Y ' + a + ' ^aaaa01\n', {}, CK()).numbers
  assert.deepStrictEqual(pair("1990'larda ve 90'lar", '1990s and 90s'), [])
  assert.deepStrictEqual(pair("Tablo 3.2'de", 'Table 3.2'), [])
  assert.deepStrictEqual(pair('saat 10.30', 'at 10.30'), [])
  assert.deepStrictEqual(pair('saat 10.30', 'at 10:30'), [])
  assert.deepStrictEqual(pair('bkz. https://doi.org/10.1037/a0016755 ve www.ornek.org/2020', 'see https://doi.org/10.1037/a0016755 and www.ornek.org/2020'), [])
  assert.deepStrictEqual(pair('1847 yılında', 'in 1848').map(h => [h.missing, h.extra]), [[['1847'], ['1848']]])
})

test('termFound: English regular inflections; Turkish copula after a voiceless consonant, compounds in the plural', () => {
  const en = require('../src/languages').termRules('en'), tr = require('../src/languages').termRules('tr')
  ;[['theory', 'theories'], ['estimate', 'estimating'], ['satisfice', 'satisficing'], ['hypothesis', 'hypotheses'], ['analysis', 'analyses'], ['study', 'studied']].forEach(([t, w]) => assert.strictEqual(T.termFound(w, t, en), true, t + ' in ' + w))
  assert.strictEqual(T.termFound('theorist', 'theory', en), false)
  ;[['süreç', 'süreçtir'], ['kitap', 'kitaptı'], ['tahmin hatası', 'tahmin hataları'], ['tahmin hatası', 'tahmin hatalarının'], ['kitap', 'kitaplarımızdaki']].forEach(([t, w]) => assert.strictEqual(T.termFound(w, t, tr), true, t + ' in ' + w))
  assert.strictEqual(T.termFound('tahmin hatalı', 'tahmin hatası', tr), false)
})

const CC = (query, side, substring) => ({ query, side: side || 'orig', substring: !!substring, origRules: require('../src/languages').termRules('tr'), transRules: require('../src/languages').termRules('en') })
test('concordance: term matching on the Original side; groups; states', () => {
  const orig = 'Değerleri ölçtük. ^aaaa01\n\nBir değerlendirme. ^bbbb02\n\nDeğer yok. ^cccc03\n\nDeğer var. ^dddd04\n\nDeğeri bilinmez. ^eeee05\n'
  const tr = 'We measured the values, ^aaaa01\n\nand more. ^aaaa01-2\n\nBir değerlendirme. ^bbbb02\n\nDeğer var. ^dddd04\n\nIts value is unknown. ^eeee05\n'
  const r = T.concordance(tr, orig, { omit: ['cccc03'], same: ['dddd04'] }, CC('değer'))
  assert.deepStrictEqual(r.map(x => [x.id, x.state]), [['aaaa01', 'done'], ['cccc03', 'omitted'], ['dddd04', 'same'], ['eeee05', 'done']])
  assert.deepStrictEqual(r[0].trans, ['We measured the values,', 'and more.'])
  assert.strictEqual(r[0].orig.slice(r[0].hits[0][0], r[0].hits[0][1]), 'Değerleri')
  assert.deepStrictEqual(r[1].trans, [])
  assert.strictEqual(tr.slice(r[0].from, r[0].to), 'We measured the values, ^aaaa01\n\nand more. ^aaaa01-2')
  assert.strictEqual(r[1].from, null)
  const u = T.concordance(tr, orig, {}, CC('değerlendirme'))
  assert.deepStrictEqual(u.map(x => [x.id, x.state]), [['bbbb02', 'untranslated']])
})

test('concordance: substring; the Translation side; ids, marks and labels not searched', () => {
  const orig = 'Bir değerlendirme.[^n1] ^bbbb02\n\nTahmin hatası. ^cccc03\n'
  const tr = 'An assessment.[^n1] ^bbbb02\n\nPrediction errors [@doe2020]. ^cccc03\n'
  assert.deepStrictEqual(T.concordance(tr, orig, {}, CC('değer', 'orig', true)).map(x => x.id), ['bbbb02'])
  const t = T.concordance(tr, orig, {}, CC('prediction error', 'trans'))
  assert.deepStrictEqual(t.map(x => x.id), ['cccc03'])
  assert.strictEqual(t[0].trans.join('\n\n').slice(t[0].hits[0][0], t[0].hits[0][1]), 'Prediction errors')
  assert.deepStrictEqual(T.concordance(tr, orig, {}, CC('bbbb02', 'orig', true)), [])
  assert.deepStrictEqual(T.concordance(tr, orig, {}, CC('n1', 'trans', true)), [])
  assert.deepStrictEqual(T.concordance(tr, orig, {}, CC('doe2020', 'trans', true)), [])
  assert.deepStrictEqual(T.concordance('[Bir orig.]{.orig} ^aaaa01\n', 'Bir orig. ^aaaa01\n', {}, CC('orig', 'trans', true)).map(x => x.trans), [['Bir orig.']])
})

test('concordance: 700 paragraphs made ready once, then searched quickly', () => {
  const para = i => 'Sıçrama ' + i + ' zihin modeli çerçevesinde bir örüntü ve bilinç, tahmin hatasının etkisi; kitabı okudukça anlatı değişir.'
  const orig = Array.from({ length: 700 }, (_, i) => para(i) + ' ^p' + String(i).padStart(5, '0')).join('\n\n') + '\n'
  const tr = Array.from({ length: 700 }, (_, i) => 'Leap ' + i + ' within the mind model frame. ^p' + String(i).padStart(5, '0')).join('\n\n') + '\n'
  const groups = T.concordanceGroups(tr, orig, {})
  T.concordanceFind(groups, CC('tahmin hatası'))
  const t0 = Date.now()
  const a = T.concordanceFind(groups, CC('tahmin hatası')), b = T.concordanceFind(groups, CC('zebra')), c = T.concordanceFind(groups, CC('mind', 'trans'))
  const ms = Date.now() - t0
  assert.deepStrictEqual([a.length, b.length, c.length], [700, 0, 700])
  assert.ok(ms < 150, ms + ' ms')
})

test('concordance: apostrophes, punctuation in the query, hyphenated terms, a merged block', () => {
  const orig = "O'nun sözü d'Alembert'e. ^aaaa01\n\n“Ehven-i şer” denir; ehven olanı. ^bbbb02\n\nİki. ^cccc03\n"
  const tr = "His word to d'Alembert. ^aaaa01\n\nThe lesser evil, the good enough; two. ^bbbb02 ^cccc03\n"
  const ids = q => T.concordance(tr, orig, {}, CC(q)).map(x => x.id)
  assert.deepStrictEqual(ids("O'nun"), ['aaaa01'])
  assert.deepStrictEqual(ids("d'Alembert"), ['aaaa01'])
  assert.deepStrictEqual(ids('ehven.'), ['bbbb02'])
  assert.deepStrictEqual(ids('“ehven'), ['bbbb02'])
  assert.deepStrictEqual(ids('ehven olanı,'), ['bbbb02'])
  assert.deepStrictEqual(ids('ehven-i şer'), ['bbbb02'])
  const m = T.concordance(tr, orig, {}, CC('iki'))
  assert.deepStrictEqual(m.map(x => [x.id, x.trans]), [['bbbb02', ['The lesser evil, the good enough; two.']]])
  assert.strictEqual(T.termFound('ehven-i şer olur', 'ehven-i şer', require('../src/languages').termRules('tr')), true)
})

console.log(passed + ' passed')
