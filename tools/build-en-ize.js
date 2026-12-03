// Build src/languages/en-ize.json: the roots of English verbs (and their -ization nouns) that
// Oxford spelling writes with -ize where traditional British spelling writes -ise.
// A root r is listed when r+'ize' is a word of the US dictionary and r+'ise' one of the British
// (-ise) dictionary; so advertise, revise, exercise… (always -ise) never are.
// Run: npm run build:ize
'use strict'
const fs = require('fs')
const path = require('path')

function stems(pkg) {
  const dic = fs.readFileSync(path.join(__dirname, '..', 'node_modules', pkg, 'index.dic'), 'utf8')
  const set = new Set()
  dic.split(/\r?\n/).slice(1).forEach(l => { const w = l.split('/')[0].trim(); if (w) set.add(w) })
  return set
}

const us = stems('dictionary-en'), gb = stems('dictionary-en-gb')
const verbs = [], nouns = []
us.forEach(w => {
  let m = /^([a-z]+)ize$/.exec(w)
  if (m && gb.has(m[1] + 'ise')) verbs.push(m[1])
  m = /^([a-z]+)ization$/.exec(w)
  if (m && gb.has(m[1] + 'isation')) nouns.push(m[1])
})
verbs.sort(); nouns.sort()
const out = path.join(__dirname, '..', 'src', 'languages', 'en-ize.json')
fs.writeFileSync(out, JSON.stringify({ source: 'dictionary-en (US) and dictionary-en-gb (-ise), SCOWL 2020.12.07', verbs, nouns }, null, 1) + '\n')
console.log(verbs.length + ' verbs, ' + nouns.length + ' nouns -> ' + path.relative(process.cwd(), out))
