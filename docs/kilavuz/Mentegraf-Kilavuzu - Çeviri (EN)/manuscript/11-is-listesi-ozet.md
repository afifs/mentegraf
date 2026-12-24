# The work queue and the chapter brief ^lmb9ax

## The work queue ^v1cuf3

![The work queue](../assets/is-listesi.png){#fig:is-listesi}

The **Work queue** button in the left toolbar gathers everything left to do in the book in one place (@fig:is-listesi): ^und7h1

- open questions,
- unfinished tasks,
- claims not yet decided (Draft) or Contested,
- claims and questions whose passage has disappeared from the text (at the top, marked 'passage gone'). ^ng0um8

Claims that are Supported or Thesis, and questions that are Answered or Beyond the book, are not listed: they are not work to do. ^dop3d2

Items are grouped chapter by chapter, in the order of the book plan. The buttons at the top narrow the list to questions, tasks or claims only; **Done** shows completed items too. Clicking an item opens its paragraph; ticking a task's box completes it. If a category filter is on, the list shows only the items in that category. ^hguofv

The work queue also shows whether the map has come loose from the text: if you delete a paragraph and write it again, the claim tied to it appears here as 'passage gone'. You need do nothing extra to keep the map in good order; the list tells you where it has come loose. ^kopma

### Suspicious words ^fe2itd

Some mistakes slip past the spell checker because both spellings are real words: 'affect' and 'effect', 'principal', and 'principle'. These words are listed in the **Whole book** group of the work queue with the mark **suspicious**: how many times each spelling occurs, with a short note, for example 'affect 3 times · effect 5 times — affect: verb (to influence); effect: noun (a result)'. Each click opens the next place where the word occurs; if they are all right, take it off the list with ✓. A group is listed even if only one of its spellings occurs: perhaps the other one was meant. ^j617nz

The list is in the project folder: `.mentegraf/suspicious.txt`. It is created at the first audit with a starting list for the book's language; an English book starts with pairs such as affect/effect, principal/principle, complement/compliment, discreet/discrete and lose/loose, a Turkish one with pairs such as kar/kâr and hala/hâlâ. It is plain text and you edit it by hand, one group per line: ^3qq7qn

```
complement* | compliment* — complement: completes; compliment: praise
```

`|` separates the spellings that get confused; what follows `—` is the note. A spelling ending in `*` also finds forms with endings ('complement*': complements, complementary). Case does not matter, accents do. Lines starting with `#` are comments. The list travels with the book and is synced with it. ^jn0bxd

## The chapter brief ^eo6218

![The chapter brief](../assets/ozet.png){#fig:ozet}

The panel of every node that has a text, and every chapter heading in the work queue, has a **Brief** button. The brief (@fig:ozet) gathers on one page everything the map knows about that chapter: ^om0vb6

- its status, categories and description,
- the claims, by status; under each, the items that support it (✓), contradict it (✕) and that it rests on (❝),
- the questions and their answers,
- the tasks,
- the people, concepts and other nodes the chapter is connected to, by type. ^xwahtq

**Copy as Markdown** puts the brief on the clipboard, ready to paste into an editor, an email or a notes file. Looking at a chapter's brief before you sit down to write is the quickest way to remember what you argue in that chapter and what is still missing. ^5pm66j
