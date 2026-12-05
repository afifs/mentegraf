# Çeviri modülü 4b: çift dilli arama: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Search a word in the Original (or the Translation) of a translation project and see, in place of the Original pane, every matching Original paragraph with its translation.

**Architecture:** A pure function in `translationCore.js` finds a chapter's matching groups (4a's `termText`/`termMatcher`/`termIn` and group logic); `translationStore.translationSearch` runs it over every chapter (with unsaved texts and marks) and returns plain results through IPC `translation-search`. A new renderer file `concordance.js` draws the results over the Original pane and opens hits.

**Tech Stack:** Electron, CommonJS/UMD, CodeMirror 6 (renderer), Node `assert` tests.

**Spec:** `docs/superpowers/specs/2026-12-05-ceviri-modulu-4b-design.md`

## Global Constraints

- Nothing changes in projects whose manifest is not `"kind": "translation"`; the ordinary "Search in texts" stays as it is there.
- Never write to the Original, `original/` or the translation texts.
- UI words "Orijinal" / "Çeviri" (tr), "Original" / "Translation" (en); light backgrounds; all text into innerHTML escaped.
- Matching: 4a's term matching by the language module (`Languages.termRules`) by default; "Sözcük içinde de ara" = folded substring. At least 2 characters; 250 ms debounce; at most 300 results.
- What is not searched: ids, mark wrappers (`{.orig}`, `{.mark}`), footnote labels, citation keys, addresses (4a's `checkable` + the glossary check's stripping).
- CRLF: bring each device file to HEAD's line endings before committing (`$HOME/eolhead.sh`).

## Review Focus

1. A paragraph split in two in the Translation shows both parts under its one Original paragraph; a merged block shows under each of its Original paragraphs' groups once (reported under the first root, as in 4a).
2. Unsaved text in the Translation editor is what is searched and shown.
3. "Only translated" hides untranslated, omitted and missing paragraphs and counts them; as-is and stale paragraphs show, with their label.
4. A query that folds equal to a glossary term shows the term's targets and highlights them in the translations.
5. Typing fast does not pile up searches (only the last answer is drawn); 700 paragraphs search well under 200 ms.

---

### Task 1: Find matching groups in a chapter

**Files:** Modify `src/translationCore.js`; Test `test/translationCore.test.js`

**Interfaces:**
- Produces `concordance(trans, orig, marks, opts) -> [{ id, state, orig: string, trans: string[], hits: [[from, to]], from, to }]`
  - `opts = { query, side: 'orig'|'trans', substring: bool, origRules, transRules }`.
  - One item per group (4a grouping: an Original paragraph with every Translation block of its root; a merged block with all its roots, under the first). Groups in Original order.
  - `state`: `'done' | 'same' | 'stale' | 'untranslated' | 'omitted' | 'missing'` (as `progress` decides).
  - `orig`: the group's Original text (bodies, ids out, joined with a blank line); `trans`: the bodies of its Translation blocks (ids out; `[]` when omitted or missing).
  - `hits`: ranges in the searched side's text (`orig`, or `trans.join('\n\n')`) where the query is found — term matching (`termMatcher`/`termIn` on folded words; ranges from the word places) or folded substring.
  - `from, to`: the group's first to last Translation block (for opening), or `null` when it has none.
  - Only groups with at least one hit.

- [ ] **Step 1: Write the failing tests** `concordance: term matching on the Original side; groups; states` (Turkish rules: "ehven" finds "ehvenini", not "ehvenlik"? — use "değer" vs "değerlendirme" and "değerleri"; a split translation gives one item with two `trans` strings; an untranslated, an omitted and an as-is paragraph come back with their states; `hits` slice to the found words) and `concordance: substring; the Translation side; ids and marks not searched` (substring "değer" finds "değerlendirme"; side 'trans' with English rules finds "errors" for "error"; a query "aaaa01" (an id) or "orig" finds nothing).
- [ ] **Step 2: Run** `node test/translationCore.test.js` — Expected: FAIL (`T.concordance is not a function`).
- [ ] **Step 3: Implement** `concordance` (reuse `checks`' grouping; read each group's text once).
- [ ] **Step 4: Run** — Expected: all pass.
- [ ] **Step 5: Commit** `Translation core: concordance (groups matching a query)`.

### Task 2: Search every chapter; IPC

**Files:** Modify `src/translationStore.js`, `src/main.js`, `src/preload.js`; Test `test/translationStore.test.js`

**Interfaces:**
- Consumes `T.concordance`.
- Produces `translationSearch(dir, query, opts) -> { results: [{ path, title, id, state, orig, trans, hits, line }], total, hidden, truncated, glossary: [{ original, target }] }`
  - `opts = { side, substring, onlyTranslated (default true), overrides, marks }`.
  - Chapters in `original/original.json` order (not `gone`), title from there. `line`: the 1-based line of the group's first Translation block (for opening), `null` when none.
  - `onlyTranslated`: drops `untranslated`, `omitted`, `missing` items and counts them in `hidden`.
  - At most 300 results (`truncated`); `total` counts all shown-kind matches.
  - `glossary`: glossary terms whose folded `original` (side orig) or one of whose targets (side trans) equals the folded query.
- IPC `translation-search` (`{ error: 'not-translation' }` outside translation projects); preload `translationSearch(query, opts)`.

- [ ] **Step 1: Write the failing test** `translationSearch: chapters in order, unsaved text, hidden untranslated, the glossary line` (project from `original()`; translate one paragraph containing a term, leave one untranslated; search with an override text; expect order, `hidden: 1`, `glossary` entry, `line`).
- [ ] **Step 2: Run** `node test/translationStore.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `Translation store: search in both languages; IPC`.

### Task 3: The search view over the Original pane

**Files:** Create `src/concordance.js` (IIFE `Concordance`); Modify `src/index.html` (script tag after `dictionaryPanel.js`), `src/style.css`, `src/lang/tr.json`, `src/lang/en.json`, `src/app.js` (menu action `text-search`: `Concordance.open()` when `Translation.active()`), `src/translation.js` (expose what is needed: `Translation.open(path, line, root)` opening the chapter's node, revealing the line, showing the Original at the root), `src/glossaryPanel.js` (a 🔍 button per row → `Concordance.open(term.original, 'orig')`), `src/main.js` + `src/preload.js` (right-click item "Daha önce nasıl çevirmiştim?" → `wc.send('concordance-open', { word, side })`; `onConcordanceOpen`)

**Interfaces:**
- Consumes `mentegraf.translationSearch`, `Writer` (the Original pane element: `.wpane-ro`), `Translation`.
- Produces `Concordance.open(query?, side?)`, `Concordance.close()`.
- The view is an absolutely placed element over the read-only pane's element; created on open, removed on close. Query box, side select (Orijinal'de / Çeviri'de), "Sözcük içinde de ara", "Yalnız çevrilmiş" (checked), ✕; glossary line; count line ("N paragraf · M çevrilmemiş gizli", "ilk 300 sonuç"); results by chapter. Each result: Original excerpt (hits highlighted when side orig; up to ~240 characters around the first hit) and `→` translation text (side trans: highlighted; side orig: glossary targets highlighted; ~240 characters); state label for as-is, stale, untranslated, omitted.
- Searching: 250 ms after typing, a sequence number so only the last answer is drawn; texts open in the editor sent as `overrides`.
- Click a result: `Translation.open(path, line, id)`; the view stays. ✕ or Escape: close; the Original pane shows the last opened root.
- Strings (tr / en): `ccTitle` "Daha önce nasıl çevirmiştim?" / "How did I translate it before?", `ccInOrig` "Orijinal'de" / "In the Original", `ccInTrans` "Çeviri'de" / "In the Translation", `ccSubstring` "Sözcük içinde de ara" / "Also inside words", `ccOnlyDone` "Yalnız çevrilmiş" / "Translated only", `ccCount` "%n paragraf" / "%n paragraphs", `ccHidden` "%n çevrilmemiş gizli" / "%n untranslated hidden", `ccTruncated` "ilk 300 sonuç" / "first 300 results", `ccNone` "Bulunamadı." / "Not found.", `ccGlossary` "Sözlükte:" / "In the glossary:", `ccSame` "olduğu gibi" / "as is", `ccStale` "Orijinal değişti" / "Original changed", `ccUntranslated` "çevrilmemiş" / "untranslated", `ccOmitted` "atlandı" / "omitted", `ctxConcordance` "Daha önce nasıl çevirmiştim?" / "How did I translate it before?", `glSearch` "Kitapta ara" / "Search the book".

- [ ] **Step 1:** Implement; **Step 2:** `npm test` (stub `document.addEventListener` already there; add stubs if needed); **Step 3:** commit `Translation: the concordance view over the Original pane`.

### Task 4: Try on the author's book

- [ ] Copy the translation project's `project.mentegraf`, `graph`, `manuscript`, `original` to a scratch folder on the device; run `translationSearch` for a few terms (sıçrama, abdüksiyon, tahmin hatası) on both sides; time 10 searches; record in the ledger.
