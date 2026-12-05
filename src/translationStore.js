// translationStore.js — builds a translation project on disk (main process only).
//
// A translation project is an ordinary folder project (projectStore.js) whose manifest says
// "kind": "translation". Besides the usual folders it keeps a copy of the Original:
//
//   original/original.json          where the Original came from, when, and its chapters
//   original/<text path>            the Original's texts, every block with an id (^abc123)
//   manuscript/…                    the Translation: at first the same text, written over
//
// The Original itself is only ever read. Its texts get their ids in the copy, never in place.
'use strict'

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const ProjectStore = require('./projectStore')
const ProjectFormat = require('./projectFormat')
const T = require('./translationCore')
const Languages = require('./languages')
const TdkWords = require('./tdkWords')
const { stripFrontMatter } = require('./compiler')

const DEFAULT_TYPES = require('./config/categories.json')
const DEFAULT_CONNECTIONS = require('./config/connections.json')

// The TDK word list (main.js loads and refreshes it; tdkWords.js): folded headword → headword, or
// null. With it, Turkish terms also match with a dropped vowel (zihin → zihni) and the glossary
// suggestions find the Turkish term's bounds and bare form.
let turkishWords = null
function setTurkishWords(list) { turkishWords = list instanceof Map ? list : (list ? TdkWords.index(list) : null) }
function rulesFor(lang) {
  const r = Languages.termRules(lang)
  if (lang === 'tr' && turkishWords && turkishWords.size) r.words = turkishWords
  return r
}

// The last checks of every chapter (progress), by project folder and text path: { sig, value }.
const checkCache = new Map()

function err(code, message) { const e = new Error(message); e.code = code; return e }

function inside(child, parent) {
  const rel = path.relative(path.resolve(parent), path.resolve(child))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function checkTarget(dir, originalPath) {
  if (originalPath && inside(dir, originalPath)) {
    throw err('inside-original', 'The translation project cannot be inside the Original project.')
  }
  const problem = ProjectStore.checkNewProjectDir(dir)
  if (problem) throw err(problem, problem === 'not-empty' ? 'The folder for the translation project is not empty.' : 'Not a folder: ' + dir)
}

// An Original text as it goes into the copy: no metadata block, LF line ends, every block an id.
function prepare(text) {
  const body = stripFrontMatter(String(text || '').replace(/^﻿/, '')).replace(/\r\n/g, '\n').trim()
  return body ? T.ensureIds(body + '\n').text : ''
}

function chapterNode(id, label, fragment, type) {
  return { data: { id, label, type: type || 'chapter', fragment, status: 'idea', description: '', notes: '', tags: [] }, position: { x: 0, y: 0 } }
}

// Write the texts, then the project (manifest last: a manifest on disk means it is complete).
function write(dir, { project, texts, info }) {
  fs.mkdirSync(dir, { recursive: true })
  texts.forEach(t => {
    ProjectStore.atomicWrite(path.join(dir, 'original', t.path), t.text)
    ProjectStore.atomicWrite(path.join(dir, t.path), t.text)
  })
  ProjectStore.atomicWrite(path.join(dir, 'original', 'original.json'), JSON.stringify(info, null, 2) + '\n')
  // positions on a grid, so that the map (hidden in a translation project) stays tidy
  project.elements.nodes.forEach((n, i) => { n.position = { x: 0, y: i * 90 }; n.data.x = 0; n.data.y = i * 90 })
  ProjectStore.writeProject(dir, project)
}

function now() { return new Date().toISOString() }

// From a Mentegraf project (its book plan): the chapters the book includes, in plan order.
function fromProject(originalDir, dir, opts) {
  opts = opts || {}
  checkTarget(dir, originalDir)
  const orig = ProjectStore.readProject(originalDir).project       // reads only
  const byId = {}
  orig.elements.nodes.forEach(n => { byId[n.data.id] = n.data })
  const nodes = [], texts = [], chapters = [], warnings = []

  function take(item, part) {
    if (item.kind === 'part') {
      const children = (item.children || []).map(c => take(c, item.title)).filter(Boolean)
      return { id: item.id, kind: 'part', title: item.title, children }
    }
    if (item.include === false) return null
    const d = byId[item.node]
    if (!d) return null
    const fragment = typeof d.fragment === 'string' ? d.fragment : null
    nodes.push(chapterNode(d.id, d.label, fragment, d.type))
    if (fragment) {
      let text = null
      try { const r = ProjectStore.readFragment(originalDir, fragment); text = r.exists ? r.text : null } catch (e) { text = null }
      if (text == null) warnings.push({ kind: 'missing-text', file: fragment })
      else texts.push({ path: fragment, text: prepare(text) })
    }
    chapters.push({ key: d.id, title: d.label, file: fragment, part: part || null })
    const children = (item.children || []).map(c => take(c, part)).filter(Boolean)
    return { id: d.id, kind: 'node', node: d.id, include: true, children }
  }
  const items = ((orig.manuscript && orig.manuscript.items) || []).map(it => take(it, null)).filter(Boolean)
  const title = (orig.manuscript && orig.manuscript.title) || path.basename(originalDir)
  const cfg = orig.config || {}
  const project = {
    version: ProjectFormat.CURRENT_VERSION, app: 'Mentegraf', lang: opts.targetLang || 'en',
    kind: 'translation',
    translation: { originalLang: orig.lang || 'tr', targetLang: opts.targetLang || 'en', originalTitle: title },
    config: {
      categories: cfg.categories && cfg.categories.length ? cfg.categories : DEFAULT_TYPES,
      connectionTypes: cfg.connectionTypes && cfg.connectionTypes.length ? cfg.connectionTypes : DEFAULT_CONNECTIONS,
      // the Original's export settings, but the book is in the Translation's language
      nodeSizing: true, settings: {}, export: Object.assign({}, cfg.export && typeof cfg.export === 'object' ? cfg.export : {}, { language: opts.targetLang || 'en' })
    },
    elements: { nodes, edges: [] },
    manuscript: { title, items }
  }
  const info = { origin: { kind: 'mentegraf', path: path.relative(dir, originalDir).split(path.sep).join('/'), imported: now() }, chapters }
  write(dir, { project, texts, info })
  const assets = path.join(originalDir, 'assets')
  if (fs.existsSync(assets)) fs.cpSync(assets, path.join(dir, 'assets'), { recursive: true, force: false, errorOnExist: false })
  return { chapters: chapters.length, warnings }
}

// From one Markdown file (a book Pandoc made from EPUB or DOCX, say): chapters at headings of
// opts.level, parts at the headings above.
function fromMarkdown(mdFile, dir, opts) {
  opts = opts || {}
  checkTarget(dir, null)
  const md = stripFrontMatter(fs.readFileSync(mdFile, 'utf8').replace(/^﻿/, '')).replace(/\r\n/g, '\n')
  const level = opts.level || T.topHeadingLevel(md)
  const split = T.splitChapters(md, level)
  const list = (split.pre ? [{ title: opts.preTitle || 'Ön metin', body: split.pre, part: null, pre: true }] : []).concat(split.chapters)
  const nodes = [], texts = [], chapters = [], items = [], taken = new Set(), warnings = []
  let partItem = null
  list.forEach(ch => {
    const id = ProjectFormat.newId('n')
    const tail = id.replace(/[^A-Za-z0-9]/g, '').slice(-4).toLowerCase()
    let rel = 'manuscript/' + ProjectStore.slugify(ch.title) + '-' + tail + '.md', i = 2
    while (taken.has(rel)) rel = rel.replace(/(-\d+)?\.md$/, '-' + (i++) + '.md')
    taken.add(rel)
    nodes.push(chapterNode(id, ch.title, rel))
    texts.push({ path: rel, text: prepare(ch.body) })
    chapters.push(Object.assign({ key: id, title: ch.title, file: rel, part: ch.part }, ch.pre ? { pre: true } : {}))
    if (/!\[[^\]]*\]\((?!https?:)[^)]+\)/.test(ch.body)) warnings.push({ kind: 'pictures', file: rel })
    const item = { id, kind: 'node', node: id, include: true, children: [] }
    if (ch.part) {
      if (!partItem || partItem.title !== ch.part) { partItem = { id: ProjectFormat.newId('part'), kind: 'part', title: ch.part, children: [] }; items.push(partItem) }
      partItem.children.push(item)
    } else { partItem = null; items.push(item) }
  })
  const title = opts.title || path.basename(mdFile).replace(/\.\w+$/, '')
  const project = {
    version: ProjectFormat.CURRENT_VERSION, app: 'Mentegraf', lang: opts.targetLang || 'tr',
    kind: 'translation',
    translation: { originalLang: opts.originalLang || 'en', targetLang: opts.targetLang || 'tr', originalTitle: title },
    config: { categories: DEFAULT_TYPES, connectionTypes: DEFAULT_CONNECTIONS, nodeSizing: true, settings: {}, export: { language: opts.targetLang || 'tr' } },
    elements: { nodes, edges: [] },
    manuscript: { title, items }
  }
  const info = { origin: { kind: 'markdown', path: path.relative(dir, mdFile).split(path.sep).join('/'), imported: now(), level }, chapters }
  write(dir, { project, texts, info })
  return { chapters: chapters.length, warnings }
}

// Line and column (1-based line, 0-based column) of an offset, and the length up to the line end.
function place(text, from, to) {
  const before = text.slice(0, from), line = before.split('\n').length
  const col = from - (before.lastIndexOf('\n') + 1)
  const end = text.indexOf('\n', from)
  const lineEnd = end < 0 ? text.length : end
  return { line, col, len: Math.max(0, Math.min(to, lineEnd) - from) }
}

// How far every chapter of a translation project is (translationCore.progress), from the texts on
// disk or the editor's unsaved ones (opts.overrides: { path: text }) and the editor's marks
// (opts.marks: { path: { same, omit } }; else the saved ones). Returns { chapters: { path:
// { total, done, untranslated: [{ line, col, len, id }], missing: [{ line, col, len, id }] } } }.
function progress(dir, opts) {
  opts = opts || {}
  const overrides = opts.overrides && typeof opts.overrides === 'object' ? opts.overrides : {}
  const marks = opts.marks && typeof opts.marks === 'object' ? opts.marks : {}
  const saved = ProjectStore.translationMarks(dir) || {}
  const chapters = {}
  // the checks of part 4a: each side read with its language's rules
  const langs = langsOf(dir)
  const checkOpts = {
    origFmt: Languages.numberFormat(langs.orig), fmt: Languages.numberFormat(langs.target),
    origRules: rulesFor(langs.orig), transRules: rulesFor(langs.target),
    terms: Array.isArray(opts.glossary) ? opts.glossary : readGlossary(dir).terms
  }
  const checkSig = JSON.stringify([langs, checkOpts.terms, turkishWords ? turkishWords.size : 0])
  Object.keys(saved).forEach(rel => {
    let orig = null, text = typeof overrides[rel] === 'string' ? overrides[rel] : null
    try { orig = fs.readFileSync(path.join(dir, 'original', rel), 'utf8') } catch (e) { return }
    if (text == null) { try { text = fs.readFileSync(path.join(dir, rel), 'utf8') } catch (e) { text = '' } }
    text = text.replace(/\r\n/g, '\n')
    const m = marks[rel] || saved[rel] || {}, o = orig.replace(/\r\n/g, '\n')
    const p = T.progress(text, o, m)
    // the checks are made again only for a chapter whose text, Original, marks or glossary changed
    const sig = crypto.createHash('sha1').update(text).update('\0').update(o).update('\0').update(JSON.stringify(m)).update('\0').update(checkSig).digest('hex')
    const key = dir + '\0' + rel, hit = checkCache.get(key)
    const c = hit && hit.sig === sig ? hit.value : T.checks(text, o, m, checkOpts)
    checkCache.set(key, { sig, value: c })
    const at = h => Object.assign(place(text, h.from, h.to), { id: h.id, missing: h.missing, extra: h.extra })
    chapters[rel] = {
      total: p.total, done: p.done,
      untranslated: p.untranslated.map(u => Object.assign(place(text, u.from, u.to), { id: u.id })),
      stale: p.stale.map(u => Object.assign(place(text, u.from, u.to), { id: u.id })),
      removed: p.removed.map(u => Object.assign(place(text, u.from, u.to), { id: u.id })),
      missing: p.missing.map(m => Object.assign(place(text, m.at, m.at), { id: m.id })),
      numbers: c.numbers.map(at), footnotes: c.footnotes.map(at), citations: c.citations.map(at), glossary: c.glossary.map(at)
    }
  })
  return { chapters }
}

// ───────── glossary (part 4a) ─────────
//
// translation/glossary.json: { version: 1, terms: [{ id, original, target, note, exact }] }. target may
// hold several translations separated by ";". Written at once, on its own (not with the project).

function glossaryFile(dir) { return path.join(dir, 'translation', 'glossary.json') }

function langsOf(dir) {
  try {
    const t = JSON.parse(fs.readFileSync(path.join(dir, ProjectStore.MANIFEST), 'utf8')).translation || {}
    return { orig: t.originalLang || 'tr', target: t.targetLang || 'en' }
  } catch (e) { return { orig: 'tr', target: 'en' } }
}

function cleanTerms(list) {
  const taken = new Set()
  return (Array.isArray(list) ? list : []).filter(t => t && typeof t === 'object' && String(t.original || '').trim()).map(t => {
    let id = typeof t.id === 'string' && /^g[a-z0-9]+$/.test(t.id) && !taken.has(t.id) ? t.id : ''
    while (!id || taken.has(id)) id = 'g' + T.randomId()
    taken.add(id)
    return { id, original: String(t.original).trim(), target: String(t.target || '').trim(), note: String(t.note || ''), exact: !!t.exact }
  })
}

function readGlossary(dir) {
  let data = null
  try { data = JSON.parse(fs.readFileSync(glossaryFile(dir), 'utf8')) } catch (e) { data = null }
  return { version: 1, terms: cleanTerms(data && data.terms) }
}

// Write the whole list: sorted by the Original term, the first of terms that fold to the same kept.
// The file before is kept in the text backups.
function writeGlossary(dir, terms) {
  const lang = langsOf(dir).orig, seen = new Set()
  const list = cleanTerms(terms).filter(t => { const k = T.fold(t.original); if (seen.has(k)) return false; seen.add(k); return true })
  list.sort((a, b) => a.original.localeCompare(b.original, lang, { sensitivity: 'base' }))
  const file = glossaryFile(dir), text = JSON.stringify({ version: 1, terms: list }, null, 2) + '\n'
  let old = null
  try { old = fs.readFileSync(file, 'utf8') } catch (e) { old = null }
  if (old !== text) {
    if (old != null) ProjectStore.backupText(dir, 'translation/glossary.json', old)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    ProjectStore.atomicWrite(file, text)
  }
  return { terms: list }
}

// Words that start a phrase rather than end a term ("buna yokluksal (İng. absential)").
const FUNCTION_WORDS = new Set(['ve', 'ile', 'veya', 'ya', 'bir', 'bu', 'su', 'o', 'buna', 'bunu', 'olarak', 'de', 'da', 'ki', 'gibi', 'and', 'or', 'the', 'a', 'an', 'of'])

// Glossary suggestions: concept and term nodes of the Original project (its map; read only) and
// the "(İng. …)" pairs of the Original copy's texts. Terms already in the glossary are left out.
// Returns { items: [{ original, target, source: 'text'|'map', context }] }.
function glossarySuggestions(dir) {
  const have = new Set(readGlossary(dir).terms.map(t => T.fold(t.original)))
  const items = [], byKey = new Map()
  const add = (it) => {
    const k = T.fold(it.original).trim()
    if (!k || have.has(k)) return
    if (byKey.has(k)) { const o = byKey.get(k); if (it.source === 'text' && o.source !== 'text') Object.assign(o, it); return }
    byKey.set(k, it); items.push(it)
  }
  let info = null
  try { info = JSON.parse(fs.readFileSync(path.join(dir, 'original', 'original.json'), 'utf8')) } catch (e) { info = null }
  // the texts
  const hint = Languages.glossHint(langsOf(dir).orig)
  if (hint && info) {
    (info.chapters || []).forEach(c => {
      if (!c.file || c.gone) return
      let text = ''
      try { text = T.stripIds(fs.readFileSync(path.join(dir, 'original', c.file), 'utf8')) } catch (e) { return }
      hint.lastIndex = 0
      let m
      while ((m = hint.exec(text))) {
        const before = text.slice(Math.max(0, m.index - 80), m.index)
        const tail = /([\p{L}\p{N}'’-]+(?:[ \t]+[\p{L}\p{N}'’-]+)?)[ \t]*$/u.exec(before.split('\n').pop())
        if (!tail) continue
        let words = tail[1].split(/[ \t]+/)
        if (words.length === 2 && FUNCTION_WORDS.has(T.fold(words[0]))) words = words.slice(1)
        // with the TDK list: the term's bounds and bare form (kazlarda damgalanmayı → damgalanma)
        const better = langsOf(dir).orig === 'tr' ? TdkWords.phrase(before.split('\n').pop(), turkishWords, rulesFor('tr')) : null
        add({ original: better || words.join(' '), target: m[1].trim(), source: 'text', context: before.split('\n').pop().slice(-60) + m[0] })
      }
    })
  }
  // the map
  const mapItems = []
  if (info && info.origin && info.origin.kind === 'mentegraf') {
    try {
      const orig = ProjectStore.readProject(path.resolve(dir, info.origin.path)).project      // reads only
      orig.elements.nodes.forEach(n => { if (n.data && (n.data.type === 'concept' || n.data.type === 'term') && n.data.label) mapItems.push(String(n.data.label).trim()) })
    } catch (e) { /* the Original moved: no map suggestions */ }
  }
  mapItems.sort((a, b) => a.localeCompare(b, langsOf(dir).orig)).forEach(label => add({ original: label, target: '', source: 'map', context: '' }))
  return { items }
}

// ───────── "how did I translate it before?" (part 4b) ─────────
//
// Every chapter of the book (original.json order) searched on one side; the paragraphs found with
// their translations. opts: { side: 'orig'|'trans', substring, onlyTranslated (default true),
// overrides (texts open in the editor), marks }. Returns { results: [{ path, title, id, state,
// orig, trans, hits, line }], total, hidden, truncated, glossary: [{ original, target }] }.
const SEARCH_LIMIT = 300
const groupCache = new Map()      // dir + path → { sig, groups } (concordanceGroups)
function translationSearch(dir, query, opts) {
  opts = opts || {}
  const q = String(query || '').trim().slice(0, 200)
  const out = { results: [], total: 0, hidden: 0, truncated: false, glossary: [] }
  if (q.length < 2) return out
  const side = opts.side === 'trans' ? 'trans' : 'orig'
  const overrides = opts.overrides && typeof opts.overrides === 'object' ? opts.overrides : {}
  const marks = opts.marks && typeof opts.marks === 'object' ? opts.marks : {}
  const saved = ProjectStore.translationMarks(dir) || {}
  const langs = langsOf(dir)
  const cOpts = { query: q, side, substring: !!opts.substring, origRules: rulesFor(langs.orig), transRules: rulesFor(langs.target) }
  const hide = opts.onlyTranslated !== false
  let info = null
  try { info = JSON.parse(fs.readFileSync(path.join(dir, 'original', 'original.json'), 'utf8')) } catch (e) { info = null }
  ;((info && info.chapters) || []).forEach(c => {
    if (!c.file || c.gone) return
    const rel = c.file
    let orig = null, text = typeof overrides[rel] === 'string' ? overrides[rel] : null
    try { orig = fs.readFileSync(path.join(dir, 'original', rel), 'utf8').replace(/\r\n/g, '\n') } catch (e) { return }
    if (text == null) { try { text = fs.readFileSync(path.join(dir, rel), 'utf8') } catch (e) { text = '' } }
    text = text.replace(/\r\n/g, '\n')
    // the chapter's groups are made again only when its text, Original or marks changed
    const m = marks[rel] || saved[rel] || {}
    const sig = crypto.createHash('sha1').update(text).update('\0').update(orig).update('\0').update(JSON.stringify(m)).digest('hex')
    const key = dir + '\0' + rel, hit = groupCache.get(key)
    const groups = hit && hit.sig === sig ? hit.groups : T.concordanceGroups(text, orig, m)
    groupCache.set(key, { sig, groups })
    T.concordanceFind(groups, cOpts).forEach(g => {
      if (hide && (g.state === 'untranslated' || g.state === 'omitted' || g.state === 'missing')) { out.hidden++; return }
      out.total++
      if (out.results.length >= SEARCH_LIMIT) { out.truncated = true; return }
      out.results.push({ path: rel, title: c.title || rel, id: g.id, state: g.state, orig: g.orig, trans: g.trans, hits: g.hits,
        line: g.from == null ? null : place(text, g.from, g.from).line })
    })
  })
  // the glossary's word on the query
  const fq = T.fold(q)
  readGlossary(dir).terms.forEach(t => {
    const hit = side === 'orig' ? T.fold(t.original) === fq : t.target.split(';').some(x => T.fold(x.trim()) === fq)
    if (hit) out.glossary.push({ original: t.original, target: t.target })
  })
  return out
}

// ───────── re-importing the Original (part 3) ─────────

// An Original text as it is compared: no metadata block, LF line ends (its ids, if any, kept).
function raw(text) {
  const body = stripFrontMatter(String(text || '').replace(/^\uFEFF/, '')).replace(/\r\n/g, '\n').trim()
  return body ? body + '\n' : ''
}

// The Original's chapters now: [{ key, title, file, part, text }] (text not yet given ids).
function originalChapters(info, originPath, preTitle) {
  if (info.origin.kind === 'mentegraf') {
    const orig = ProjectStore.readProject(originPath).project          // reads only
    const byId = {}
    orig.elements.nodes.forEach(n => { byId[n.data.id] = n.data })
    const out = []
    const walk = (list, part) => (list || []).forEach(it => {
      if (it.kind === 'part') return walk(it.children, it.title)
      if (it.include === false) return
      const d = byId[it.node]
      if (!d) return
      let text = ''
      if (typeof d.fragment === 'string') { try { const r = ProjectStore.readFragment(originPath, d.fragment); text = r.exists ? raw(r.text) : '' } catch (e) { text = '' } }
      out.push({ key: d.id, title: d.label, file: typeof d.fragment === 'string' ? d.fragment : null, part: part || null, text, type: d.type })
      walk(it.children, part)
    })
    walk(orig.manuscript && orig.manuscript.items, null)
    return { chapters: out, title: (orig.manuscript && orig.manuscript.title) || null }
  }
  const md = stripFrontMatter(fs.readFileSync(originPath, 'utf8').replace(/^\uFEFF/, '')).replace(/\r\n/g, '\n')
  const split = T.splitChapters(md, info.origin.level || T.topHeadingLevel(md))
  const list = (split.pre ? [{ title: preTitle || 'Ön metin', body: split.pre, part: null, pre: true }] : []).concat(split.chapters)
  return { chapters: list.map(c => ({ key: null, title: c.title, file: null, part: c.part, text: raw(c.body), pre: !!c.pre })), title: null }
}

// What the text before a Markdown Original's first chapter was called in projects made before it
// was marked as such (the title followed the language of the menus).
const PRE_TITLES = ['Ön metin', 'Front matter']

// Read the Original again and bring its changes into the translation project (design part 3):
// changed paragraphs not yet translated get the new words in blue; translated ones are left alone
// and recorded (chapter node trMarks.stale); new paragraphs and chapters come in, in blue; chapters
// gone from the Original stay in the plan but out of the book. The Original is only read; a backup
// is made first. opts.originPath: where the Original is now (when it moved). opts.preTitle: the
// title of a Markdown Original's text before its first chapter.
// Returns { summary: { changed, added, removed, stale, chaptersAdded, chaptersRemoved } }.
function reimport(dir, opts) {
  opts = opts || {}
  const infoFile = path.join(dir, 'original', 'original.json')
  const info = JSON.parse(fs.readFileSync(infoFile, 'utf8'))
  const originPath = opts.originPath ? path.resolve(opts.originPath) : path.resolve(dir, info.origin.path)
  if (!fs.existsSync(originPath) || (info.origin.kind === 'mentegraf' && !ProjectStore.isProjectDir(originPath))) {
    throw err('no-original', 'The Original was not found: ' + originPath)
  }
  const now = originalChapters(info, originPath, opts.preTitle)
  const project = ProjectStore.readProject(dir).project
  const nodeById = {}
  project.elements.nodes.forEach(n => { nodeById[n.data.id] = n })
  const old = info.chapters || []
  const summary = { changed: 0, added: 0, removed: 0, stale: 0, chaptersAdded: 0, chaptersRemoved: 0 }
  const originals = [], texts = [], chapters = [], seen = new Set(), back = new Set()

  // match: Mentegraf by node id; Markdown by title (the text before the first chapter by its
  // place), then in order among the unmatched between the same matched neighbours
  const matchOf = new Map()
  if (info.origin.kind === 'mentegraf') now.chapters.forEach(c => { const o = old.find(x => x.key === c.key); if (o) matchOf.set(c, o) })
  else {
    const free = new Set(old)
    now.chapters.forEach(c => {
      const o = c.pre ? old.find((x, k) => free.has(x) && (x.pre || (k === 0 && PRE_TITLES.includes(x.title)))) : old.find(x => !x.pre && free.has(x) && x.title === c.title)
      if (o) { matchOf.set(c, o); free.delete(o) }
    })
    const gapOf = (list, matched) => { let g = null; return list.map(x => { const m = matched(x); if (m) { g = m.key; return null } return g }) }
    const newGaps = gapOf(now.chapters, c => matchOf.get(c))
    const oldGaps = gapOf(old, o => (free.has(o) ? null : o))
    now.chapters.forEach((c, i) => {
      if (matchOf.has(c) || c.pre) return
      const j = old.findIndex((o, k) => free.has(o) && !o.pre && !o.gone && oldGaps[k] === newGaps[i])
      if (j >= 0) { matchOf.set(c, old[j]); free.delete(old[j]) }
    })
  }
  const planned = new Set()
  ;(function walk(list) { (list || []).forEach(it => { if (it.kind === 'node') planned.add(it.node); walk(it.children) }) })(project.manuscript && project.manuscript.items)

  const newItems = []
  const readOr = (file, fallback) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') } catch (e) { return fallback } }
  now.chapters.forEach(c => {
    const o = matchOf.get(c)
    const id = (o && nodeById[o.key] && o.key) || c.key || ProjectFormat.newId('n')
    const node = nodeById[id]
    let rel = (o && o.file) || (node && typeof node.data.fragment === 'string' && node.data.fragment) || c.file
    if (!rel) {
      const tail = id.replace(/[^A-Za-z0-9]/g, '').slice(-4).toLowerCase()
      rel = 'manuscript/' + ProjectStore.slugify(c.title) + '-' + tail + '.md'
    }
    // a chapter the translation had before (its texts are kept, whatever happened to it since)
    const known = !!(o && o.file && node && !o.gone)
    const bare = T.pairBareBlocks(readOr(path.join(dir, 'original', rel), ''), readOr(path.join(dir, rel), ''))
    const oldOrig = bare.orig, trans = T.dropStrayIds(bare.trans)
    const r = T.align(oldOrig, c.text)
    const marks = node && node.data.trMarks && typeof node.data.trMarks === 'object' ? node.data.trMarks : {}
    const a = T.applyChanges(trans, r.text, r, marks)
    originals.push({ path: rel, text: r.text })
    if (a.text !== readOr(path.join(dir, rel), null)) texts.push({ path: rel, text: a.text })
    const staleIds = Object.keys(a.stale)
    if (staleIds.length) node.data.trMarks = Object.assign({}, marks, { stale: Object.assign({}, marks.stale || {}, a.stale) })
    if (known) {
      summary.changed += r.changed.length; summary.added += r.added.length; summary.removed += r.removed.length; summary.stale += staleIds.length
    } else summary.chaptersAdded++
    if (!node) project.elements.nodes.push(nodeById[id] = chapterNode(id, c.title, rel, c.type))
    else if (node.data.fragment !== rel) node.data.fragment = rel
    if (!planned.has(id)) { newItems.push({ id, kind: 'node', node: id, include: true, children: [] }); planned.add(id) }
    if (o && o.gone) back.add(id)
    seen.add(id)
    chapters.push(Object.assign({ key: id, title: c.title, file: rel, part: c.part }, c.pre ? { pre: true } : {}))
  })

  // chapters gone from the Original: kept, out of the book (and in original.json, so that they
  // are the same chapter if they come back)
  const goneNow = old.filter(o => !seen.has(o.key))
  const gone = new Set(goneNow.filter(o => !o.gone).map(o => o.key))
  const walk = list => (list || []).forEach(it => {
    if (it.kind === 'node' && gone.has(it.node) && it.include !== false) { it.include = false; summary.chaptersRemoved++ }
    if (it.kind === 'node' && back.has(it.node)) it.include = true
    walk(it.children)
  })
  project.manuscript = project.manuscript || { title: '', items: [] }
  walk(project.manuscript.items)
  project.manuscript.items = project.manuscript.items.concat(newItems)
  goneNow.forEach(o => chapters.push(Object.assign({}, o, { gone: true })))

  // write: a backup; the Translation's texts; the project (its stale records); the copy of the
  // Original last, as it is what the next re-import compares with: if anything before it fails,
  // the next re-import finds the same changes again
  ProjectStore.backup(dir)
  ProjectStore.writeFragments(dir, texts)
  ProjectStore.writeProject(dir, project)
  originals.forEach(o => {
    const file = path.join(dir, 'original', o.path)
    const before = readOr(file, null)
    if (before === o.text) return
    if (before != null) ProjectStore.backupText(dir, 'original/' + o.path, before)
    ProjectStore.atomicWrite(file, o.text)
  })
  info.origin.path = path.relative(dir, originPath).split(path.sep).join('/')
  info.origin.imported = new Date().toISOString()
  info.chapters = chapters
  ProjectStore.atomicWrite(infoFile, JSON.stringify(info, null, 2) + '\n')
  return { summary }
}

module.exports = { fromProject, fromMarkdown, prepare, progress, reimport, readGlossary, writeGlossary, glossarySuggestions, translationSearch, setTurkishWords }
