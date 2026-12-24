# The text pane ^83h2p9

**Every node on the map can have a text**: the full text of a chapter, notes about a person, the definition of a concept. The **Create text** button in the node panel opens a new Markdown file for the node; for nodes that already have a text the same button becomes **Open text**. The texts of chapter nodes are written to the `manuscript/` folder, all the others to `notes/`. ^fmwas3

![The text pane and its toolbar](../assets/metin-bolmesi.png){#fig:metin-bolmesi}

The text pane opens to the right of the map (@fig:metin-bolmesi). You can widen it by dragging its edge, or take it to full width with ⤢. The bottom bar shows the word count and a warning about unsaved changes. Texts are saved with the project with Ctrl+S. ^i9v202

## Text templates ^i2inb4

A new text starts with a ready-made structure that depends on the node's type. A chapter opens with its heading only. A source note for a book or document node comes with the headings Reference, Brief, Main ideas, Quotations and Where in the book?. A person note opens with Who and Contributions, a concept or term note with Definition, Source and Use in the book. The cursor waits where you start writing. The Notes field of a newly captured claim also starts with the lines 'Grounds, Counter-view, Check'. ^aal2au

You change the templates under **Settings → Text templates**: choose the type, edit the text and press Save. These placeholders can be used in a template: ^6zo4iu

| Placeholder | Replaced by |
|---|---|
| `{{name}}` | the node's name |
| `{{description}}` | the node's description |
| `{{date}}` | today's date |
| `{{cursor}}` | where the cursor will stand |

A template you change is written to the project folder, in the file `.mentegraf/templates/<type>.md`, and travels with the book. The **Back to Mentegraf's own** button removes that file. ^n11hil

## Markdown, but out of the way ^ippw5y

The text is stored as Markdown and shown as Markdown: marks such as `#`, `**` and `_` stay in place, but headings are shown large, emphasis bold or italic, and footnote and citation marks in colour. So you always see what the text really is, and exporting brings no surprises. There is no WYSIWYG editor; the toolbar and the shortcuts put the marks in for you: ^kcxn56

| Button | Shortcut | Does |
|---|---|---|
| **B** | Ctrl+B | bold |
| *I* | Ctrl+I | italic |
| H | | heading level |
| ❝ | | quotation |
| • / 1. | | bulleted or numbered list (on several selected lines at once) |
| link | Ctrl+K | link |
| ¹ | Ctrl+Shift+F | footnote |
| @ | Ctrl+Shift+C | citation (Zotero) |
| ¶ | Ctrl+Shift+P | passage id |
| image | Ctrl+Shift+G | figure or table |
| claim | Ctrl+Shift+K / U / T | claim, question, task |
| eye | Ctrl+E | preview |

Italics are written with `*`: `*kâr*ı`. Italics written with underscores (`_kâr_ı`) do not come out as italics when a suffix follows directly, and the underscores stay in the text. Where an apostrophe separates the suffix, as in `_Faust_’s`, both work. Ctrl+I also removes old `_..._` italics. ^9c4f04

## Spell checking ^o9dk4f

Mentegraf underlines spelling mistakes with a wavy red line: not only in what you type, but also in text that was already in the file. Audit happens only in the text pane (footnotes and figure captions included). Node names, file names, the metadata block at the top of a text, code blocks, web addresses, footnote, and citation marks, passage ids, `{…}` blocks, words containing digits and capitalized abbreviations (NATO, EU) are not checked. ^t3cslo

In Turkish, a word whose form with a circumflex is not in the dictionary counts as correct if its form without the circumflex is. Whether a circumflex is used where it belongs is not the spell checker's business. A suffix after an apostrophe ("Goethe’nin", "Ankara'da") is not checked separately. ^pkjdwi

- The **language** is the language of the book, not of the menus (Settings → Document language). A Turkish book is audited in Turkish and English together, so the English terms in it do not show as mistakes.
- **View → Spell checking** turns checking on and off. It is on by default; the choice is saved in the project.
- **Right-clicking** an underlined word brings up suggestions; choosing one corrects the word. The same menu has:
  - **Add to dictionary**: the word is right, the checker just does not know it. It is written to the project's dictionary: `.mentegraf/dictionary.txt`.
  - **Ignore in this project**: the word is right in this book but is not a general word (a name, a quotation). It is written to `.mentegraf/ignore.txt`.
  - **Cut / Copy / Paste**.
- Both files are plain text, one word per line; lines that start with `#` are comments. You can edit them by hand too. Because they sit in the project folder, they travel with the book and reach your other computers through sync tools such as Seafile. A project's words apply only while that project is open.
- Words cannot be added to the dictionary before the project has been saved for the first time, because the dictionary is kept in the project folder. ^63vmym

**Dictionaries:** Turkish and English Hunspell dictionaries come with Mentegraf. Checking works the same way on Windows, macOS and Linux; it needs no internet connection and no Windows language pack. The dictionary does not know every word (especially some inflected Turkish words); for a word you know to be right, adding it once with **Add to dictionary** is enough. ^811up4

## Preview ^r80viu

The eye button (Ctrl+E) shows the text typeset: footnotes at the foot of the page, figures with their numbered captions, references to figures as 'Figure 3'. The preview is read-only; press the button again to go back to writing. ^tjck1d

## Editing elsewhere ^uceu3k

If a text file is changed in Typora or Obsidian while it is open, Mentegraf notices: if the text is open in the text pane it loads the new version, and if you have unsaved changes it asks what to do. So you can use Mentegraf just to manage the map and go on writing in the editor you are used to. ^disari

## Exporting a single text to Word ^dex0nq

The **DOCX** button in the toolbar turns the open text into a Word document with Pandoc: footnotes become real Word footnotes, citations are formatted in the style you chose, and the bibliography comes at the end. To compile the whole book, see the chapter *Compiling*. ^zuy29z
