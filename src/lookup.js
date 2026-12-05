// lookup.js — "Look up in a dictionary" for a translation project: the dictionaries of the right
// click menu, by the language of the pane the word was picked in. The list is the author's
// (main.js keeps it in userData/dictionaries.json); these are its defaults. An address holds {q}
// for the word and {other} for the other pane's language as Tureng names it; "tdk:app" means TDK's
// meanings shown in the app (main.js reads https://sozluk.gov.tr/gts?ara=…). UMD (main; tests).
(function (root, factory) {
  var api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.Lookup = api
})(this, function () {
  'use strict'

  // Tureng pairs every language it has with English; the page's path names the other language.
  var TURENG = { tr: 'turkish', de: 'german', es: 'spanish', fr: 'french' }
  var LANGS = ['*', 'tr', 'en', 'de', 'es', 'fr']
  var DEFAULTS = [
    { id: 'tureng', label: 'Tureng', lang: '*', url: 'https://tureng.com/en/{other}-english/{q}', on: true },
    { id: 'tdk', label: 'TDK', lang: 'tr', url: 'tdk:app', on: true },
    { id: 'oxford', label: "Oxford Learner's", lang: 'en', url: 'https://www.oxfordlearnersdictionaries.com/definition/english/{q}', on: true },
    { id: 'cambridge', label: 'Cambridge', lang: 'en', url: 'https://dictionary.cambridge.org/dictionary/english/{q}', on: false }
  ]

  function defaults() { return DEFAULTS.map(function (d) { return Object.assign({ ok: true }, d) }) }

  // An address that may be opened: http(s) with a place for the word, or TDK in the app.
  function goodUrl(u) { return u === 'tdk:app' || (/^https?:\/\/[^\s]+$/i.test(u) && u.indexOf('{q}') >= 0) }

  // The list as it may be used: every item with a string id, label, language, address and on/off,
  // and ok = whether its address may be opened. Not a list: the defaults.
  function clean(items) {
    if (!Array.isArray(items)) return defaults()
    var taken = new Set()
    return items.filter(function (i) { return i && typeof i === 'object' }).map(function (i, k) {
      var id = String(i.id || '').replace(/[^\w-]/g, '') || 'd' + k
      while (taken.has(id)) id += '_'
      taken.add(id)
      var url = String(i.url || '').trim()
      return { id: id, label: String(i.label || '').trim() || id, lang: LANGS.indexOf(i.lang) >= 0 ? i.lang : 'en', url: url, on: i.on !== false, ok: goodUrl(url) }
    })
  }

  // The menu's links for `word` picked in a pane in `lang`, the other pane in `otherLang`:
  // [{ id, label, url, inApp, word }]. items: the author's list (default: the defaults).
  function linksFor(word, lang, otherLang, items) {
    word = String(word || '').trim().replace(/\s+/g, ' ')
    if (!word) return []
    var w = encodeURIComponent(word)
    var other = lang === 'en' ? TURENG[otherLang] : (otherLang === 'en' ? TURENG[lang] : null)
    return clean(items || DEFAULTS).filter(function (i) {
      if (!i.on || !i.ok || (i.lang !== '*' && i.lang !== lang)) return false
      return i.url.indexOf('{other}') < 0 || !!other
    }).map(function (i) {
      var inApp = i.url === 'tdk:app'
      return { id: i.id, label: i.label, url: inApp ? i.url : i.url.split('{q}').join(w).split('{other}').join(other || ''), inApp: inApp, word: word }
    })
  }

  // TDK's answer (https://sozluk.gov.tr/gts?ara=…) as plain entries:
  // [{ word, meanings: [{ n, text, kinds: [], examples: [] }] }]. Nothing found: [].
  function tdkEntries(answer) {
    if (!Array.isArray(answer)) return []
    var str = function (x) { return x == null ? '' : String(x) }
    return answer.filter(function (m) { return m && typeof m === 'object' }).map(function (m) {
      return {
        word: str(m.madde),
        meanings: (Array.isArray(m.anlamlarListe) ? m.anlamlarListe : []).map(function (a, k) {
          return {
            n: str(a.anlam_sira) || String(k + 1),
            text: str(a.anlam),
            kinds: (Array.isArray(a.ozelliklerListe) ? a.ozelliklerListe : []).map(function (o) { return str(o && o.tam_adi) }).filter(Boolean),
            examples: (Array.isArray(a.orneklerListe) ? a.orneklerListe : []).map(function (e) {
              var who = e && Array.isArray(e.yazar) && e.yazar[0] && e.yazar[0].tam_adi
              return str(e && e.ornek) + (who ? ' (' + who + ')' : '')
            }).filter(Boolean)
          }
        })
      }
    })
  }

  return { linksFor: linksFor, defaults: defaults, clean: clean, tdkEntries: tdkEntries, langs: LANGS.slice() }
})
