// templates.js — what a new text starts with, per node type (renderer).
//
// A new text of a chapter, a source (book, document), a person, a concept… starts from its type's
// template; a new claim or question gets its template in its notes. Mentegraf has its own templates
// (below, Turkish and English); the project can replace any of them in Settings → Text templates,
// stored as .mentegraf/templates/<type>.md (projectStore.js), so they travel with the book.
//
// In a template:  {{ad}} / {{name}}  the node's name    {{açıklama}} / {{description}}  its description
//                 {{tarih}} / {{date}}  today's date     {{imleç}} / {{cursor}}  where the cursor goes
// The metadata block that ties the text to its node is added by Mentegraf, not by the template.
/* global L, cy, categories, catLabel, curLang */
var Templates = (function () {
  'use strict'

  var DEFAULTS = {
    tr: {
      _default: '# {{ad}}\n\n{{imleç}}\n',
      chapter: '# {{ad}}\n\n{{imleç}}\n',
      book: '# {{ad}}\n\n**Künye:** {{açıklama}}\n\n## Özet\n\n{{imleç}}\n\n## Ana fikirler\n\n- \n\n## Alıntılar\n\n> \n\n## Kitapta nerede?\n\n',
      document: '# {{ad}}\n\n**Künye:** {{açıklama}}\n\n## Özet\n\n{{imleç}}\n\n## Ana fikirler\n\n- \n\n## Alıntılar\n\n> \n\n## Kitapta nerede?\n\n',
      person: '# {{ad}}\n\n**Kim:** {{açıklama}}{{imleç}}\n\n## Katkıları\n\n## Kitapta nerede?\n\n',
      institution: '# {{ad}}\n\n**Ne:** {{açıklama}}{{imleç}}\n\n## Kitapla ilgisi\n\n',
      concept: '# {{ad}}\n\n**Tanım:** {{açıklama}}{{imleç}}\n\n## Kaynak\n\n## İlişkili kavramlar\n\n## Kitapta kullanımı\n\n',
      term: '# {{ad}}\n\n**Tanım:** {{açıklama}}{{imleç}}\n\n## Kaynak\n\n## Kitapta kullanımı\n\n',
      idea: '# {{ad}}\n\n{{imleç}}\n\n## Neden önemli?\n\n## Nereye bağlanıyor?\n\n',
      event: '# {{ad}}\n\n**Tarih ve yer:** {{imleç}}\n\n## Ne oldu?\n\n## Neden önemli?\n\n## Kaynaklar\n\n',
      claim: 'Dayanak: {{imleç}}\nKarşı görüş: \nKontrol: \n',
      question: 'Neden önemli: {{imleç}}\nOlası yanıtlar: \n'
    },
    en: {
      _default: '# {{name}}\n\n{{cursor}}\n',
      chapter: '# {{name}}\n\n{{cursor}}\n',
      book: '# {{name}}\n\n**Reference:** {{description}}\n\n## Summary\n\n{{cursor}}\n\n## Main ideas\n\n- \n\n## Quotations\n\n> \n\n## Where in the book?\n\n',
      document: '# {{name}}\n\n**Reference:** {{description}}\n\n## Summary\n\n{{cursor}}\n\n## Main ideas\n\n- \n\n## Quotations\n\n> \n\n## Where in the book?\n\n',
      person: '# {{name}}\n\n**Who:** {{description}}{{cursor}}\n\n## Contributions\n\n## Where in the book?\n\n',
      institution: '# {{name}}\n\n**What:** {{description}}{{cursor}}\n\n## Bearing on the book\n\n',
      concept: '# {{name}}\n\n**Definition:** {{description}}{{cursor}}\n\n## Source\n\n## Related concepts\n\n## Use in the book\n\n',
      term: '# {{name}}\n\n**Definition:** {{description}}{{cursor}}\n\n## Source\n\n## Use in the book\n\n',
      idea: '# {{name}}\n\n{{cursor}}\n\n## Why it matters\n\n## Where it leads\n\n',
      event: '# {{name}}\n\n**Date and place:** {{cursor}}\n\n## What happened\n\n## Why it matters\n\n## Sources\n\n',
      claim: 'Grounds: {{cursor}}\nCounter-view: \nCheck: \n',
      question: 'Why it matters: {{cursor}}\nPossible answers: \n'
    }
  }
  var NOTES_TYPES = { claim: true, question: true }      // their template goes into the notes
  var CURSOR = /\{\{(?:imleç|cursor)\}\}/g

  var own = null           // the project's templates: { type: text }, null = not read yet
  var edits = {}           // Settings: changes not saved yet, { type: text | null (= back to Mentegraf's own) }
  var editing = null       // type shown in Settings

  function $(id) { return document.getElementById(id) }
  function api() { return window.mentegraf }
  function lang() { return (window.exportSettings && exportSettings.language) || (window.curLang === 'en' ? 'en' : 'tr') }
  function builtIn(type) { var d = DEFAULTS[lang()] || DEFAULTS.tr; return d[type] != null ? d[type] : (NOTES_TYPES[type] ? '' : d._default) }

  async function load(force) {
    if (own && !force) return own
    own = {}
    if (api() && api().templatesRead) { try { var r = await api().templatesRead(); own = (r && r.templates) || {} } catch (e) { own = {} } }
    return own
  }
  function reset() { own = null }

  function templateOf(type) { return own && own[type] != null ? own[type] : builtIn(type) }

  // Fill a template for a node. Returns { text, cursor } (cursor: offset in text, or -1).
  function fill(tpl, node) {
    var d = new Date()
    var date = d.toLocaleDateString(lang() === 'en' ? 'en-GB' : 'tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
    var name = String((node && node.data('label')) || ''), desc = String((node && node.data('description')) || '').replace(/\s+/g, ' ').trim()
    var text = String(tpl)
      .replace(/\{\{(?:ad|name)\}\}/g, function () { return name })
      .replace(/\{\{(?:açıklama|description)\}\}/g, function () { return desc })
      .replace(/\{\{(?:tarih|date)\}\}/g, function () { return date })
    var at = text.search(CURSOR)
    return { text: text.replace(CURSOR, ''), cursor: at }
  }

  // The start of a new text for this node (the body, without the metadata block).
  async function textFor(node) {
    await load()
    var type = node && node.data('type')
    if (NOTES_TYPES[type] && !(own && own[type] != null && /^#/.test(own[type]))) return fill(templateOf('_default'), node)
    return fill(templateOf(type), node)
  }
  // The notes a new claim or question starts with ('' when its template is empty).
  async function notesFor(node) {
    await load()
    var type = node && node.data('type')
    if (!NOTES_TYPES[type]) return ''
    return fill(templateOf(type), node).text
  }

  // ───────── Settings → Text templates ─────────

  function typesForSettings() {
    var list = (window.categories || []).filter(function (c) { return c.id !== 'figure' && c.id !== 'picture' && c.id !== 'table' })
      .map(function (c) { return { id: c.id, label: typeof catLabel === 'function' ? catLabel(c) : (c.tr || c.id) } })
    list.push({ id: '_default', label: L('tplOther') })
    return list
  }
  function current(type) { return edits.hasOwnProperty(type) ? (edits[type] == null ? builtIn(type) : edits[type]) : templateOf(type) }
  function isOwn(type) { return edits.hasOwnProperty(type) ? edits[type] != null : !!(own && own[type] != null) }

  function show(type) {
    editing = type
    $('tplText').value = current(type)
    $('tplNote').textContent = L(NOTES_TYPES[type] ? 'tplNotesNote' : 'tplTextNote') + ' ' + L(isOwn(type) ? 'tplIsOwn' : 'tplIsBuiltIn')
    $('tplReset').disabled = !isOwn(type)
  }

  async function open() {
    edits = {}
    var box = $('tplType'); if (!box) return
    await load(true)
    box.innerHTML = typesForSettings().map(function (t) { return '<option value="' + t.id + '">' + String(t.label).replace(/[<&]/g, function (c) { return c === '<' ? '&lt;' : '&amp;' }) + (own[t.id] != null ? ' •' : '') + '</option>' }).join('')
    box.value = 'chapter'
    if (!box.value) box.selectedIndex = 0
    var untitled = !(window.currentDir || (api() && api().templatesWrite))
    $('tplText').disabled = untitled
    show(box.value)
    if (!box._bound) {
      box._bound = true
      box.addEventListener('change', function () { show(box.value) })
      $('tplText').addEventListener('input', function () { edits[editing] = $('tplText').value; $('tplReset').disabled = false; showNote() })
      $('tplReset').addEventListener('click', function () { edits[editing] = null; show(editing) })
    }
  }
  function showNote() { $('tplNote').textContent = L(NOTES_TYPES[editing] ? 'tplNotesNote' : 'tplTextNote') + ' ' + L('tplIsOwn') }

  // Called when the Settings window is saved: write what changed.
  async function save() {
    var types = Object.keys(edits)
    if (!types.length || !api() || !api().templatesWrite) return
    for (var i = 0; i < types.length; i++) {
      var t = types[i], text = edits[t]
      if (text != null && text === builtIn(t)) text = null          // same as Mentegraf's own: keep no copy
      var r = await api().templatesWrite(t, text)
      if (r && r.error === 'untitled') { alert(L('saveFirst')); break }
      if (r && r.error) { alert(L('tplError') + '\n\n' + (r.message || r.error)); break }
    }
    edits = {}
    await load(true)
  }

  // Another project opened: read its templates again when next needed.
  if (window.mentegraf && window.mentegraf.onProjectBase) window.mentegraf.onProjectBase(function () { reset() })

  return { load: load, reset: reset, textFor: textFor, notesFor: notesFor, open: open, save: save, _fill: fill, _builtIn: builtIn, DEFAULTS: DEFAULTS }
})()
