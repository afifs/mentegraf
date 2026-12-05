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
    // Pandoc's fenced divs (lines of ::: only), thematic breaks, indented code: no paragraph there
    if (text.split('\n').every(function (l) { return /^\s*:::/.test(l) })) return 'div'
    if (text.indexOf('\n') < 0 && /^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(text)) return 'rule'
    if (/^(?: {4}|\t)/.test(first) && !LIST_ITEM.test(first.trim() + ' ')) return 'code'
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
      // an ATX heading is one line: the text right under it (no blank line) is a paragraph of its own
      if (!HEADING.test(lines[a])) while (i + 1 < lines.length && !blank(lines[i + 1]) && !FENCE.test(lines[i + 1])) i++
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

  function canCarryId(b) { return b.kind !== 'meta' && b.kind !== 'code' && b.kind !== 'table' && b.kind !== 'figure' && b.kind !== 'html' && b.kind !== 'div' && b.kind !== 'rule' }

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
  // The words without a blue mark: [new words]{.orig} is the Original's text, still untranslated.
  var ORIG_RE = /\[((?:[^\[\]\n]|\[[^\[\]\n]*\])*)\]\{\.orig\}/g
  function plain(s) { return String(s || '').replace(ORIG_RE, '$1') }

  // Blocks of a Translation text that are still their Original (same id, same words): not yet
  // translated. [{ from, to }]. A split-off part (^abc123-2) or a merged block is translated work.
  function untranslatedRanges(text, originalText) {
    var orig = {}
    blocks(originalText).forEach(function (b) { if (b.ids.length === 1) orig[b.ids[0]] = norm(bodyOf(b.text)) })
    return blocks(text).filter(function (b) {
      if (b.ids.length !== 1 || rootOf(b.ids[0]) !== b.ids[0] || !(b.ids[0] in orig)) return false
      var body = norm(plain(bodyOf(b.text)))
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
    var out = { total: 0, done: 0, untranslated: [], missing: [], omitted: [], same: [], stale: [], removed: [] }
    var stale = marks.stale && typeof marks.stale === 'object' ? marks.stale : {}
    var lastEnd = 0, roots = new Set()
    ob.forEach(function (o) {
      if (!o.ids.length) return
      var root = rootOf(o.ids[0]), mine = byRoot[root] || []
      roots.add(root)
      var heading = o.kind === 'heading'
      if (!heading) {
        out.total++
        // a paragraph whose words were all deleted (only its id is left) is as good as gone
        var empty = mine.length && mine.every(function (b) { return !bodyOf(b.text).trim() })
        // an omitted mark holds only while the paragraph is absent (undo or bring back ends it)
        if (omit.has(root) && !mine.length) { out.done++; out.omitted.push(root) }
        else if (!mine.length || empty) out.missing.push({ at: empty ? mine[0].from : lastEnd, id: root })
        // the Original changed after it was translated: to be looked at again (part 3)
        else if (root in stale) out.stale.push({ from: mine[0].from, to: mine[mine.length - 1].to, id: root })
        else if (same.has(root)) { out.done++; out.same.push(root) }
        else if (mine.length === 1 && mine[0].ids.length === 1 && mine[0].ids[0] === root && norm(plain(bodyOf(mine[0].text))) === norm(bodyOf(o.text))) out.untranslated.push({ from: mine[0].from, to: mine[0].to, id: root })
        else out.done++
      }
      mine.forEach(function (b) { if (b.to > lastEnd) lastEnd = b.to })
    })
    // translated paragraphs whose Original paragraph is no longer there
    tb.forEach(function (b) {
      if (b.ids.length && !b.ids.some(function (id) { return roots.has(rootOf(id)) })) out.removed.push({ from: b.from, to: b.to, id: rootOf(b.ids[0]) })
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
  function restoreBlock(trans, orig, root, shape) {
    trans = String(trans || '')
    var ob = blocks(orig), at = -1
    for (var i = 0; i < ob.length; i++) if (ob[i].ids.length && rootOf(ob[i].ids[0]) === root) { at = i; break }
    if (at < 0) return trans
    var copy = shape ? shape(ob[at].text) : ob[at].text, tb = blocks(trans)
    for (var j = at - 1; j >= 0; j--) {
      if (!ob[j].ids.length) continue
      var r = rootOf(ob[j].ids[0]), end = -1
      tb.forEach(function (b) { if (hasRoot(b, r) && b.to > end) end = b.to })
      if (end >= 0) return trans.slice(0, end) + '\n\n' + copy + trans.slice(end)
    }
    return trans.trim() ? copy + '\n\n' + trans : copy + '\n'
  }

  // ───────── part 4a: what the translation checks read ─────────

  var MARKS_RE = /\[((?:[^\[\]\n]|\[[^\[\]\n]*\])*)\]\{\.(?:orig|mark)\}/g
  var FOOTNOTE_REF = /\[\^([^\]\s]+)\]/g
  var CITE_RE = /(?<![\p{L}\p{N}_.])@([A-Za-z0-9_](?:[\w:.#$%&+?<>~\/-]*\w)?)/gu
  // A text with what no check reads left out: ids, pictures, link targets, autolinks, attributes,
  // inline code; blue and yellow marks keep their words.
  function checkable(text) {
    return stripIds(String(text || ''))
      .replace(MARKS_RE, '$1')
      .replace(/`[^`\n]*`/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\]\([^)]*\)/g, '] ')
      .replace(/<https?:[^>\s]*>/g, ' ')
      .replace(/\b(?:https?:\/\/|www\.)[^\s)\]>]+/g, ' ')
      .replace(/\{[^}\n]*\}/g, ' ')
  }

  // Numbers of a text, each as [value, …other readings] (canonical strings: "1000", "3.5").
  // fmt: the text's { group, decimal }; otherFmt: the other side's, for a run both can read.
  function readNumber(run, fmt) {
    var g = '\\' + fmt.group, d = '\\' + fmt.decimal
    if (new RegExp('^\\d{1,3}(?:' + g + '\\d{3})+(?:' + d + '\\d+)?$').test(run) || new RegExp('^\\d+(?:' + d + '\\d+)?$').test(run)) {
      return String(Number(run.split(fmt.group).join('').replace(fmt.decimal, '.')))
    }
    return null
  }
  function numbersOf(text, fmt, otherFmt) {
    var t = checkable(text).replace(FOOTNOTE_REF, ' ').replace(CITE_RE, ' ')
    var out = [], m, re = /\d+(?:[.,:]\d+)*/g
    while ((m = re.exec(t))) {
      // part of a word (a2, x5b): not a number
      var before = t.charAt(m.index - 1), after = t.charAt(m.index + m[0].length)
      if (/[\p{L}_]/u.test(before) || /[\p{L}_]/u.test(after) && !/^(st|nd|rd|th|s)\b/i.test(t.slice(m.index + m[0].length))) continue
      var v = readNumber(m[0], fmt)
      if (v == null) {
        // not a number in this format (3.2 in Turkish, 10.30, 10:30): one number, read as the other
        // side would read it or as its parts
        var alts = [], o = otherFmt ? readNumber(m[0], otherFmt) : null
        if (o != null) alts.push(o)
        m[0].split(/[.,:]/).forEach(function (p) { var q = String(Number(p)); if (alts.indexOf(q) < 0) alts.push(q) })
        out.push(alts)
        continue
      }
      var alt = otherFmt ? readNumber(m[0], otherFmt) : null
      out.push(alt != null && alt !== v ? [v, alt] : [v])
    }
    return out
  }

  // Footnote references ([^label]); a definition ([^label]: at the start of a line) is not one.
  function footnotesOf(text) {
    var t = checkable(text), out = new Set(), m
    FOOTNOTE_REF.lastIndex = 0
    while ((m = FOOTNOTE_REF.exec(t))) {
      var start = m.index === 0 || t.charAt(m.index - 1) === '\n'
      if (start && t.charAt(m.index + m[0].length) === ':') continue
      out.add(m[1])
    }
    return out
  }

  // Citation keys and cross references (@key, @fig:x); not e-mail addresses.
  function citationsOf(text) {
    var t = checkable(text).replace(FOOTNOTE_REF, ' '), out = new Set(), m
    CITE_RE.lastIndex = 0
    while ((m = CITE_RE.exec(t))) out.add(m[1])
    return out
  }

  // Letters folded as projectStore.foldText does: case, ı/İ/I, Turkish letters, accents, ’.
  var FOLD = { 'ı': 'i', 'İ': 'i', 'I': 'i', 'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g', 'ö': 'o', 'Ö': 'o', 'ş': 's', 'Ş': 's', 'ü': 'u', 'Ü': 'u', '’': "'", '‘': "'" }
  function fold(s) {
    s = String(s || '')
    var out = ''
    for (var i = 0; i < s.length; i++) {
      var ch = s[i]
      if (FOLD[ch]) { out += FOLD[ch]; continue }
      var l = ch.toLowerCase()
      if (l.length !== 1) { out += ch; continue }
      var n = l.normalize('NFD')
      out += n.length > 1 && /[̀-ͯ]/.test(n.slice(1)) ? n[0] : l
    }
    return out
  }

  var SOFT = { p: 'b', t: 'd', k: 'g' }
  // what may stand between a term's words: spaces, a hyphen or dash (ehven-i şer)
  var SEP_RE = /^[\s\-‐–—]+$/
  function bare(w) { return w.replace(/['’]/g, '') }
  // A text read once for the glossary: its folded words, with their places.
  function termText(text) {
    var src = fold(text), words = [], m, re = /[\p{L}\p{N}'’]+/gu
    // c: written with a circumflex (zihnî, resmî: not the noun with a dropped vowel)
    while ((m = re.exec(src))) words.push({ w: m[0], b: bare(m[0]), from: m.index, to: m.index + m[0].length, c: /[âîûÂÎÛ]/.test(text.slice(m.index, m.index + m[0].length)) })
    return { src: src, words: words }
  }
  // A term made ready for matching (rules: Languages.termRules; exact: whole words only).
  // key: the first letters of its first word, to find the texts it may occur in.
  function termMatcher(term, rules, exact) {
    rules = rules || {}
    // the term's words as the texts are read (punctuation around them, as in a dragged selection, left out)
    var tw = (fold(term).match(/[\p{L}\p{N}'’]+/gu) || []).map(bare).filter(Boolean)
    if (!tw.length) return null
    return { words: tw, rules: rules, exact: !!exact, key: tw[0].slice(0, 2) }
  }
  // Does the last word w (bare, folded) end the term the way the language allows: exact, a prefix with
  // inflections (agglutinative: maxSuffix letters, suffixRe; a softened last letter; a compound's
  // plural: hatası → hataları), with one of the endings (suffixes), or a regular variant (theory → theories).
  function lastOk(m, w, circumflex) {
    var last = m.words[m.words.length - 1], r = m.rules
    if (w === last) return true
    if (m.exact) return false
    if (r.agglutinative) {
      var restOk = function (stem, rest) { return w.indexOf(stem) === 0 && w.length - stem.length <= r.maxSuffix && (!r.suffixRe || r.suffixRe.test(rest === undefined ? w.slice(stem.length) : rest)) }
      if (restOk(last)) return true
      var s = r.softening && SOFT[last.slice(-1)]
      if (s && restOk(last.slice(0, -1) + s)) return true
      if (r.compound && m.words.length > 1) {
        var c = /^(.+?)s?[iu]$/.exec(last), pl = c && /^l[ae]r[iu](.*)$/.exec(w.slice(c[1].length))
        if (pl && w.indexOf(c[1]) === 0 && restOk(c[1], pl[1])) return true
      }
    }
    if (r.agglutinative && r.words && !circumflex && vowelDropped(w, last, r)) return true
    if (r.suffixes && w.indexOf(last) === 0 && r.suffixes.indexOf(w.slice(last.length)) >= 0) return true
    return (r.variants || []).some(function (v) { return last.length > v[0].length + 1 && last.slice(-v[0].length) === v[0] && w === last.slice(0, -v[0].length) + v[1] })
  }
  // Does the folded word w carry `last` (a folded term word ending vowel + consonant, two syllables:
  // zihin, akıl, oğul) with its last vowel dropped and a vowel suffix (zihni, aklın)? Only with the
  // TDK word list (r.words, tdkWords.js), and not when w is the inflection of another headword.
  var droppingSets = new WeakMap()
  function vowelDropped(w, last, r) {
    if (!Array.isArray(r.dropping)) return false
    var set = droppingSets.get(r.dropping)
    if (!set) { set = new Set(r.dropping.map(fold)); droppingSets.set(r.dropping, set) }
    if (!set.has(last)) return false
    var m = /^(.*[aeiou].*)([^aeiou])([iu])([^aeiou])$/.exec(last)
    if (!m || (last.match(/[aeiou]/g) || []).length !== 2) return false
    var drop = m[1] + m[2] + m[4], rest = w.slice(drop.length)
    var ok = function (x) { return x === '' || (x.length <= r.maxSuffix && (!r.suffixRe || r.suffixRe.test(x))) }
    if (w.indexOf(drop) !== 0 || !/^[aeiou]/.test(rest) || !ok(rest)) return false
    for (var len = w.length; len >= drop.length; len--) {
      var k = w.slice(0, len)
      // another headword (but not one with a circumflex: zihnî is written apart from zihni)
      var e = r.words.get ? r.words.get(k) : (r.words.has(k) ? k : null)
      // a headword that is the dropped form plus one vowel (aklı, akli for akıl) is that word inflected
      if (k.length === drop.length + 1 && /[iu]$/.test(k)) continue
      if (k !== last && e && !/[âîû]/.test(e) && ok(w.slice(len))) return false
    }
    return true
  }
  function termIn(tt, m) {
    var n = m.words.length, ws = tt.words
    for (var i = 0; i + n <= ws.length; i++) {
      var ok = true
      for (var k = 0; k < n - 1 && ok; k++) {
        if (ws[i + k].b !== m.words[k]) ok = false
        else if (!SEP_RE.test(tt.src.slice(ws[i + k].to, ws[i + k + 1].from))) ok = false
      }
      if (ok && lastOk(m, ws[i + n - 1].b, ws[i + n - 1].c)) return true
    }
    return false
  }
  // Does `term` occur in `text`? Its words in order, only spaces between; the last word as lastOk allows.
  function termFound(text, term, rules, exact) {
    var m = termMatcher(term, rules, exact)
    return !!m && termIn(termText(text), m)
  }

  // The four checks of a chapter (numbers, footnote references, citations, glossary terms), over
  // the translated paragraphs only: not untranslated, missing, omitted, as is, or changed in the
  // Original (stale). A group is an Original paragraph with every Translation block of its root; a
  // merged block is compared with all the Original paragraphs it holds, reported under the first.
  // opts: { origFmt, fmt (Translation), origRules, transRules, terms: [{ original, target, exact }] }.
  // Returns { numbers, footnotes, citations, glossary }: [{ from, to, id, missing: [], extra: [] }].
  function checks(trans, orig, marks, opts) {
    marks = marks || {}; opts = opts || {}
    var same = new Set(marks.same || []), stale = marks.stale && typeof marks.stale === 'object' ? marks.stale : {}
    var tb = blocks(trans), ob = blocks(orig), out = { numbers: [], footnotes: [], citations: [], glossary: [] }
    var byRoot = {}, origOf = {}, order = []
    tb.forEach(function (b) { b.ids.forEach(function (id) { var r = rootOf(id); (byRoot[r] = byRoot[r] || []).indexOf(b) < 0 && byRoot[r].push(b) }) })
    ob.forEach(function (o) { if (o.ids.length) { var r = rootOf(o.ids[0]); origOf[r] = o; order.push(r) } })
    var done = new Set()
    // the glossary made ready once: [{ orig, targets, label }] (terms with no target are not checked)
    var gloss = (opts.terms || []).map(function (t) {
      if (!t) return null
      var o = termMatcher(String(t.original || ''), opts.origRules, !!t.exact)
      var targets = String(t.target || '').split(';').map(function (x) { return termMatcher(x.trim(), opts.transRules, !!t.exact) }).filter(Boolean)
      return o && targets.length ? { orig: o, targets: targets, label: String(t.original).trim() + ' → ' + String(t.target).trim() } : null
    }).filter(Boolean)
    order.forEach(function (root) {
      if (done.has(root)) return
      var mine = byRoot[root] || []
      if (!mine.length || mine.every(function (b) { return !bodyOf(b.text).trim() })) return
      // the group: every root the blocks hold, and every block of those roots
      var roots = [], blocksIn = []
      var addRoot = function (r) { if (roots.indexOf(r) < 0 && origOf[r]) { roots.push(r); (byRoot[r] || []).forEach(function (b) { if (blocksIn.indexOf(b) < 0) { blocksIn.push(b); b.ids.forEach(function (id) { addRoot(rootOf(id)) }) } }) } }
      addRoot(root)
      roots.forEach(function (r) { done.add(r) })
      if (roots.some(function (r) { return same.has(r) || r in stale })) return
      var o = origOf[root]
      if (roots.length === 1 && mine.length === 1 && mine[0].ids.length === 1 && mine[0].ids[0] === root && norm(plain(bodyOf(mine[0].text))) === norm(bodyOf(o.text))) return
      blocksIn.sort(function (a, b) { return a.from - b.from })
      var otext = roots.map(function (r) { return bodyOf(origOf[r].text) }).join('\n\n')
      var ttext = blocksIn.map(function (b) { return bodyOf(b.text) }).join('\n\n')
      var place = { from: blocksIn[0].from, to: blocksIn[blocksIn.length - 1].to, id: root }
      var hit = function (list, missing, extra) { if (missing.length || extra.length) list.push(Object.assign({ missing: missing, extra: extra }, place)) }
      // numbers: a value is there when any of its readings is
      var on = numbersOf(otext, opts.origFmt || {}, opts.fmt), tn = numbersOf(ttext, opts.fmt || {}, opts.origFmt)
      var all = function (list) { var s = new Set(); list.forEach(function (n) { n.forEach(function (v) { s.add(v) }) }); return s }
      var oset = all(on), tset = all(tn)
      var lost = function (list, other) { var seen = new Set(), res = []; list.forEach(function (n) { if (!n.some(function (v) { return other.has(v) }) && !seen.has(n[0])) { seen.add(n[0]); res.push(n[0]) } }); return res }
      hit(out.numbers, lost(on, tset), lost(tn, oset))
      var diff = function (a, b) { return Array.from(a).filter(function (x) { return !b.has(x) }) }
      var of = footnotesOf(otext), tf = footnotesOf(ttext)
      hit(out.footnotes, diff(of, tf), diff(tf, of))
      var oc = citationsOf(otext), tc = citationsOf(ttext)
      hit(out.citations, diff(oc, tc), diff(tc, oc))
      // terms: not inside footnote labels or citation and cross reference keys; each text read once,
      // and only the terms whose first letters occur in it are tried
      var words = function (x) { CITE_RE.lastIndex = 0; return termText(checkable(x).replace(FOOTNOTE_REF, ' ').replace(CITE_RE, ' ')) }
      var gl = []
      if (gloss.length) {
        var ow = words(otext), keys = new Set()
        ow.words.forEach(function (x) { keys.add(x.b.slice(0, 1)); keys.add(x.b.slice(0, 2)) })
        var tw = null
        gloss.forEach(function (g) {
          if (!keys.has(g.orig.key) || !termIn(ow, g.orig)) return
          tw = tw || words(ttext)
          if (!g.targets.some(function (t) { return termIn(tw, t) })) gl.push(g.label)
        })
      }
      hit(out.glossary, gl, [])
    })
    return out
  }

  // ───────── part 4b: "how did I translate it before?" ─────────

  // A paragraph's words as shown and searched: no ids, mark wrappers, footnote labels, citation
  // keys or addresses; spaces made single.
  function plainShown(text) {
    CITE_RE.lastIndex = 0
    return checkable(text).replace(FOOTNOTE_REF, ' ').replace(CITE_RE, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()
  }
  // Where `m` (termMatcher) occurs in the read text tt: [[from, to]].
  function termRanges(tt, m) {
    var n = m.words.length, ws = tt.words, out = []
    for (var i = 0; i + n <= ws.length; i++) {
      var ok = true
      for (var k = 0; k < n - 1 && ok; k++) {
        if (ws[i + k].b !== m.words[k]) ok = false
        else if (!SEP_RE.test(tt.src.slice(ws[i + k].to, ws[i + k + 1].from))) ok = false
      }
      if (ok && lastOk(m, ws[i + n - 1].b, ws[i + n - 1].c)) out.push([ws[i].from, ws[i + n - 1].to])
    }
    return out
  }
  function substringRanges(text, q) {
    var f = fold(text), fq = fold(q), out = [], at = fq ? f.indexOf(fq) : -1
    while (at >= 0) { out.push([at, at + fq.length]); at = f.indexOf(fq, at + fq.length) }
    return out
  }

  // The groups of a chapter where `opts.query` occurs, on the Original side or the Translation's:
  // [{ id, state, orig, trans: [], hits: [[from, to]], from, to }] in the Original's order. A group
  // is an Original paragraph with every Translation block of its root (a merged block: all its
  // roots, under the first). state: done, same, stale, untranslated, omitted, missing. orig and
  // trans are the shown words (plainShown); hits are places in orig, or in trans joined with a
  // blank line. from/to: the group's Translation blocks (null when it has none).
  // opts: { query, side: 'orig'|'trans', substring, origRules, transRules }.
  // A chapter's groups made ready for searching (kept by translationStore while the texts stay
  // the same): [{ id, state, orig, trans, from, to }] in the Original's order.
  function concordanceGroups(trans, orig, marks) {
    marks = marks || {}
    var same = new Set(marks.same || []), omit = new Set(marks.omit || []), stale = marks.stale && typeof marks.stale === 'object' ? marks.stale : {}
    var tb = blocks(trans), ob = blocks(orig), byRoot = {}, origOf = {}, order = [], done = new Set(), out = []
    tb.forEach(function (b) { b.ids.forEach(function (id) { var r = rootOf(id); (byRoot[r] = byRoot[r] || []).indexOf(b) < 0 && byRoot[r].push(b) }) })
    ob.forEach(function (o) { if (o.ids.length) { var r = rootOf(o.ids[0]); origOf[r] = o; order.push(r) } })
    order.forEach(function (root) {
      if (done.has(root)) return
      var roots = [], blocksIn = []
      var addRoot = function (r) { if (roots.indexOf(r) < 0 && origOf[r]) { roots.push(r); (byRoot[r] || []).forEach(function (b) { if (blocksIn.indexOf(b) < 0) { blocksIn.push(b); b.ids.forEach(function (id) { addRoot(rootOf(id)) }) } }) } }
      addRoot(root)
      roots.forEach(function (r) { done.add(r) })
      blocksIn.sort(function (a, b) { return a.from - b.from })
      var otext = plainShown(roots.map(function (r) { return bodyOf(origOf[r].text) }).join('\n\n'))
      var ttexts = blocksIn.map(function (b) { return plainShown(bodyOf(b.text)) }).filter(Boolean)
      var state, mine = byRoot[root] || []
      if (!blocksIn.length || !ttexts.length) state = omit.has(root) && !mine.length ? 'omitted' : 'missing'
      else if (roots.some(function (r) { return r in stale })) state = 'stale'
      else if (roots.some(function (r) { return same.has(r) })) state = 'same'
      else if (roots.length === 1 && mine.length === 1 && mine[0].ids.length === 1 && mine[0].ids[0] === root && norm(plain(bodyOf(mine[0].text))) === norm(bodyOf(origOf[root].text))) state = 'untranslated'
      else state = 'done'
      out.push({ id: root, state: state, orig: otext, trans: ttexts,
        from: blocksIn.length ? blocksIn[0].from : null, to: blocksIn.length ? blocksIn[blocksIn.length - 1].to : null })
    })
    return out
  }

  // The groups (concordanceGroups) where `opts.query` occurs: each with hits: [[from, to]] in orig,
  // or in trans joined with a blank line. opts: { query, side: 'orig'|'trans', substring, origRules, transRules }.
  function concordanceFind(groups, opts) {
    opts = opts || {}
    var q = String(opts.query || '').trim()
    if (q.length < 2) return []
    var side = opts.side === 'trans' ? 'trans' : 'orig'
    var matcher = opts.substring ? null : termMatcher(q, side === 'orig' ? opts.origRules : opts.transRules, false)
    if (!opts.substring && !matcher) return []
    // a cheap test first: the first letters of the query's first word (apostrophes left out on both
    // sides; one letter for a short word, which may soften: ip → ibi)
    var fq = fold(q), w0 = matcher ? matcher.words[0] : '', first = matcher ? w0.slice(0, w0.length > 2 ? 2 : 1) : null, out = []
    groups.forEach(function (g) {
      var text = side === 'orig' ? g.orig : g.trans.join('\n\n')
      var key = '_f' + side
      var f = g[key] || (g[key] = fold(text))           // folded once per group, kept with it
      var fa = g[key + 'a'] || (g[key + 'a'] = f.replace(/['’]/g, ''))
      if (matcher ? fa.indexOf(first) < 0 : f.indexOf(fq) < 0) return
      var hits
      if (matcher) {
        var tk = '_t' + side
        hits = termRanges(g[tk] || (g[tk] = termText(text)), matcher)
      } else hits = substringRanges(text, q)
      if (hits.length) out.push({ id: g.id, state: g.state, orig: g.orig, trans: g.trans, hits: hits, from: g.from, to: g.to })
    })
    return out
  }

  // concordanceGroups + concordanceFind in one step.
  function concordance(trans, orig, marks, opts) { return concordanceFind(concordanceGroups(trans, orig, marks), opts) }

  // ───────── part 3: re-importing the Original ─────────

  // Older projects read a heading and the paragraph right under it (no blank line between) as one
  // block, with one id at the paragraph's end; now the heading is a block of its own, without an id.
  // Such a block (in the Original copy, just before the block of an id) and the block just before
  // that id in the Translation get one new id, so that they stay a pair. Returns { orig, trans }.
  function pairBareBlocks(orig, trans, newId) {
    newId = newId || randomId
    orig = String(orig || ''); trans = String(trans || '')
    var ob = blocks(orig), tb = blocks(trans), taken = new Set(), oe = [], te = []
    ob.concat(tb).forEach(function (b) { b.ids.forEach(function (id) { taken.add(rootOf(id)) }) })
    var done = new Set()
    for (var i = 0; i + 1 < ob.length; i++) {
      var b = ob[i], next = ob[i + 1]
      if (b.ids.length || !canCarryId(b) || !next.ids.length) continue
      var r = rootOf(next.ids[0]), k = -1
      for (var j = 0; j < tb.length; j++) if (hasRoot(tb[j], r)) { k = j; break }
      if (k < 1 || done.has(k - 1) || tb[k - 1].ids.length || !canCarryId(tb[k - 1])) continue
      var id; do { id = newId() } while (taken.has(id)); taken.add(id); done.add(k - 1)
      oe.push({ at: b.to, id: id }); te.push({ at: tb[k - 1].to, id: id })
    }
    function put(text, edits) {
      edits.sort(function (x, y) { return y.at - x.at }).forEach(function (e) { text = text.slice(0, e.at) + ' ^' + e.id + text.slice(e.at) })
      return text
    }
    return { orig: put(orig, oe), trans: put(trans, te) }
  }

  // A text without the ids that blocks unable to carry one still have (::: lines, rules, indented
  // code got ids in projects made before they were left out).
  function dropStrayIds(text) {
    text = String(text || '')
    var bs = blocks(text)
    for (var i = bs.length - 1; i >= 0; i--) {
      var b = bs[i]
      if (!b.ids.length) continue
      var tail = TAIL_RE.exec(b.text), bare = b.text.slice(0, tail.index).replace(/[ \t]+$/, '')
      if (canCarryId({ kind: kindOf(bare) })) continue
      text = text.slice(0, b.from) + bare + text.slice(b.to)
    }
    return text
  }

  function words(s) { return foldWords(plain(s)) }
  function foldWords(s) { return String(s || '').toLocaleLowerCase('tr').match(/[\p{L}\p{N}]+/gu) || [] }
  // Dice coefficient of the two paragraphs' sets of words (0…1).
  function similarity(a, b) { return dice(new Set(words(a)), new Set(words(b))) }
  function dice(x, y) {
    var both = 0
    if (!x.size && !y.size) return 1
    if (x.size > y.size) { var t = x; x = y; y = t }
    x.forEach(function (w) { if (y.has(w)) both++ })
    return 2 * both / (x.size + y.size)
  }
  var SIMILAR = 0.5

  // The new Original of a chapter, given ids from the old copy: a paragraph that is still there
  // keeps its id (it may have moved), one changed a little keeps its id and is reported as changed,
  // a new one gets a new id. Returns { text, changed: [{ id, old }], added: [id], removed: [id] }
  // (old: the old paragraph's words; all lists in the new text's order, removed in the old one's).
  function align(oldOrig, newText, newId) {
    newId = newId || randomId
    var oldBlocks = blocks(dropStrayIds(oldOrig))
    // blocks the old copy has without an id (headings of older projects): the same words now
    // stay without one, rather than come in as new
    var bare = {}
    oldBlocks.forEach(function (b) { if (!b.ids.length && canCarryId(b)) { var k = norm(plain(b.text)); bare[k] = (bare[k] || 0) + 1 } })
    var old = oldBlocks.filter(function (b) { return b.ids.length && canCarryId(b) }).map(function (b) { var body = bodyOf(b.text); return { id: rootOf(b.ids[0]), body: body, key: norm(plain(body)), words: new Set(words(body)) } })
    var oldById = {}; old.forEach(function (o) { oldById[o.id] = o })
    var text = String(newText || '').replace(/\r\n/g, '\n')
    var nb = blocks(text).filter(canCarryId)
    var keys = nb.map(function (b) { return norm(plain(bodyOf(b.text))) })
    var assign = nb.map(function () { return null }), used = new Set(), own = new Set()
    // 1. ids the new Original already has (a Mentegraf project's passages)
    nb.forEach(function (b, i) {
      if (!b.ids.length) return
      var r = rootOf(b.ids[0])
      if (oldById[r] && !used.has(r)) { assign[i] = r; used.add(r) } else if (!oldById[r]) { assign[i] = r; own.add(r) }
    })
    // 2. longest common subsequence of the rest, by their words
    var A = [], B = []
    nb.forEach(function (b, i) { if (!assign[i]) A.push(i) })
    old.forEach(function (o) { if (!used.has(o.id)) B.push(o) })
    var n = A.length, m = B.length, L = []
    for (var i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)) }
    for (var x = n - 1; x >= 0; x--) for (var y = m - 1; y >= 0; y--) {
      L[x][y] = keys[A[x]] === B[y].key ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1])
    }
    for (var p = 0, q = 0; p < n && q < m;) {
      if (keys[A[p]] === B[q].key) { assign[A[p]] = B[q].id; used.add(B[q].id); p++; q++ } else if (L[p + 1][q] >= L[p][q + 1]) p++; else q++
    }
    // 3. the same words anywhere else (a paragraph moved)
    nb.forEach(function (b, i) {
      if (assign[i]) return
      var o = old.filter(function (o) { return !used.has(o.id) && o.key === keys[i] })[0]
      if (o) { assign[i] = o.id; used.add(o.id) }
    })
    // 4. close enough: changed (the closest pairs first)
    var pairs = []
    nb.forEach(function (b, i) {
      if (assign[i]) return
      var w = new Set(words(bodyOf(b.text)))
      old.forEach(function (o) {
        if (used.has(o.id) || 2 * Math.min(w.size, o.words.size) < SIMILAR * (w.size + o.words.size)) return
        var s = dice(w, o.words); if (s >= SIMILAR) pairs.push({ i: i, o: o, s: s })
      })
    })
    pairs.sort(function (a, b) { return b.s - a.s })
    pairs.forEach(function (pr) { if (!assign[pr.i] && !used.has(pr.o.id)) { assign[pr.i] = pr.o.id; used.add(pr.o.id) } })
    // 5. new paragraphs: new ids
    var taken = new Set(old.map(function (o) { return o.id }))
    nb.forEach(function (b) { b.ids.forEach(function (id) { taken.add(rootOf(id)) }) })
    var changed = [], added = []
    nb.forEach(function (b, i) {
      if (!assign[i] && !b.ids.length && bare[keys[i]] > 0) { bare[keys[i]]--; return }
      if (!assign[i]) { var id; do { id = newId() } while (taken.has(id)); taken.add(id); assign[i] = id; added.push(id); return }
      if (own.has(assign[i])) { added.push(assign[i]); return }
      var o = oldById[assign[i]]
      if (o && o.key !== keys[i]) changed.push({ id: o.id, old: o.body })
    })
    // the ids into the text (from the end, so offsets stay right)
    for (var k = nb.length - 1; k >= 0; k--) {
      if (!assign[k]) continue
      var b = nb[k], tail = ' ^' + assign[k]
      text = text.slice(0, b.from) + bodyOf(b.text) + tail + text.slice(b.to)
    }
    var removed = old.filter(function (o) { return !used.has(o.id) }).map(function (o) { return o.id })
    return { text: text, changed: changed, added: added, removed: removed }
  }

  // An Original paragraph's words in a blue mark ([…]{.orig}): a heading keeps its #s outside;
  // a plain paragraph of several lines (Pandoc wraps its output) is joined into one line, as the
  // mark is one line; any other block of several lines (a list, hard line breaks) is left as it is.
  function blue(body) {
    if (body && body.indexOf('\n') >= 0) {
      if (kindOf(body) !== 'text' || /( {2,}|\\)\n/.test(body)) return body
      body = body.split('\n').map(function (l) { return l.trim() }).join(' ')
    }
    if (!body) return body
    var h = /^(#{1,6}\s+)(.*)$/.exec(body)
    return h ? h[1] + '[' + h[2] + ']{.orig}' : '[' + body + ']{.orig}'
  }
  function blueBlock(text) { var ids = idsAt(text); return withIds(blue(bodyOf(text)), ids) }

  // What a re-import (align) does to a chapter's Translation: a changed paragraph not yet translated
  // gets the new words in blue; a changed paragraph already translated is left alone and recorded
  // (stale: { root: the old Original words }; an earlier record is kept, so nothing is returned for
  // it); a new paragraph goes in, in blue, after the one before it. Nothing is ever deleted.
  function applyChanges(trans, newOrig, result, marks) {
    var text = String(trans || ''), stale = {}, before = (marks && marks.stale) || {}
    var same = new Set((marks && marks.same) || [])
    var nb = {}; blocks(newOrig).forEach(function (b) { if (b.ids.length) nb[rootOf(b.ids[0])] = b })
    // one reading of the Translation; the paragraphs replaced from the last one up, so that
    // the places of the ones before stay right
    var byRoot = {}
    blocks(text).forEach(function (b) { b.ids.forEach(function (id) { var r = rootOf(id); (byRoot[r] = byRoot[r] || []).indexOf(b) < 0 && byRoot[r].push(b) }) })
    var edits = []
    result.changed.forEach(function (c) {
      var mine = byRoot[c.id] || []
      if (!mine.length || !nb[c.id]) return
      var b = mine[0]
      if (!same.has(c.id) && mine.length === 1 && b.ids.length === 1 && b.ids[0] === c.id && norm(plain(bodyOf(b.text))) === norm(c.old)) {
        edits.push({ from: b.from, to: b.to, text: withIds(blue(bodyOf(nb[c.id].text)), [c.id]) })
      } else if (!(c.id in before)) stale[c.id] = c.old
    })
    edits.sort(function (x, y) { return y.from - x.from }).forEach(function (e) { text = text.slice(0, e.from) + e.text + text.slice(e.to) })
    if (!text.trim() && result.added.length) {
      // a chapter new to the Translation: all of it, in blue
      var add = new Set(result.added)
      text = blocks(newOrig).filter(function (b) { return b.ids.length && add.has(rootOf(b.ids[0])) }).map(function (b) { return blueBlock(b.text) }).join('\n\n') + '\n'
    } else result.added.forEach(function (id) { text = restoreBlock(text, newOrig, id, blueBlock) })
    return { text: text, stale: stale }
  }

  return {
    concordance: concordance, concordanceGroups: concordanceGroups, concordanceFind: concordanceFind, checks: checks, checkable: checkable, numbersOf: numbersOf, footnotesOf: footnotesOf, citationsOf: citationsOf, fold: fold, termFound: termFound,
    align: align, dropStrayIds: dropStrayIds, pairBareBlocks: pairBareBlocks, applyChanges: applyChanges, similarity: similarity, plain: plain,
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
