# Mentegraf v3.2.0 — Release Notes

## Help menu and online guide

- A new **Help** menu: **User guide** (F1) opens the manual on the web (https://afifs.github.io/mentegraf/), **Send feedback** opens an e-mail to the author in your mail program with the Mentegraf version already filled in; nothing is sent until you send it. The update check and **About** moved here from View.
- The manual is now also a web site, built from the same texts as the Word and EPUB manual and updated with every change. Every page ends with a feedback link. The English manual is on its way.

## Indexes in EPUB

- An EPUB book now gets the index of terms and the index of names too, at the end, in Turkish alphabetical order. An e-book has no pages, so each entry links to its places, named by chapter (Görünmez Katil; Dikişleri Arayan Adam, 2, 3). Index entries found from the map are marked in EPUB as in Word.

# Mentegraf v3.1.1 — Release Notes

## Microsoft Store

- Mentegraf is coming to the Microsoft Store (https://apps.microsoft.com/detail/9NGM3G6P4DPJ). The Store version is signed by Microsoft, so Windows shows no warnings when installing it, and the Store keeps it up to date; its own update check is off there.
- The installers on GitHub stay as they are.

# Mentegraf v3.1.0 — Release Notes

## Update check

- At start and once a day while it stays open, Mentegraf asks GitHub for the latest release. Nothing about you or your project is sent. A new version shows a small notice at the bottom right with the headings of its release notes: **Download** opens the release page, **Later** reminds you at the next check, **Skip this version** stops asking about it.
- **View → Check for updates** checks at once and always answers; **View → Check for updates automatically** turns the automatic check off. Without a network the automatic check stays silent.

## Licence

- Mentegraf is now distributed under the **GNU GPL 3.0 or later**. Versions up to 3.0.0 were published under the MIT licence.

## Builds

- Releases now come with Linux (AppImage, deb) and macOS (dmg) builds besides Windows. The macOS build is not signed yet: macOS may say it cannot be opened; right-click the app and choose Open, or run `xattr -dr com.apple.quarantine /Applications/Mentegraf.app`.

## Manual

- Screenshots for the Translation chapter; an Updates section in the chapter on the project folder.

# Mentegraf v3.0.0 — Release Notes

## Translation projects

A new kind of project for translating a book. It has no map: the book plan on the left, the **Original** in the middle, the **Translation** on the right. The Original is read only; Mentegraf never writes to it, and the author goes on correcting it in its own project.

- **File → New translation project…** from a Mentegraf project (its book plan, with parts) or from a single Markdown file (for example an e-book converted with Pandoc; the dialog asks the chapter heading level). The translation language becomes the project's document language.
- The translation starts as a full copy of the Original; every paragraph carries a hidden id that pairs it with its Original. The paragraph at the cursor is highlighted in the other pane. Enter splits a paragraph, Backspace / Delete at its ends merge it with its neighbour; ids stay hidden, protected, and out of the compiled book.
- **Paragraph states:** untranslated (grey line), translated, *as is* (≡, green), omitted (⊘; ↶ brings it back), missing. Percentages per chapter in the book plan and for the whole book; untranslated and missing paragraphs in the work queue. Untranslated paragraphs are skipped by the spell check and the work-queue checks.
- **File → Re-import the Original…** reads the Original again and aligns it with the old copy, paragraph by paragraph. New words of an untranslated paragraph come in a **blue mark** (`[…]{.orig}`, accepted like a yellow mark); a translated paragraph is never touched but marked **Original changed** (orange line, the old words in a tip, ⟳ *Updated* to clear it); added paragraphs come in blue; removed ones are marked, not deleted. Chapters that leave the Original leave the compiled book and come back as the same chapter. A backup is made first.
- **Glossary** under the book plan: Original term, translation(s) separated by `;`, note, *whole word*. *Get suggestions…* offers the concept and term nodes of the Original's map and the "(İng. …)" pairs of its text. *Add to the glossary…* from a word picked in the Original.
- **Translation checks** in the work queue, for translated paragraphs: numbers (each language's format: 1.000,5 = 1,000.5; 19. = 19th; 1990'lar = 1990s), footnote references, citations and cross references, glossary terms not carried over. Terms are found with their inflections: in Turkish inflection suffixes only (tahmin hatası → tahmin hatasının, kitap → kitabı; not değer → değerlendirme), in English the regular forms (theory → theories).
- **Look up in** a dictionary from the right click: Tureng, TDK and Oxford Learner's by default; TDK's meanings shown inside Mentegraf. *Edit dictionaries…* turns them on and off, changes their addresses (`{q}` for the word) or adds others; the list is per computer.
- **How did I translate it before?** Ctrl+Shift+H in a translation project, the right click, or 🔍 on a glossary term: the word searched in the whole book, every paragraph found shown with its translation, over the Original pane. *Translated only*, *Also inside words*, Original or Translation side; a click opens the paragraph.
- **TDK word list:** with a Turkish translation project open, Mentegraf fetches TDK's headword list once in the background (renewed every 90 days). It finds the bare form of the Turkish term in suggestions (kazlarda damgalanmayı → damgalanma) and lets terms match with a dropped vowel (zihin → zihni, akıl → aklı). Without it everything works as before.

## Languages and English style

- The checks follow the book's language (Settings → Document language; in a translation project, the translation language). Turkish keeps the TDK punctuation rules.
- **English:** British English, with a style profile: **Oxford (New Hart's Rules)** — single quotes (double inside), -ize spelling, spaced en dash, no full stop after Dr — **MHRA**, or **My own rules** (quotes, spelling, dash, serial comma, title full stops chosen one by one). Spelling with a British English dictionary that also knows the -ize forms.

## Other

- **Italic with asterisks:** Ctrl+I and the I button write `*italic*`. Pandoc does not read an underscore inside a word, so `_kâr_ı` stayed as typed in exports; `*kâr*ı` works. Ctrl+I also takes old `_…_` italics off.
- A heading is always a paragraph of its own, even with no blank line after it.
- The guide has a new chapter, *Çeviri*.

# Mentegraf v2.8.1 — Release Notes

- Packaging fixed: the app's code goes into the package again (electron-builder 26 stopped with "src/main.js not found"), and the icons are copied next to it, where the packaged app looks for them. The Linux .deb names its maintainer and ties the running window to its menu entry.

# Mentegraf v2.8.0 — Release Notes

## Project templates

- **File → New Project** asks what you are writing: an empty map, a research book, a research paper, a blog series, a novel, a crime novel or a short story.
- A template brings a book plan (parts and chapters as nodes, status Idea), a few starting nodes tied to the chapters they belong to, a category tree and, where it helps, its own text templates:
  - research book: preface, introduction, two parts, conclusion, further reading; the book's question and main thesis;
  - research paper: abstract to conclusion; research question, hypotheses H1 and H2;
  - blog series: an introduction and three posts; the idea of the series;
  - novel: three parts, nine chapters; protagonist, antagonist, setting, theme, and the inciting incident, midpoint, climax and resolution as events; character, place and scene templates;
  - crime novel: crime, investigation, solution; detective, victim, killer, suspects, scene of the crime; "Who did it?" as a question, clues and red herrings as claims; suspect and clue templates;
  - short story: one text; protagonist, setting, theme, turning moment.
- The new project stays unsaved until you save it; its text templates are written into the project folder at the first save. Esc keeps the empty map.

## Text templates

- A new text starts from its node type's template: a chapter with its title, a source (book, document) with Reference, Summary, Main ideas, Quotations and Where in the book, a person with Who and Contributions, a concept or term with Definition, Source and Use in the book, an event with Date and place… The cursor is put where writing begins.
- A newly captured claim or question starts its notes from its template (Grounds / Counter-view / Check; Why it matters / Possible answers).
- **Settings → Text templates** shows each type's template and lets you change it. Placeholders: `{{ad}}` / `{{name}}`, `{{açıklama}}` / `{{description}}` (filled from the node), `{{tarih}}` / `{{date}}`, `{{imleç}}` / `{{cursor}}`. A changed template is kept in the project, `.mentegraf/templates/<type>.md`, and travels with the book; "Back to Mentegraf's own" removes it.

## Short repeats

- The **repeat** check in the work queue also finds a sentence or two told again inside otherwise different paragraphs: an example retold in a few lines (Gutenberg's press and the wine press, Toyota's andon cord), a date and event given twice. Clicking such an item selects just those sentences in each chapter.
- Source entries are no longer taken for repeats: footnote texts and bibliography lines (the same book cited in two chapters, a further-reading list) are not read.
- Words found in only one paragraph now count against its likeness to others, so short paragraphs that share a few words are not over-rated.
- Only units sharing a few rare words are compared, so the check stays quick on a whole book.

# Mentegraf v2.7.1 — Release Notes

- Word: captions of figures, pictures and tables use Word's standard **Caption** style ("Resim Yazısı" in Turkish Word) instead of Pandoc's Image Caption / Table Caption, so a Word template's own caption style applies without retouching. The image paragraph keeps Pandoc's **Captioned Figure** style; give that style the look you want in the template. Table captions stand above the table.

# Mentegraf v2.7.0 — Release Notes

## Word does the lists: captions, cross-references, indexes

- In a Word file the numbers of figures and tables are Word caption fields (SEQ), each label on its own ("Şekil", "Resim", "Tablo"), and `@fig:` / `@res:` / `@tbl:` references are Word cross-references (REF fields to bookmarks). Editing the book in Word and updating the fields (Ctrl+A, F9) renumbers everything, and Word's own Insert Table of Figures works with these labels. EPUB and Markdown keep plain numbers as before.
- **Pictures (Resim):** a node type of its own for photographs and plates, numbered apart from figures ("Resim 1", "Resim 2"…). The figure picker has **+ Picture (photograph)…**; ids start with `res:`, references are written `@res:…`. A figure whose node is later made a Resim keeps its `fig:` id and is still numbered as a picture. The preview numbers them the same way.
- **Lists and indexes of a Word book** (Settings → Export): lists of figures, pictures and tables after the contents; an index of terms and an index of names (people, institutions, events) at the end, after the references. They are Word fields (TOC \c, INDEX \f) that Word fills with page numbers when the file is opened and it asks to update the fields; an empty list or index is left out. The indexes have two columns, letter headings and Turkish (or English) sort order.
- **Index marks by hand:** select words and press **Ctrl+Shift+D** (index of terms) or **Ctrl+Shift+N** (index of names), also in the highlighter menu. The text gets `[words]{.dizin}` / `[words]{.kisi}`, shown with a dotted underline; the same key inside a mark takes it off. `ad="…"` names the entry, `alt="…"` makes a subentry (`[olumsuz döngü]{.dizin ad="Geri besleme" alt="olumsuz"}`). They become Word index entries (XE fields); in EPUB only the words remain, the single Markdown file keeps the marks as written.
- **Index marks from the map:** when a Word book is compiled, the first place in each paragraph where a term, concept or idea node, or a person, institution or event node, is named gets an index entry. Names in parentheses count too ("Geri besleme (geribildirim)"), so do Turkish suffixes (geri beslemenin, karmaşıklığın; for people only after an apostrophe: Peirce'in). People are entered surname first ("Peirce, Charles Sanders"). Headings, figure lines, code, citations and web addresses are not read. The texts themselves are not changed. A node stays out with the new box in the node panel (Show in the index of terms / names); the whole step can be switched off in Settings.

# Mentegraf v2.6.0 — Release Notes

## Replace, one hit at a time

- The text search has a **Replace with** box. Each match then shows the change in its context (~~kar~~ **kâr**) with **Replace** and **Skip**. There is no replace-all: every change is seen and decided on its own.
- **Next** (or Enter) opens the next match not yet handled in the editor, with the word selected, so the sentence is read before deciding. Replace makes the change and opens the next one.
- Every change goes through the editor: Ctrl+Z undoes it, it is saved like any edit, and the usual text backups apply. If the text at that place has changed meanwhile, nothing is replaced and the search runs again.
- In flexible search the replacement takes the case of the word it replaces ("Kar" → "Kâr", "KAR" → "KÂR", with Turkish rules); with "Match letters exactly" it goes in as typed. Matches already written as wanted are shown as "already so"; skipped ones can be taken up again.

# Mentegraf v2.5.0 — Release Notes

## Suspicious words

- Words the spell checker cannot catch because every form is a real word — "kar" / "kâr", "hala" / "hâlâ" — are listed in the work queue's **Whole book** group, marked **suspicious**: how often each form occurs and a short note ("kar 3 times · kâr 5 times — kâr: kazanç; kar: yağış"). Each click opens the next place; ✓ takes the item off the list. A group is listed even when only one of its forms occurs.
- The list lives in the project folder, `.mentegraf/suspicious.txt`, and travels and syncs with the book. It is created at the first check with kar/kâr, hala/hâlâ, adet/âdet, hakim/hâkim, ama/âmâ, alem/âlem, kağıt/kâğıt. One group per line: `kar | kâr* — note`; a `*` also finds the word with endings (kârı, kârlı). Case does not count, the circumflex does.
- Running text, headings, footnotes and captions are read; code blocks, link targets, citation and footnote keys are not. A circumflex pair on the list is no longer shown a second time as a circumflex variant.

## Other

- The misspelling underline is a little darker.
- Saving on Windows waits longer (about 3 s) for a file held by a sync client or an antivirus scan. When it still cannot save, it says why: the file is read-only (often locked in Seafile or OneDrive) or held open by another program.
- A read-only project file stops the save before a backup is made, so failing auto-saves no longer fill a synced folder with backups. A failed auto-save is shown in the status line.

# Mentegraf v2.4.0 — Release Notes

## Search in texts

- **Match letters exactly** (new box): case, circumflex and Turkish letters count — "kâr" finds only "kâr", "kar" only "kar", "ılık" not "ILIK". Off by default; the flexible search stays as it was.
- **Whole word** (new box, off by default): "kar" no longer finds "karmaşık". Word edges follow Unicode, so Turkish letters (and circumflexes typed as separate marks) are word letters; an apostrophe or hyphen ends a word ("Ankara" finds "Ankara'da"). Works in both flexible and exact search.
- The query is no longer trimmed: spaces at the start or end are part of it.
- Hits in footnotes and figure captions are labelled **footnote** / **caption**. A figure's file name and `#fig:` id are no longer searched.
- The boxes open with the project's defaults (`project.mentegraf` → `settings.search`) and change only the search at hand; **Make default** writes the current choice to the project.
- The editor's own search panel (Ctrl+F), with "match case" off, now lower-cases by the book's language: in a Turkish book "ılık" finds "ILIK" and "ilik" finds "İLİK".

## Spell checking

- The editor checks every visible word itself — text already in a file too, not only what you type — and marks misspellings with a wavy red underline. Footnotes and captions are checked; node names, file names, the metadata block, code, web addresses, footnote and citation keys, passage IDs, `{…}` blocks, numbers and all-caps abbreviations are not.
- Words with a circumflex the dictionary lacks count as right when the same word without it is right; whether the circumflex belongs there is for the suspicious-words check (next version). The suffix after an apostrophe (Goethe’nin, Ankara'da) is not checked on its own.
- The language is the book's language (Settings → document language), not the menu language. A Turkish book is checked in Turkish and US English together.
- **View → Spell checking** switches it on or off; the choice is kept in the project (`settings.spellcheck`, on by default).
- Right-click menu: suggestions, **Add to dictionary**, **Ignore in this project**, Cut / Copy / Paste — in Turkish and English. Also in texts opened in a window of their own.
- The project's word lists live in the project folder — `.mentegraf/dictionary.txt` and `.mentegraf/ignore.txt`, one word per line — so they travel and sync with the book. They are loaded when the project opens and removed when it closes, so one book's words never leak into another.
- `await mentegraf.spellcheckStatus()` in the developer tools (F12) shows the checker's state.
- The Turkish and US English Hunspell dictionaries ship with Mentegraf (npm packages `dictionary-tr`, MIT, and `dictionary-en`, MIT AND BSD; read with `nspell`) and are loaded in a process of their own. Spelling works the same on Windows, macOS and Linux, needs no internet and no Windows language pack. Chromium's built-in checker is not used: it only looks at words as they are typed, and on Windows it cannot be asked about a word.

## Other

- Project settings other than node sizing are now kept when the project is saved.
- Saving on Windows waits longer (about 3 s) for a file held by a sync client or an antivirus scan. When it still cannot save, it says why: the file is read-only (often locked in Seafile or OneDrive) or held open by another program.
- A read-only project file stops the save before a backup is made, so failing auto-saves no longer fill a synced folder with backups. A failed auto-save is shown in the status line.

# Mentegraf v2.1.0 — Release Notes

## New Features

### Zotero Integration
- Import books, articles, and references directly from your Zotero library
- Browse collections or search within Zotero
- Authors automatically become Person nodes with connections
- Metadata preserved: abstract, publication, date, DOI, URL, tags
- "Open in Zotero" button on imported nodes for quick back-reference
- Requires: Zotero running with "Allow other applications" enabled

### Category Report Export
- New export option: generate reports for selected node categories
- Three output formats: Markdown, HTML, and CSV/TSV
- Category picker with checkboxes — export only what you need
- Optional connection list per node
- HTML output is print-ready (Georgia serif, @media print)
- CSV/TSV output is database-ready (nodes + edges, tab-separated)

## Improvements

- All hardcoded language strings replaced with i18n system — full TR/EN coverage
- About page updated with Zotero usage tip (13 tips total)
- GitHub Actions workflow updated for Node.js 24

## Bug Fixes

- Fixed crash on mouse move before canvas initialization (clearDL guard)
- Fixed preload.js crash: `shell` module removed from preload context, routed through IPC
- Fixed Zotero API connection: explicit hostname/port/path + req.end()
- Fixed Zotero check endpoint: /api/ → /api/users/0/items?limit=1

## System Requirements

- Windows 10/11 (64-bit)
- ~150 MB disk space
- Zotero 7+ (optional, for import feature)

---

MIT License © 2026 Afif Say — [www.afifsay.org](https://www.afifsay.org)

# Mentegraf v2.0.1 — Release Notes

**Author's Visual Knowledge Graph Tool**

Mentegraf helps authors, researchers, and thinkers map their ideas visually. Create nodes for concepts, people, books, and chapters, connect them with typed edges, and publish interactive web pages.

---

## Highlights

### Visual Knowledge Graph
- 10 configurable node types with Material Symbol icons (Person, Concept, Book, Idea, Term, Document, Chapter, Event, Location, Institution)
- 7 edge types with distinct colors and mid-edge markers (Influences ▶, Contradicts ✕, Builds On «, Contains ◉, Parallel ∥, Discusses ◇)
- Edge weight 1–5 with visual thickness and dot indicators

### Zotero Integration
- Import books, articles, and references from your Zotero library
- Browse collections, search, select and import
- Authors automatically become Person nodes with connections
- "Open in Zotero" button on imported nodes for quick back-reference
- Metadata preserved: abstract, publication info, DOI, tags

### D3.js Publish
- Export your graph as a standalone interactive HTML page
- Force-directed physics layout (drag, zoom, pan)
- Type filtering, search, detail panel with connections
- Dark/Light theme toggle
- Share via web, email, or embed — no server needed

### Export Formats
- JSON (re-importable project file)
- HTML Publish (interactive D3.js page)
- Obsidian Vault (Markdown with [[wikilinks]])
- SVG (vector graphic, print quality)
- CSV (spreadsheet compatible)

### Configurable
- Customize categories: name (TR/EN), color, icon — up to 10
- Customize connection types: name (TR/EN), color, marker — up to 8
- Settings saved per-project in `.mentegraf` files

### Desktop Application
- Photoshop-style left toolbar with tooltips
- Slide-in edit panel (nodes and edges)
- Dark / Light theme
- Turkish / English interface (menus, UI, About page, published output)
- Undo/Redo (40 steps), auto-save (30 seconds)
- Search with auto-zoom, type filtering
- Multi-select (Ctrl+click) with bulk operations
- Offline capable (Cytoscape.js bundled)
- `.mentegraf` file association

---

## System Requirements

- Windows 10/11 (64-bit)
- ~150 MB disk space
- Zotero 7+ (optional, for import feature)

## Installation

Download `Mentegraf-Setup-2.0.0.exe` and run the installer.

For Zotero integration: Zotero → Preferences → Advanced → enable "Allow other applications on this computer to communicate with Zotero"

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| Ctrl+D | Add node |
| Alt+Click | Create edge |
| Ctrl+Click | Multi-select |
| Delete | Delete selected |
| Ctrl+Z / Ctrl+Shift+Z | Undo / Redo |
| Ctrl+S | Save |
| Ctrl+N / Ctrl+O | New / Open |
| Escape | Deselect |
g't 
---

MIT License © 2026 Afif Say — [www.afifsay.org](https://www.afifsay.org)
