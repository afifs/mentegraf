// Run: node test/tdkWords.test.js
'use strict'
const assert = require('assert')
const W = require('../src/tdkWords')
const T = require('../src/translationCore')
const L = require('../src/languages')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

const words = W.index(['zihin', 'akıl', 'kalem', 'kalma', 'mikrop', 'damgalanma', 'kısıtlama', 'tahmin', 'hata', 'bedensel', 'işaret', 'kitap', 'ağaç', 'kaz', 'buna', 'garip', 'döngü', 'batık', 'maliyet', 'oğul'])
const tr = L.termRules('tr')

test('index: folded entries; from the TDK answer shape too', () => {
  assert.ok(words.has('zihin') && words.has('akil'))
  assert.ok(W.index([{ madde: 'Sıçrama' }]).has('sicrama'))
})

test('lemma: inflections, softening, vowel drop; unknown words as they are', () => {
  const l = w => W.lemma(w, words, tr)
  assert.strictEqual(l('damgalanmayı'), 'damgalanma')
  assert.strictEqual(l('kısıtlamalardan'), 'kısıtlama')
  assert.strictEqual(l('kitabı'), 'kitap')
  assert.strictEqual(l('ağacın'), 'ağaç')
  assert.strictEqual(l('zihni'), 'zihin')
  assert.strictEqual(l('aklın'), 'akıl')
  assert.strictEqual(l('Mikrop'), 'Mikrop')
  assert.strictEqual(l('yokluksal'), 'yokluksal')
})

test('phrase: the words before "(İng. …)" made a term', () => {
  const p = s => W.phrase(s, words, tr)
  assert.strictEqual(p("Deacon'ın yokluksal"), 'yokluksal')
  assert.strictEqual(p('söyleyen Mikrop'), 'Mikrop')
  assert.strictEqual(p('kazlarda damgalanmayı'), 'damgalanma')
  assert.strictEqual(p('değil, kısıtlamalardan'), 'kısıtlama')
  assert.strictEqual(p('tahmin hatası'), 'tahmin hatası')
  assert.strictEqual(p('bedensel işaret'), 'bedensel işaret')
  assert.strictEqual(p('buna garip döngü'), 'garip döngü')
})

test('termFound: vowel drop with the word list; not when the word is another entry', () => {
  const rules = Object.assign({}, tr, { words })
  assert.strictEqual(T.termFound('zihni karışık', 'zihin', rules), true)
  assert.strictEqual(T.termFound('aklın yolu', 'akıl', rules), true)
  assert.strictEqual(T.termFound('oğlunu', 'oğul', rules), true)
  assert.strictEqual(T.termFound('kalma', 'kalem', rules), false)
  assert.strictEqual(T.termFound('zihni', 'zihin', tr), false, 'no list: no vowel drop')
  // a headword with a circumflex (zihnî, resmî) is written apart from the plain form: it does not block
  const withAdj = Object.assign({}, tr, { words: W.index(['zihin', 'zihnî']) })
  assert.strictEqual(T.termFound('zihnin', 'zihin', withAdj), true)
})

test('review: circumflexed headwords, nouns that never drop a vowel, a Set for a list', () => {
  const list = W.index(['zihin', 'zihnî', 'akıl', 'aklî', 'resim', 'resmî', 'bilim', 'ölüm', 'asıl', 'asla'])
  const rules = Object.assign({}, tr, { words: list })
  assert.strictEqual(W.lemma('zihni', list, tr), 'zihin')
  assert.strictEqual(W.lemma('aklıma', list, tr), 'akıl')
  assert.strictEqual(W.lemma('zihnî', list, tr), 'zihnî', 'written with the circumflex: the adjective')
  assert.strictEqual(T.termFound('kişinin zihni', 'zihin', rules), true)
  assert.strictEqual(T.termFound('zihnî bir yorgunluk', 'zihin', rules), false, 'the adjective is not the noun')
  assert.strictEqual(T.termFound('resmî kayıt', 'resim', rules), false)
  assert.strictEqual(T.termFound('bilme isteği', 'bilim', rules), false, 'bilim never drops its vowel')
  assert.strictEqual(T.termFound('ölme korkusu', 'ölüm', rules), false)
  assert.strictEqual(T.termFound('asla', 'asıl', rules), false, 'another headword')
  assert.strictEqual(T.termFound('aslında', 'asıl', rules), true)
  assert.strictEqual(W.lemma('aaa', new Set(['aaa']), tr), 'aaa')
})

test('real-list cases: a headword that is the noun plus ı/i (aklı, kitabi) does not hide the noun', () => {
  const list = W.index(['akıl', 'aklı', 'akli', 'kitap', 'kitabi', 'asıl', 'asla', 'damgalanma'])
  const rules = Object.assign({}, tr, { words: list })
  assert.strictEqual(W.lemma('aklıma', list, tr), 'akıl')
  assert.strictEqual(W.lemma('kitabı', list, tr), 'kitap')
  assert.strictEqual(W.lemma('damgalanmayı', list, tr), 'damgalanma')
  assert.strictEqual(T.termFound('aklın', 'akıl', rules), true)
  assert.strictEqual(T.termFound('asla', 'asıl', rules), false)
})

test('real-list cases: Turkish letters keep headwords apart (kapış/kapı, kaş/kas); ç, ğ and a dropped vowel with softening', () => {
  const list = W.index(['kapı', 'kapış', 'kas', 'kaş', 'ağaç', 'çocuk', 'kayıt', 'kay', 'renk'])
  const rules = Object.assign({}, tr, { words: list })
  assert.strictEqual(W.lemma('kapısı', list, rules), 'kapı')
  assert.strictEqual(W.lemma('kaşını', list, rules), 'kaş')
  assert.strictEqual(W.lemma('kasını', list, rules), 'kas')
  assert.strictEqual(W.lemma('ağacın', list, rules), 'ağaç')
  assert.strictEqual(W.lemma('çocuğun', list, rules), 'çocuk')
  assert.strictEqual(W.lemma('kayda', list, rules), 'kayıt')
  assert.strictEqual(W.lemma('rengi', list, rules), 'renk')
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
