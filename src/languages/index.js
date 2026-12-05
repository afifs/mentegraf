// languages/index.js — the language modules: get(code), codes(), styleFor(code, saved).
// A book's language is its document language (Settings → document language); everything that
// depends on the language (punctuation and style checks, the spelling dictionary, the default
// list of easily confused words) asks the module of that language.
// UMD (main process and renderer; in the renderer load common.js, tr.js, en.js before this).
(function (root, factory) {
  var node = typeof module !== 'undefined' && module.exports
  var modules = node ? { tr: require('./tr'), en: require('./en') } : (root.MentegrafLanguageModules || {})
  var api = factory(modules)
  if (node) module.exports = api
  else root.Languages = api
})(this, function (modules) {
  'use strict'
  var ORDER = ['tr', 'en']
  function get(code) { return modules[code] || modules.tr }
  function codes() { return ORDER.filter(function (c) { return modules[c] }) }
  function styleFor(code, saved) { return get(code).style(saved) }
  // Rules of the translation checks. A language with no module (or a module with no rule) gets
  // the defaults: 1,000.5 and terms matched as whole words; no falling back to Turkish here.
  function numberFormat(code) { var m = modules[code]; return Object.assign({ group: ',', decimal: '.' }, m && m.numberFormat) }
  function termRules(code) {
    var m = modules[code], t = (m && m.terms) || {}
    var out = { agglutinative: !!t.agglutinative, maxSuffix: t.maxSuffix || 0, softening: !!t.softening, suffixes: (t.suffixes || []).slice() }
    if (t.suffixRe) out.suffixRe = t.suffixRe
    if (t.compound) out.compound = true
    if (t.dropping) out.dropping = t.dropping.slice()
    if (t.variants) out.variants = t.variants.map(function (v) { return v.slice() })
    return out
  }
  function glossHint(code) { var m = modules[code]; return m && m.glossHint ? new RegExp(m.glossHint.source, m.glossHint.flags) : null }
  return { get: get, codes: codes, styleFor: styleFor, numberFormat: numberFormat, termRules: termRules, glossHint: glossHint }
})
