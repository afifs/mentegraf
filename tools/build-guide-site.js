#!/usr/bin/env node
// build-guide-site.js — the user manual (docs/kilavuz, a Mentegraf project) as a static web site:
// one page per chapter, the contents grouped by part, a feedback link on every page.
// Usage: node tools/build-guide-site.js [outDir] [baseUrl]   (default: site/, https://afifs.github.io/mentegraf/)
// The Turkish guide goes to tr/; its English translation project, when there is one, to en/.
// Needs Pandoc 3.0 or newer (chunkedhtml). GitHub Actions runs it and publishes site/ on GitHub Pages.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')
const Compiler = require('../src/compiler')
const Exporter = require('../src/exporter')

const ROOT = path.join(__dirname, '..')
const HERE = path.join(__dirname, 'guide')
const MAIL = 'afif@afifsay.org'
const REPO = 'https://github.com/afifs/mentegraf'
const DEFAULT_BASE = 'https://afifs.github.io/mentegraf/'
const GUIDE_DIR = path.join(ROOT, 'docs', 'kilavuz', 'Mentegraf-Kilavuzu')
const EN_DIR = path.join(ROOT, 'docs', 'kilavuz', 'Mentegraf-Kilavuzu - Çeviri (EN)')

const TEXT = {
  tr: {
    contents: 'İçindekiler', prev: 'Önceki', next: 'Sonraki',
    feedback: 'Bu sayfa hakkında geri bildirim gönder', github: 'GitHub’da bildir',
    feedbackNote: 'Bir şey eksik, yanlış ya da anlaşılmaz mı? Yazın.',
    subject: 'Mentegraf kılavuzu: ', issue: 'Kılavuz: ', body: 'Sayfa: ',
    other: 'English', home: 'afifsay.org',
    title: 'Mentegraf Kılavuzu', htmlLang: 'tr-TR', figure: 'Şekil', picture: 'Resim', table: 'Tablo',
    lead: 'Mentegraf’ın kullanma kılavuzu. Kılavuzun kendisi de bir Mentegraf projesidir: aynı metinlerden Word ve EPUB olarak da derlenir. Bir bölüm seçin.'
  },
  en: {
    contents: 'Contents', prev: 'Previous', next: 'Next',
    feedback: 'Feedback on this page', github: 'Report on GitHub',
    feedbackNote: 'Something missing, wrong or unclear? Tell us.',
    subject: 'Mentegraf guide: ', issue: 'Guide: ', body: 'Page: ',
    other: 'Türkçe', home: 'afifsay.org',
    title: 'Mentegraf User Guide', htmlLang: 'en-GB', figure: 'Figure', picture: 'Picture', table: 'Table',
    lead: 'The user guide for Mentegraf. The guide is itself a Mentegraf project, translated from the Turkish guide with Mentegraf’s own translation module; the same texts are also compiled to Word and EPUB. Choose a chapter.'
  }
}

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') }

// The book plan → chapters in order (level 1: one page each) and their parts, for the contents.
// readNode(id) → { label, fragment }. Chapters not included in the book are left out.
// A page is named after its text file (01-harita.md → harita), or with { slug: 'label' } after the
// chapter's title (the English guide, whose files keep the Turkish names).
function flattenPlan(manuscript, readNode, opts) {
  const items = [], groups = [], used = {}
  const byLabel = opts && opts.slug === 'label'
  function clean(s) { return String(s).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '') }
  function slug(n) { return byLabel ? clean(n.label || '') : clean(path.basename(String(n.fragment), '.md').replace(/^\d+[-_ ]*/, '')) }
  function walk(list, group) {
    for (const it of list || []) {
      if (it.kind === 'part') {
        const g = { title: it.title, ids: [] }
        groups.push(g)
        walk(it.children, g)
      } else if (it.kind === 'node') {
        if (it.include === false) continue      // like Compile: an excluded chapter hides its children too
        const n = readNode(it.node)
        if (n && n.fragment) {
          let id = slug(n) || String(it.node).toLowerCase().replace(/[^a-z0-9-]+/g, '-')
          if (used[id]) { let k = 2; while (used[id + '-' + k]) k++; id = id + '-' + k }
          used[id] = true
          items.push({ kind: 'node', title: n.label, level: 1, path: n.fragment, id, node: it.node })
          let g = group
          if (!g) { g = groups[groups.length - 1]; if (!g || g.title !== null) { g = { title: null, ids: [] }; groups.push(g) } }
          g.ids.push(id)
        }
        walk(it.children, group)
      }
    }
  }
  walk(manuscript.items, null)
  return { items, groups: groups.filter(g => g.ids.length) }
}

// Give a chapter's level-1 heading line its fixed id, so its page has a stable name (<id>.html).
// An attribute block already there is kept; an id already in it wins. Returns { line, id }.
function tagHeading(line, id) {
  const m = /^(#\s+.*?)\s*\{([^{}]*)\}\s*$/.exec(line)
  if (!m) return { line: line.replace(/\s+$/, '') + ' {#' + id + '}', id }
  const own = /(?:^|\s)#([^\s}]+)/.exec(m[2])
  if (own) return { line, id: own[1] }
  return { line: m[1] + ' {#' + id + (m[2].trim() ? ' ' + m[2].trim() : '') + '}', id }
}

// Join the chapters like Compile does (compiler.assemble: one at a time, so each starts with its own
// level-1 heading, made from its title when the text has none) and tag each with its id.
function assembleWithIds(items, readText) {
  const parts = [], ids = [], warnings = []
  items.forEach((it, i) => {
    const r = Compiler.assemble([it], readText)
    warnings.push(...r.warnings)
    let md = r.markdown.replace(/\[\^c1-/g, '[^c' + (i + 1) + '-')     // footnote labels stay apart per chapter
    const nl = md.indexOf('\n')
    const first = nl < 0 ? md : md.slice(0, nl)
    const t = tagHeading(/^#\s/.test(first) ? first : '# ' + it.title, it.id)
    md = /^#\s/.test(first) ? t.line + md.slice(first.length) : t.line + '\n\n' + md
    parts.push(md.trim())
    ids.push(t.id)
  })
  return { markdown: parts.join('\n\n') + '\n', ids, warnings }
}

// The contents in the sidebar: parts as small headings, chapters as links, the current one marked.
function navHtml(groups, pages, current) {
  const out = ['<ul class="mg-toc">']
  for (const g of groups) {
    out.push('<li>' + (g.title ? '<p class="mg-part">' + esc(g.title) + '</p>' : '') + '<ul>')
    for (const id of g.ids) {
      const p = pages[id]
      if (!p) continue
      out.push('<li><a href="' + esc(p.path) + '"' + (p.path === current ? ' aria-current="page"' : '') + '>' + esc(p.title) + '</a></li>')
    }
    out.push('</ul></li>')
  }
  out.push('</ul>')
  return out.join('\n')
}

function feedbackHtml(title, url, lang) {
  const T = TEXT[lang] || TEXT.en
  const mail = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(T.subject + title) + '&body=' + encodeURIComponent(T.body + url + '\r\n\r\n')
  const issue = REPO + '/issues/new?title=' + encodeURIComponent(T.issue + title) + '&body=' + encodeURIComponent(T.body + url + '\n\n')
  return '<p class="mg-feedback-note">' + esc(T.feedbackNote) + '</p>\n<p class="mg-feedback-links"><a class="mg-button" href="' + esc(mail) + '">' + esc(T.feedback) + '</a> <a href="' + esc(issue) + '">' + esc(T.github) + '</a></p>'
}

// The header's link to the other language: the same chapter's page there, or its contents page.
function switchLink(html, otherFile) {
  return html.split('MG-OTHER-PAGE').join(otherFile ? encodeURI(otherFile) : '')
}

function pandocVersionText(pandoc) {
  const r = spawnSync(pandoc || process.env.PANDOC || 'pandoc', ['--version'], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout : ''
}
function pandocVersion(text) {
  const m = /^pandoc(?:\.exe)? (\d+)\.(\d+)(?:\.(\d+))?/m.exec(String(text || ''))
  return m ? [+m[1], +m[2], +(m[3] || 0)] : null
}

function page({ lang, title, body, nav }) {
  const tpl = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8')
  const T = TEXT[lang]
  return tpl.replace(/\{\{lang\}\}/g, lang).replace(/\{\{title\}\}/g, esc(title)).replace(/\{\{contents\}\}/g, esc(T.contents))
    .replace(/\{\{other\}\}/g, esc(T.other)).replace(/\{\{otherHref\}\}/g, lang === 'tr' ? '../en/' : '../tr/')
    .replace('{{nav}}', () => nav || '').replace('{{body}}', () => body)
}

// One language of the guide into langDir. Returns { count, warnings, files: { node id: page file } }.
function buildLang({ guideDir, langDir, lang, baseUrl, pandoc, slug }) {
  const T = TEXT[lang]
  const other = lang === 'tr' ? 'en' : 'tr'
  const manuscript = JSON.parse(fs.readFileSync(path.join(guideDir, 'graph', 'manuscript.json'), 'utf8'))
  const readNode = id => { try { return JSON.parse(fs.readFileSync(path.join(guideDir, 'graph', 'nodes', id + '.json'), 'utf8')) } catch (e) { return null } }
  const { items, groups } = flattenPlan(manuscript, readNode, { slug })
  const asm = assembleWithIds(items, p => fs.readFileSync(path.join(guideDir, p), 'utf8'))
  // A chapter whose text carries its own id is known by that id.
  const byItem = {}, files = {}
  items.forEach((it, i) => { byItem[it.id] = asm.ids[i]; files[it.node] = asm.ids[i] + '.html' })
  groups.forEach(g => { g.ids = g.ids.map(id => byItem[id] || id) })
  const markdown = asm.markdown.replace(/(\]\()(?:\.\.\/)+(assets\/)/g, '$1$2')

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-guide-'))
  try {
    fs.writeFileSync(path.join(tmp, 'book.md'), markdown, 'utf8')
    fs.writeFileSync(path.join(tmp, 'ids.lua'), Exporter.PASSAGE_ID_FILTER, 'utf8')
    fs.writeFileSync(path.join(tmp, 'crossref.lua'), Exporter.CROSSREF_FILTER, 'utf8')
    fs.writeFileSync(path.join(tmp, 'meta.yaml'), [
      'title: ' + JSON.stringify(lang === 'tr' ? (manuscript.title || T.title) : T.title), 'lang: ' + JSON.stringify(T.htmlLang),
      'mentegraf-figure: ' + JSON.stringify(T.figure), 'mentegraf-picture: ' + JSON.stringify(T.picture), 'mentegraf-table: ' + JSON.stringify(T.table),
      'mg-contents: ' + JSON.stringify(T.contents), 'mg-lead: ' + JSON.stringify(T.lead),
      'mg-other: ' + JSON.stringify(other), 'mg-other-label: ' + JSON.stringify(T.other), ''
    ].join('\n'), 'utf8')
    const args = ['-f', 'markdown', '-t', 'chunkedhtml', '--split-level=1', '--toc', '--toc-depth=2',
      '--lua-filter', path.join(tmp, 'ids.lua'), '--lua-filter', path.join(tmp, 'crossref.lua'),
      '--metadata-file', path.join(tmp, 'meta.yaml'), '--template', path.join(HERE, 'chunk.html'), '--chunk-template=%i.html',
      '--resource-path', guideDir, '-o', langDir, path.join(tmp, 'book.md')]
    const r = spawnSync(pandoc, args, { encoding: 'utf8', env: Object.assign({}, process.env, { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }) })
    if (r.status !== 0) throw new Error('Pandoc: ' + (r.stderr || r.error || r.status))
    const warnings = asm.warnings.concat(String(r.stderr || '').split('\n').filter(l => l.trim() && !/translation|Aeson|Invalid Term|has no translation/.test(l)))

    // Pages from Pandoc's sitemap: chapter id → file and title.
    const sitemap = JSON.parse(fs.readFileSync(path.join(langDir, 'sitemap.json'), 'utf8'))
    const pages = {}
    // (newer Pandoc versions add the heading's #id to the path: the page is the file)
    for (const s of sitemap.subsections || []) pages[s.section.id] = { path: String(s.section.path).replace(/#.*$/, ''), title: s.section.title }
    let count = 0
    for (const f of fs.readdirSync(langDir).filter(f => f.endsWith('.html'))) {
      const file = path.join(langDir, f)
      const html = fs.readFileSync(file, 'utf8')
      const title = (/<title>([\s\S]*?)<\/title>/.exec(html) || [])[1] || ''
      const plain = title.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
      const out = html.split('<!--MG-TOC-->').join(navHtml(groups, pages, f))
        .replace('<!--MG-FEEDBACK-->', feedbackHtml(plain, baseUrl + lang + '/' + encodeURI(f), lang))
      fs.writeFileSync(file, out, 'utf8')
      count++
    }
    return { count, warnings, files }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

// Point each page's language link at the same chapter in the other language (by node id).
function linkLanguages(langDir, files, otherFiles) {
  const back = {}
  Object.keys(files).forEach(node => { back[files[node]] = otherFiles[node] || null })
  for (const f of fs.readdirSync(langDir).filter(f => f.endsWith('.html'))) {
    const file = path.join(langDir, f)
    fs.writeFileSync(file, switchLink(fs.readFileSync(file, 'utf8'), back[f] || null), 'utf8')
  }
}

// Build the site into outDir: the Turkish guide in tr/, the English one (enDir, when given and
// present) in en/, else a page saying it is on its way. Returns { pages, warnings }.
function build({ guideDir, enDir, outDir, baseUrl, pandoc }) {
  baseUrl = String(baseUrl || DEFAULT_BASE).replace(/\/?$/, '/')
  pandoc = pandoc || process.env.PANDOC || 'pandoc'
  const v = pandocVersion(pandocVersionText(pandoc))
  if (!v || v[0] < 3) throw new Error('Pandoc 3.0 or newer is needed (found ' + (v ? v.join('.') : 'none') + ').')
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  const trDir = path.join(outDir, 'tr'), enOut = path.join(outDir, 'en')
  const tr = buildLang({ guideDir, langDir: trDir, lang: 'tr', baseUrl, pandoc })
  let warnings = tr.warnings, pages = tr.count
  if (enDir && fs.existsSync(path.join(enDir, 'graph', 'manuscript.json'))) {
    const en = buildLang({ guideDir: enDir, langDir: enOut, lang: 'en', baseUrl, pandoc, slug: 'label' })
    warnings = warnings.concat(en.warnings.map(w => 'en: ' + w))
    pages += en.count
    linkLanguages(trDir, tr.files, en.files)
    linkLanguages(enOut, en.files, tr.files)
  } else {
    linkLanguages(trDir, tr.files, {})
    fs.mkdirSync(enOut, { recursive: true })
    const enBody = fs.readFileSync(path.join(HERE, 'en-index.html'), 'utf8') + '\n<footer class="mg-feedback">' + feedbackHtml('English guide', baseUrl + 'en/', 'en') + '</footer>'
    fs.writeFileSync(path.join(enOut, 'index.html'), page({ lang: 'en', title: 'Mentegraf user guide', body: enBody, nav: '' }), 'utf8')
  }
  fs.copyFileSync(path.join(HERE, 'guide.css'), path.join(outDir, 'guide.css'))
  fs.copyFileSync(path.join(HERE, 'logo.png'), path.join(outDir, 'logo.png'))
  fs.copyFileSync(path.join(ROOT, 'assets', 'icon.png'), path.join(outDir, 'icon.png'))
  fs.writeFileSync(path.join(outDir, 'index.html'), fs.readFileSync(path.join(HERE, 'root.html'), 'utf8'), 'utf8')
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '')
  return { pages, warnings }
}

module.exports = { flattenPlan, tagHeading, switchLink, assembleWithIds, navHtml, feedbackHtml, pandocVersion, pandocVersionText, build }

if (require.main === module) {
  const outDir = path.resolve(process.argv[2] || path.join(ROOT, 'site'))
  const baseUrl = process.argv[3] || process.env.GUIDE_BASE_URL || DEFAULT_BASE
  try {
    const r = build({ guideDir: GUIDE_DIR, enDir: EN_DIR, outDir, baseUrl })
    r.warnings.forEach(w => console.warn('warning: ' + w))
    console.log('Guide site: ' + r.pages + ' pages in ' + outDir)
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
