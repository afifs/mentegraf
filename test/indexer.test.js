// Run: node test/indexer.test.js
'use strict'
const assert = require('assert')
const I = require('../src/indexer')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
const T = (entry, ...names) => ({ entry, kind: 't', names: names.length ? names : [entry] })
const K = (entry, ...names) => ({ entry, kind: 'k', names })

test('a term is marked where it starts a word, also with a Turkish suffix', () => {
  const r = I.mark('Olumsuz geri beslemenin etkisi.\n', [T('Geri besleme')])
  assert.strictEqual(r.markdown, 'Olumsuz [geri besleme]{.dizin ad="Geri besleme"}nin etkisi.\n')
  assert.strictEqual(r.added, 1)
})

test('a softened last letter still counts (karmaşıklık → karmaşıklığın)', () => {
  const r = I.mark('Karmaşıklığın doğası.\n', [T('Karmaşıklık')])
  assert.ok(r.markdown.startsWith('[Karmaşıklığ]{.dizin ad="Karmaşıklık"}ın'), r.markdown)
})

test('not inside another word, and short names must stand alone', () => {
  assert.strictEqual(I.mark('Karmaşık bir kar.\n', [T('Kar')]).markdown, 'Karmaşık bir [kar]{.dizin ad="Kar"}.\n')
  assert.strictEqual(I.mark('Ağaçlar.\n', [T('Ağ')]).added, 0)
  assert.strictEqual(I.mark('Geri beslemelerimizdekiler.\n', [T('Geri besleme')]).added, 0, 'more than six letters after')
})

test('people: only the whole name or the name with an apostrophe suffix', () => {
  const e = [K('Peirce, Charles Sanders', 'Charles Sanders Peirce', 'Peirce')]
  assert.strictEqual(I.mark("Peirce'in görüşü.\n", e).markdown, '[Peirce]{.kisi ad="Peirce, Charles Sanders"}\'in görüşü.\n')
  assert.strictEqual(I.mark('Peirceian değil.\n', e).added, 0)
  assert.ok(I.mark('Charles Sanders Peirce yazdı.\n', e).markdown.startsWith('[Charles Sanders Peirce]{.kisi'), 'longest name first')
})

test('once per paragraph and entry; every paragraph and footnote on its own', () => {
  const md = 'Geri besleme ve yine geri besleme.\nAynı paragraf: geri besleme.\n\nYeni paragraf: geri besleme.\n\n[^c1-1]: Dipnotta geri besleme.\n'
  const r = I.mark(md, [T('Geri besleme')])
  assert.strictEqual(r.added, 3, r.markdown)
  assert.ok(r.markdown.includes('[^c1-1]: Dipnotta [geri besleme]{.dizin'), r.markdown)
})

test('headings, images, code, citations and references are left alone', () => {
  const md = '# Geri besleme\n\n![Geri besleme](../assets/a.png){#fig:geri-besleme}\n\n```\ngeri besleme\n```\n\n[@geri2020] ve @fig:geri-besleme, `geri besleme`.\n'
  assert.strictEqual(I.mark(md, [T('Geri besleme'), T('Geri', 'geri')]).added, 0)
})

test('a manual mark counts for its paragraph and gets the entry of the name it starts with', () => {
  const e = [K('Peirce, Charles Sanders', 'Charles Sanders Peirce', 'Peirce')]
  const r = I.mark("[Peirce'in]{.kisi} görüşü; Peirce yine.\n", e)
  assert.strictEqual(r.markdown, "[Peirce'in]{.kisi ad=\"Peirce, Charles Sanders\"} görüşü; Peirce yine.\n")
  assert.strictEqual(r.added, 0)
  const own = I.mark('[döngü]{.dizin ad="Kendi"} ve geri besleme.\n', [T('Geri besleme')])
  assert.ok(own.markdown.includes('{.dizin ad="Kendi"}') && own.added === 1, own.markdown)
})

test('quotes in an entry cannot break the attribute', () => {
  const r = I.mark('Bir "ad" ve Ali.\n', [K('Ali "Deli"', 'Ali')])
  assert.ok(r.markdown.includes('ad="Ali ”Deli”"'), r.markdown)
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
