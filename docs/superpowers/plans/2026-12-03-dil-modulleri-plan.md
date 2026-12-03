# Dil modülleri ve British English stil denetimi: uygulama planı

> **Ajanlar için:** superpowers:executing-plans ile görev görev uygulanır. Adımlar `- [ ]` ile izlenir.

**Amaç:** Dile bağlı kuralları `tr` ve `en` modüllerinde toplamak; İngilizce kitaplara Oxford/MHRA profiliyle stil denetimi ve -ize yazımlı İngiliz imla sözlüğü vermek.

**Mimari:** `src/languages/` altında UMD modüller (ana süreç ve arayüz). `punctuationNow` kural listesini belge dilinin modülünden alır. Stil `settings.style`'da. İmla: `dictionary-en-gb` (-ise) + çalışma anında eklenen -ize biçimleri.

**Teknoloji:** Electron, Node `assert` testleri, nspell, `dictionary-en-gb` (yeni bağımlılık).

**Tasarım:** `docs/superpowers/specs/2026-12-03-dil-modulleri-design.md`

## Genel kısıtlar

- Türkçe noktalama testleri değişmeden geçer; Türkçe kural kimlikleri (`dash`, `spaceBefore`, `spaceAfter`, `dots`, `conj`) ve dil metinleri aynı kalır.
- İngilizce kural kimlikleri `en_` ile başlar: `en_quotes`, `en_ize`, `en_serial`, `en_dash`, `en_titles`.
- Profil varsayılanları (Oxford ve MHRA aynı): `quotes: 'single'`, `spelling: 'ize'`, `serialComma: true`, `dash: 'en-spaced'`, `titleStops: false`.
- Dal: `dil-modulleri` (`ceviri-dil`'den). HEAD satır sonu biçimi korunur.

## İnceleme odağı

1. **Kesme işareti tırnak sayılmamalı:** `it’s`, `Dickens’s`, `’90s` tırnak uyarısı vermez. (Görev 3)
2. **-ise istisnaları:** `advertise`, `revise`, `exercise`, `compromise`, `surprise` uyarı vermez; `organised`, `realisation` verir. (Görev 2–3)
3. **Sayı aralığı ve bileşik sözcük:** `1990-1995` uyarılır, `well-known` uyarılmaz. (Görev 3)
4. **Türkçe kitapta İngilizce kural, İngilizce kitapta TDK kuralı çalışmaz.** (Görev 1)
5. **-ize sözlüğü:** `organize`, `organization`, `realized` doğru; `analyse` doğru; `analyze` yanlış. (Görev 5)

---

### Görev 1: Dil kayıt dosyası, `tr` modülü, `punctuationNow` dile bağlı

**Dosyalar:** Oluştur `src/languages/index.js`, `src/languages/tr.js`, `src/languages/common.js`, `test/languages.test.js`. Değiştir `src/projectStore.js` (`PUNCT_RULES`, `punctuationNow`, `punctuationIssues`), `src/main.js` (`checkOpts`), `src/audit.js` (dil ve stil gönderme, `tr` kapısını kaldırma), `package.json`.

**Arayüz:**
- `Languages.get(code) -> module` (bilinmeyen kod → `tr`), `Languages.codes() -> ['tr','en']`, `Languages.styleFor(code, settingsStyle) -> style` (profil varsayılanlarıyla doldurulmuş).
- Modül: `{ code, rules(style) -> [{ id, re, check? }], suspiciousDefault, profiles?, defaultProfile?, spellCodes(style) -> [string] }`.
- `common.rules()` → `spaceBefore`, `spaceAfter`, `dots` (bugünkü düzenli ifadeler).
- `tr.rules()` → `dash`, `spaceBefore`, `spaceAfter`, `dots`, `conj` (bugünkü sıra).
- `punctuationIssues(dir, opts)`: `opts.lang` (varsayılan `'tr'`), `opts.style`; önbellek imzasına `lang` ve `JSON.stringify(style)` girer. Dönen biçim aynı.
- `audit.js`: `textPunctuation({ only, overrides, lang: bookLang, style: Languages.styleFor(bookLang, projectSettings.style) })`, kapı kalkar.

- [ ] Testler: `Languages.get('tr').rules().map(r => r.id)` = `['dash','spaceBefore','spaceAfter','dots','conj']`; `punctuationIssues(dir, { lang: 'en' })` bir `"— ve,"` içeren metinde `dash`/`conj` vermez; `{ lang: 'tr' }` verir (mevcut projectStore testleri aynen geçer).
- [ ] Başarısız gör, uygula, `npm test`, kayıt `Languages: rule modules; punctuation follows the book's language`.

### Görev 2: -ize kök listesi

**Dosyalar:** Oluştur `tools/build-en-ize.js`, `src/languages/en-ize.json`. Değiştir `package.json` (`dictionary-en-gb` bağımlılığı, `build:ize` betiği).

**Kural:** kök `r` listeye girer ⇔ `r+'ize'` `dictionary-en` (US) sözlüğünde ve `r+'ise'` `dictionary-en-gb` (-ise) sözlüğünde bir kök olarak var. İkinci liste `nouns`: `r+'ization'` US'te ve `r+'isation'` GB'de var. Çıktı `{ "verbs": [...], "nouns": [...] }`, sıralı.

- [ ] Betiği yaz, çalıştır; testler: `verbs` `organ`, `real`, `recogn`'u içerir; `advert`, `rev`, `exerc`, `comprom`, `surpr`, `superv`'i içermez; `nouns` `organ`, `real`'i içerir.
- [ ] Kayıt `en: roots of the -ize verbs (Oxford spelling)`.

### Görev 3: `en` modülünün kuralları ve profilleri

**Dosyalar:** Oluştur `src/languages/en.js`, `test/languages.test.js`'e ekle. `src/lang/tr.json`, `en.json`: `au_punct_en_*` metinleri.

**Kurallar** (`rules(style)`; ortak kurallar + aşağıdakiler):
- `en_quotes` (`single`): tek tırnakla açılmış bir alıntının içinde olmayan çift tırnak açılışı (`“` ya da sözcükten önce `"`). Tek tırnak açılışı: satır başı, boşluk ya da `(`/`[`'dan sonra gelen `‘` veya `'`. (`double`: tersi.)
- `en_ize` (`ize`): `\b(r)is(e|es|ed|ing|ation|ations|ational)\b` biçimleri, `r` `verbs`'te (ya da `-ation*` için `nouns`'ta); büyük harfle başlayan sözcük de (`Organised`). `-yze`: `analyze|paralyze|catalyze|dialyze` ve çekimleri. (`ise`: `r+'iz…'` uyarılır, `-yze` aynen.)
- `en_serial` (`true`): `(?<![\p{L},]\s)\b[\p{L}’'-]+(?: [\p{L}’'-]+)?, [\p{L}’'-]+(?: [\p{L}’'-]+)? (and|or) ` (bir listenin "A, B and" kısmı). (`false`: `, (and|or) ` öncesinde liste.)
- `en_dash` (`en-spaced`): `\S—\S`; boşluk-tire-boşluk ` - `; rakam-tire-rakam `\b\d+-\d+\b`. (`em-closed`: ` – `.)
- `en_titles` (`false`): `\b(Dr|Mr|Mrs|Ms|St)\.`.

- [ ] Testler (olumlu / olumsuz):
  - `en_quotes`: `He said “yes”.` ✗; `‘He said “yes”.’` ✓; `It’s Dickens’s book.` ✓; `the ’90s` ✓.
  - `en_ize`: `organised`, `Realisation`, `recognising` ✗; `advertise`, `revised`, `exercise`, `compromise`, `surprised`, `organized`, `analyse` ✓; `analyzed` ✗.
  - `en_serial`: `red, white and blue` ✗; `red, white, and blue` ✓; `I came and saw` ✓.
  - `en_dash`: `word—word` ✗; `word - word` ✗; `1990-1995` ✗; `word – word`, `well-known`, `1990–1995` ✓.
  - `en_titles`: `Dr. Smith` ✗; `Dr Smith` ✓.
  - `styleFor('en', { profile: 'mhra' })` Oxford ile aynı seçenekleri döner; `styleFor('en', { profile: 'own', quotes: 'double' })` `quotes: 'double'`.
- [ ] Uygula, `npm test`, kayıt `en: British style rules with Oxford and MHRA profiles`.

### Görev 4: Ayarlar'da stil

**Dosyalar:** `src/index.html`, `src/exportSettings.js`, `src/lang/*.json`, `src/style.css`.

- Belge dili `en` iken görünen **Stil** satırı: profil (`oxford`, `mhra`, `own`) ve beş seçenek (tırnak, yazım, seri virgül, tire, unvan noktası). Profil seçimi seçenekleri doldurur; bir seçeneği değiştirmek profili `own` yapar. `projectSettings.style`'a yazılır, `setDirty(true)`, `Spell.apply()`.
- [ ] Uygula; sözdizimi denetimi; `npm test`; kayıt `Settings: English style profile`.

### Görev 5: İngiliz imla sözlüğü (-ise / -ize)

**Dosyalar:** `src/speller.js`, `src/main.js` (`SPELL_CODES` yerine `Languages.get(lang).spellCodes(style)`; `spellcheck-config`'e `style` eklenir), `src/spell.js` (stil gönderme), `test/speller.test.js`.

- Kodlar: `tr.spellCodes()` → `['tr','en-US']`; `en.spellCodes({spelling:'ize'})` → `['en-GB-ize']`; `ise` → `['en-GB']`.
- `speller.js`: `PACKAGES['en-GB'] = PACKAGES['en-GB-ize'] = 'dictionary-en-gb'`; `en-GB-ize` yüklenince `en-ize.json`'daki her `r` için `add(r+'ize', r+'ise')`, her `nouns` kökü için `add(r+'ization', r+'isation')`.
- [ ] Testler: `en-GB-ize` ile `organize`, `organized`, `organization`, `analyse`, `colour` doğru; `color`, `analyze` yanlış. `en-GB` ile `organise` doğru, `organize` yanlış.
- [ ] Uygula, `npm test`, kayıt `Spelling: British dictionary with Oxford -ize forms`.

### Görev 6: Karışan sözcüklerin dile göre varsayılanı

**Dosyalar:** `src/dictionary.js`, `src/languages/en.js` (`suspiciousDefault`), `test/suspicious.test.js`.

- Liste ilk oluşturulurken belge dilinin varsayılanı yazılır. Belge dili `en` iken mevcut dosya Türkçe varsayılan metniyle birebir aynıysa İngilizce varsayılanla değiştirilir.
- [ ] Testler: `en` için yeni dosya `affect | effect` içerir; Türkçe varsayılanla aynı dosya `en`'de değiştirilir; bir satır eklenmiş Türkçe dosya değişmez; `tr` davranışı aynen.
- [ ] Uygula, `npm test`, kayıt `Suspicious words: a default list per language`.
