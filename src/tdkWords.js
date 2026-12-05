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
  function index(list) {
    var m = new Map()
    ;(Array.isArray(list) ? list : []).forEach(function (x) {
      var w = typeof x === 'string' ? x : (x && typeof x.madde === 'string' ? x.madde : '')
      w = w.trim()
      if (!w) return
      var k = T.fold(w), e = w.toLocaleLowerCase('tr'), had = m.get(k)
      // folded alike (hala / hâlâ, zihni / zihnî): the plain form is kept
      if (!had || (/[âîû]/.test(had) && !/[âîû]/.test(e))) m.set(k, e)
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
    var get = function (k) { return words.get ? words.get(k) : (words.has(k) ? k : null) }
    // a headword with a circumflex (zihnî) only for a word written with one
    var hit = function (k) { var e = get(k); return e && (circ || !/[âîû]/.test(e)) ? (cap ? upFirst(e) : e) : null }
    for (var len = f.length; len >= 2; len--) {
      var p = f.slice(0, len), rest = f.slice(len)
      if (!restOk(rest, rules)) continue
      var e = hit(p)
      if (e) return e
      var back = SOFT_BACK[p.slice(-1)]
      if (back && (e = hit(p.slice(0, -1) + back))) return e
      // a dropped vowel: zihn + i → zihin, akl + ın → akıl, oğl + u → oğul
      if (/^[aeiou]/.test(rest) && /[^aeiou][^aeiou]$/.test(p)) {
        for (var v of ['i', 'u', 'a', 'e']) { if ((e = hit(p.slice(0, -1) + v + p.slice(-1)))) return e }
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
