// Run: node test/languages.test.js
'use strict'
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const Languages = require('../src/languages')
const Store = require('../src/projectStore')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-lang-'))
const ids = (lang, style) => Languages.get(lang).rules(Languages.styleFor(lang, style)).map(r => r.id)

// Hits of one rule in one line of text, as [col, len] pairs.
function hits(lang, ruleId, line, style) {
  const r = Store.punctuationIssues(tmp(), { lang, style: Languages.styleFor(lang, style), overrides: { 'manuscript/a.md': line + '\n' } }).rules
  const found = r.find(x => x.rule === ruleId)
  return found ? found.hits.map(h => line.substr(h.col, h.len)) : []
}

test('registry: Turkish and English; an unknown code falls back to Turkish', () => {
  assert.deepStrictEqual(Languages.codes(), ['tr', 'en'])
  assert.strictEqual(Languages.get('xx').code, 'tr')
})

test('tr: the TDK rules, in their old order and with their old ids', () => {
  assert.deepStrictEqual(ids('tr'), ['dash', 'spaceBefore', 'spaceAfter', 'dots', 'conj'])
})

test('a book in English is not checked against the TDK rules', () => {
  const line = 'Bu — bir örnek, ve sonu.'
  assert.ok(hits('tr', 'dash', line).length && hits('tr', 'conj', line).length)
  assert.deepStrictEqual(hits('en', 'dash', line), [])
  assert.deepStrictEqual(hits('en', 'conj', line), [])
})

test('the rules both languages share work in English too', () => {
  assert.deepStrictEqual(hits('en', 'spaceBefore', 'A word , then more.'), [' ,'])
  assert.deepStrictEqual(hits('en', 'dots', 'Wait.. no'), ['..'])
})

test('without a language the check stays Turkish (older callers)', () => {
  const r = Store.punctuationIssues(tmp(), { overrides: { 'manuscript/a.md': 'Bu — bir örnek.\n' } }).rules
  assert.ok(r.some(x => x.rule === 'dash'))
})

test('the -ize roots: Oxford verbs and nouns, never the verbs that are always -ise', () => {
  const ize = require('../src/languages/en-ize.json')
  ;['organ', 'real', 'recogn', 'apolog'].forEach(r => assert.ok(ize.verbs.includes(r), r))
  ;['advert', 'rev', 'exerc', 'comprom', 'surpr', 'superv', 'dev'].forEach(r => assert.ok(!ize.verbs.includes(r), r))
  assert.ok(ize.nouns.includes('organ') && ize.nouns.includes('real'))
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
