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

// ───────── English ─────────
const en = (rule, line, style) => hits('en', rule, line, style)

test('en: the profiles; Oxford and MHRA agree, "own" takes the project\'s choices', () => {
  const ox = Languages.styleFor('en', { profile: 'oxford' })
  assert.deepStrictEqual(ox, { profile: 'oxford', quotes: 'single', spelling: 'ize', serialComma: true, dash: 'en-spaced', titleStops: false })
  assert.deepStrictEqual(Object.assign({}, Languages.styleFor('en', { profile: 'mhra' }), { profile: 'oxford' }), ox)
  assert.strictEqual(Languages.styleFor('en', { profile: 'own', quotes: 'double' }).quotes, 'double')
  assert.strictEqual(Languages.styleFor('en', {}).profile, 'oxford')
  assert.deepStrictEqual(ids('en'), ['spaceBefore', 'spaceAfter', 'dots', 'en_quotes', 'en_ize', 'en_serial', 'en_dash', 'en_titles'])
})

test('en_quotes: double quotes outside a single-quoted quotation; apostrophes are not quotes', () => {
  assert.deepStrictEqual(en('en_quotes', 'He said “yes” at once.'), ['“'])
  assert.deepStrictEqual(en('en_quotes', 'He said "yes" at once.'), ['"'])
  assert.deepStrictEqual(en('en_quotes', 'She wrote: ‘He said “yes” at once.’'), [])
  assert.deepStrictEqual(en('en_quotes', 'It’s Dickens’s book, from the ’90s.'), [])
  assert.deepStrictEqual(en('en_quotes', 'The students’ books and “this”.'), ['“'])
  assert.deepStrictEqual(en('en_quotes', 'He said ‘yes’ at once.', { profile: 'own', quotes: 'double' }), ['‘'])
})

test('en_ize: -ise forms of Oxford -ize verbs; never the verbs that are always -ise', () => {
  assert.deepStrictEqual(en('en_ize', 'They organised it; Realisation came while recognising it.'), ['organised', 'Realisation', 'recognising'])
  assert.deepStrictEqual(en('en_ize', 'We advertise, revised, exercise, compromise, were surprised, organized, analyse.'), [])
  assert.deepStrictEqual(en('en_ize', 'They analyzed it.'), ['analyzed'])
  assert.deepStrictEqual(en('en_ize', 'They organized it.', { profile: 'own', spelling: 'ise' }), ['organized'])
  assert.deepStrictEqual(en('en_ize', 'They analyzed it.', { profile: 'own', spelling: 'ise' }), ['analyzed'])
})

test('en_serial: a list of three without the serial comma (to review)', () => {
  assert.deepStrictEqual(en('en_serial', 'The flag is red, white and blue.').length, 1)
  assert.deepStrictEqual(en('en_serial', 'The flag is red, white, and blue.'), [])
  assert.deepStrictEqual(en('en_serial', 'I came and saw it.'), [])
  assert.deepStrictEqual(en('en_serial', 'However, John and Mary left.'), [])
  assert.deepStrictEqual(en('en_serial', 'The flag is red, white, and blue.', { profile: 'own', serialComma: false }).length, 1)
})

test('en_dash: spaced en rule as the dash; en rule in ranges', () => {
  assert.deepStrictEqual(en('en_dash', 'A word—another word.'), ['—'])
  assert.deepStrictEqual(en('en_dash', 'A word - another word.'), [' - '])
  assert.deepStrictEqual(en('en_dash', 'In 1990-1995 it grew.'), ['1990-1995'])
  assert.deepStrictEqual(en('en_dash', 'A word – another, a well-known one, in 1990–1995.'), [])
})

test('en_titles: Dr, Mr, Mrs, Ms, St without a full stop', () => {
  assert.deepStrictEqual(en('en_titles', 'Dr. Smith met Mrs. Jones.'), ['Dr.', 'Mrs.'])
  assert.deepStrictEqual(en('en_titles', 'Dr Smith met Mrs Jones.'), [])
})

test('en_serial: introductory clauses and short clauses with "and" are not lists', () => {
  ;['After dinner, we talked and laughed.', 'In the end, intuition and reason agree.', 'As Kahneman notes, fast thinking and slow thinking differ.',
    'For a moment, nobody spoke or moved.', 'Later that year, Simon and Newell published it.', 'I said, my dear, that you and I agree.']
    .forEach(l => assert.deepStrictEqual(en('en_serial', l), [], l))
  ;['I was tired, hungry and cold.', 'Smith, Jones and Brown wrote it.', 'The flag is red, white and blue.']
    .forEach(l => assert.strictEqual(en('en_serial', l).length, 1, l))
})

test('en_ize: prise and apprise are always -ise; prize is right in -ise spelling', () => {
  assert.deepStrictEqual(en('en_ize', 'They prise it open and apprise him of it.'), [])
  assert.deepStrictEqual(en('en_ize', 'She won the Nobel Prize and other prizes.', { profile: 'own', spelling: 'ise' }), [])
})

test('en_dash: a spaced em rule is not the British dash', () => {
  assert.deepStrictEqual(en('en_dash', 'A word — another word.'), [' — '])
  assert.deepStrictEqual(en('en_dash', 'On 2026-12-03 a word — another.', { profile: 'own', dash: 'em-closed' }), [' — '])
})

test('language rules for translation checks: number format, term rules, gloss hint', () => {
  assert.deepStrictEqual(Languages.numberFormat('tr'), { group: '.', decimal: ',' })
  assert.deepStrictEqual(Languages.numberFormat('en'), { group: ',', decimal: '.' })
  assert.deepStrictEqual(Languages.numberFormat('xx'), { group: ',', decimal: '.' })
  const trr = Languages.termRules('tr')
  assert.deepStrictEqual([trr.agglutinative, trr.maxSuffix, trr.softening, trr.suffixes], [true, 12, true, []])
  assert.ok(trr.suffixRe.test('sinin') && !trr.suffixRe.test('sel'))
  assert.deepStrictEqual(Languages.termRules('en').suffixes, ['s', 'es', "'s", '’s', 'ed', 'd', 'ing'])
  assert.deepStrictEqual(Languages.termRules('de'), { agglutinative: false, maxSuffix: 0, softening: false, suffixes: [] })
  assert.strictEqual(Languages.glossHint('en'), null)
  const re = Languages.glossHint('tr'), text = 'bedensel işaret (İng. *somatic marker*) ve kumar (İng. _Iowa Gambling Task_, IGT)'
  assert.deepStrictEqual([...text.matchAll(re)].map(m => m[1]), ['somatic marker', 'Iowa Gambling Task'])
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
