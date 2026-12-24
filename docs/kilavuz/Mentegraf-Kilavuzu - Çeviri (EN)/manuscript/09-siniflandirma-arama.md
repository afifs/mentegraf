# Classification and search ^8ipwm3

## Categories ^633zof

A node's type says *what* something is (a person, a concept, a book). A **category** says *where it stands* in your own subject tree: for example 'Cybernetics › Feedback'. A node can be in several categories, and a node's text carries its node's categories. ^4hr9u5

![The Classification pane: the category tree, tags and filtered nodes](../assets/siniflandirma.png){#fig:siniflandirma}

The **Classification** button in the left toolbar opens the pane (@fig:siniflandirma). The tree can be as deep as you like; the first two levels come open, and deeper branches open with ▸. ^x4me89

- **+ Category** adds a category at the top level; the **+** on a row adds a subcategory.
- Double-clicking renames; dragging and dropping moves.
- The counts include subcategories.
- When you delete a category that is in use, Mentegraf asks first; its subcategories move up one level. ^r65t0m

To give a node a category, type part of the name into the **Categories** field in the node panel and pick the suggestion. If no category matches, Enter creates a new one. ^ul6r41

## Tags ^5ly9ql

Tags are flat, temporary marks, such as `to-verify` or `chapter3-draft`. You type them in the node panel, separated by commas, and the Classification pane lists them with their counts. ^ictv93

## The filter (lens) ^krzq2h

Clicking a category or a tag turns on the **filter**, and it takes effect everywhere: ^zvxqcn

- On the map, everything that does not match fades.
- In the book plan, the chapters left outside are dimmed.
- The matching nodes are listed at the bottom of the pane; ✎ marks those that have a text.
- In the open text, the lines where the names of matching nodes occur, and the paragraphs of claims in this category, are highlighted. ^vnkoik

Clicking the same category again, or **Clear filter**, turns the filter off. ^helk3m

## Searching the texts ^9cb6hk

![Searching the texts](../assets/arama.png){#fig:arama}

**Ctrl+Shift+H**, or the box at the top of the pane, searches all the texts in the project (@fig:arama): the `manuscript/` and `notes/` folders, unsaved changes included. ^9am560

- By default the search is forgiving: case and accents do not matter. 'cafe' finds 'Café', and in a Turkish book 'dusunme' finds 'Düşünme'; ı/i/I/İ count as the same letter.
- The **Match letters exactly** box turns this off: case, accents, and Turkish letters are told apart. 'café' finds only 'café', 'cafe' only 'cafe'.
- The **Whole word** box leaves out matches that are part of a longer word: 'art' no longer finds 'article'. Turkish letters count as word letters; an apostrophe or a hyphen ends a word, so 'Ankara' finds 'Ankara's'. The two boxes work together or separately.
- What you type is searched for exactly as it is: a space you put at the start or the end is part of the search ('art ' finds only 'art' followed by a space).
- The boxes open with the project's defaults and change only that search. If your choice differs from the default, a **Make default** link appears beside them; clicking it writes the choice into the project (`project.mentegraf` → `settings.search`), and it becomes permanent when the project is saved.
- Footnotes and figure captions are searched too; a **footnote** or **caption** label on the result line says where the match was found. An image's file name and its `#fig:` id are not searched. ^2ouocy

**Replacing.** When you type in the **Replace with…** box under the search box, each match shows the change to be made (~~cafe~~ **café**) and gets two buttons: **Replace** and **Skip**. There is no replace-all; every match is dealt with one by one: ^5r5aks

- **Next** (or Enter in the box) opens the first match not yet dealt with in its text and selects the word; you read the sentence before you decide.
- **Replace** changes the word in the text pane and opens the next one. The change goes through the editor: **Ctrl+Z** undoes it, and it is saved with the usual save. If the text has changed at that spot in the meantime, nothing is replaced; the search is refreshed.
- **Skip** leaves the match as it is; clicking 'skipped' brings it back. Matches already written the way you want are shown faded as 'already so'.
- With **Match letters exactly** off, the new word takes the case of what was found: 'Cafe' → 'Café', 'CAFE' → 'CAFÉ' (with Turkish rules for ı and İ). With it on, the word goes in as you typed it.
- Texts not attached to a node cannot be opened, so they stay faded in the list and cannot be changed.
- Results are grouped text by text; clicking a line opens the text and selects the word found.
- While a filter is on, the search covers only the texts in the filter; the 'Only texts in the filter' box turns this on and off.
- With a node selected, the **Link** button in the results connects that text's node to the selected node: you build the map while you search.
- If words are selected in the editor, Ctrl+Shift+H searches for them. ^nn2djj
