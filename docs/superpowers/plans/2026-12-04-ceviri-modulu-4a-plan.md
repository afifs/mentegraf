# Çeviri modülü 4a: sözlük, denetimler, sözlükte bakma: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A glossary for translation projects, four new translation checks in the work queue (numbers, footnotes, citations, glossary), and "look up in Tureng / TDK / Cambridge" from the editor's context menu.

**Architecture:** The language rules (number format, how a term may inflect, the "(İng. …)" hint) live in the language modules. Extracting and comparing live in `translationCore.js` as pure functions over a chapter's Original copy and Translation. `translationStore.js` reads and writes `translation/glossary.json`, makes suggestions and adds the checks to `progress()`, so they reach `audit.js` through the existing `translation-progress` IPC. The glossary panel is a new renderer file; the lookup URLs are a small UMD module used by `main.js`.

**Tech Stack:** Electron, CommonJS + UMD modules, CodeMirror 6 (renderer), Node `assert` tests (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-04-ceviri-modulu-4a-design.md`

## Global Constraints

- Nothing of this part shows in a project whose manifest has no `"kind": "translation"`.
- Never write to the Original or to `original/` (the glossary suggestions only read them).
- UI words: "Orijinal" / "Çeviri" (tr), "Original" / "Translation" (en); never language names for the two sides.
- Language rules live in `src/languages/*.js`; a language with no module or no rule gets whole-word matching and the format `{ group: ',', decimal: '.' }`.
- Suffix limit for agglutinative languages: 5 letters (`maxSuffix: 5`, Turkish module). (Changed in Task 8: an inflection grammar `suffixRe` and `maxSuffix: 10`; see the ledger.)
- `translation/glossary.json` shape: `{ "version": 1, "terms": [{ "id", "original", "target", "note", "exact" }] }`; `target` alternatives separated by `;`.
- Light backgrounds in all new UI (the author cannot read text on dark backgrounds).
- Working-tree files are CRLF on Windows; bring each file to HEAD's line endings before editing (`$HOME/eolhead.sh`), commit only the files changed.

## Review Focus

1. A Turkish Original with "1.000" and an English translation with "1,000" (or "1000") gives no number hit; "10.30" / "10:30" neither.
2. A paragraph not yet translated, marked as is, omitted, stale or removed gives no check hit at all, whatever its numbers.
3. A footnote definition block (`[^3]: …`) is not reported as a reference "[^3]" missing; `@fig:x` in both sides is fine; an e-mail address is not a citation.
4. Glossary: "değer" does not match "değerlendirme"; "tahmin hatası" matches "tahmin hatasının"; "kitap" matches "kitabı"; an `exact` term matches only whole words; a term with an empty target is never checked.
5. Saving the glossary while the project has unsaved text loses nothing, and Save As keeps `translation/glossary.json`.

---

### Task 1: Language rules (numbers, terms, hint)

**Files:**
- Modify: `src/languages/tr.js`, `src/languages/en.js`, `src/languages/index.js`
- Test: `test/languages.test.js`

**Interfaces:**
- Produces: `Languages.numberFormat(code) -> { group, decimal }`; `Languages.termRules(code) -> { agglutinative: bool, maxSuffix: number, softening: bool, suffixes: string[] }`; `Languages.glossHint(code) -> RegExp | null` (a regex with groups: 1 = target words). Unknown code → `{ group: ',', decimal: '.' }`, `{ agglutinative: false, maxSuffix: 0, softening: false, suffixes: [] }`, `null` (no fallback to Turkish, unlike `get`).
- Module fields: tr: `numberFormat: { group: '.', decimal: ',' }`, `terms: { agglutinative: true, maxSuffix: 5, softening: true, suffixes: [] }`, `glossHint: /\(İng\.\s+\*?_?([^)*_]+?)_?\*?(?:,[^)]*)?\)/gu`; en: `numberFormat: { group: ',', decimal: '.' }`, `terms: { agglutinative: false, maxSuffix: 0, softening: false, suffixes: ['s', 'es', "'s", '’s', 'ed', 'd', 'ing'] }`, no hint.

- [ ] **Step 1: Write the failing tests** `language rules for translation checks`: tr/en/xx formats as above; `termRules('de')` is the whole-word default; `glossHint('tr')` on `'bedensel işaret (İng. *somatic marker*) ve (İng. _Iowa Gambling Task_, IGT)'` yields `somatic marker` and `Iowa Gambling Task`.
- [ ] **Step 2: Run** `node test/languages.test.js` — Expected: FAIL (`Languages.numberFormat is not a function`).
- [ ] **Step 3: Implement** the fields and the three functions.
- [ ] **Step 4: Run** `node test/languages.test.js` — Expected: all pass.
- [ ] **Step 5: Commit** `Languages: number format, term rules and gloss hint for translation checks`.

### Task 2: Extracting numbers, footnotes, citations; matching terms

**Files:**
- Modify: `src/translationCore.js`
- Test: `test/translationCore.test.js`

**Interfaces:**
- Produces (all exported):
  - `checkable(text) -> string`: the text with what no check reads blanked out: `^ids`, link targets `](…)`, autolinks `<http…>`, images `![…](…)`, attributes `{…}`, inline code, blue/yellow mark wrappers (their words kept).
  - `numbersOf(text, fmt, otherFmt) -> [[value, …alternatives]]`: digit runs `\d+(?:[.,:]\d+)*` read with `fmt`; a run valid in both `fmt` and `otherFmt` with different values carries both; a run valid in neither is split at every separator into its parts. Values as canonical strings (`String(Number(...))`). Digits inside footnote labels, `@keys`, and what `checkable` blanks are not read. Ordinal endings (`.` after the run, `st/nd/rd/th`) need no handling (the regex does not take them).
  - `footnotesOf(text) -> Set<label>`: `[^label]` references, not a definition at the start of a block (`^[^label]:`).
  - `citationsOf(text) -> Set<key>`: `@key` (`[A-Za-z0-9_][\w:.#$%&+?<>~/-]*` ending in a word character) not preceded by a word character or `.` (so no e-mails).
  - `fold(s) -> string`: lower case with the same letter folding as `projectStore.foldText` (ı/İ/I→i, ç→c, ğ→g, ö→o, ş→s, ü→u, accents dropped, ’→').
  - `termFound(text, term, rules, exact) -> bool`: the folded words of `term` in order in the folded words of `text` (words: `[\p{L}\p{N}'’]+`), only spaces between them; the last word matches exactly, or — unless `exact` — if `rules.agglutinative` as a prefix with at most `rules.maxSuffix` letters after it (apostrophes not counted), also with the softened last letter if `rules.softening` (p→b, ç→c, t→d, k→ğ/g), or if the rest is one of `rules.suffixes`.

- [ ] **Step 1: Write the failing tests:**
  - `numbersOf: Turkish and English formats agree; ambiguous 1.000; times and ranges split` — tr `'1.000 kişi, %40, 1914–1918, 3,5 kat, saat 10.30'` and en `'1,000 people, 40%, 1914–1918, 3.5 times, at 10:30'` give the same set of values; `numbersOf('1.000', en, tr)` carries both `'1'` and `'1000'`.
  - `numbersOf: digits in footnote labels, citations, ids, links and attributes are not numbers` — `'Bir[^onsoz-thr6-1] [@kahneman2011] ![x](a1.png){#fig:x2} [y](http://a.b/3) ^abc123'` → `[]`.
  - `footnotesOf / citationsOf` — references vs a definition block; `@fig:x`, `[-@doe2020, p. 3]` keys; `ali@site.com` not a key.
  - `termFound: Turkish suffix limit, softening, exact; English suffixes` — tr rules: `'tahmin hatası'` in `'Tahmin hatasının'` true; `'değer'` in `'değerlendirme'` false, in `'değerleri'` true; `'kitap'` in `'kitabı'` true; `'değer'` exact in `'değerleri'` false; en rules: `'prediction error'` in `'prediction errors'` true, in `'predictions error'` false; `'leap'` in `'leaping'` true, in `'leapfrog'` false.
- [ ] **Step 2: Run** `node test/translationCore.test.js` — Expected: the four new tests FAIL (functions missing).
- [ ] **Step 3: Implement** the six functions.
- [ ] **Step 4: Run** `node test/translationCore.test.js` — Expected: all pass.
- [ ] **Step 5: Commit** `Translation core: numbers, footnotes, citations, glossary terms`.

### Task 3: Checks over a chapter

**Files:**
- Modify: `src/translationCore.js`
- Test: `test/translationCore.test.js`

**Interfaces:**
- Consumes: Task 2 functions; `progress` (to know which roots are translated).
- Produces: `checks(trans, orig, marks, opts) -> { numbers: [hit], footnotes: [hit], citations: [hit], glossary: [hit] }`, `hit = { from, to, id, missing: [string], extra: [string] }` (from/to: the group's first to last Translation block; glossary hits: `missing` = `"original → target"`, `extra` empty). `opts = { fmt, otherFmt, origRules, transRules, terms: [{ original, target, exact }] }`.
- A group = the Original block of a root and every Translation block holding that root. Checked only when `progress` would count it done and not `same` (so: not untranslated, missing, omitted, as is, stale; removed blocks have no Original group). Headings are groups too and are checked. A merged block (`^a ^b`) is compared against the joined Original blocks of all its roots, reported once under its first root.
- Numbers, footnotes, citations: set differences both ways on `checkable` texts. Glossary: each term with a non-empty target: found in the Original group (`origRules`, `exact`) and none of its `;`-separated targets found in the Translation group (`transRules`, `exact`).

- [ ] **Step 1: Write the failing tests:**
  - `checks: only translated groups; untranslated, as is, omitted, stale paragraphs give nothing` (each state with differing numbers → no hit).
  - `checks: a missing number and an extra one; a lost footnote; a lost citation; a glossary term not carried over` (one translated paragraph each, hits with the right `missing`/`extra`).
  - `checks: split and merged translations are compared as groups` (a paragraph split in two with its numbers spread over both parts → no hit; a merged block of two Original paragraphs → compared with both).
  - `checks: a term with an empty target is not checked; alternatives separated by ;`.
- [ ] **Step 2: Run** `node test/translationCore.test.js` — Expected: FAIL (`T.checks is not a function`).
- [ ] **Step 3: Implement** `checks`.
- [ ] **Step 4: Run** — Expected: all pass.
- [ ] **Step 5: Commit** `Translation core: checks of numbers, footnotes, citations and glossary terms`.

### Task 4: Glossary file, suggestions, checks in progress

**Files:**
- Modify: `src/translationStore.js`, `src/projectStore.js` (`copyTextFolders` adds `'translation'`)
- Test: `test/translationStore.test.js`, `test/projectStore.test.js`

**Interfaces:**
- Consumes: `T.checks`, `Languages.numberFormat/termRules/glossHint`.
- Produces:
  - `readGlossary(dir) -> { version: 1, terms: [] }` (missing or broken file → empty; terms normalised: string fields, `exact` boolean, `id` given if missing).
  - `writeGlossary(dir, terms) -> { terms }`: sorted by `original` (`localeCompare` with the Original language), duplicates by folded `original` keep the first; written to `translation/glossary.json` with `atomicWrite`; the previous file copied to `.mentegraf/backups/text/` first (same naming as `backupText`, path `translation/glossary.json`).
  - `glossarySuggestions(dir) -> { items: [{ original, target, source: 'map'|'text', context }] }`: `map` = labels of `concept` and `term` nodes of the Original Mentegraf project (read only; none if the Original is Markdown or not found); `text` = every `glossHint` match in the `original/` texts, `original` = the 1–3 words before the parenthesis (as many as the folded term would still be a phrase of the text: take 2 by default, 1 if the word before is a function word: `ve, ile, veya, bir, bu, şu, o, buna, olarak`), `context` = up to 60 characters before the match. Terms already in the glossary (folded) are left out; the same folded original from both sources is one item with the text's target.
  - `progress(dir, opts)` chapters gain `numbers`, `footnotes`, `citations`, `glossary`: hits placed like `stale` (`line, col, len, id`) plus `missing`, `extra`. `opts.glossary` (array) overrides the file (the panel passes unsaved edits; normally absent).

- [ ] **Step 1: Write the failing tests:**
  - `glossary: read an absent file as empty; write sorts, removes duplicates, keeps a backup of the old file`.
  - `glossary suggestions: concept and term nodes of the Original, "(İng. …)" pairs of the text, nothing already in the glossary, the Original never written` (use `original()` and add a concept node and a text with `(İng. *somatic marker*)`; snapshot the Original).
  - `progress: number, footnote, citation and glossary hits of translated paragraphs` (translate one paragraph losing a number and a term in the glossary file).
  - `projectStore: Save As copies translation/` (in `test/projectStore.test.js`, `copyTextFolders`).
- [ ] **Step 2: Run** `node test/translationStore.test.js && node test/projectStore.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.** The language codes come from the manifest: `translation.originalLang` and `translation.targetLang`.
- [ ] **Step 4: Run** — Expected: all pass.
- [ ] **Step 5: Commit** `Translation store: glossary file, suggestions, checks in progress`.

### Task 5: Work queue items and IPC

**Files:**
- Modify: `src/main.js` (IPC `glossary-get`, `glossary-set`, `glossary-suggest`; all `{ error }` when not a translation project), `src/preload.js` (`glossaryGet`, `glossarySet(terms)`, `glossarySuggest`), `src/audit.js` (`transItems`), `src/lang/tr.json`, `src/lang/en.json`
- Test: `test/translation.test.js` if the audit item builder can be reached there; otherwise none (UI, by hand).

**Interfaces:**
- Consumes: `progress` chapters `numbers / footnotes / citations / glossary`.
- Produces: four item kinds under `sub: 'trans'`, keys `tr:n:`, `tr:f:`, `tr:c:`, `tr:g:` + chapter path, text = `L('au_trans_numbers'|'au_trans_footnotes'|'au_trans_citations'|'au_trans_glossary')` with `%n` (count) and `%d` (the first three details: missing as is, extra as `+x`, joined with `, `, `…` when more).
- Strings (tr): `au_trans_numbers`: "Sayısı tutmayan paragraf: %n (%d)", `au_trans_footnotes`: "Dipnot göndermesi farklı paragraf: %n (%d)", `au_trans_citations`: "Atıfı farklı paragraf: %n (%d)", `au_trans_glossary`: "Sözlük terimi karşılanmamış paragraf: %n (%d)"; en: "Paragraphs whose numbers differ: %n (%d)", "Paragraphs whose footnote references differ: %n (%d)", "Paragraphs whose citations differ: %n (%d)", "Paragraphs missing a glossary term's translation: %n (%d)".

- [ ] **Step 1:** Write a failing test if the harness reaches `transItems`; else note `Ruling:` in the ledger.
- [ ] **Step 2:** Implement IPC, preload and the items.
- [ ] **Step 3: Run** `npm test` — Expected: all pass.
- [ ] **Step 4: Commit** `Work queue: number, footnote, citation and glossary checks of a translation`.

### Task 6: Glossary panel

**Files:**
- Create: `src/glossaryPanel.js` (IIFE global `GlossaryPanel`)
- Modify: `src/index.html` (a `#glossaryPanel` container under the book plan list, script tag after `translation.js`), `src/style.css`, `src/translation.js` (`apply`: show/hide the panel; after a glossary change `scheduleProgress()`), `src/lang/tr.json`, `src/lang/en.json`

**Interfaces:**
- Consumes: `mentegraf.glossaryGet/Set/Suggest`.
- Produces: `GlossaryPanel.show(on)`, `GlossaryPanel.render()`, `GlossaryPanel.openForm(prefill)` (prefill `{ original }`), `GlossaryPanel.suggest()`.
- The panel: header "Sözlük (n)" (collapsible, open state kept in `localStorage` with try/catch), `+` and "Önerileri getir…" buttons, rows `original → target` (empty target: faded "—"), click opens the form (Orijinal, Karşılık — hint "birden çok karşılık ; ile", Not, "Tam sözcük" box, Kaydet, Sil, Vazgeç). Each save/delete calls `glossarySet` with the whole list and re-renders from its result.
- Suggestions window: one row per item — check box (unchecked), editable Orijinal field, Karşılık field, source label ("haritadan" / "metinden"), context in small grey text; "Ekle" adds the checked rows.
- Hidden in ordinary projects; nothing is created there.

- [ ] **Step 1:** Implement; **Step 2:** `npm test` (nothing breaks); by hand: open the translation project copy, add/edit/delete a term, fetch suggestions. **Step 3: Commit** `Translation: glossary panel and suggestions`.

### Task 7: Look up in dictionaries; add to the glossary from the Original

**Files:**
- Create: `src/lookup.js` (UMD, pure)
- Modify: `src/main.js` (`attachContextMenu`, the spelling menu), `src/translation.js` (right click with no selection selects the word under the pointer in either pane, in a translation project only), `src/preload.js` (`onGlossaryAdd(cb)`), `src/glossaryPanel.js` (listens: opens the form prefilled)
- Test: `test/lookup.test.js` (new; add to `npm test` in `package.json`)

**Interfaces:**
- Produces: `Lookup.linksFor(word, lang, otherLang) -> [{ id: 'tureng'|'tdk'|'cambridge', label, url }]`: Tureng when `{lang, otherLang}` is a pair Tureng has (en with tr, de, es, fr); TDK when `lang === 'tr'`; Cambridge when `lang === 'en'`. URLs from one table at the top of the file, the word `encodeURIComponent`-ed; verify each URL by opening it (WebFetch) before committing.
- Menu: in a translation project, when the menu has a selection: submenu **Sözlükte bak** (`ctxLookup`) with the links; in the Original pane (not editable) also **Sözlüğe ekle** (`ctxGlossaryAdd`), which sends `glossary-add` with the selected text to the renderer. Pane language: not editable → `originalLang`, editable → `targetLang` (from the manifest). The spelling menu of a misspelled word gets the same submenu (the Translation's language).

- [ ] **Step 1: Write the failing test** `lookup: links by language pair, words encoded` (tr/en → Tureng + TDK for tr, Tureng + Cambridge for en; de/en → Tureng only for de; fr/de → none; `'tahmin hatası'` encoded).
- [ ] **Step 2: Run** `node test/lookup.test.js` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `lookup.js` and the menus.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `Translation: look up in dictionaries, add to the glossary from the Original`.

### Task 8: Try on the author's book

- [ ] Copy `project.mentegraf`, `graph`, `manuscript`, `original` of the translation project and the Original to a scratch folder on the device (never the real folders), add a few glossary terms, run `progress`, and read every check hit of the translated chapters. Any false alarm class found → a test in Task 2/3's style and a fix. Record the counts in the ledger.
- [ ] Update `claude/mentegraf-devir-notu-ceviri.md` (project doc).
