// languages/en.js — English: British publishing rules with a style profile (Oxford / MHRA /
// own), the spelling dictionary to use, and the default list of easily confused words.
// UMD (main process and renderer).
(function (root, factory) {
  var node = typeof module !== 'undefined' && module.exports
  var common = node ? require('./common') : root.MentegrafLanguageCommon
  // the rules run in the main process; the renderer only needs the profiles (no word list there)
  var ize = node ? require('./en-ize.json') : null
  var api = factory(common, ize)
  if (node) module.exports = api
  else (root.MentegrafLanguageModules = root.MentegrafLanguageModules || {}).en = api
})(this, function (common, ize) {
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

  ize = ize || { verbs: [], nouns: [] }
  var VERBS = new Set(ize.verbs), NOUNS = new Set(ize.nouns)
  var VERB_END = { e: 1, es: 1, ed: 1, ing: 1, er: 1, ers: 1, able: 1, ably: 1 }

  // Quotation marks: an opening mark follows the start of the line, a space, a bracket or a dash.
  // A ’ or ' between letters (it’s, Dickens’s) or before a digit (’90s) is an apostrophe.
  var OPEN = { single: /(?<=^|[\s(\[—–\u0001])[‘'](?=\S)/g, double: /(?<=^|[\s(\[—–\u0001])[“"](?=\S)/g }
  var CLOSE = { single: /(?<=\S)[’'](?=$|[\s.,;:!?)\]—–])/g, double: /(?<=\S)[”"](?=$|[\s.,;:!?)\]—–’'])/g }
  function count(re, text) { re.lastIndex = 0; return (text.match(re) || []).length }
  function quoteRule(outer) {
    var inner = outer === 'single' ? 'double' : 'single'
    return {
      id: 'en_quotes',
      re: new RegExp(OPEN[inner].source, 'g'),
      // fine when inside a quotation opened with the outer mark
      check: function (m, line) { var before = line.slice(0, m.index); return count(OPEN[outer], before) - count(CLOSE[outer], before) <= 0 }
    }
  }

  // -ise / -ize: the roots come from en-ize.json (tools/build-en-ize.js).
  function izeRule(spelling) {
    var letter = spelling === 'ise' ? 'z' : 's'
    var re = new RegExp('\\b([A-Za-z]+?)i' + letter + '(e|es|ed|ing|er|ers|able|ably|ation|ations|ational)\\b|\\b(?:analy|paraly|cataly|dialy|electroly|hydroly)z(?:e|es|ed|ing|er|ers)\\b', 'g')
    return {
      id: 'en_ize',
      re: re,
      check: function (m) {
        if (!m[1]) return true      // analyze…: -yse in both British spellings
        var root = m[1].toLowerCase()
        return VERB_END[m[2]] ? VERBS.has(root) : NOUNS.has(root)
      }
    }
  }

  // The serial comma: "A, B and C" with one-word items, written alike (red, white and blue; Smith,
  // Jones and Brown). Only a hint, and kept narrow: an introductory phrase ("After dinner, we talked
  // and…", "In the end, intuition and…") is not a list, so the first item may not follow an article,
  // a preposition or a conjunction, and the second may not be a pronoun or an article.
  var NOT_ITEMS = new Set('however therefore moreover furthermore thus indeed yes no well also then now so first second finally still yet besides instead meanwhile otherwise nevertheless nonetheless consequently hence again oh'.split(' '))
  var NOT_BEFORE = new Set('a an the this that these those my your his her its our their some any no every each in on at to for from by with of after before as if when while although though because since until unless than about into onto over under through during against between among without within said says notes wrote writes'.split(' '))
  var NOT_SECOND = new Set('i you he she it we they me him us them nobody somebody someone everyone everybody anyone nothing something everything the a an this that these those my your his her our their'.split(' '))
  var W = "[\\p{L}’'-]+"
  function capital(w) { return w.charAt(0) !== w.charAt(0).toLowerCase() }
  function serialRule(on) {
    var re = on ? new RegExp('(?<![\\p{L}’\'-])(' + W + '), (' + W + ') (?:and|or)(?= )', 'gu')
      : new RegExp('(?<![\\p{L}’\'-])(' + W + '), (' + W + '), (?:and|or)(?= )', 'gu')
    return {
      id: 'en_serial',
      re: re,
      check: function (m, line) {
        var a = m[1], b = m[2], before = (/([\p{L}’'-]+)[^\p{L}]*$/u.exec(line.slice(0, m.index)) || [])[1]
        if (NOT_ITEMS.has(a.toLowerCase()) || NOT_SECOND.has(b.toLowerCase())) return false
        if (before && NOT_BEFORE.has(before.toLowerCase())) return false
        return capital(a) === capital(b)
      }
    }
  }

  function dashRule(kind) {
    return kind === 'em-closed'
      ? { id: 'en_dash', re: /(?<=\S) [–—-] (?=\S)|(?<![\d-])\b\d{1,4}-\d{1,4}\b(?!-)/g }
      : { id: 'en_dash', re: /(?<=\S)—(?=\S)|(?<=\S) [—-] (?=\S)|(?<![\d-])\b\d{1,4}-\d{1,4}\b(?!-)/g }
  }

  function titleRule(stops) {
    return stops ? { id: 'en_titles', re: /\b(?:Dr|Mr|Mrs|Ms|St)(?= \p{Lu})/gu } : { id: 'en_titles', re: /\b(?:Dr|Mr|Mrs|Ms|St)\.(?= )/g }
  }

  function rules(st) {
    st = style(st)
    return common.rules().concat([quoteRule(st.quotes === 'double' ? 'double' : 'single'), izeRule(st.spelling), serialRule(st.serialComma !== false), dashRule(st.dash), titleRule(!!st.titleStops)])
  }

  return {
    code: 'en',
    name: { tr: 'İngilizce', en: 'English' },
    profiles: PROFILES,
    options: OPTIONS,
    defaultProfile: 'oxford',
    style: style,
    rules: rules,
    spellCodes: function (st) { return [st && st.spelling === 'ise' ? 'en-GB' : 'en-GB-ize'] },
    // translation checks (translationCore): 1,000.5; a term's last word may take these endings
    numberFormat: { group: ',', decimal: '.' },
    // (and the regular changes of a word's end: theory → theories, estimate → estimating, analysis → analyses)
    terms: { agglutinative: false, maxSuffix: 0, softening: false, suffixes: ['s', 'es', "'s", '’s', 'ed', 'd', 'ing'],
      variants: [['y', 'ies'], ['y', 'ied'], ['e', 'ing'], ['e', 'ed'], ['is', 'es']] },
    // words British writers easily confuse, all of them real words (the spell check cannot help)
    suspiciousDefault: [
      'affect | effect — affect: verb (to influence); effect: noun (a result), verb (to bring about)',
      'principal | principle — principal: main, head; principle: a rule, a belief',
      'complement* | compliment* — complement: completes; compliment: praise',
      'discreet | discrete — discreet: careful, tactful; discrete: separate',
      'stationary | stationery — stationary: not moving; stationery: paper and pens',
      'practice | practise* — British: practice (noun), practise (verb)',
      'licence | license* — British: licence (noun), license (verb)',
      'dependant* | dependent — dependant: a person (noun); dependent: relying on (adjective)',
      'elicit | illicit — elicit: to draw out; illicit: not allowed',
      'lose | loose — lose: to fail to keep; loose: not tight',
      ''
    ].join('\n')
  }
})
