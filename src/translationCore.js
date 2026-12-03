// translationCore.js — the parts of a translation project that need no file system and no
// editor: blocks of a Markdown text, their passage ids, splitting a book into chapters, and
// splitting and merging blocks without losing ids.
// Loaded by the renderer (<script>, exposes window.TranslationCore) and by the main process
// (require), like projectFormat.js.
//
// A block is a run of non-blank lines (blank lines separate blocks). A fenced code block and the
// metadata block at the top are one block each, however many blank lines they hold, and the
// items of a list (with their indented continuations) stay one block. Every block that can carry
// an id ends with one or more ids: " ^abc123", " ^abc123-2" (a translation paragraph split off
// from the Original paragraph abc123), " ^abc123 ^def456" (two Original paragraphs merged).
(function (root, factory) {
  var api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.TranslationCore = api
})(this, function () {
  'use strict'

  var ID_RE_SRC = '\\^[a-z0-9]{4,12}(?:-\\d+)?'
  var TAIL_RE = new RegExp('(?:[ \\t]' + ID_RE_SRC + ')+[ \\t\\r]*$')
  var TAIL_RE_M = new RegExp('(?:[ \\t]' + ID_RE_SRC + ')+[ \\t]*(?=\\r?$)', 'gm')
  var ONE_ID = new RegExp(ID_RE_SRC, 'g')
  var FENCE = /^\s{0,3}(`{3,}|~{3,})/
  var LIST_ITEM = /^\s{0,3}(?:[-*+]|\d+[.)])\s/
  var INDENTED = /^(?: {2,}|\t)\S/
  var HEADING = /^(#{1,6})\s+(.*?)\s*$/

  function blank(line) { return /^\s*$/.test(line) }

  function randomId() {
    var s = ''
    for (var i = 0; i < 6; i++) s += '0123456789abcdefghijklmnopqrstuvwxyz'.charAt(Math.floor(Math.random() * 36))
    return s
  }

  // Ids at the end of a block's text, without the carets.
  function idsAt(text) {
    var m = TAIL_RE.exec(text)
    if (!m) return []
    return (m[0].match(ONE_ID) || []).map(function (s) { return s.slice(1) })
  }

  function kindOf(text) {
    var first = text.split('\n')[0]
    if (/^---\s*$/.test(first)) return 'meta'
    if (FENCE.test(first)) return 'code'
    if (/^\s*\|/.test(first)) return 'table'
    if (/^\s*!\[[^\]]*\]\([^)]*\)(\{[^}]*\})?\s*$/.test(text) && text.indexOf('\n') < 0) return 'figure'
    if (/^\s*(<!--|<\w)/.test(first)) return 'html'
    if (HEADING.test(first)) return 'heading'
    if (/^\[\^[^\]]+\]:/.test(first)) return 'footnote'
    if (LIST_ITEM.test(first)) return 'list'
    return 'text'
  }

  // Blocks of a text: [{ from, to, text, ids, kind }] (from/to: offsets in `text`, end exclusive,
  // without the line break; `text` keeps the block's own line breaks).
  function blocks(text) {
    text = String(text || '')
    var lines = text.split('\n'), out = [], pos = 0, i = 0
    var starts = []
    for (var k = 0; k < lines.length; k++) { starts.push(pos); pos += lines[k].length + 1 }
    function lineEnd(n) { return starts[n] + lines[n].replace(/\r$/, '').length }
    function push(a, b) {
      var from = starts[a], to = lineEnd(b), t = text.slice(from, to)
      out.push({ from: from, to: to, text: t, ids: idsAt(t), kind: kindOf(t) })
    }
    // metadata block at the top
    if (/^---\s*$/.test(lines[0] || '')) {
      for (var j = 1; j < lines.length; j++) if (/^(---|\.\.\.)\s*$/.test(lines[j])) { push(0, j); i = j + 1; break }
    }
    while (i < lines.length) {
      if (blank(lines[i])) { i++; continue }
      var a = i, f = FENCE.exec(lines[i])
      if (f) {
        var close = new RegExp('^\\s{0,3}' + f[1].charAt(0) + '{' + f[1].length + ',}\\s*$')
        i++
        while (i < lines.length && !close.test(lines[i])) i++
        if (i >= lines.length) i = lines.length - 1
        push(a, i); i++
        continue
      }
      while (i + 1 < lines.length && !blank(lines[i + 1]) && !FENCE.test(lines[i + 1])) i++
      var prev = out[out.length - 1]
      var cont = prev && (prev.kind === 'list' || /^\[\^[^\]]+\]:/.test(prev.text)) && (LIST_ITEM.test(lines[a]) || INDENTED.test(lines[a]))
      if (cont && !(prev.kind !== 'list' && LIST_ITEM.test(lines[a]))) {
        var to = lineEnd(i), t = text.slice(prev.from, to)
        prev.to = to; prev.text = t; prev.ids = idsAt(t)
      } else push(a, i)
      i++
    }
    return out
  }

  function canCarryId(b) { return b.kind !== 'meta' && b.kind !== 'code' && b.kind !== 'table' && b.kind !== 'figure' && b.kind !== 'html' }

  function rootOf(id) { return String(id || '').replace(/-\d+$/, '') }

  // Give every block that can carry one an id; keep the ids already there; renew an id that
  // was already used by an earlier block. Returns { text, ids } (ids in order, every block's).
  function ensureIds(text, newId) {
    text = String(text || '')
    newId = newId || randomId
    var bs = blocks(text), seen = {}, edits = [], ids = []
    bs.forEach(function (b) { b.ids.forEach(function (id) { seen[id] = (seen[id] || 0) }) })
    var used = {}
    function fresh() { var id; do { id = newId() } while (seen[id] !== undefined || used[id]); used[id] = true; return id }
    bs.forEach(function (b) {
      if (!canCarryId(b)) return
      var end = b.to
      if (!b.ids.length) {
        var id = fresh()
        edits.push({ at: end, del: 0, ins: ' ^' + id }); ids.push(id)
        return
      }
      var tail = TAIL_RE.exec(b.text), tailFrom = b.from + tail.index
      var mine = b.ids.map(function (id) {
        if (used[id]) return fresh()
        used[id] = true; return id
      })
      if (mine.join() !== b.ids.join()) {
        var newTail = mine.map(function (x) { return ' ^' + x }).join('')
        var oldTail = tail[0].replace(/[ \t\r]*$/, '')
        edits.push({ at: tailFrom, del: oldTail.length, ins: newTail })
      }
      ids.push.apply(ids, mine)
    })
    edits.sort(function (x, y) { return y.at - x.at })
    edits.forEach(function (e) { text = text.slice(0, e.at) + e.ins + text.slice(e.at + e.del) })
    return { text: text, ids: ids }
  }

  function stripIds(text) { return String(text || '').replace(TAIL_RE_M, '') }

  // Headings outside code: [{ line, level, title }]
  function headings(md) {
    var lines = String(md || '').split('\n'), out = [], fence = null
    lines.forEach(function (l, n) {
      var f = FENCE.exec(l)
      if (f) { if (!fence) fence = f[1].charAt(0); else if (l.trim().charAt(0) === fence) fence = null; return }
      if (fence) return
      var h = HEADING.exec(l.replace(/\r$/, ''))
      if (h) out.push({ line: n, level: h[1].length, title: stripIds(h[2]).replace(/\s*\{[^}]*\}\s*$/, '').replace(/\s+#+\s*$/, '').trim() })
    })
    return out
  }

  function topHeadingLevel(md) {
    var hs = headings(md)
    return hs.length ? Math.min.apply(null, hs.map(function (h) { return h.level })) : 1
  }

  // Split a book into chapters at headings of `level`; a heading of a higher rank names the part
  // the following chapters belong to. Text under a part heading before its first chapter becomes
  // a chapter of its own, titled after the part. Returns { pre, chapters: [{ title, body, part }] }.
  function splitChapters(md, level) {
    var text = String(md || '').replace(/\r\n/g, '\n'), lines = text.split('\n')
    var hs = headings(text).filter(function (h) { return h.level <= level })
    var pre = lines.slice(0, hs.length ? hs[0].line : lines.length).join('\n').trim()
    var chapters = [], part = null
    hs.forEach(function (h, k) {
      var end = k + 1 < hs.length ? hs[k + 1].line : lines.length
      if (h.level < level) {
        part = h.title
        var intro = lines.slice(h.line + 1, end).join('\n').trim()
        if (intro) chapters.push({ title: h.title, body: intro, part: part })
        return
      }
      chapters.push({ title: h.title, body: lines.slice(h.line, end).join('\n').trim(), part: part })
    })
    return { pre: pre, chapters: chapters }
  }

  // A block's words without the ids at its end.
  function bodyOf(text) { return String(text || '').replace(TAIL_RE, '').replace(/[ \t]+$/, '') }

  function withIds(body, ids) { return body + ids.map(function (id) { return ' ^' + id }).join('') }

  // The next free id for a paragraph split off from `root`: root-2, root-3…
  function nextSuffix(root, taken) {
    for (var n = 2; ; n++) if (!taken.has(root + '-' + n)) return root + '-' + n
  }

  // Split a block (its text, ids at the end) at `offset`. The first part keeps the block's first
  // id; the second gets the block's other ids (a merged block), or else the next free suffix of
  // the first id's root. Splitting at the very start leaves the first part empty instead, and the
  // empty part takes the new id. An empty part is " ^id": still a block with an id.
  function splitBlock(text, offset, taken) {
    var ids = idsAt(text), body = bodyOf(text)
    offset = Math.max(0, Math.min(offset, body.length))
    var a = body.slice(0, offset).replace(/\s+$/, ''), b = body.slice(offset).replace(/^\s+/, '')
    var root = rootOf(ids[0])
    if (!a) return { first: withIds('', [nextSuffix(root, taken)]), second: withIds(b, ids) }
    return { first: withIds(a, [ids[0]]), second: withIds(b, ids.length > 1 ? ids.slice(1) : [nextSuffix(root, taken)]) }
  }

  // Merge two blocks into one: their words joined with a space, their ids at the end in order.
  // Ids of the same Original paragraph collapse into one (the root itself when it is there).
  function mergeBlocks(a, b) {
    var words = [bodyOf(a), bodyOf(b)].filter(function (x) { return x.trim() }).join(' ')
    var order = [], best = {}
    idsAt(a).concat(idsAt(b)).forEach(function (id) {
      var r = rootOf(id)
      if (!(r in best)) { order.push(r); best[r] = id } else if (id === r) best[r] = id
    })
    return withIds(words, order.map(function (r) { return best[r] }))
  }

  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim() }

  // Blocks of a Translation text that are still their Original (same id, same words): not yet
  // translated. [{ from, to }]. A split-off part (^abc123-2) or a merged block is translated work.
  function untranslatedRanges(text, originalText) {
    var orig = {}
    blocks(originalText).forEach(function (b) { if (b.ids.length === 1) orig[b.ids[0]] = norm(bodyOf(b.text)) })
    return blocks(text).filter(function (b) {
      if (b.ids.length !== 1 || rootOf(b.ids[0]) !== b.ids[0] || !(b.ids[0] in orig)) return false
      var body = norm(bodyOf(b.text))
      return !!body && body === orig[b.ids[0]]
    }).map(function (b) { return { from: b.from, to: b.to } })
  }

  // The text with its untranslated blocks blanked with spaces: same length, same lines, so that
  // places found in it (line, column) are places in the text. same: roots marked "as is" (their
  // blocks are blanked too: they are in the Original's language on purpose).
  function maskUntranslated(text, originalText, same) {
    text = String(text || '')
    var out = text, ranges = untranslatedRanges(text, originalText)
    if (same && same.length) {
      var set = new Set(same)
      blocks(text).forEach(function (b) { if (b.ids.some(function (id) { return set.has(rootOf(id)) })) ranges.push({ from: b.from, to: b.to }) })
    }
    ranges.forEach(function (r) {
      out = out.slice(0, r.from) + text.slice(r.from, r.to).replace(/[^\r\n]/g, ' ') + out.slice(r.to)
    })
    return out
  }

  // ───────── part 2: progress, "as is", omitted ─────────

  function hasRoot(b, root) { return b.ids.some(function (id) { return rootOf(id) === root }) }

  // How far the Translation of a chapter is. Units are the Original's paragraphs (every block with
  // an id but headings). marks: { same: [root], omit: [root] }. Returns
  //   { total, done, untranslated: [{ from, to, id }], missing: [{ at, id }], omitted: [id], same: [id] }
  // missing[].at: where the paragraph would go back (after the one before it in the Original).
  function progress(trans, orig, marks) {
    marks = marks || {}
    var same = new Set(marks.same || []), omit = new Set(marks.omit || [])
    var tb = blocks(trans), ob = blocks(orig)
    var byRoot = {}
    tb.forEach(function (b) { b.ids.forEach(function (id) { var r = rootOf(id); (byRoot[r] = byRoot[r] || []).indexOf(b) < 0 && byRoot[r].push(b) }) })
    var out = { total: 0, done: 0, untranslated: [], missing: [], omitted: [], same: [] }
    var lastEnd = 0
    ob.forEach(function (o) {
      if (!o.ids.length) return
      var root = rootOf(o.ids[0]), mine = byRoot[root] || []
      var heading = o.kind === 'heading'
      if (!heading) {
        out.total++
        // a paragraph whose words were all deleted (only its id is left) is as good as gone
        var empty = mine.length && mine.every(function (b) { return !bodyOf(b.text).trim() })
        // an omitted mark holds only while the paragraph is absent (undo or bring back ends it)
        if (omit.has(root) && !mine.length) { out.done++; out.omitted.push(root) }
        else if (!mine.length || empty) out.missing.push({ at: empty ? mine[0].from : lastEnd, id: root })
        else if (same.has(root)) { out.done++; out.same.push(root) }
        else if (mine.length === 1 && mine[0].ids.length === 1 && mine[0].ids[0] === root && norm(bodyOf(mine[0].text)) === norm(bodyOf(o.text))) out.untranslated.push({ from: mine[0].from, to: mine[0].to, id: root })
        else out.done++
      }
      mine.forEach(function (b) { if (b.to > lastEnd) lastEnd = b.to })
    })
    return out
  }

  // The Translation without the paragraph of `root` (all its split-off parts too, with the blank
  // lines around them). A block that also holds another paragraph (merged) is left alone.
  function omitBlocks(text, root) {
    text = String(text || '')
    if (blocks(text).some(function (b) { return hasRoot(b, root) && b.ids.some(function (id) { return rootOf(id) !== root }) })) return text
    for (;;) {
      var bs = blocks(text), i = -1
      for (var k = 0; k < bs.length; k++) if (bs[k].ids.length && hasRoot(bs[k], root)) { i = k; break }
      if (i < 0) return text
      var b = bs[i]
      if (bs[i + 1]) text = text.slice(0, b.from) + text.slice(bs[i + 1].from)
      else if (bs[i - 1]) text = text.slice(0, bs[i - 1].to) + text.slice(b.to)
      else return ''
    }
  }

  // The Translation with a copy of the Original paragraph of `root`, after the nearest paragraph
  // before it (in the Original's order) that the Translation has; at the start if none.
  function restoreBlock(trans, orig, root) {
    trans = String(trans || '')
    var ob = blocks(orig), at = -1
    for (var i = 0; i < ob.length; i++) if (ob[i].ids.length && rootOf(ob[i].ids[0]) === root) { at = i; break }
    if (at < 0) return trans
    var copy = ob[at].text, tb = blocks(trans)
    for (var j = at - 1; j >= 0; j--) {
      if (!ob[j].ids.length) continue
      var r = rootOf(ob[j].ids[0]), end = -1
      tb.forEach(function (b) { if (hasRoot(b, r) && b.to > end) end = b.to })
      if (end >= 0) return trans.slice(0, end) + '\n\n' + copy + trans.slice(end)
    }
    return trans.trim() ? copy + '\n\n' + trans : copy + '\n'
  }

  return {
    progress: progress, omitBlocks: omitBlocks, restoreBlock: restoreBlock,
    untranslatedRanges: untranslatedRanges, maskUntranslated: maskUntranslated,
    ID_RE_SRC: ID_RE_SRC,
    bodyOf: bodyOf, splitBlock: splitBlock, mergeBlocks: mergeBlocks, nextSuffix: nextSuffix,
    blocks: blocks,
    idsAt: idsAt,
    canCarryId: canCarryId,
    rootOf: rootOf,
    ensureIds: ensureIds,
    stripIds: stripIds,
    headings: headings,
    topHeadingLevel: topHeadingLevel,
    splitChapters: splitChapters,
    randomId: randomId
  }
})
