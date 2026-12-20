// Run: node test/updateCheck.test.js
'use strict'
const assert = require('assert')
const U = require('../src/updateCheck')

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name) } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1 }
}

const URL = 'https://github.com/afifs/mentegraf/releases/tag/v3.1.0'
const BODY = '# Mentegraf v3.1.0 — Release Notes\n\n## Update check\n\ntext\n\n## Licence\n\n# Mentegraf v3.0.0 — Release Notes\n\n## Translation projects\n'

test('compare: leading v, missing parts, numeric order, pre-release below release', () => {
  assert.strictEqual(U.compare('v3.1.0', '3.0.0'), 1)
  assert.strictEqual(U.compare('3.0.0', 'v3.1.0'), -1)
  assert.strictEqual(U.compare('3.1', '3.1.0'), 0)
  assert.strictEqual(U.compare('3.0.10', '3.0.9'), 1)
  assert.strictEqual(U.compare('3.1.0-beta', '3.1.0'), -1)
  assert.strictEqual(U.compare('3.1.0', '3.1.0-beta'), 1)
})

test('parseRelease: version, url, the headings of its own section', () => {
  const r = U.parseRelease({ tag_name: 'v3.1.0', html_url: URL, body: BODY })
  assert.deepStrictEqual(r, { version: '3.1.0', url: URL, headings: ['Update check', 'Licence'] })
})

test('parseRelease: drafts, pre-releases and broken answers give null', () => {
  assert.strictEqual(U.parseRelease({ tag_name: 'v3.1.0', html_url: URL, prerelease: true }), null)
  assert.strictEqual(U.parseRelease({ tag_name: 'v3.1.0', html_url: URL, draft: true }), null)
  assert.strictEqual(U.parseRelease({ html_url: URL }), null)
  assert.strictEqual(U.parseRelease({ tag_name: 'v3.1.0' }), null)
  assert.strictEqual(U.parseRelease({ tag_name: 'nightly', html_url: URL }), null)
  assert.strictEqual(U.parseRelease(null), null)
  assert.strictEqual(U.parseRelease('<html>'), null)
  const r = U.parseRelease({ tag_name: '3.1', html_url: URL })
  assert.deepStrictEqual(r, { version: '3.1', url: URL, headings: [] })
})

test('headingsFor: no section for the version → the first one; at most five', () => {
  assert.deepStrictEqual(U.headingsFor(BODY, '9.9.9'), ['Update check', 'Licence'])
  assert.deepStrictEqual(U.headingsFor(BODY, '3.0.0'), ['Translation projects'])
  const many = '# Mentegraf v4.0.0\n' + [1, 2, 3, 4, 5, 6, 7].map(i => '## H' + i).join('\n')
  assert.deepStrictEqual(U.headingsFor(many, '4.0.0'), ['H1', 'H2', 'H3', 'H4', 'H5'])
  assert.deepStrictEqual(U.headingsFor('', '1.0.0'), [])
  assert.deepStrictEqual(U.headingsFor('# Mentegraf v3.1.0\r\n\r\n## Windows lines\r\n', '3.1.0'), ['Windows lines'])
})

test('decide: newer, same, older, skipped, newer than the skipped one', () => {
  const r = { version: '3.1.0', url: URL, headings: [] }
  assert.strictEqual(U.decide(r, '3.0.0', null, false), 'new')
  assert.strictEqual(U.decide(r, '3.1.0', null, false), 'current')
  assert.strictEqual(U.decide(r, '3.2.0', null, true), 'current')
  assert.strictEqual(U.decide(r, '3.0.0', '3.1.0', false), 'skipped')
  assert.strictEqual(U.decide(r, '3.0.0', '3.1.0', true), 'new', 'asked by hand: shown anyway')
  assert.strictEqual(U.decide(r, '3.0.0', '3.0.5', false), 'new')
})

console.log(passed + ' passed' + (process.exitCode ? ', some FAILED' : ''))
