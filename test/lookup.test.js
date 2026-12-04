// Run: node test/lookup.test.js
'use strict'
const assert = require('assert')
const Lookup = require('../src/lookup')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

test('lookup: links by language pair, words encoded', () => {
  const ids = (w, a, b) => Lookup.linksFor(w, a, b).map(l => l.id)
  assert.deepStrictEqual(ids('sıçrama', 'tr', 'en'), ['tureng', 'tdk'])
  assert.deepStrictEqual(ids('leap', 'en', 'tr'), ['tureng', 'cambridge'])
  assert.deepStrictEqual(ids('Sprung', 'de', 'en'), ['tureng'])
  assert.deepStrictEqual(ids('leap', 'en', 'de'), ['tureng', 'cambridge'])
  assert.deepStrictEqual(ids('saut', 'fr', 'de'), [])
  const t = Lookup.linksFor('tahmin hatası', 'tr', 'en')
  assert.strictEqual(t[0].url, 'https://tureng.com/en/turkish-english/tahmin%20hatas%C4%B1')
  assert.ok(t[1].url.startsWith('https://sozluk.gov.tr/') && t[1].url.endsWith('tahmin%20hatas%C4%B1'))
  assert.strictEqual(Lookup.linksFor('leap', 'en', 'tr')[1].url, 'https://dictionary.cambridge.org/dictionary/english/leap')
  assert.strictEqual(Lookup.linksFor('Sprung', 'de', 'en')[0].url, 'https://tureng.com/en/german-english/Sprung')
  assert.deepStrictEqual(Lookup.linksFor('  ', 'tr', 'en'), [])
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
