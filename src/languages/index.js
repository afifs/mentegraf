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
  return { get: get, codes: codes, styleFor: styleFor }
})
