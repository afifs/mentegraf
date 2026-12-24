# Compiling and exporting ^dku6he

## Compiling the book ^51gxwj

The **Compile ▾** button in the book plan offers three formats: **Word (DOCX)**, **E-book (EPUB)** and a **single Markdown file**. Mentegraf joins the chapters included in the plan, in order: ^ydtr8s

- Part headings become first-level headings, chapters second-level and sections third-level; the headings inside the texts are shifted to match.
- Each chapter's footnotes are kept apart and do not get mixed up.
- Changes not yet saved go into the compiled book too.
- Chapters with no text appear with their headings only, and you are told about them. ^24gbus

The result is written to the `exports/` folder. For Word and EPUB, **Pandoc** (2.17 or newer) must be installed on your computer. ^ncor3s

## Style and template ^y0hyuj

Under Settings → Export you choose three things: ^v81qn7

- the **citation style** (APA, Chicago… or a style from Zotero),
- the **Word template** (a `reference.docx` that sets the formats of headings, body text and footnotes),
- the **document language** (Turkish or English; it also sets words such as 'Figure/Şekil' and 'References/Kaynakça'). ^vk1aas

These settings are saved in the project, so the same book comes out the same way on every computer. ^46iwn7

## Lists and indexes ^przxav

In a Word book, Word itself builds the lists and indexes with page numbers; Mentegraf only puts the necessary marks into the document. You choose them under Settings → Export → **Lists and indexes in a Word book**: ^fr1hm2

- **Lists of figures, pictures and tables:** they come right after the Contents.
- **Index of terms** and **Index of names** (people, institutions, events): they come at the end of the book, after the bibliography. The indexes are set in two columns with letter headings and sorted in the alphabetical order of the book's language. ^l5oo0u

If the book has no tables there is no list of tables, and an index with nothing in it is left out. When Word opens the file it asks whether to update the fields; answering **Yes** fills the lists and indexes with page numbers. If it does not ask, or the page layout changes later: Ctrl+A, then F9. ^8um3md

An **EPUB book** has no pages, so it has no lists of figures and tables; the marked indexes do come at the end of the book. Next to each term stand, as links, the names of the chapters it occurs in; if it occurs several times in the same chapter, the links go on as 2, 3… Tapping a link takes you to the place in the text. ^vs3cxm

## What goes into the indexes ^6o7a8y

A term or a name gets into an index in two ways. ^rnsycg

**From the map, automatically.** Concept, term and idea nodes go into the index of terms; person, institution, and event nodes go into the index of names. When compiling, Mentegraf finds where these names occur in the texts and marks the first occurrence in each paragraph. Your text files do not change; the marks are put only into the compiled Word and EPUB book. ^vun5wn

- A second name in brackets in the node's name is searched for too: the node 'Feedback (feedback loop)' goes into the index as 'Feedback' also where the text says 'feedback loop'.
- Inflected forms are found. In Turkish, for example, "geri beslemenin" and "karmaşıklığın" are found. For people's names, only a suffix after an apostrophe counts: "Peirce's" is found, "Peirceian" is not. Names shorter than four letters are found only when they stand on their own.
- People are entered in the index by surname: 'Peirce, Charles Sanders'. They are found even where the text gives only the surname.
- Headings, figure lines, code, citations, and web addresses are not scanned.
- If you do not want a node in an index, untick **Show in the index of terms** (or **Show in the index of names**) in the node panel. To turn off all automatic marking, untick **Add the map's nodes to the indexes automatically** in the settings. ^7mf225

**By hand.** Select the words and press **Ctrl+Shift+D** (index of terms) or **Ctrl+Shift+N** (index of names); the same commands are in the highlighter menu in the toolbar. The text becomes `[words]{.dizin}` or `[words]{.kisi}` and is shown with a dotted underline; with the cursor inside a mark, the same shortcut removes it. Marking by hand is for places where the name does not occur but the subject is discussed: ^kffua2

```
[negative loop]{.dizin ad="Feedback" alt="negative"}
[Hilbert's programme]{.kisi ad="Hilbert, David"}
```

`ad="…"` sets the entry in the index (if it is left out, the selected words become the entry; if the words start with the name of a node, that node's entry is used). `alt="…"` opens a subentry: 'negative' under 'Feedback' in the index. An entry marked by hand is not marked again automatically in the same paragraph. ^t4ok40

In EPUB the index marks are removed and only the words remain. In the single Markdown file the marks stay as written. ^ou048h

## Exporting the map ^ozvgzq

The export button in the left toolbar offers other formats for the map itself: ^adk0xz

- **JSON** — the whole project in a single file; it can be imported again.
- **HTML (publish)** — an interactive web page you can share.
- **Obsidian vault** — each node a Markdown file, connections as wiki links.
- **SVG** — a print-quality vector image.
- **CSV** — tables of nodes and connections.
- **Type report** — the descriptions, notes and connections of the node types you choose. ^j0nbj6

## Importing from Zotero ^ov04vx

The **Z** button brings books and articles from your Zotero library onto the map. Authors automatically become person nodes and are connected to the work; the panel of an imported node shows an 'Open in Zotero' button. ^sz72rz
