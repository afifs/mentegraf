# Translation ^85zvdj

Mentegraf also keeps the translation of a book as a separate project. A translation project has no map: the book plan is on the left, the **Original** in the middle and the **Translation** on the right. The Original is read-only; Mentegraf never changes it. The author goes on correcting the Original in their own project, and the translation takes in those changes later. ^v7dknu

## Opening a translation project ^jpmu7f

**File → New Translation Project…** sets up a translation project from one of two sources: ^jrpz6d

- **Mentegraf project:** the chapters of the book plan come in, together with their parts.
- **Markdown file:** for example a single `.md` converted from an e-book with Pandoc. The window asks for the level of the chapter headings; each chapter heading becomes a chapter, and the text before the first heading becomes a 'Front matter' chapter. ^li46jb

![The window that asks where the Original will come from](../assets/ceviri-yeni-proje.png){#fig:ceviri-yeni-proje}

You also choose the language of the translation. A translation project's document language is the language of the translation: spelling, punctuation checks and compiling work by that language. ^clkdiw

Mentegraf puts a copy of the Original into the project's `original/` folder and gives every paragraph an invisible id. The translation files start as an exact copy of the Original: you translate by writing over the Original paragraph. ^ffmhs6

## Two panes ^mf7r92

![The Original on the left, the Translation on the right; the first paragraph is translated, the others still hold the Original's text](../assets/ceviri-iki-bolme.png){#fig:ceviri-iki-bolme}

Clicking a chapter in the book plan opens its translation on the right and its Original on the left (@fig:ceviri-iki-bolme). The Original of the Translation paragraph the cursor is in is highlighted on the left and lined up with it; clicking a paragraph in the Original also shows its counterpart in the Translation. ^xy7zi5

- **Enter** splits a paragraph in two; both pieces stay tied to the same Original paragraph.
- **Backspace** at the start of a paragraph, or **Delete** at its end, joins it with its neighbour.
- Paragraph ids are invisible and cannot be deleted; they do not appear in the compiled output either. ^yhkhz0

## The status of paragraphs ^3kh6cj

Every Original paragraph has one of these statuses: ^3hkw0e

- **Untranslated:** the text in the Translation is the same as the Original. There is a grey line on its left. The spelling and work queue checks skip these paragraphs.
- **Translated:** the text has changed.
- **As is:** deliberately left the same (a proper name, a formula, a quotation kept in its own language). The **≡** in the toolbar marks the paragraph the cursor is in this way; it gets a green line on its left and counts as translated.
- **Omitted:** deliberately left out of the translation. **⊘** takes the paragraph out of the translation; it shows faded and struck through in the Original. **↶** brings back the paragraph you clicked in the Original.
- **Missing:** not in the translation, but not marked as omitted either (deleted by mistake, for example). ^q0qgop

![An omitted paragraph is faded and struck through in the Original and absent from the Translation](../assets/ceviri-durumlar.png){#fig:ceviri-durumlar}

In the book plan each chapter shows the percentage of its paragraphs that are translated, and the summary shows the total for the book. The work queue has 'untranslated' and 'missing' items for each chapter; clicking a missing item shows the paragraph in the Original. ^1uiqkp

## When the Original changes ^x2pgnx

As the author corrects the Original, the translation falls behind. **File → Re-import the Original…** reads the new version of the Original, compares it paragraph by paragraph with the old copy and reports the result in a summary. A backup is taken first; the command does not run while there are unsaved changes. ^bpvp2h

![An untranslated paragraph whose Original changed: the new text has come in with a blue mark](../assets/ceviri-orijinal-degisti.png){#fig:ceviri-orijinal-degisti}

- If the Original of an **untranslated** paragraph has changed, the new text comes in with a **blue mark**: `new text`. You accept a blue mark with the same tools as a yellow one; the paragraph still counts as untranslated.
- If the Original of a **translated** or 'as is' paragraph has changed, the translation is not touched. The paragraph becomes **Original changed**: an orange line in both panes, and the old Original text when you hover over it. Once you have updated the translation, **⟳ Updated** in the toolbar removes the mark.
- A paragraph **added** to the Original is inserted in the right place in the translation with a blue mark.
- The translation of a paragraph **deleted** from the Original is not deleted; it is marked as deleted in the Original. If you want to remove it, take it out of the translation with ⊘.
- A chapter removed from the Original stays in the translation's plan but is excluded from the book; if it comes back, it returns as the same chapter. A new chapter is added at the end of the plan. ^3nd5c3

## Language and English style ^swy6qj

**Settings → Document language** sets the project's language; the checks work by that language's rules. For English you choose a style: ^s42bvm

- **Oxford (New Hart's Rules):** single quotation marks (double inside), -ize spelling (organize, but analyse), spaced en dash ( – ), no full stop in titles (Dr).
- **MHRA** and **My own rules:** quotation marks, spelling, the dash for asides, the serial comma and the full stop in titles can each be chosen one by one. ^r78st8

English spelling is checked with a British English dictionary; -ize forms are recognized too. ^4ovf3u

## The glossary ^8rtw3k

![The Glossary section under the book plan](../assets/ceviri-sozluk.png){#fig:ceviri-sozluk}

The **Glossary** section under the book plan keeps the book's terms and their translations (@fig:ceviri-sozluk). **+** adds a new term; clicking a row opens the editing form: ^id4ofp

- **Original:** the term, for example `tahmin hatası`.
- **Translation:** the wording to use in the translation. Several translations are separated with `;`: `prediction error; predictive error`.
- **Note**, and the **Whole word** box. If Whole word is ticked, the term is not searched for in its inflected forms. ^ranm2o

Selecting a word in the Original pane and choosing **Add to the glossary…** from the right-click menu opens the form with that term. ^uoucmh

**Get suggestions…** gives a list of suggestions to start the glossary with: the concept and term nodes on the Original project's map, and translations given in the text as '(İng. …)'. You tick the ones you want to add; the Turkish term can be corrected there if need be (@fig:ceviri-sozluk-oneriler). ^6hmc1f

![Glossary suggestions: those coming from the "(İng. …)" translations in the text, with the place they occur under each](../assets/ceviri-sozluk-oneriler.png){#fig:ceviri-sozluk-oneriler}

Terms are found in their inflected forms: in Turkish only inflectional suffixes count (*tahmin hatası* → *tahmin hatasının*, *kitap* → *kitabı*), derivational ones do not (*değer* → *değerlendirme* is not found). In English regular forms are recognized (*theory* → *theories*); irregular forms are written into the translation field separately. ^4kwxct

While a translation project with a Turkish Original is open, Mentegraf downloads the TDK's headword list once in the background. For the suggestions, the list finds the base form of the Turkish term (*kazlarda damgalanmayı* → *damgalanma*) and recognizes vowel dropping (*zihin* → *zihni*, *akıl* → *aklı*). Without an internet connection everything works without the list. ^gyzxtu

## Translation checks ^51bb5d

The **Audit** section of the work queue compares translated paragraphs with their Originals: ^m1w8n4

- **Numbers:** a number in the Original is missing from the translation, or the translation has an extra number. Each language's format is recognized: Turkish *1.000,5* and English *1,000.5* are the same number, and so are *19.* and *19th*, *1990'lar* and *1990s*.
- **Footnote references** and **citations** (including cross-references such as `[@key]` and `@fig:`): those that are missing or extra.
- **Glossary terms:** a term from the glossary occurs in the Original but its translation is not in the Translation. ^twmdb2

Untranslated, as is, omitted and 'Original changed' paragraphs are left out of these checks. ^f3rxnh

![Translation checks in the work queue: untranslated paragraphs, a number that does not match, a different footnote reference](../assets/ceviri-is-listesi.png){#fig:ceviri-is-listesi}

## Looking words up ^4ptzv8

Right-clicking a word in the Original or the Translation opens the **Look up in** menu. The default dictionaries are Tureng, TDK, and Oxford Learner's Dictionaries. TDK's definitions appear in a small window inside Mentegraf; the others open in the browser. ^ad9a07

![The right-click menu: Look up in, How did I translate it before?, Add to the glossary…](../assets/ceviri-sozlukte-bakma.png){#fig:ceviri-sozlukte-bakma}

**Edit dictionaries…** at the bottom of the menu changes the list: each dictionary can be turned on and off, its language and address can be changed, and new ones can be added. In the address, `{q}` stands for the word, for example `https://www.collinsdictionary.com/dictionary/english/{q}`. The list applies to all translation projects on this computer. If a site slows you down with an 'are you human?' check (Cambridge, for example), you can turn it off here. ^436po2

## How did I translate it before? ^48w7he

When you come to a term, to see how you translated it elsewhere in the book, use: ^3p85ru

- **Ctrl+Shift+H** in the translation project,
- right-click on a selected word → **How did I translate it before?**,
- or the **🔍** beside a term in the glossary. ^x5ap45

The search opens in place of the Original pane. Each result shows the Original paragraph (with the words found highlighted) and its translation under it; if the word is in the glossary, its translation is written at the top and highlighted in the translations (@fig:ceviri-nasil-cevirmistim). ^683rvt

![A search for "lohusa": the results in place of the Original pane](../assets/ceviri-nasil-cevirmistim.png){#fig:ceviri-nasil-cevirmistim}

- **In the Original / In the Translation:** which side to search.
- **Also inside words:** a plain search instead of the suffix rules (*değer* → *değerlendirme* is found too).
- **Translated only:** hides untranslated paragraphs and shows how many there are. ^3x8kqv

Clicking a result opens that paragraph in the Translation pane; the search stays open. **✕** closes the search and brings the Original back at that paragraph. ^mjmun1

## Compiling ^1f6l3h

A translation project is compiled like a normal project (Word, EPUB, single Markdown file). Paragraph ids do not go into the output. Text with a blue mark (not yet accepted) comes out in Word as plain text; it is a good idea to look at the untranslated items in the work queue before compiling. ^dzt33u
