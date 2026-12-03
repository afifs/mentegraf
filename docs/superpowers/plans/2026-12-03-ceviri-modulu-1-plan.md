# Çeviri modülü, 1. bölüm: proje türü, içe aktarma, yan yana çalışma: uygulama planı

> **Ajanlar için:** Bu plan superpowers:executing-plans ile görev görev uygulanır. Adımlar `- [ ]` ile izlenir.

**Amaç:** Bir Mentegraf projesinden ya da Markdown dosyasından çeviri projesi kurmak ve çeviriyi orijinalle yan yana, paragraf eşlemeli olarak yapabilmek (tasarım §8, adım 1 ile 3 arası).

**Mimari:** Çeviriye özgü saf mantık `src/translationCore.js`'te (UMD: hem ana süreç hem arayüz), dosya işleri `src/translationStore.js`'te (ana süreç), arayüz `src/translation.js`'te. Çekirdeğe yalnızca şu noktalardan dokunulur: `projectStore.js` (manifest alanları, `original/` okuma), `main.js` (menü ve IPC), `preload.js`, `app.js` (proje yükleme/kaydetme), `writer.js` (salt okunur bölme, dış eklenti, açılış kancası), `compiler.js` ve `exporter.js` (kimlik silme), `style.css`, `lang`.

**Teknoloji:** Electron, CodeMirror 6 (`window.CM`), Node `assert` ile yazılmış testler (`npm test`).

**Tasarım:** `docs/superpowers/specs/2026-12-01-ceviri-modulu-design.md`

## Genel kısıtlar

- Modül orijinal projeye ya da orijinal dosyaya **hiçbir zaman** yazmaz.
- `kind` alanı olmayan projelerde arayüz ve davranış bugünküyle birebir aynı kalır.
- Kimlik biçimi: blok sonunda ` ^kök` ya da ` ^kök-n`; kök `[a-z0-9]{4,12}`, `n` ≥ 2. Bir blok birden çok kimlik taşıyabilir: `… ^abc123 ^def456`.
- Arayüzde iki taraf **Orijinal** ve **Çeviri** diye anılır; dil adları yalnızca proje ayarında.
- Türkçe arayüz metinlerinde TDK noktalaması: cümle içinde uzun tire yok.
- Değiştirilen her dosyada HEAD'deki satır sonu biçimi korunur; kayda yalnızca değişen dosyalar girer.
- Her görev ayrı kayıt, dal: `ceviri`.

## İnceleme odağı

1. **Orijinalde kimliği olmayan, dipnot tanımı, liste ya da kod bloğu içeren bölümler:** her blok tam bir kimlik almalı, liste maddeleri tek blok kalmalı, kod bloğunun içine kimlik yazılmamalı. (Görev 1'deki testler)
2. **Orijinal projede `include: false` bölümler ve kısımlar:** içe alınmaz; kısım yapısı korunur. (Görev 3)
3. **Kimlikler çıktıya sızmamalı:** `^abc-2` ve çoklu kimlikler DOCX/EPUB/MD çıktısında görünmemeli. (Görev 1, derleyici testi)
4. **Çeviri projesi kaydedilip yeniden açılınca `kind` kaybolmamalı.** (Görev 2)
5. **Enter ve Backspace ile bölme/birleştirme kimlikleri bozmamalı;** imleç kimliğin içine giremez. (Görev 6, saf işlev testleri)

---

### Görev 1: `translationCore.js` (bloklar ve kimlikler) ve çıktıda kimlik silme

**Dosyalar:**
- Oluştur: `src/translationCore.js`, `test/translationCore.test.js`
- Değiştir: `src/compiler.js` (`PASSAGE_ID_LINE_END`), `src/exporter.js` (Lua süzgeci), `test/compiler.test.js`, `package.json` (`test` betiğine yeni test)

**Arayüz (üretir):** `window.TranslationCore` / `require('./translationCore')`
- `ID_RE_SRC` (string): tek kimlik deseni `\^[a-z0-9]{4,12}(?:-\d+)?`
- `blocks(text) -> [{ from, to, text, ids: string[] }]`: boş satırla ayrılan bloklar; üst veri bloğu (`---`) ve çit içindeki kod bloğu (```` ``` ````) tek blok; liste ardışık maddeleriyle tek blok; `ids` blok sonundaki kimlikler (`^` olmadan).
- `rootOf(id) -> string`: `'abc123-2' -> 'abc123'`
- `ensureIds(text, newId: () => string) -> { text, ids: string[] }`: kimliği olmayan her bloğun sonuna ` ^yeni` ekler (üst veri bloğu hariç), var olanları korur; aynı kimlik iki kez varsa ikincisini yeniler.
- `stripIds(text) -> string`
- `splitChapters(md, level) -> { pre: string, chapters: [{ title, body, part: string|null }] }`: `level` düzeyindeki başlık bölüm açar; `level-1` düzeyi varsa kısım adı olur.
- `topHeadingLevel(md) -> number` (yoksa 1)
- `splitBlock(text, offset, taken: Set) -> { first, second }` ve `mergeBlocks(a, b) -> string`: Görev 6'da.

- [ ] **Adım 1: Başarısız testleri yaz** (`test/translationCore.test.js`, `compiler.test.js` biçiminde):
  - `blocks('A ^abc123\n\nB')` → 2 blok, `ids` `['abc123']` ve `[]`.
  - `blocks('- a\n- b\n\nC')` → 2 blok; `blocks('```\nx\n\ny\n```')` → 1 blok.
  - `blocks('Metin ^abc123 ^def456-2')[0].ids` → `['abc123','def456-2']`.
  - `ensureIds('---\ntitle: x\n---\n\n# Baş\n\nP1\n\nP2 ^keep01', gen)` → üst veri kimliksiz; `# Baş ^…`, `P1 ^…`, `P2 ^keep01`; dönen `ids` 3 öğe.
  - `ensureIds('A ^dup001\n\nB ^dup001', gen)` → ikinci blok yeni kimlik alır.
  - `rootOf('abc123-2') === 'abc123'`; `stripIds('A ^abc123-2 ^def456\n\nB')` → `'A\n\nB'`.
  - `splitChapters('Ön\n\n# Kısım\n\n## B1\n\nx\n\n## B2\n\ny', 2)` → `pre: 'Ön'`, 2 bölüm, ikisinin de `part: 'Kısım'`.
  - `topHeadingLevel('## a\n\n### b') === 2`.
  - `compiler.test.js`'e: `assemble` + `format: 'md'` derlemesinde `^abc123-2` ve `^a1b2c3 ^d4e5f6` çıktıda yok (mevcut `PASSAGE_ID_LINE_END` testinin yanına).
- [ ] **Adım 2:** `node test/translationCore.test.js` → modül yok hatası.
- [ ] **Adım 3:** `src/translationCore.js`'i `projectFormat.js` UMD kalıbıyla yaz. `compiler.js`: `PASSAGE_ID_LINE_END = /(?:[ \t]\^[a-z0-9]{4,12}(?:-\d+)?)+[ \t]*$/gm`. `exporter.js` Lua süzgeci: blok sonundaki `Str` öğeleri `^%^[a-z0-9]+%-?%d*$` olduğu sürece (araya `Space` girerek) sil.
- [ ] **Adım 4:** `npm test` → hepsi geçer (Pandoc testleri için yeni Pandoc PATH'te).
- [ ] **Adım 5: Kayıt** `Translation core: blocks and ids; strip suffixed and multiple ids on export`

### Görev 2: Proje türü manifest'te ve bellekte; `original/` okuma

**Dosyalar:**
- Değiştir: `src/projectStore.js` (`toFiles`, `fromFiles`, `fragmentAbs`, `readFragment`, `DIRS` değil), `src/app.js` (`getProject`, `loadProject`, `resetForNewProject`), `src/main.js` (`fragment-read`), `test/projectStore.test.js`

**Arayüz (üretir):**
- Manifest: `"kind": "translation"` ve `"translation": { originalLang, targetLang, originalTitle }`; bellekte `project.kind`, `project.translation`. `kind` yoksa iki alan da yazılmaz.
- `app.js` globali `projectKind` (`''` ya da `'translation'`) ve `translationInfo` (nesne ya da null); `getProject()` bunları geri yazar.
- `fragmentAbs(dir, rel, { original: true })`: `original/…md` yolunu yalnızca bu seçenekle kabul eder. `readFragment(dir, rel)` `original/` yollarını okur; `writeFragments` `original/` yolunu **reddeder** (`bad-path`).

- [ ] **Adım 1: Testler** (`projectStore.test.js`):
  - `toFiles({…, kind:'translation', translation:{originalLang:'tr',targetLang:'en',originalTitle:'X'}})` manifest'inde iki alan var; `fromFiles` geri okur.
  - `kind` olmayan proje: manifest'te `kind` anahtarı yok (mevcut manifest metni birebir aynı).
  - `readFragment(dir, 'original/a.md')` dosyayı okur; `writeFragments(dir, [{path:'original/a.md', text:'x'}])` `bad-path` atar; `fragmentAbs(dir,'original/../x.md')` atar.
- [ ] **Adım 2:** testler başarısız.
- [ ] **Adım 3:** Uygula. `app.js`: `loadProject` `data.kind`/`data.translation`'ı globallere alır ve sonunda `if (window.Translation) Translation.apply(projectKind, translationInfo)` çağırır; `resetForNewProject` ikisini sıfırlar ve aynı çağrıyı `''` ile yapar.
- [ ] **Adım 4:** `npm test` geçer.
- [ ] **Adım 5: Kayıt** `Translation projects: kind in the manifest, read-only original/ texts`

### Görev 3: `translationStore.js`: çeviri projesini diske kurmak

**Dosyalar:**
- Oluştur: `src/translationStore.js`, `test/translationStore.test.js`

**Arayüz:**
- Tüketir: `TranslationCore.ensureIds`, `splitChapters`, `ProjectStore.toFiles`/`writeProject`/`slugify`/`atomicWrite`, `ProjectFormat.newId`.
- Üretir:
  - `fromProject(originalDir, targetDir, { targetLang }) -> { chapters: number, warnings: [] }`
  - `fromMarkdown(mdFile, targetDir, { level, originalLang, targetLang, title }) -> { chapters, warnings }`
  - Her ikisi `targetDir`'in boş ya da yok olmasını şart koşar (`ProjectStore.checkNewProjectDir`).

**Kurulan proje** (tasarım §7.3):
- `project.mentegraf`: `kind: 'translation'`, `translation`, `lang: targetLang`; Mentegraf kaynağında `export` ayarları ve düğüm türleri orijinalden kopyalanır.
- Mentegraf kaynağı: `manuscript.json`'daki `include !== false` öğeler; her bölüm düğümü **aynı kimlikle** (`id`, `label`, `type: 'chapter'`, `fragment` aynı yol, `status: 'idea'`) oluşturulur, kısımlar aynı kimlik ve adla. Orijinal metin: üst veri atılır (`compiler.stripFrontMatter`), `ensureIds` uygulanır; `original/<dosya>.md`'ye ve aynı içerik `manuscript/<dosya>.md`'ye yazılır. Orijinal projenin `assets/` klasörü kopyalanır.
- Markdown kaynağı: `splitChapters`; her bölüm yeni düğüm (`newId('n')`), yol `manuscript/<slugify(başlık)>-<kimliğin son 4>.md`; `pre` doluysa "Ön metin" bölümü başa eklenir; `part` değerleri kısım olur.
- `original/original.json`: `{ origin: { kind: 'mentegraf'|'markdown', path: <targetDir'e göre göreli>, imported: ISO tarih, level? }, chapters: [{ key, title, file, part }] }`.

- [ ] **Adım 1: Testler** (geçici klasörde örnek orijinal proje kurarak):
  - `fromProject` sonrası: çeviri projesi `readProject` ile açılıyor, `kind === 'translation'`; bölüm sayısı ve sırası orijinal plana eşit; `include:false` bölüm yok; kısım korunmuş.
  - Her `original/*.md` bloğunda kimlik var; aynı dosyanın `manuscript/` kopyası birebir aynı; orijinalde var olan `^keep01` korunmuş.
  - **Orijinal klasör değişmedi:** işlem öncesi ve sonrası tüm dosyaların içerik özeti (sha1) ve dosya listesi aynı.
  - `fromMarkdown` (`level: 2`, yukarıdaki örnek) 3 bölüm üretir ("Ön metin" + 2), kısım "Kısım".
  - Dolu hedef klasöre `fromProject` atar.
- [ ] **Adım 2:** başarısız.
- [ ] **Adım 3:** Uygula; diske yazma `ProjectStore.writeProject` + `atomicWrite` ile.
- [ ] **Adım 4:** `npm test` (yeni test betiğe eklenmiş) geçer.
- [ ] **Adım 5: Kayıt** `Translation store: build a translation project from a Mentegraf project or Markdown`

### Görev 4: Menü: "Yeni çeviri projesi…"

**Dosyalar:**
- Değiştir: `src/main.js` (menü, `MENU_LABELS` tr/en, yeni işlev `newTranslationProject()`), gerekirse `src/lang/*`

**Akış:** Dosya menüsü → **Yeni çeviri projesi…** → `confirmDiscard()` → `dialog.showMessageBox`: "Orijinal nereden gelsin?" [Mentegraf projesi] [Markdown dosyası] [Vazgeç] → klasör (`project.mentegraf` içermeli) ya da `.md` seçimi → Markdown ise bölüm düzeyi sorusu (düğmeler `#`, `##`, `###`; varsayılan `topHeadingLevel`) ve orijinal dil, her ikisinde de çeviri dili (`tr`, `en`, `de`, `fr` düğmeleri; diğer diller sonra) → `chooseNewProjectDir()` → `TranslationStore.from…` → `loadDir(dir)`. Hata olursa `dialog.showErrorBox`. Orijinal klasörü yeni proje klasörünün içi olamaz (kontrol).

- [ ] **Adım 1:** Uygula.
- [ ] **Adım 2: Elle doğrulama:** küçük bir örnek projeyle (*Sezginin Gizli Mantığı*'nın **kopyasıyla**, asıl proje değil) menüden çeviri projesi kur; klasör yapısı tasarım §7.3'e uyuyor; asıl proje klasörünün değiştirilme zamanları aynı.
- [ ] **Adım 3:** `npm test` geçer.
- [ ] **Adım 4: Kayıt** `File menu: New translation project`

### Görev 5: Çeviri arayüz modu ve salt okunur Orijinal bölmesi

**Dosyalar:**
- Oluştur: `src/translation.js`
- Değiştir: `src/index.html` (betik etiketi), `src/style.css` (`body.translation` kuralları), `src/writer.js`, `src/binder.js` (gerekirse tıklama kancası), `src/lang/*`

**Arayüz:**
- `Translation.apply(kind, info)`: `kind === 'translation'` ise `document.body.classList.add('translation')`, kitap planını açar, ilk bölümü açar; değilse sınıfı kaldırır ve Orijinal bölmesini kapatır.
- `Translation.active() -> boolean`
- `writer.js` ekler:
  - `Writer.onOpen(fn)`: ana bölmede bir düğüm metni açılınca `fn(node, path)`.
  - `Writer.openOriginal(path, title) -> Promise<boolean>`: `original/<dosya>` metnini `kind: 'side'` bölmede **salt okunur** açar (`EditorState.readOnly.of(true)`, `EditorView.editable.of(false)`), başlık "Orijinal: <ad>"; tamponu kaydedilecek metinlere (`dirtyFragments`) asla girmez.
  - `Writer.addExtension(ext)`: bütün bölmelere (açık ve sonra açılacak) bir CodeMirror eklentisi ekler (bir `Compartment` ile).
- `Translation`, `Writer.onOpen` ile her bölüm açılışında karşılık gelen `original/` yolunu (`fragment` yolundaki `manuscript/` → `original/`) yanında açar.
- `body.translation` CSS: `#cy`, `#addBtn`, `#altHint`, `#typeFilters`, `#b_classes`, `#panel`, argüman/şekil/Zotero/sağdaki ◫ düğmeleri, iş listesinde Denetim dışındaki sekmeler gizli; yazı bölmesi kitap planının yanından tam genişlik (`writer-full writer-split`). Çeviri bölmesinin başlığı "Çeviri: <ad>".

- [ ] **Adım 1:** Uygula.
- [ ] **Adım 2: Elle doğrulama:** (a) Görev 4'teki çeviri projesi açılınca harita görünmüyor, solda plan, ortada Orijinal (yazılamıyor), sağda Çeviri. (b) Bölüm değiştirince iki taraf birlikte değişiyor. (c) Kaydet → `original/` dosyalarının değiştirilme zamanları aynı. (d) Normal bir proje açınca arayüz eskisi gibi; çeviri sınıfı kalmamış.
- [ ] **Adım 3:** `npm test` geçer.
- [ ] **Adım 4: Kayıt** `Translation mode: no map, read-only Original beside the Translation`

### Görev 6: Paragraf eşleme, kimliklerin gizlenmesi ve korunması, bölme ve birleştirme

**Dosyalar:**
- Değiştir: `src/translationCore.js` (`splitBlock`, `mergeBlocks`), `test/translationCore.test.js`, `src/translation.js` (CodeMirror eklentisi)

**Saf işlevler:**
- `splitBlock(text, offset, taken) -> { first, second }`: `text` blok metni (sonunda kimlikler), `offset` imleç. `first` = imleçten önceki metin + blok kimliklerinin **ilki**; `second` = kalan metin + kökün sıradaki boş eki (`taken` içinde olmayan en küçük `n ≥ 2`). Blokta birden çok kimlik varsa geri kalanlar `second`'da kalır.
  - Test: `splitBlock('Bir. İki. ^abc123', 5, new Set(['abc123']))` → `{ first: 'Bir. ^abc123', second: 'İki. ^abc123-2' }`; `taken` `abc123-2` içeriyorsa `-3`.
- `mergeBlocks(a, b) -> string`: iki bloğun metni bir boşlukla birleşir, kimlikler sırayla sonda: `mergeBlocks('A ^x1x1x1', 'B ^y2y2y2')` → `'A B ^x1x1x1 ^y2y2y2'`; aynı kök ve ekli kimlikler birleşince yalnızca kök kalır: `mergeBlocks('A ^abc123', 'B ^abc123-2')` → `'A B ^abc123'`.

**CodeMirror eklentisi** (`Translation`, `Writer.addExtension` ile, yalnızca çeviri modunda):
1. **Gizleme:** blok sonundaki kimlik dizisi `Decoration.replace({})` ile gizlenir ve `EditorView.atomicRanges` ile atomiktir; Orijinal bölmesinde de.
2. **Koruma:** `EditorState.transactionFilter`: `userEvent` `input`/`delete` olan ve belgedeki kimlik kümesini küçülten işlem reddedilir; bir uyarı (`Writer.flash`) "Paragraf kimliği silinemez; paragrafı silmek için iş listesini kullanın." (İlk sürümde paragraf silme yolu iş listesinden gelir, 2. bölümde.)
3. **Enter:** imleç kimlikli bir bloğun içindeyse (`blocks` ile bulunur) blok `splitBlock` ile ikiye ayrılır (`\n\n` ile), imleç ikinci bloğun başına.
4. **Backspace** bir bloğun başında ve önceki blok kimlikliyse: `mergeBlocks(önceki, bu)`; **Delete** blok sonunda simetrik.
5. **Eşleme:** imleç değişince bulunduğu bloğun köklerinden ilki alınır; Orijinal bölmesinde kökü aynı blok `Decoration.line` (sınıf `tr-pair`) ile vurgulanır ve `scrollIntoView(..., { y: 'center' })`. Orijinalde tıklamak çevirideki karşılık blok(lar)ı vurgular, imleci taşımaz.

- [ ] **Adım 1: Testler** (`splitBlock`, `mergeBlocks` yukarıdaki örneklerle; boş `second` durumu: blok sonunda Enter → `second` boş metin + yeni ek).
- [ ] **Adım 2:** başarısız.
- [ ] **Adım 3:** Saf işlevleri, sonra eklentiyi uygula.
- [ ] **Adım 4:** `npm test` geçer.
- [ ] **Adım 5: Elle doğrulama:** kimlikler görünmüyor; çeviride bir paragrafa tıklayınca orijinaldeki karşılığı vurgulanıp ortalanıyor; Enter ile bölme ve Backspace ile birleştirme sonrası dosyayı diskte açınca kimlikler doğru (`^kök`, `^kök-2`); bir paragrafı seçip silmeye çalışınca uyarı çıkıyor; Word'e derlenen çıktıda kimlik yok.
- [ ] **Adım 6: Kayıt** `Translation: paragraph pairing, hidden and protected ids, split and merge`

---

## Sonraki planlar (tasarım §8)

- **2. bölüm:** ilerleme, "çevrilmemiş" ve "olduğu gibi" durumu, iş listesinde çeviri denetimi, paragraf silme yolu.
- **3. bölüm:** orijinali yeniden içe aktarma ve hizalama (mavi işaret `.orig`, `stale`, `orphan`).
- **4. bölüm:** sayı, dipnot, atıf ve sözlük denetimleri, sözlük, çift dilli arama.
