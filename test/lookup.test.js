// Run: node test/lookup.test.js
'use strict'
const assert = require('assert')
const Lookup = require('../src/lookup')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

test('lookup: the default list, by the pane\'s language; words encoded', () => {
  const ids = (w, a, b) => Lookup.linksFor(w, a, b).map(l => l.id)
  assert.deepStrictEqual(ids('sıçrama', 'tr', 'en'), ['tureng', 'tdk'])
  assert.deepStrictEqual(ids('leap', 'en', 'tr'), ['tureng', 'oxford'])
  assert.deepStrictEqual(ids('Sprung', 'de', 'en'), ['tureng'])
  assert.deepStrictEqual(ids('saut', 'fr', 'de'), [])
  const t = Lookup.linksFor('tahmin hatası', 'tr', 'en')
  assert.strictEqual(t[0].url, 'https://tureng.com/en/turkish-english/tahmin%20hatas%C4%B1')
  assert.deepStrictEqual([t[1].url, t[1].inApp], ['tdk:app', true])
  assert.strictEqual(t[1].word, 'tahmin hatası')
  assert.strictEqual(Lookup.linksFor('leap', 'en', 'tr')[1].url, 'https://www.oxfordlearnersdictionaries.com/definition/english/leap')
  assert.strictEqual(Lookup.linksFor('Sprung', 'de', 'en')[0].url, 'https://tureng.com/en/german-english/Sprung')
  assert.deepStrictEqual(Lookup.linksFor('  ', 'tr', 'en'), [])
  assert.ok(Lookup.defaults().some(d => d.id === 'cambridge' && d.on === false))
})

test('lookup: a list of one\'s own: off items, other languages, addresses checked', () => {
  const items = [
    { id: 'a', label: 'Collins', lang: 'en', url: 'https://www.collinsdictionary.com/dictionary/english/{q}', on: true },
    { id: 'b', label: 'Off', lang: 'en', url: 'https://x.org/{q}', on: false },
    { id: 'c', label: 'Bad', lang: 'en', url: 'javascript:alert(1)//{q}', on: true },
    { id: 'd', label: 'NoQ', lang: 'en', url: 'https://x.org/', on: true },
    { id: 'e', label: 'Any', lang: '*', url: 'https://y.org/{q}', on: true }
  ]
  assert.deepStrictEqual(Lookup.linksFor('leap', 'en', 'tr', items).map(l => l.label), ['Collins', 'Any'])
  assert.deepStrictEqual(Lookup.clean(items).map(i => [i.id, i.ok]), [['a', true], ['b', true], ['c', false], ['d', false], ['e', true]])
  assert.deepStrictEqual(Lookup.clean('nonsense'), Lookup.defaults())
})

test('tdkEntries: the meanings of a TDK answer, plain; nothing found', () => {
  const answer = [{ madde: 'sezgi', anlamlarListe: [
    { anlam_sira: '1', anlam: 'Sezme yeteneği; sezi', ozelliklerListe: [{ tam_adi: 'isim' }], orneklerListe: [{ ornek: 'Sezgisi güçlüdür.', yazar: [{ tam_adi: 'Yazar' }] }] },
    { anlam_sira: '2', anlam: '<b>Önsezi</b>' }] }]
  assert.deepStrictEqual(Lookup.tdkEntries(answer), [{ word: 'sezgi', meanings: [
    { n: '1', text: 'Sezme yeteneği; sezi', kinds: ['isim'], examples: ['Sezgisi güçlüdür. (Yazar)'] },
    { n: '2', text: '<b>Önsezi</b>', kinds: [], examples: [] }] }])
  assert.deepStrictEqual(Lookup.tdkEntries({ error: 'Sonuç bulunamadı' }), [])
  assert.deepStrictEqual(Lookup.tdkEntries(null), [])
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
