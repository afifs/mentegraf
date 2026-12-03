// languages/common.js — punctuation rules every language shares (spaces around marks, dots).
// UMD: required by the main process, loaded with <script> by the renderer.
(function (root, factory) {
  var api = factory()
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.MentegrafLanguageCommon = api
})(this, function () {
  'use strict'
  function rules() {
    return [
      { id: 'spaceBefore', re: /(?<=[\p{L}\p{N}”’"*_)])[^\S\n]+[,.;:!?](?=[\s"”’)\]]|$)/gu },
      { id: 'spaceAfter', re: /(?<=\p{L})[,;!?](?=\p{L})|(?<=\p{Ll}{2})[.:](?=\p{Lu}\p{Ll})/gu },
      { id: 'dots', re: /(?<![.?!…])\.\.(?![.])|\.{4,}/gu }
    ]
  }
  return { rules: rules }
})
