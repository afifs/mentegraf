// languages/tr.js — Turkish: the TDK punctuation rules and the default list of easily confused
// words. UMD (main process and renderer).
(function (root, factory) {
  var common = typeof module !== 'undefined' && module.exports ? require('./common') : root.MentegrafLanguageCommon
  var api = factory(common)
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (root.MentegrafLanguageModules = root.MentegrafLanguageModules || {}).tr = api
})(this, function (common) {
  'use strict'

  function rules() {
    var c = {}
    common.rules().forEach(function (r) { c[r.id] = r })
    return [
      // a long dash inside a sentence (TDK: only to open a line of dialogue)
      { id: 'dash', re: /(?<=\S[^\S\n]*)(—|(?<=\s)–(?=\s))/gu },
      c.spaceBefore, c.spaceAfter, c.dots,
      // a comma before or after ve / veya / yahut / ya da
      { id: 'conj', re: /,[^\S\n]+(?:ve|veya|yahut|ya da)(?![\p{L}])|(?<![\p{L}])(?:ve|veya|yahut),/gu }
    ]
  }

  return {
    code: 'tr',
    name: { tr: 'Türkçe', en: 'Turkish' },
    rules: rules,
    style: function () { return {} },
    // Turkish books are checked in Turkish and US English together (English terms are not marked)
    spellCodes: function () { return ['tr', 'en-US'] },
    // translation checks (translationCore): 1.000,5; a term takes inflections only (plural,
    // possessive, case, copula: sıçramasının, modeliydi), not derivations (zihinsel, anlatıyor,
    // değerli), checked on folded letters; a final p/ç/t/k may soften (kitap → kitabı);
    // "(İng. *somatic marker*)" gives a term's English
    numberFormat: { group: '.', decimal: ',' },
    terms: {
      agglutinative: true, maxSuffix: 12, softening: true, compound: true, suffixes: [],
      // nouns that drop their last vowel before a vowel suffix (zihin → zihni); a closed class:
      // bilim, ölüm, durum never do (with the TDK word list only: translationCore.vowelDropped)
      dropping: ['ağız', 'akıl', 'akis', 'alın', 'asıl', 'azim', 'bağır', 'beniz', 'beyin', 'boyun', 'burun', 'cisim', 'cürüm', 'devir', 'emir', 'fikir', 'geniz', 'göğüs', 'gönül', 'hacim', 'hapis', 'hasım', 'hayır', 'hazım', 'hüküm', 'ilim', 'isim', 'izin', 'kabir', 'kadir', 'kahır', 'karın', 'kasır', 'katil', 'kayıt', 'kayın', 'keşif', 'kısım', 'koyun', 'lütuf', 'metin', 'meyil', 'nabız', 'nakil', 'nefis', 'nehir', 'nesil', 'nesir', 'nutuk', 'oğul', 'omuz', 'ömür', 'resim', 'rızık', 'sabır', 'sıfır', 'şehir', 'şekil', 'şükür', 'tavır', 'vakit', 'vasıf', 'zehir', 'zihin', 'zikir', 'zulüm'],
      suffixRe: /^(?:l[ae]r)?(?:[iu]?m[iu]z|[iu]?n[iu]z|l[ae]r[iu]|s?[iu]|[iu]?m|[iu]?n)?(?:y?[iu]|n[iu]|y?[ae]|n[ae]|n?[dt][ae]n?|n?[dt][ae]ki|ki|y?l[ae]|n?[iu]n)?(?:y?[dt][iu]r?|y?m[iu]s|y?s[ae])?$/
    },
    glossHint: /\(İng\.\s+[*_]?([^)*_,]+?)[*_]?\s*(?:,[^)]*)?\)/gu
  }
})
