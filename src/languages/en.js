// languages/en.js — English: British publishing rules with a style profile (Oxford / MHRA /
// own), the spelling dictionary to use, and the default list of easily confused words.
// UMD (main process and renderer).
(function (root, factory) {
  var node = typeof module !== 'undefined' && module.exports
  var common = node ? require('./common') : root.MentegrafLanguageCommon
  var api = factory(common)
  if (node) module.exports = api
  else (root.MentegrafLanguageModules = root.MentegrafLanguageModules || {}).en = api
})(this, function (common) {
  'use strict'

  // Oxford (New Hart's Rules) and MHRA agree on everything checked here; they differ in notes and
  // bibliographies, which the citation style (CSL) handles.
  var BRITISH = { quotes: 'single', spelling: 'ize', serialComma: true, dash: 'en-spaced', titleStops: false }
  var PROFILES = { oxford: BRITISH, mhra: BRITISH, own: BRITISH }
  var OPTIONS = ['quotes', 'spelling', 'serialComma', 'dash', 'titleStops']

  // The style of a book: the profile's values, with the project's own choices on top.
  function style(saved) {
    saved = saved && typeof saved === 'object' ? saved : {}
    var profile = PROFILES[saved.profile] ? saved.profile : 'oxford'
    var out = { profile: profile }
    OPTIONS.forEach(function (k) { out[k] = profile === 'own' && saved[k] !== undefined ? saved[k] : PROFILES[profile][k] })
    return out
  }

  function rules() { return common.rules() }

  return {
    code: 'en',
    name: { tr: 'İngilizce', en: 'English' },
    profiles: PROFILES,
    options: OPTIONS,
    defaultProfile: 'oxford',
    style: style,
    rules: rules,
    spellCodes: function (st) { return [st && st.spelling === 'ise' ? 'en-GB' : 'en-GB-ize'] }
  }
})
