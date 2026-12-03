// Build src/languages/en-ize.json: what Oxford spelling writes with -ize where traditional
// British spelling writes -ise.
//  verbs, nouns: roots r with r+'ize' (r+'ization') a word of the US dictionary and r+'ise'
//    (r+'isation') one of the British (-ise) dictionary; so advertise, revise, exercise… (always
//    -ise) never are, and NEVER_IZE takes out the few the dictionaries get wrong (prise, apprise).
//  pairs: every other British word whose -is- has a US -iz- twin (organiser/organizer,
//    organisational/organizational, Americanise/Americanize): the -ize spell checker adds the
//    -iz- form modelled on the -is- one, so the style check never asks for a word it rejects.
// Run: npm run build:ize
'use strict'
const fs = require('fs')
const path = require('path')

// New Hart's Rules: always -ise (to prise open, to apprise of); the US dictionary has prize/apprize.
const NEVER_IZE = new Set(['pr', 'appr'])

function stems(pkg) {
  const dic = fs.readFileSync(path.join(__dirname, '..', 'node_modules', pkg, 'index.dic'), 'utf8')
  const set = new Set()
  dic.split(/\r?\n/).slice(1).forEach(l => { const w = l.split('/')[0].trim(); if (w) set.add(w) })
  return set
}

const us = stems('dictionary-en'), gb = stems('dictionary-en-gb')
const verbs = new Set(), nouns = new Set(), pairs = []
gb.forEach(w => {
  let m = /^([A-Za-z]+)ise$/.exec(w)
  if (m && us.has(m[1] + 'ize') && !NEVER_IZE.has(m[1].toLowerCase())) verbs.add(m[1].toLowerCase())
  m = /^([A-Za-z]+)isation$/.exec(w)
  if (m && us.has(m[1] + 'ization') && !NEVER_IZE.has(m[1].toLowerCase())) nouns.add(m[1].toLowerCase())
})
gb.forEach(w => {
  const re = /is(?=[a-z])/g
  let m
  while ((m = re.exec(w))) {
    const root = w.slice(0, m.index).toLowerCase()
    if (!verbs.has(root) && !nouns.has(root)) continue
    const z = w.slice(0, m.index) + 'iz' + w.slice(m.index + 2)
    if (us.has(z) && !gb.has(z) && z !== root + 'ize' && z !== root + 'ization') pairs.push([z, w])
  }
})
pairs.sort((a, b) => (a[0] < b[0] ? -1 : 1))
const out = path.join(__dirname, '..', 'src', 'languages', 'en-ize.json')
fs.writeFileSync(out, JSON.stringify({ source: 'dictionary-en (US) and dictionary-en-gb (-ise), SCOWL 2020.12.07', verbs: [...verbs].sort(), nouns: [...nouns].sort(), pairs }, null, 1) + '\n')
console.log(verbs.size + ' verbs, ' + nouns.size + ' nouns, ' + pairs.length + ' pairs -> ' + path.relative(process.cwd(), out))
