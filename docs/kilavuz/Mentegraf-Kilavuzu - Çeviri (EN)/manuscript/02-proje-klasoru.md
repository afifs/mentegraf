# The project folder and saving ^t1oomi

## New project, opening, saving ^4rf2ne

**File → New Project** first asks what you are writing: an empty map, a research book, a research paper, a blog series, a novel, a crime novel or a short story. Every template other than the empty map brings a book plan (parts and chapters), a few starting nodes linked to the chapters, a category tree and, where needed, text templates of its own. In a research book, the book's question and main thesis come linked to the Introduction. A novel has characters, settings, themes, and the turning points of the plot. A crime novel brings 'Who did it?' as a question, with clues and red herrings as claims. You can change all of this later. Esc starts with an empty map. ^ix2hys

The first time you save a new project with **Save** (Ctrl+S), Mentegraf asks for a folder name and writes the project into that folder. Later saves go to the same folder, and only the files that have changed are written again. ^z2b96z

With **File → Open** you choose the `project.mentegraf` file in a project folder. Older single-file projects (`.mentegraf` and `.json`) open too: Mentegraf converts them to the folder format and makes a copy, leaving the original file untouched. ^1azi4i

## Inside the folder ^69t6a2

```
MyBook/
  project.mentegraf      settings, node and, connection types, export settings
  graph/nodes/           one .json file for each node
  graph/edges.json       connections
  graph/layout.json      where the nodes sit on the map
  graph/manuscript.json  book plan
  graph/categories.json  category tree
  manuscript/            chapter texts (Markdown)
  notes/                 texts of the other nodes
  assets/                figures and CSV tables
  exports/               compiled books
  .mentegraf/backups/    automatic backups
```

This layout is simple on purpose: everything is plain text and every file is small. A sync tool (Seafile, for example) carries only the files that have changed between two computers; if two separate changes clash, Mentegraf reports the conflict copy when the project is opened. ^guvzfm

## Safety net ^hb80ts

Mentegraf keeps three layers of protection against losing work: ^3yc1yl

- **Safe writing.** Every file is first written to a temporary file and then put in place of the old one, so even a power cut in the middle of writing leaves no half-written file.
- **Backups.** Every save puts a backup of the map in the `.mentegraf/backups` folder, and the old version of a text is kept before it is overwritten. The three newest backups are always kept; older ones are thinned out to one every ten minutes (at most 20 for the map and 10 for each text). So even with auto-save running every minute, you can go back several hours.
- **Recovery.** Unsaved changes are written to a separate recovery file every 30 seconds. If the program closes unexpectedly, it offers to restore them the next time it starts. ^a7sux4

While **Auto-save** is on (File → Auto-save, on by default), changes are saved by themselves every minute and whenever you leave the window; while you are typing, Mentegraf waits a few seconds. A new project that has no folder yet is not saved automatically: you need to Save it once first. At the moment of saving, the small dot at the top right lights up briefly. ^zh2qpv

If you try to close the program with unsaved changes, Mentegraf asks first; the word 'unsaved' in the bottom bar of the text pane shows the same thing. ^6cpa0c

## Settings ^7fqx4h

The ⚙ button opens the settings. Here you edit the node types (colour, name, icon), the connection types and the export settings (citation style, Word template, document language). These settings are saved with the project, so each book carries its own types and style. ^wkznxr

## Updates ^uumgqa

Mentegraf checks for a new version when it starts and once a day while it stays open. To do so it only asks GitHub for the latest release; nothing about you or your project is sent. If there is a new version, a small notice appears at the bottom right with the version number, the headings of its release notes and three buttons. **Download** opens the release page in your browser, **Later** reminds you again at the next audit, and **Skip this version** stops asking about that version. ^6bbk01

**Help → Check for updates** checks whenever you like and always tells you the result. If you untick **Help → Check for updates automatically**, Mentegraf does not check by itself. Without an internet connection the automatic check is quietly skipped. ^q041gb

Mentegraf is open source and is distributed under the GNU GPL 3 (or any later version). ^2c0qb4

## The guide and feedback ^yqv8yt

**Help → User guide** (F1) opens this guide in your browser; the guide on the web is updated whenever the guide changes. Every page ends with a **Feedback on this page** button. **Help → Send feedback** opens a message in your e-mail program with the subject and the Mentegraf version already filled in: you write what you were doing, what you expected and what happened. Nothing is sent until you send it. ^fmwjbo
