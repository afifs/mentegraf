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

const fs = require('fs')
const path = require('path')
const ProjectStore = require('./projectStore')
const ProjectFormat = require('./projectFormat')
const T = require('./translationCore')
const { stripFrontMatter } = require('./compiler')

const DEFAULT_TYPES = require('./config/categories.json')
const DEFAULT_CONNECTIONS = require('./config/connections.json')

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
  const list = (split.pre ? [{ title: opts.preTitle || 'Ön metin', body: split.pre, part: null }] : []).concat(split.chapters)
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
    chapters.push({ key: id, title: ch.title, file: rel, part: ch.part })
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
  Object.keys(saved).forEach(rel => {
    let orig = null, text = typeof overrides[rel] === 'string' ? overrides[rel] : null
    try { orig = fs.readFileSync(path.join(dir, 'original', rel), 'utf8') } catch (e) { return }
    if (text == null) { try { text = fs.readFileSync(path.join(dir, rel), 'utf8') } catch (e) { text = '' } }
    text = text.replace(/\r\n/g, '\n')
    const p = T.progress(text, orig.replace(/\r\n/g, '\n'), marks[rel] || saved[rel] || {})
    chapters[rel] = {
      total: p.total, done: p.done,
      untranslated: p.untranslated.map(u => Object.assign(place(text, u.from, u.to), { id: u.id })),
      missing: p.missing.map(m => Object.assign(place(text, m.at, m.at), { id: m.id }))
    }
  })
  return { chapters }
}

module.exports = { fromProject, fromMarkdown, prepare, progress }
