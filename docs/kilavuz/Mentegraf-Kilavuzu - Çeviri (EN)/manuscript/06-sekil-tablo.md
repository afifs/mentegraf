# Figures and tables ^gzg6oi

However an image or a table gets into a text, Mentegraf turns it into a **Figure**, **Picture** or **Table** node on the map. So which chapters use a figure, and which concepts it relates to, also become part of the map. ^iqv0lg

## Three ways to add one ^8qcge7

- **Pasting:** paste a screenshot or a copied image into the text (Ctrl+V).
- **Drag and drop:** drop an image or a CSV file onto the text.
- **The picker:** the image button in the toolbar (Ctrl+Shift+G) lists the existing figures and tables, and you can search it. Each row has two buttons: **Insert** puts the figure where the cursor is, **Cite** writes a reference to it. With the buttons at the bottom you can choose a new image or CSV file. ^cmp50z

Whichever way you use, the file is copied to the project's `assets/` folder, the node is connected to the text's node, and standard Markdown is written into the text: ^h85kr0

```
![The Libet experiment](../assets/sekil-1-libet-deneyi.png){#fig:libet}
```

If you create a node on the map yourself and set its type to Figure or Table, a button for choosing a file appears in the node panel; for nodes that already have a file, **Replace** renews the image. ^ya7vmo

## Figures and pictures ^x752l6

Drawings, charts and diagrams are **Figures**; photographs and printed plates are **Pictures**. The two are numbered separately: 'Figure 1, Figure 2…' and 'Picture 1, Picture 2…'. The **+ Picture (photo)…** button in the picker adds an image directly as a picture; pasted or dragged images come in as figures. To turn a figure into a picture later, just set its type to **Picture** in the node panel: you do not need to touch the text, and its number and references come out as a picture on export by themselves. ^h5peja

The id of an image added as a picture starts with `res:`, and you refer to it with `@res:…`. A figure whose type is changed later keeps its `fig:` id; `@fig:…` references still get the right number. ^nsarij

## Numbering and references ^mre37s

You do not number figures, pictures, and tables; on export Mentegraf numbers them in order throughout the book ('Figure 1', 'Figure 2'…). To refer to a figure in the text you write `@fig:libet` (`@res:…` for pictures, `@tbl:…` for tables); on export this becomes the right number, such as 'Figure 4'. The preview also shows the numbers and the images. ^s6l48n

On export, CSV files become real Word or EPUB tables, with the caption 'Table N.'. A reference that cannot be resolved shows as '??' and gives a warning. ^72n0kp

## Captions in Word ^jmh5m8

In the Word document the numbers are not plain text but Word's own **caption** fields (the same as those inserted with References → Insert Caption): 'Figure', 'Picture', and 'Table' are separate labels. References are Word **cross-references** too. So if you add or delete a figure while editing the document in Word, updating the fields (Ctrl+A, F9) corrects all the numbers and references. Word's **Insert Table of Figures** command works with these labels as well; the lists Mentegraf adds when compiling use it (see the chapter *Compiling*). ^8o0m65

In your Word template (Settings → Export → Word template) two styles set how these items look: ^fsamna

- **Caption**: the captions of figures, pictures and tables. It is Word's standard style; it comes out however you formatted it in the template. A table caption stands above the table, figure and picture captions below the image.
- **Captioned Figure**: the paragraph the image stands in (centring, spacing). Word has no standard name for this, so Pandoc's name is used; add a paragraph style with this name to your template. ^e4a1q3
