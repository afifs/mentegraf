// projectTemplates.js — starting points for a new project (renderer).
//
// File → New Project asks what is being written: an empty map, a research book, a research paper,
// a blog series, a novel, a crime novel or a short story. A template gives the project its book
// plan (parts and chapters as nodes), a few starting nodes linked to the chapters they belong to
// (the book's question and thesis; characters, places and turning points…), a category tree, and
// text templates for its node types (templates.js). The project is not saved until the author saves.
/* global cy, L, catById, Binder, Classify, Templates, ProjectFormat, resetHistory, setDirty, doLayout, uStats */
var ProjectTemplates = (function () {
  'use strict'

  function $(id) { return document.getElementById(id) }
  function api() { return window.mentegraf }
  function en() { return window.curLang === 'en' }
  function t(tr, eng) { return en() ? eng : tr }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }

  // "Bölüm 1" … "Bölüm n"
  function chapters(from, to) { var out = []; for (var i = from; i <= to; i++) out.push(t('Bölüm ', 'Chapter ') + i); return out }

  // Each template: { id, name, about, title, plan: [ 'Chapter' | { part, chapters: [...] } ],
  //   nodes: [{ type, label, status?, in?: label of the chapter it belongs to }],
  //   cats: [ 'Name' | { name, children: [...] } ], templates: { type: text } }
  function list() {
    var CHARACTER = t('# {{ad}}\n\n**Rolü:** {{açıklama}}{{imleç}}\n\n## Görünüş\n\n## Geçmişi\n\n## İstediği\n\n## Korktuğu\n\n## Değişimi\n\n## Konuşma biçimi\n\n',
      '# {{name}}\n\n**Role:** {{description}}{{cursor}}\n\n## Appearance\n\n## Back story\n\n## Wants\n\n## Fears\n\n## Arc\n\n## Voice\n\n')
    var PLACE = t('# {{ad}}\n\n{{açıklama}}{{imleç}}\n\n## Görüntü, ses, koku\n\n## Atmosfer\n\n## Hangi sahnelerde\n\n',
      '# {{name}}\n\n{{description}}{{cursor}}\n\n## Sight, sound, smell\n\n## Mood\n\n## In which scenes\n\n')
    var SCENE = t('# {{ad}}\n\n**Bakış açısı:** {{imleç}}\n\n**Amaç:** \n\n**Çatışma:** \n\n**Sonuç:** \n\n## Ne oluyor?\n\n',
      '# {{name}}\n\n**Point of view:** {{cursor}}\n\n**Goal:** \n\n**Conflict:** \n\n**Outcome:** \n\n## What happens\n\n')
    var CH1 = t('Bölüm 1', 'Chapter 1'), INTRO = t('Giriş', 'Introduction'), THEORY = t('Kuramsal Çerçeve', 'Theoretical Framework'), STORY = t('Öykü', 'The Story')
    return [
      { id: 'empty', name: t('Boş harita', 'Empty map'), about: t('Yalnızca kitabın düğümüyle başlar.', 'Starts with the book node only.') },
      { id: 'research', name: t('Araştırma kitabı', 'Research book'),
        about: t('Önsöz, giriş, iki kısım, sonuç ve ileri okuma; kitabın sorusu ve ana tezi.', 'Preface, introduction, two parts, conclusion and further reading; the book’s question and thesis.'),
        title: t('Kitabın adı', 'Title of the book'),
        plan: [t('Önsöz', 'Preface'), INTRO, { part: t('Birinci Kısım', 'Part One'), chapters: chapters(1, 3) }, { part: t('İkinci Kısım', 'Part Two'), chapters: chapters(4, 6) }, t('Sonuç', 'Conclusion'), t('İleri Okuma', 'Further Reading')],
        nodes: [
          { type: 'question', label: t('Kitap hangi soruyu soruyor?', 'What question does the book ask?'), status: 'open', in: INTRO },
          { type: 'claim', label: t('Kitabın ana tezi', 'The book’s main thesis'), status: 'thesis', in: INTRO }],
        cats: [t('Kuramlar', 'Theories'), t('Kavramlar', 'Concepts'), t('Örnek olaylar', 'Cases'), t('Yöntem', 'Method'), t('Tarihçe', 'History')] },
      { id: 'paper', name: t('Makale', 'Research paper'),
        about: t('Özet, giriş, kuramsal çerçeve, yöntem, bulgular, tartışma, sonuç; araştırma sorusu ve hipotezler.', 'Abstract, introduction, theory, method, results, discussion, conclusion; research question and hypotheses.'),
        title: t('Makalenin adı', 'Title of the paper'),
        plan: [t('Özet', 'Abstract'), INTRO, THEORY, t('Yöntem', 'Method'), t('Bulgular', 'Results'), t('Tartışma', 'Discussion'), t('Sonuç', 'Conclusion')],
        nodes: [
          { type: 'question', label: t('Araştırma sorusu', 'Research question'), status: 'open', in: INTRO },
          { type: 'claim', label: 'H1', status: 'draft', in: THEORY },
          { type: 'claim', label: 'H2', status: 'draft', in: THEORY }],
        cats: [t('Literatür', 'Literature'), t('Veri', 'Data'), t('Yöntem', 'Method'), t('Kısıtlar', 'Limitations')] },
      { id: 'blog', name: t('Blog dizisi', 'Blog series'),
        about: t('Bir dizi tanıtımı ve üç yazı; dizinin fikri tanıtıma bağlı.', 'A series introduction and three posts; the series idea tied to the introduction.'),
        title: t('Dizinin adı', 'Title of the series'),
        plan: [t('Dizi tanıtımı', 'About the series'), { part: t('Yazılar', 'Posts'), chapters: [t('Birinci yazı', 'First post'), t('İkinci yazı', 'Second post'), t('Üçüncü yazı', 'Third post')] }],
        nodes: [{ type: 'idea', label: t('Dizinin fikri', 'The idea of the series'), in: t('Dizi tanıtımı', 'About the series') }],
        cats: [t('Konular', 'Topics'), t('Okurdan gelenler', 'From readers')] },
      { id: 'novel', name: t('Roman', 'Novel'),
        about: t('Üç kısım, dokuz bölüm; karakterler, mekân, tema ve olay örgüsünün dönüm noktaları.', 'Three parts, nine chapters; characters, setting, theme and the turning points of the plot.'),
        title: t('Romanın adı', 'Title of the novel'),
        plan: [{ part: t('Birinci Kısım', 'Part One'), chapters: chapters(1, 3) }, { part: t('İkinci Kısım', 'Part Two'), chapters: chapters(4, 6) }, { part: t('Üçüncü Kısım', 'Part Three'), chapters: chapters(7, 9) }],
        nodes: [
          { type: 'person', label: t('Ana karakter', 'Protagonist'), in: CH1 },
          { type: 'person', label: t('Karşıt güç', 'Antagonist') },
          { type: 'person', label: t('Yardımcı karakter', 'Supporting character') },
          { type: 'location', label: t('Ana mekân', 'Main setting'), in: CH1 },
          { type: 'idea', label: t('Tema', 'Theme') },
          { type: 'event', label: t('Kışkırtıcı olay', 'Inciting incident'), in: CH1 },
          { type: 'event', label: t('Orta nokta', 'Midpoint'), in: t('Bölüm 5', 'Chapter 5') },
          { type: 'event', label: t('Doruk', 'Climax'), in: t('Bölüm 8', 'Chapter 8') },
          { type: 'event', label: t('Çözüm', 'Resolution'), in: t('Bölüm 9', 'Chapter 9') }],
        cats: [{ name: t('Olay örgüsü', 'Plot'), children: [t('Ana olay örgüsü', 'Main plot'), t('Yan olay örgüsü', 'Subplot')] }, t('Karakterler', 'Characters'), t('Mekânlar', 'Settings'), t('Motifler', 'Motifs')],
        templates: { person: CHARACTER, location: PLACE, event: SCENE } },
      { id: 'mystery', name: t('Polisiye roman', 'Crime novel'),
        about: t('Suç, soruşturma, çözüm; dedektif, kurban, katil, şüpheliler, ipuçları ve yanlış izler.', 'Crime, investigation, solution; detective, victim, killer, suspects, clues and red herrings.'),
        title: t('Romanın adı', 'Title of the novel'),
        plan: [{ part: t('Suç', 'The Crime'), chapters: chapters(1, 2) }, { part: t('Soruşturma', 'The Investigation'), chapters: chapters(3, 7) }, { part: t('Çözüm', 'The Solution'), chapters: chapters(8, 9) }],
        nodes: [
          { type: 'person', label: t('Dedektif', 'Detective'), in: CH1 },
          { type: 'person', label: t('Kurban', 'Victim'), in: CH1 },
          { type: 'person', label: t('Katil', 'Killer') },
          { type: 'person', label: t('Birinci şüpheli', 'First suspect'), in: t('Bölüm 3', 'Chapter 3') },
          { type: 'person', label: t('İkinci şüpheli', 'Second suspect'), in: t('Bölüm 4', 'Chapter 4') },
          { type: 'location', label: t('Suç mahalli', 'Scene of the crime'), in: CH1 },
          { type: 'event', label: t('Suç', 'The crime'), in: CH1 },
          { type: 'question', label: t('Katil kim?', 'Who did it?'), status: 'open', in: CH1 },
          { type: 'claim', label: t('İlk ipucu', 'First clue'), status: 'draft', in: t('Bölüm 2', 'Chapter 2') },
          { type: 'claim', label: t('Yanlış iz', 'Red herring'), status: 'contested', in: t('Bölüm 4', 'Chapter 4') }],
        cats: [{ name: t('İpuçları', 'Clues'), children: [t('Gerçek ipuçları', 'True clues'), t('Yanlış izler', 'Red herrings')] }, t('Şüpheliler', 'Suspects'), t('Zaman çizelgesi', 'Timeline')],
        templates: {
          person: t('# {{ad}}\n\n**Rolü:** {{açıklama}}{{imleç}}\n\n## Suçla bağı\n\n## Gerekçesi\n\n## Mazereti\n\n## Gizledikleri\n\n## Hangi bölümlerde\n\n',
            '# {{name}}\n\n**Role:** {{description}}{{cursor}}\n\n## Tie to the crime\n\n## Motive\n\n## Alibi\n\n## What they hide\n\n## In which chapters\n\n'),
          location: PLACE,
          event: t('# {{ad}}\n\n**Ne zaman, nerede:** {{imleç}}\n\n## Gerçekte ne oldu?\n\n## Okura ne gösteriliyor?\n\n## İpuçları\n\n',
            '# {{name}}\n\n**When, where:** {{cursor}}\n\n## What really happened\n\n## What the reader is shown\n\n## Clues\n\n'),
          claim: t('Nerede bırakılıyor: {{imleç}}\nNe gösteriyor: \nNe zaman çözülüyor: \n', 'Where it is planted: {{cursor}}\nWhat it shows: \nWhen it is solved: \n'),
          question: t('Okurun aklındaki soru: {{imleç}}\nNe zaman yanıtlanıyor: \n', 'The reader’s question: {{cursor}}\nWhen it is answered: \n') } },
      { id: 'story', name: t('Öykü', 'Short story'),
        about: t('Tek metin; ana karakter, mekân, tema ve dönüm anı.', 'One text; protagonist, setting, theme and the turning moment.'),
        title: t('Öykünün adı', 'Title of the story'),
        plan: [STORY],
        nodes: [
          { type: 'person', label: t('Ana karakter', 'Protagonist'), in: STORY },
          { type: 'location', label: t('Mekân', 'Setting'), in: STORY },
          { type: 'idea', label: t('Tema', 'Theme'), in: STORY },
          { type: 'event', label: t('Dönüm anı', 'Turning moment'), in: STORY }],
        cats: [t('Motifler', 'Motifs')],
        templates: { person: CHARACTER, location: PLACE, event: SCENE } }
    ]
  }

  // ───────── building the project ─────────

  function addNode(type, label, x, y, extra) {
    var c = catById(type) || { id: type, color: '#888' }
    var data = Object.assign({ id: ProjectFormat.newId('n'), label: label, type: c.id, color: c.color, description: '', notes: '', tags: [] }, extra || {})
    cy.add({ data: data, position: { x: x, y: y } })
    return data.id
  }
  function link(from, to, type) { cy.add({ data: { id: ProjectFormat.newId('e'), source: from, target: to, weight: 3, edgeType: type || 'contains', note: '' } }) }

  // Build the template into the (just emptied) project. Returns false for the empty map.
  function apply(tpl) {
    if (!tpl || !tpl.plan) return false
    cy.elements().remove()
    var byLabel = {}, y = 0, items = []
    function chapter(label) {
      var id = addNode('chapter', label, 0, y, { status: 'idea' }); y += 90
      byLabel[label] = id
      return { id: id, kind: 'node', node: id, include: true, children: [] }
    }
    tpl.plan.forEach(function (p) {
      if (typeof p === 'string') { items.push(chapter(p)); return }
      items.push({ id: ProjectFormat.newId('part'), kind: 'part', title: p.part, children: p.chapters.map(chapter) })
    })
    var loose = 0
    ;(tpl.nodes || []).forEach(function (n, i) {
      var host = n.in && byLabel[n.in]
      var hy = host ? cy.getElementById(host).position().y : 0
      var extra = {}
      var arg = n.type === 'claim' || n.type === 'question'
      if (arg) extra.argStatus = n.status || (n.type === 'claim' ? 'draft' : 'open')
      var id = addNode(n.type, n.label, host ? 320 + (i % 2) * 60 : 640, host ? hy + (i % 3) * 20 : (loose++) * 90, extra)
      if (host) link(host, id, arg ? 'contains' : 'discusses')
    })
    Binder.load({ title: tpl.title || '', items: items })
    var cats = []
    ;(tpl.cats || []).forEach(function (c) {
      if (typeof c === 'string') { cats.push({ id: ProjectFormat.newId('cat'), name: c, parent: null }); return }
      var pid = ProjectFormat.newId('cat')
      cats.push({ id: pid, name: c.name, parent: null })
      c.children.forEach(function (k) { cats.push({ id: ProjectFormat.newId('cat'), name: k, parent: pid }) })
    })
    Classify.load({ categories: cats })
    // its text templates: kept by the main process until the project gets a folder
    if (api() && api().templatesPending) api().templatesPending(tpl.templates || {})
    if (window.Templates) Templates.reset()
    if (typeof uStats === 'function') uStats()
    if (typeof doLayout === 'function') doLayout()
    cy.fit(null, 80)
    if (typeof resetHistory === 'function') resetHistory()
    if (typeof setDirty === 'function') setDirty(false)
    return true
  }

  // ───────── File → New Project: what are you writing? ─────────

  var onKey = null
  function close() {
    var m = $('ptplModal'); if (m) m.remove()
    if (onKey) { document.removeEventListener('keydown', onKey); onKey = null }
  }

  function offer() {
    close()
    var all = list()
    var box = document.createElement('div')
    box.id = 'ptplModal'
    box.className = 'modal-overlay'
    box.style.display = 'flex'
    box.innerHTML = '<div class="modal ptpl"><h2>' + esc(L('ptplTitle')) + '</h2><div class="ptpl-grid">' +
      all.map(function (x) { return '<button class="ptpl-card" data-id="' + x.id + '"><b>' + esc(x.name) + '</b><span>' + esc(x.about) + '</span></button>' }).join('') +
      '</div><div class="cfg-note">' + esc(L('ptplNote')) + '</div></div>'
    document.body.appendChild(box)
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.ptpl-card')
      if (b) { var tpl = all.filter(function (x) { return x.id === b.dataset.id })[0]; close(); apply(tpl); return }
      if (e.target === box) close()
    })
    onKey = function (e) { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    var first = box.querySelector('.ptpl-card'); if (first) first.focus()
  }

  return { list: list, apply: apply, offer: offer, close: close }
})()
