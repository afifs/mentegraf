// exporter.js — Zotero citations (Better BibTeX) and DOCX export (Pandoc). Main process only.
'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const { spawn, spawnSync } = require('child_process')

const BBT = { host: '127.0.0.1', port: 23119 }

// Pandoc Lua filter: remove Mentegraf passage IDs (" ^abc123" at the end of a block).
const PASSAGE_ID_FILTER = [
  '-- Mentegraf: remove passage IDs (" ^abc123", " ^abc123-2", " ^abc123 ^def456") at the end of a block on export.',
  'local function strip(block)',
  '  local c = block.content',
  "  while c[#c] and c[#c].t == 'Str' and c[#c].text:match('^%^[a-z0-9]+%-?%d*$') do",
  '    table.remove(c)',
  "    while c[#c] and (c[#c].t == 'Space' or c[#c].t == 'SoftBreak') do table.remove(c) end",
  '  end',
  '  return block',
  'end',
  'return { { Para = strip, Plain = strip, Header = strip } }',
  ''
].join('\n')

// Pandoc Lua filter: figure/table numbering, CSV tables, @fig:/@tbl: references.
const CROSSREF_FILTER = `-- Mentegraf: number figures, pictures and tables, turn CSV figures into tables, resolve
-- @fig: / @res: / @tbl: references, and turn index marks ([..]{.dizin}, [..]{.kisi}) into index entries.
-- In Word the number is a caption field (SEQ) inside a bookmark, a reference is a field (REF) to that
-- bookmark and an index mark is an index entry field (XE): Word builds the lists of figures, the
-- cross-references and the indexes itself, with page numbers. In other formats numbers and references
-- are plain text and index marks leave only their words; an EPUB that asks for indexes gets them at
-- the end, sorted, each entry with links to its places, named by chapter (an e-book has no pages).
local WORD = { fig = 'Şekil', res = 'Resim', tbl = 'Tablo' }
local PICS = {}                          -- ids of figures whose node is a picture (Resim)
local nums, count, bm = {}, { fig = 0, res = 0, tbl = 0 }, 0
local entries = { t = 0, k = 0 }
local DOCX = FORMAT:match('docx') ~= nil
local EPUB = FORMAT:match('epub') ~= nil
local BS = string.char(92)

local function xml(s) return (tostring(s):gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;')) end
local function run(t) return '<w:r><w:t xml:space="preserve">' .. xml(t) .. '</w:t></w:r>' end
-- A Word field with its current result. dirty: Word recomputes it when the file is opened.
local function field(instr, result, dirty)
  return '<w:r><w:fldChar w:fldCharType="begin"' .. (dirty and ' w:dirty="true"' or '') .. '/></w:r>' ..
    '<w:r><w:instrText xml:space="preserve"> ' .. xml(instr) .. ' </w:instrText></w:r>' ..
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' .. run(result) .. '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
end
local function xe(entry, kind)
  return '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> XE "' .. xml(entry) ..
    '" ' .. BS .. 'f "' .. kind .. '" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'
end

local function read_file(src)
  local function try(p) local f = io.open(p, 'rb'); if f then local c = f:read('a'); f:close(); return c end end
  local c = try(src)
  if c then return c end
  for _, d in ipairs(PANDOC_STATE.resource_path or {}) do
    c = try(d .. '/' .. src) or try(d .. '/' .. src:gsub('^%.%./', ''))
    if c then return c end
  end
end

-- "Şekil 3. " in front of a caption. In Word: a bookmark around "Şekil {SEQ Şekil}", for references.
local function label_inlines(kind, id)
  count[kind] = count[kind] + 1
  local n, word = count[kind], WORD[kind]
  if not DOCX then
    if id ~= '' then nums[id] = { word, n } end
    return { pandoc.Str(word), pandoc.Space(), pandoc.Str(n .. '.'), pandoc.Space() }
  end
  bm = bm + 1
  local name, bid = '_RefMg' .. bm, tostring(70000 + bm)
  if id ~= '' then nums[id] = { word, n, name } end
  return {
    pandoc.RawInline('openxml', '<w:bookmarkStart w:id="' .. bid .. '" w:name="' .. name .. '"/>' .. run(word .. ' ') ..
      field('SEQ ' .. word .. ' ' .. BS .. '* ARABIC', tostring(n)) .. '<w:bookmarkEnd w:id="' .. bid .. '"/>'),
    pandoc.Str('.'), pandoc.Space() }
end
local function prefix_blocks(blocks, inlines)
  if #blocks == 0 then table.insert(blocks, pandoc.Plain({})) end
  local b = blocks[1]
  if b.content then for i, x in ipairs(inlines) do table.insert(b.content, i, x) end end
end

-- Word: the caption becomes a paragraph of its own in Word's standard caption style (Caption,
-- "Resim Yazısı" in Turkish Word), the image a paragraph in Pandoc's "Captioned Figure" style.
-- A Word template styles both; Word's lists of figures and its Insert Caption use the same style.
local function word_caption(inlines) return pandoc.Div({ pandoc.Para(inlines) }, pandoc.Attr('', {}, { ['custom-style'] = 'Caption' })) end
local function word_image(img)
  img.title = ''
  return pandoc.Div({ pandoc.Para({ img }) }, pandoc.Attr('', {}, { ['custom-style'] = 'Captioned Figure' }))
end
local function caption_inlines(blocks)
  local out = {}
  for i, b in ipairs(blocks) do
    if i > 1 then table.insert(out, pandoc.Space()) end
    for _, x in ipairs(b.content or {}) do table.insert(out, x) end
  end
  return out
end

local function csv_table(img, id, caption_blocks)
  local data = read_file(img.src)
  if not data then io.stderr:write('Mentegraf: table file not found: ' .. img.src .. '\\n'); return nil end
  local doc = pandoc.read(data, 'csv')
  local t = doc.blocks[1]
  if not t or t.t ~= 'Table' then return nil end
  t.caption.long = caption_blocks
  prefix_blocks(t.caption.long, label_inlines('tbl', id))
  t.attr = pandoc.Attr(id)
  if DOCX then
    local cap = word_caption(caption_inlines(t.caption.long))
    t.caption.long = {}
    return { cap, t }
  end
  return t
end

local function is_csv(img) return img.src:lower():match('%.csv$') ~= nil end
local function kind_of(id) if id:match('^res:') or PICS[id] then return 'res' end return 'fig' end
local function is_ref(id) return id:match('^fig:') or id:match('^tbl:') or id:match('^res:') end

local function single_image(blocks)
  if #blocks ~= 1 then return nil end
  local b = blocks[1]
  if (b.t == 'Plain' or b.t == 'Para') and #b.content == 1 and b.content[1].t == 'Image' then return b.content[1] end
end

local numbering = {
  traverse = 'topdown',
  -- Pandoc 3: a standalone image is a Figure block
  Figure = function(el)
    local img = single_image(el.content)
    local id = el.identifier ~= '' and el.identifier or (img and img.identifier or '')
    if img and is_csv(img) then
      local t = csv_table(img, id, el.caption.long)
      if t then return t end
      return el
    end
    prefix_blocks(el.caption.long, label_inlines(kind_of(id), id))
    if DOCX and img then return { word_image(img), word_caption(caption_inlines(el.caption.long)) } end
    return el
  end,
  -- Pandoc 2: a standalone image is a paragraph holding one image titled "fig:"
  Para = function(el)
    if #el.content ~= 1 or el.content[1].t ~= 'Image' or el.content[1].title ~= 'fig:' then return nil end
    local img = el.content[1]
    if is_csv(img) then return csv_table(img, img.identifier, { pandoc.Plain(img.caption) }) end
    for i, x in ipairs(label_inlines(kind_of(img.identifier), img.identifier)) do table.insert(img.caption, i, x) end
    if DOCX then
      local cap = {}
      for _, x in ipairs(img.caption) do table.insert(cap, x) end
      return { word_image(img), word_caption(cap) }
    end
    return el
  end,
  Table = function(el)
    if #el.caption.long == 0 then return nil end
    prefix_blocks(el.caption.long, label_inlines('tbl', el.identifier or ''))
    if DOCX then
      local cap = word_caption(caption_inlines(el.caption.long))
      el.caption.long = {}
      return { cap, el }
    end
    return el
  end
}

local references = {
  Cite = function(el)
    for _, c in ipairs(el.citations) do
      if not is_ref(c.id) then return nil end   -- a real citation: leave it to citeproc
    end
    local out = {}
    for i, c in ipairs(el.citations) do
      if i > 1 then table.insert(out, pandoc.Str(',')); table.insert(out, pandoc.Space()) end
      local n = nums[c.id]
      if n and n[3] then
        table.insert(out, pandoc.RawInline('openxml', field('REF ' .. n[3] .. ' ' .. BS .. 'h', n[1] .. ' ' .. n[2])))
      elseif n then
        table.insert(out, pandoc.Str(n[1])); table.insert(out, pandoc.Space()); table.insert(out, pandoc.Str(tostring(n[2])))
      else
        io.stderr:write('Mentegraf: reference to a missing figure or table: ' .. c.id .. '\\n')
        table.insert(out, pandoc.Str('??'))
      end
    end
    return out
  end,
  -- Index marks: [words]{.dizin} (terms) and [words]{.kisi} (people, institutions…);
  -- ad="…" gives the entry when it differs from the words, alt="…" a subentry.
  Span = function(el)
    local kind = el.classes:includes('kisi') and 'k' or (el.classes:includes('dizin') and 't' or nil)
    if not kind then return nil end
    if not DOCX then return el.content end
    local entry = el.attributes['ad'] or pandoc.utils.stringify(el.content)
    entry = entry:gsub('%s+', ' '):gsub('^ ', ''):gsub(' $', '')
    if entry == '' then return el.content end
    entry = entry:gsub('"', '”'):gsub(':', BS .. ':')
    local sub = el.attributes['alt']
    if sub and sub ~= '' then entry = entry .. ':' .. sub:gsub('"', '”') end
    entries[kind] = entries[kind] + 1
    local out = el.content
    out:insert(pandoc.RawInline('openxml', xe(entry, kind)))
    return out
  end
}

-- ── EPUB indexes ──
-- Sort key: Turkish alphabetical order (ç after c, ı before i…) for a Turkish book, letters as they
-- come otherwise; case does not count.
local TR_ALPHA = 'aâbcçdefgğhıiîjklmnoöprsştuûüvyz'
local TR_UPPER = { ['I'] = 'ı', ['İ'] = 'i', ['Ç'] = 'ç', ['Ğ'] = 'ğ', ['Ö'] = 'ö', ['Ş'] = 'ş', ['Ü'] = 'ü', ['Â'] = 'â', ['Î'] = 'î', ['Û'] = 'û' }
local rank = {}
do local n = 0; for _, c in utf8.codes(TR_ALPHA) do n = n + 1; rank[utf8.char(c)] = n end end
local function sort_key(s, turkish)
  local parts = {}
  for _, c in utf8.codes(s) do
    local ch = utf8.char(c)
    if turkish then ch = TR_UPPER[ch] or ch end
    ch = ch:lower()
    -- letters of the alphabet first in their order, other letters and signs after them by code point
    local r = (turkish and rank[ch]) or (1000 + utf8.codepoint(ch))
    table.insert(parts, string.format('%06d', r))
  end
  return table.concat(parts)
end
local function trim(s) return (s:gsub('%s+', ' '):gsub('^ ', ''):gsub(' $', '')) end

-- Turn the index marks of the chapters into anchors, note where they are. Returns { t = {…}, k = {…} }.
local function collect_index(doc, wanted)
  local found, chapter, n = { t = {}, k = {} }, '', 0
  local function mark(el)
    local kind = el.classes:includes('kisi') and 'k' or (el.classes:includes('dizin') and 't' or nil)
    if not kind or not wanted[kind] then return nil end
    local entry = trim(el.attributes['ad'] or pandoc.utils.stringify(el.content))
    if entry == '' then return el.content end
    n = n + 1
    local id = 'mgix-' .. n
    table.insert(found[kind], { entry = entry, sub = trim(el.attributes['alt'] or ''), id = id, chapter = chapter })
    return pandoc.Span(el.content, pandoc.Attr(id))
  end
  for i, b in ipairs(doc.blocks) do
    if b.t == 'Header' and b.level == 1 then chapter = pandoc.utils.stringify(b.content) end
    doc.blocks[i] = pandoc.walk_block(b, { Span = mark })
  end
  return found
end

-- Links to the places: the chapter's name for its first place, 2, 3… for the next ones; chapters by "; ".
local function place_links(refs)
  local out, order, by = {}, {}, {}
  for _, r in ipairs(refs) do
    if not by[r.chapter] then by[r.chapter] = {}; table.insert(order, r.chapter) end
    table.insert(by[r.chapter], r)
  end
  for ci, ch in ipairs(order) do
    if ci > 1 then table.insert(out, pandoc.Str(';')); table.insert(out, pandoc.Space()) end
    for i, r in ipairs(by[ch]) do
      if i > 1 then table.insert(out, pandoc.Str(',')); table.insert(out, pandoc.Space()) end
      local label = i == 1 and (ch ~= '' and ch or '→') or tostring(i)
      table.insert(out, pandoc.Link({ pandoc.Str(label) }, '#' .. r.id))
    end
  end
  return out
end

local function index_blocks(refs, turkish)
  local mains, list = {}, {}
  for _, r in ipairs(refs) do
    local m = mains[r.entry]
    if not m then m = { name = r.entry, refs = {}, subs = {}, sublist = {} }; mains[r.entry] = m; table.insert(list, m) end
    if r.sub == '' then table.insert(m.refs, r)
    else
      local sb = m.subs[r.sub]
      if not sb then sb = { name = r.sub, refs = {} }; m.subs[r.sub] = sb; table.insert(m.sublist, sb) end
      table.insert(sb.refs, r)
    end
  end
  local function by_key(a, b) return sort_key(a.name, turkish) < sort_key(b.name, turkish) end
  table.sort(list, by_key)
  local items = {}
  for _, m in ipairs(list) do
    local line = { pandoc.Str(m.name) }
    if #m.refs > 0 then table.insert(line, pandoc.Space()); for _, x in ipairs(place_links(m.refs)) do table.insert(line, x) end end
    local item = { pandoc.Plain(line) }
    if #m.sublist > 0 then
      table.sort(m.sublist, by_key)
      local subs = {}
      for _, sb in ipairs(m.sublist) do
        local sl = { pandoc.Str(sb.name), pandoc.Space() }
        for _, x in ipairs(place_links(sb.refs)) do table.insert(sl, x) end
        table.insert(subs, { pandoc.Plain(sl) })
      end
      table.insert(item, pandoc.BulletList(subs))
    end
    table.insert(items, item)
  end
  return pandoc.BulletList(items)
end

function Pandoc(doc)
  local m = doc.meta
  local function str(k) return m[k] and pandoc.utils.stringify(m[k]) or nil end
  WORD.fig = str('mentegraf-figure') or WORD.fig
  WORD.res = str('mentegraf-picture') or WORD.res
  WORD.tbl = str('mentegraf-table') or WORD.tbl
  for _, v in ipairs(m['mentegraf-pictures'] or {}) do PICS[pandoc.utils.stringify(v)] = true end
  doc = doc:walk(numbering)
  local lists = m['mentegraf-lists']
  if EPUB and lists then
    local function title(k) return lists[k] and pandoc.utils.stringify(lists[k]) or nil end
    local found = collect_index(doc, { t = title('t') ~= nil, k = title('k') ~= nil })
    doc = doc:walk(references)
    local turkish = (str('lang') or 'tr'):match('^tr') ~= nil
    for _, k in ipairs({ 't', 'k' }) do
      if title(k) and #found[k] > 0 then
        table.insert(doc.blocks, pandoc.Header(1, title(k), pandoc.Attr('mentegraf-index-' .. k, { 'unnumbered' })))
        table.insert(doc.blocks, index_blocks(found[k], turkish))
      end
    end
    return doc
  end
  doc = doc:walk(references)
  if not DOCX or not lists then return doc end
  -- Lists of figures, pictures and tables after the contents; indexes at the end, after the references.
  local note = str('mentegraf-update-note') or 'F9'
  local function title(k) return lists[k] and pandoc.utils.stringify(lists[k]) or nil end
  local function list_field(instr) return pandoc.RawBlock('openxml', '<w:p>' .. field(instr, note, true) .. '</w:p>') end
  local front, back = {}, {}
  for _, k in ipairs({ 'fig', 'res', 'tbl' }) do
    if title(k) and count[k] > 0 then
      table.insert(front, pandoc.Header(1, title(k), pandoc.Attr('', { 'unnumbered' })))
      table.insert(front, list_field('TOC ' .. BS .. 'h ' .. BS .. 'z ' .. BS .. 'c "' .. WORD[k] .. '"'))
    end
  end
  local lcid = str('mentegraf-index-lang') or '1055'
  for _, k in ipairs({ 't', 'k' }) do
    if title(k) and entries[k] > 0 then
      table.insert(back, pandoc.Header(1, title(k), pandoc.Attr('', { 'unnumbered' })))
      table.insert(back, list_field('INDEX ' .. BS .. 'c "2" ' .. BS .. 'z "' .. lcid .. '" ' .. BS .. 'h "A" ' .. BS .. 'f "' .. k .. '"'))
    end
  end
  local blocks = {}
  for _, b in ipairs(front) do table.insert(blocks, b) end
  for _, b in ipairs(doc.blocks) do table.insert(blocks, b) end
  if #back > 0 and str('mentegraf-refs') then table.insert(blocks, pandoc.Div({}, pandoc.Attr('refs'))) end
  for _, b in ipairs(back) do table.insert(blocks, b) end
  doc.blocks = blocks
  return doc
end
`

function err(code, message) { const e = new Error(message); e.code = code; return e }

// ───────── Better BibTeX ─────────

function bbtRequest(method, pathname, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null
    const req = http.request({
      host: BBT.host, port: BBT.port, path: pathname, method,
      headers: data ? { 'Content-Type': 'application/json', Accept: 'application/json', 'Content-Length': data.length } : {}
    }, res => {
      let text = ''
      res.setEncoding('utf8')
      res.on('data', c => { text += c })
      res.on('end', () => resolve({ status: res.statusCode, text }))
    })
    req.on('error', reject)
    if (timeoutMs) req.setTimeout(timeoutMs, () => req.destroy(err('timeout', 'Zotero did not answer in time.')))
    if (data) req.write(data)
    req.end()
  })
}

// Open Zotero's citation picker; resolves with e.g. "[@wiener1948, p. 12]" or "" if cancelled.
async function citePicker() {
  let probe
  try { probe = await bbtRequest('GET', '/better-bibtex/cayw?probe=1', null, 3000) } catch (e) {
    throw err('zotero', 'Zotero is not running.')
  }
  if (probe.status !== 200 || probe.text.trim() !== 'ready') throw err('bbt', 'Better BibTeX is not available in Zotero.')
  const r = await bbtRequest('GET', '/better-bibtex/cayw?format=pandoc&brackets=1', null, 15 * 60 * 1000)
  if (r.status !== 200) throw err('bbt', 'Zotero picker failed (' + r.status + ').')
  return r.text.trim()
}

// Citation keys used in a text: [@key, …; @key2] groups and in-text @key.
function citeKeys(text) {
  const keys = new Set()
  const KEY = /@([A-Za-z0-9_][\w:.#$%&\-+?<>~/]*)/g
  const clean = k => k.replace(/[.,;:?]+$/, '')
  const body = String(text || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  ;(body.match(/\[[^\[\]]*@[^\[\]]*\]/g) || []).forEach(group => {
    let m; KEY.lastIndex = 0
    while ((m = KEY.exec(group))) keys.add(clean(m[1]))
  })
  const inText = /(^|[\s(])@([A-Za-z0-9_][\w:.#$%&\-+?<>~/]*)/g
  let m
  while ((m = inText.exec(body))) keys.add(clean(m[2]))
  // @fig:, @res: and @tbl: are references to figures, pictures and tables, not bibliography entries.
  return Array.from(keys).filter(k => k && !/^(fig|res|tbl):/.test(k))
}

// Ask Better BibTeX for the cited items. Writes refs.json (CSL JSON) or refs.bib into dir.
async function exportBibliography(keys, dir) {
  const attempts = [
    ['Better CSL JSON', 'json'],
    ['f4b52ab0-f878-4556-85a0-c7aeedd09dfc', 'json'],   // Better CSL JSON by id
    ['Better BibLaTeX', 'bib']
  ]
  let last = null
  for (const [translator, ext] of attempts) {
    let r
    try {
      r = await bbtRequest('POST', '/better-bibtex/json-rpc', { jsonrpc: '2.0', method: 'item.export', params: [keys, translator] }, 30000)
    } catch (e) { throw err('zotero', 'Zotero is not running.') }
    let reply
    try { reply = JSON.parse(r.text) } catch (e) { last = 'Unexpected answer from Zotero.'; continue }
    if (reply.error) { last = reply.error.message || String(reply.error); continue }
    let out = reply.result
    if (Array.isArray(out)) out = out.filter(x => typeof x === 'string').pop()
    if (typeof out !== 'string' || !out.trim()) { last = 'Zotero returned no bibliography.'; continue }
    const file = path.join(dir, 'refs.' + ext)
    fs.writeFileSync(file, out, 'utf8')
    return file
  }
  throw err('bibliography', last || 'Could not export the bibliography from Zotero.')
}

// ───────── Pandoc ─────────

// Mentegraf needs Pandoc 2.17+ (built-in citations, Lua filters with doc:walk).
const MIN_PANDOC = [2, 17]
let pandocPath = null, pandocVersion = null
function findPandoc() {
  if (pandocPath) return pandocPath
  const candidates = ['pandoc']
  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'Pandoc', 'pandoc.exe'))
    candidates.push('C:\\Program Files\\Pandoc\\pandoc.exe', 'C:\\Program Files (x86)\\Pandoc\\pandoc.exe')
  } else {
    candidates.push('/usr/local/bin/pandoc', '/opt/homebrew/bin/pandoc', '/usr/bin/pandoc')
  }
  for (const p of candidates) {
    try {
      const r = spawnSync(p, ['--version'], { encoding: 'utf8', timeout: 15000, windowsHide: true })
      if (r.status === 0) {
        pandocPath = p
        pandocVersion = ((/pandoc(?:\.exe)?\s+([\d.]+)/i.exec(r.stdout || '') || [])[1]) || null
        return p
      }
    } catch (e) { /* try next */ }
  }
  return null
}

// Is the Pandoc we found new enough? Returns { path, version, ok }.
function pandocInfo() {
  const p = findPandoc()
  if (!p) return { path: null, version: null, ok: false }
  const v = String(pandocVersion || '0').split('.').map(Number)
  const ok = v[0] > MIN_PANDOC[0] || (v[0] === MIN_PANDOC[0] && (v[1] || 0) >= MIN_PANDOC[1])
  return { path: p, version: pandocVersion, ok }
}

// Project-level styling: a .csl citation style and a reference.docx Word template, if present.
function projectStyles(projectDir) {
  const out = {}
  for (const d of [projectDir, path.join(projectDir, 'styles')]) {
    try {
      const csl = fs.readdirSync(d).filter(n => /\.csl$/i.test(n)).sort()[0]
      if (csl && !out.csl) out.csl = path.join(d, csl)
    } catch (e) { /* folder missing */ }
  }
  for (const n of ['reference.docx', path.join('styles', 'reference.docx')]) {
    const p = path.join(projectDir, n)
    if (!out.reference && fs.existsSync(p)) out.reference = p
  }
  return out
}

function runPandoc(pandoc, args, input, cwd) {
  return new Promise((resolve, reject) => {
    // UTF-8 locale on macOS/Linux so Turkish file names reach Pandoc intact
    // (Windows passes arguments as Unicode already).
    const env = process.platform === 'win32' ? process.env : Object.assign({}, process.env, { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' })
    const child = spawn(pandoc, args, { cwd, env, windowsHide: true })
    let stderr = ''
    const timer = setTimeout(() => { child.kill(); reject(err('timeout', 'Pandoc took too long.')) }, 120000)
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', c => { stderr += c })
    child.on('error', e => { clearTimeout(timer); reject(e) })
    child.on('close', code => {
      clearTimeout(timer)
      if (code === 0) resolve(stderr)
      else reject(err('pandoc-failed', stderr.trim() || 'Pandoc failed (exit code ' + code + ').'))
    })
    child.stdin.end(input, 'utf8')
  })
}

// Headings of the lists a Word book can carry: [Turkish, English].
const LIST_TITLES = {
  fig: ['Şekiller', 'Figures'], res: ['Resimler', 'Pictures'], tbl: ['Tablolar', 'Tables'],
  t: ['Terim Dizini', 'Index of Terms'], k: ['Ad Dizini', 'Index of Names']
}

// Export one text to DOCX. Returns { out, warnings }.
// Run Pandoc on Markdown text and write a DOCX or EPUB file. Returns { out, warnings }.
//   csl / reference: absolute path = use it, null = none, undefined = what the project folder has
//   title, toc: book metadata (title page / table of contents)
//   resourceDirs: where images and other files are looked up
//   pictures: ids of figures that are pictures (Resim), numbered on their own
//   lists: which lists go into a Word book: { fig, res, tbl } after the contents (lists of figures,
//          pictures, tables), { t, k } at the end (index of terms, index of names); true = include
async function render({ projectDir, text, lang, outFile, csl, reference, format, title, toc, resourceDirs, pictures, lists }) {
  const info = pandocInfo()
  if (!info.path) throw err('pandoc', 'Pandoc was not found.')
  if (!info.ok) throw err('pandoc-old', 'Pandoc ' + info.version + ' is too old; Mentegraf needs 2.17 or newer.')
  const pandoc = info.path
  // Texts point at ../assets/… (relative to manuscript/ or notes/); resolve them from the project folder.
  if (projectDir) {
    text = String(text).replace(/(\]\()(?:\.\.\/)+(assets\/)/g, '$1$2')
    resourceDirs = (resourceDirs && resourceDirs.length ? resourceDirs : []).concat(resourceDirs && resourceDirs.indexOf(projectDir) >= 0 ? [] : [projectDir])
  }
  const to = format === 'epub' ? 'epub3' : 'docx'
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mentegraf-'))
  const warnings = []
  try {
    const filter = path.join(tmp, 'passage-ids.lua')
    fs.writeFileSync(filter, PASSAGE_ID_FILTER, 'utf8')
    const crossref = path.join(tmp, 'crossref.lua')
    fs.writeFileSync(crossref, CROSSREF_FILTER, 'utf8')
    const tr = lang !== 'en'
    // Language and headings go in a UTF-8 metadata file: non-ASCII command-line
    // arguments can be garbled by the system locale.
    const meta = { lang: tr ? 'tr-TR' : 'en-GB', 'mentegraf-figure': tr ? 'Şekil' : 'Figure', 'mentegraf-picture': tr ? 'Resim' : 'Picture', 'mentegraf-table': tr ? 'Tablo' : 'Table' }
    if (Array.isArray(pictures) && pictures.length) meta['mentegraf-pictures'] = pictures.map(String)
    const want = lists && typeof lists === 'object' ? Object.keys(LIST_TITLES).filter(k => lists[k]) : []
    if (want.length && to === 'epub3' && want.some(k => k === 't' || k === 'k')) {
      // An e-book gets the indexes only (lists of figures need page numbers).
      meta['mentegraf-lists'] = {}
      want.filter(k => k === 't' || k === 'k').forEach(k => { meta['mentegraf-lists'][k] = LIST_TITLES[k][tr ? 0 : 1] })
    }
    if (want.length && to === 'docx') {
      meta['mentegraf-lists'] = {}
      want.forEach(k => { meta['mentegraf-lists'][k] = LIST_TITLES[k][tr ? 0 : 1] })
      meta['mentegraf-index-lang'] = tr ? '1055' : '2057'
      meta['mentegraf-update-note'] = tr ? 'Word bu listeyi dosya açılınca doldurur; dolmadıysa tıklayıp F9’a basın.' : 'Word fills this list when the file is opened; if it is empty, click it and press F9.'
    }
    if (title) meta.title = String(title)
    // The cross-reference filter must run before citeproc, which would otherwise treat @fig: as citations.
    const args = ['-f', 'markdown', '-t', to, '-o', outFile, '--lua-filter', filter, '--lua-filter', crossref]
    if (toc) { args.push('--toc'); meta['toc-title'] = tr ? 'İçindekiler' : 'Contents' }
    const keys = citeKeys(text)
    if (keys.length) {
      try {
        const bib = await exportBibliography(keys, tmp)
        args.push('--citeproc', '--bibliography', bib)
        meta['reference-section-title'] = tr ? 'Kaynakça' : 'References'
        meta['mentegraf-refs'] = 'yes'
      } catch (e) {
        warnings.push((e.code === 'zotero' ? 'Zotero: ' : 'Bibliography: ') + e.message)
      }
    }
    const metaFile = path.join(tmp, 'meta.yaml')
    fs.writeFileSync(metaFile, Object.keys(meta).map(k => k + ': ' + JSON.stringify(meta[k])).join('\n') + '\n', 'utf8')
    args.push('--metadata-file', metaFile)
    const auto = projectStyles(projectDir)
    const cslFile = csl === undefined ? auto.csl : csl
    const refFile = reference === undefined ? auto.reference : reference
    if (cslFile) args.push('--csl', cslFile)
    if (refFile && to === 'docx') args.push('--reference-doc', refFile)
    args.push('--resource-path', (resourceDirs && resourceDirs.length ? resourceDirs : [projectDir]).join(path.delimiter))
    const stderr = await runPandoc(pandoc, args, text, projectDir)
    stderr.split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(s => warnings.push(s))
    return { out: outFile, warnings }
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch (e) { /* ignore */ }
  }
}

// One text to DOCX (the DOCX button in the text pane).
async function exportDocx({ projectDir, fragmentPath, text, lang, outFile, csl, reference, pictures }) {
  const fragDir = path.dirname(path.join(projectDir, fragmentPath))
  return render({ projectDir, text, lang, outFile, csl, reference, format: 'docx', resourceDirs: [fragDir, projectDir], pictures })
}

module.exports = { BBT, PASSAGE_ID_FILTER, CROSSREF_FILTER, LIST_TITLES, citePicker, citeKeys, exportBibliography, findPandoc, pandocInfo, projectStyles, render, exportDocx }
