// indexer.js — index entries from the map, for a Word book (main process).
//
// The author marks index entries by hand in the texts:
//   [geri besleme]{.dizin}                       a term; the entry is the words
//   [geri beslemenin]{.dizin ad="Geri besleme"}  the entry spelled out
//   [olumsuz]{.dizin ad="Geri besleme" alt="olumsuz"}   a subentry
//   [Peirce]{.kisi}                              a person, institution or event (index of names)
// and the map adds the rest: for every node chosen for the index (terms and concepts, people…) the
// first place in each paragraph where one of its names occurs gets a mark of its own when the book
// is compiled. The texts themselves are not changed. Word turns the marks into index entries (XE)
// and builds the indexes with page numbers.
//
// entries: [{ entry: 'Peirce, Charles Sanders', kind: 't' | 'k', names: ['Charles Sanders Peirce', 'Peirce'] }]
'use strict'

const { foldText } = require('./projectStore')

const LETTER = /[\p{L}\p{M}\p{N}]/u
// A manual mark: [words]{.dizin …} or [words]{.kisi …}
const MANUAL = /\[((?:[^\[\]\n]|\[[^\[\]\n]*\])*)\]\{([^}\n]*\.(?:dizin|kisi)\b[^}\n]*)\}/g

// Not prose: footnote and citation keys, {attributes}, link targets, autolinks, URLs, passage IDs,
// `code`, @fig: references. Blanked with spaces, so positions still match the line.
const NOT_PROSE = /\[\^[^\]\s]*\]|\[[^\][\n]*@[^\][\n]*\]|\{[^}\n]*\}|\]\([^)\s]*\)|<[^>\s]*>|https?:\/\/\S+|\s\^[a-z0-9]{4,12}\s*$|`[^`\n]*`|@[A-Za-z0-9_:.-]+/g

// Lines that hold no running text: headings, images, tables, rules, comments, raw blocks.
function skipLine(line) { return /^\s*(#|!\[|\||-{3,}\s*$|\*{3,}\s*$|<!--|:::|```|~~~)/.test(line) }

function attr(s) { return String(s).replace(/["\\]/g, c => (c === '"' ? '”' : '/')).replace(/\s+/g, ' ').trim() }

// Can the folded name stand at `at` in the folded line? It must start a word. The word may go on with
// a suffix (Turkish): a person's name only after an apostrophe (Peirce'in), a term with up to six
// letters (geri beslemenin), also when its last k, p, t, ç softens (karmaşıklık → karmaşıklığın).
// Short names (under four letters) must stand alone.
function fits(f, at, q, person) {
  if (at > 0 && LETTER.test(f[at - 1])) return 0
  const end = at + q.length
  if (f.slice(at, end) === q) return after(f, end, q, person) ? q.length : 0
  if (person || q.length < 4) return 0
  const last = q[q.length - 1], soft = { k: 'g', p: 'b', t: 'd', c: 'c' }[last]
  if (!soft || f.slice(at, end - 1) !== q.slice(0, -1) || f[end - 1] !== soft) return 0
  return after(f, end, q, false, true) ? q.length : 0
}
function after(f, end, q, person, mustGoOn) {
  let n = 0
  while (end + n < f.length && LETTER.test(f[end + n])) n++
  if (!n) return !mustGoOn
  if (person || q.length < 4) return false
  return n <= 6
}

// Add the map's index marks to the book's Markdown. Returns { markdown, added }.
function mark(markdown, entries) {
  const list = (entries || []).filter(e => e && e.entry && Array.isArray(e.names)).map(e => ({
    entry: String(e.entry), kind: e.kind === 'k' ? 'k' : 't',
    names: e.names.map(n => foldText(String(n || '').replace(/\s+/g, ' ').trim())).filter(n => n.length >= 2)
      .sort((a, b) => b.length - a.length)
  })).filter(e => e.names.length)
  const text = String(markdown || '').replace(/\r\n?/g, '\n')
  if (!list.length) return { markdown: text, added: 0 }
  const byFolded = new Map()
  list.forEach(e => e.names.forEach(n => { if (!byFolded.has(n)) byFolded.set(n, e) }))

  const lines = text.split('\n')
  const inserts = lines.map(() => [])
  let added = 0, fence = null, para = []

  function flush() {
    if (!para.length) return
    const done = new Set()
    // Manual marks count for their paragraph, and a mark without ad="…" takes the entry of the
    // name it starts with (so "[Peirce'in]{.kisi}" is indexed as "Peirce, Charles Sanders").
    para.forEach(i => {
      let m
      MANUAL.lastIndex = 0
      while ((m = MANUAL.exec(lines[i]))) {
        const ad = /\bad="([^"]*)"/.exec(m[2])
        const f = foldText(ad ? ad[1] : m[1])
        const e = list.find(x => x.names.some(n => fits(f, 0, n, x.kind === 'k')) || foldText(x.entry) === f)
        if (e) {
          done.add(e)
          if (!ad) inserts[i].push({ at: m.index + m[0].length - 1, text: ' ad="' + attr(e.entry) + '"' })
        }
      }
    })
    para.forEach(i => {
      const line = lines[i]
      const blank = line.replace(MANUAL, all => ' '.repeat(all.length)).replace(NOT_PROSE, all => ' '.repeat(all.length))
        .replace(/^\[\^[^\]]*\]:/, all => ' '.repeat(all.length))
      const f = foldText(blank)
      const taken = []
      list.forEach(e => {
        if (done.has(e)) return
        for (const q of e.names) {
          let at = f.indexOf(q.slice(0, Math.max(1, q.length - 1)))
          while (at >= 0) {
            const len = fits(f, at, q, e.kind === 'k')
            if (len && !taken.some(t => at < t[1] && at + len > t[0])) {
              taken.push([at, at + len])
              inserts[i].push({ at, text: '[' })
              inserts[i].push({ at: at + len, text: ']{.' + (e.kind === 'k' ? 'kisi' : 'dizin') + ' ad="' + attr(e.entry) + '"}' })
              done.add(e); added++
              return
            }
            at = f.indexOf(q.slice(0, Math.max(1, q.length - 1)), at + 1)
          }
        }
      })
    })
    para = []
  }

  lines.forEach((line, i) => {
    const fm = /^\s*(`{3,}|~{3,})/.exec(line)
    if (fm) { flush(); if (!fence) fence = fm[1][0]; else if (fm[1][0] === fence) fence = null; return }
    if (fence) return
    if (!line.trim()) { flush(); return }
    if (skipLine(line)) { flush(); return }
    if (/^\[\^[^\]]*\]:/.test(line)) flush()          // a footnote text is a paragraph of its own
    para.push(i)
  })
  flush()

  const out = lines.map((line, i) => {
    const ins = inserts[i]
    if (!ins.length) return line
    ins.sort((a, b) => b.at - a.at || (a.text === '[' ? 1 : -1))
    let s = line
    ins.forEach(x => { s = s.slice(0, x.at) + x.text + s.slice(x.at) })
    return s
  })
  return { markdown: out.join('\n'), added }
}

module.exports = { mark, fits }
