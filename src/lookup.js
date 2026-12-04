// lookup.js — "Look up in a dictionary" for a translation project: the web pages of Tureng, TDK
// and Cambridge for a word, by the language of the pane it was picked in. No API: the page opens
// in the browser (main.js, shell.openExternal). UMD (main process; tests).
(function (root, factory) {
  var api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.Lookup = api
})(this, function () {
  'use strict'

  // Tureng pairs every language it has with English; the page's path names the other language.
  var TURENG = { tr: 'turkish', de: 'german', es: 'spanish', fr: 'french' }
  var URL = {
    tureng: function (w, other) { return 'https://tureng.com/en/' + other + '-english/' + w },
    tdk: function (w) { return 'https://sozluk.gov.tr/?ara=' + w },
    cambridge: function (w) { return 'https://dictionary.cambridge.org/dictionary/english/' + w }
  }

  // Links for `word` picked in a pane in `lang`, the other pane being in `otherLang`:
  // [{ id: 'tureng'|'tdk'|'cambridge', label, url }].
  function linksFor(word, lang, otherLang) {
    word = String(word || '').trim().replace(/\s+/g, ' ')
    if (!word) return []
    var w = encodeURIComponent(word), out = []
    var other = lang === 'en' ? TURENG[otherLang] : (otherLang === 'en' ? TURENG[lang] : null)
    if (other) out.push({ id: 'tureng', label: 'Tureng', url: URL.tureng(w, other) })
    if (lang === 'tr') out.push({ id: 'tdk', label: 'TDK', url: URL.tdk(w) })
    if (lang === 'en') out.push({ id: 'cambridge', label: 'Cambridge', url: URL.cambridge(w) })
    return out
  }

  return { linksFor: linksFor }
})
