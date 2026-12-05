// tdkWords.js — the TDK word list (https://sozluk.gov.tr/data/autocomplete.json, every headword of
// the Turkish dictionary; kept by main.js in userData) put to two uses: the bare form of a Turkish
// word (damgalanmayı → damgalanma, kitabı → kitap, zihni → zihin), and the Turkish term in front of
// "(İng. …)" in an Original (translationStore's glossary suggestions). Words are compared folded
// (translationCore.fold). Without the list nothing here is used. UMD (main process; tests).
(function (root, factory) {
  var core = typeof module !== 'undefined' && module.exports ? require('./translationCore') : root.TranslationCore
  var api = factory(core)
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.TdkWords = api
})(this, function (T) {
  'use strict'

  // folded headword → the headword as TDK writes it
  // (m.exact: the same, keyed by the headword with only its circumflex taken off, so kapış and
  // kapis, kaş and kas stay apart when the text is written with Turkish letters)
  function plain(w) { return w.replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u') }
  function index(list) {
    var m = new Map(), ex = new Map()
    m.exact = ex
    ;(Array.isArray(list) ? list : []).forEach(function (x) {
      var w = typeof x === 'string' ? x : (x && typeof x.madde === 'string' ? x.madde : '')
      w = w.trim()
      if (!w) return
      var k = T.fold(w), e = w.toLocaleLowerCase('tr'), had = m.get(k)
      // folded alike (hala / hâlâ, zihni / zihnî): the plain form is kept
      if (!had || (/[âîû]/.test(had) && !/[âîû]/.test(e))) m.set(k, e)
      var pk = plain(e), hadE = ex.get(pk)
      if (!hadE || (/[âîû]/.test(hadE) && !/[âîû]/.test(e))) ex.set(pk, e)
    })
    return m
  }

  var SOFT_BACK = { b: 'p', d: 't', g: 'k' }
  function restOk(rest, rules) { return rest === '' || (rest.length <= (rules.maxSuffix || 0) && (!rules.suffixRe || rules.suffixRe.test(rest))) }
  function upFirst(w) { return w ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1) : w }

  // The bare form of a Turkish word: the longest head of it that is a headword, its rest
  // inflections only (rules: Languages.termRules('tr')); a softened end given back (kitab-ı → kitap),
  // a dropped vowel put back (zihn-i → zihin). A word the list does not know comes back as it is.
  function lemma(word, words, rules) {
    word = String(word || '')
    if (!words || !words.size) return word
    rules = rules || {}
    var f = T.fold(word).replace(/['’]/g, ''), cap = /^\p{Lu}/u.test(word), circ = /[âîû]/i.test(word)
    // the word as written (lower case, no circumflex): when it has Turkish letters and the list
    // keeps exact forms, a headword must match it letter for letter (kapısı is not kapış + ı)
    var raw = plain(word.toLocaleLowerCase('tr').replace(/['’]/g, ''))
    var exact = words.exact && raw.length === f.length && /[çğıöşü]/.test(raw) ? words.exact : null
    var get = function (k) { return words.get ? words.get(k) : (words.has(k) ? k : null) }
    // a headword with a circumflex (zihnî) only for a word written with one
    var hit = function (k, rk) {
      var e = exact ? exact.get(rk) : get(k)
      return e && (circ || !/[âîû]/.test(e)) ? (cap ? upFirst(e) : e) : null
    }
    // the same change on the folded and the written form
    var both = function (k, rk) { return [k, rk] }
    var dropSet = Array.isArray(rules.dropping) ? new Set(rules.dropping.map(T.fold)) : null
    // softened end given back: kitab → kitap (folded: b/d/g; written: also ğ → k)
    var SOFT_WRITTEN = { b: 'p', d: 't', g: 'k', ğ: 'k', c: 'ç' }
    var softBack = function (k, rk) {
      var rb = SOFT_WRITTEN[rk.slice(-1)], b = SOFT_BACK[k.slice(-1)] || (k.slice(-1) === 'c' ? 'c' : null)
      if (!b || (exact && !rb)) return null
      return both(k.slice(0, -1) + b, rk.slice(0, -1) + (rb || b))
    }
    // dropped vowel put back: akl → akıl (the vowel as harmony wants it for the written form)
    var NARROW = { a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' }
    var withVowel = function (k, rk, v) {
      var rv = v
      if (exact) {
        var last = (rk.slice(0, -1).match(/[aeıioöuü]/g) || []).pop() || 'e'
        rv = v === 'a' || v === 'e' ? (/[aıou]/.test(last) ? 'a' : 'e') : NARROW[last]
      }
      return both(k.slice(0, -1) + v + k.slice(-1), rk.slice(0, -1) + rv + rk.slice(-1))
    }
    // A headword that is itself a noun plus ı/i/u/ü by an alternation (aklı = akıl + ı, kitabi =
    // kitap + ı): the noun is meant, since the inflected form is what a text mostly holds.
    var under = function (p, rp) {
      if (p.length < 4 || !/[^aeiou][iu]$/.test(p)) return null
      var q = p.slice(0, -1), rq = rp.slice(0, -1), c, e
      if ((c = softBack(q, rq)) && (e = hit(c[0], c[1]))) return e
      if (dropSet && /[^aeiou][^aeiou]$/.test(q)) {
        for (var v of ['i', 'u']) {
          c = withVowel(q, rq, v)
          if (dropSet.has(c[0]) && (e = hit(c[0], c[1]))) return e
        }
      }
      return null
    }
    for (var len = f.length; len >= 2; len--) {
      var p = f.slice(0, len), rp = raw.slice(0, len), rest = f.slice(len), c
      if (!restOk(rest, rules)) continue
      var e = hit(p, rp)
      if (e) return (/[âîû]/.test(e) ? null : under(p, rp)) || e
      if ((c = softBack(p, rp)) && (e = hit(c[0], c[1]))) return e
      // a dropped vowel: zihn + i → zihin, akl + ın → akıl, oğl + u → oğul, kayd + a → kayıt
      if (/^[aeiou]/.test(rest) && /[^aeiou][^aeiou]$/.test(p)) {
        for (var v of ['i', 'u', 'a', 'e']) {
          c = withVowel(p, rp, v)
          if ((e = hit(c[0], c[1]))) return e
          var s2 = softBack(c[0], c[1])
          if (s2 && dropSet && dropSet.has(s2[0]) && (e = hit(s2[0], s2[1]))) return e
        }
      }
    }
    return word
  }

  // Words that start a phrase rather than belong to a term ("buna yokluksal").
  var FUNCTION_WORDS = new Set(['ve', 'ile', 'veya', 'ya', 'bir', 'bu', 'su', 'o', 'buna', 'bunu', 'bunun', 'olarak', 'de', 'da', 'ki', 'gibi', 'icin', 'diye', 'denir', 'yani'])

  // The Turkish term in the words before "(İng. …)": the last 1–3 words after any punctuation; leading
  // words that are not headwords as written (Deacon'ın, söyleyen, kazlarda) or are function words
  // dropped; a single word brought to its bare form. Without the list: null (the caller guesses).
  function phrase(text, words, rules) {
    if (!words || !words.size) return null
    var tail = String(text || '').split(/[,;:.!?()"“”«»\n]/).pop().trim()
    var toks = tail.split(/\s+/).filter(Boolean).slice(-3)
    while (toks.length > 1) {
      var k = T.fold(toks[0])
      if (FUNCTION_WORDS.has(k) || !words.has(k.replace(/['’]/g, ''))  || /['’]/.test(toks[0])) toks.shift()
      else break
    }
    if (!toks.length) return null
    return toks.length === 1 ? lemma(toks[0], words, rules) : toks.join(' ')
  }

  return { index: index, lemma: lemma, phrase: phrase }
})
