# Dil modülleri ve İngiliz İngilizcesi stil denetimi: tasarım

3 Aralık 2026. `ceviri-dil` dalının üzerine.

## 1. Amaç

Mentegraf'ın dile bağlı kuralları (TDK noktalama, karışan sözcük listesi, imla sözlüğü) kodun içine dağılmış ve Türkçeye göre yazılmış. Afif şu anda *Sezginin Gizli Mantığı*'nı İngilizceye çeviriyor; İngilizce metinde denetimler ya hiç çalışmıyor ya da Türkçe kurallarla çalışıyor. İngilizce baskı dünya okuru için, **British English** ile yazılacak.

Bu iş iki şeyi yapar:
1. Dile bağlı kuralları dil başına bir modülde toplar (`tr`, `en`). Denetimler belge dilinin modülünü kullanır.
2. `en` modülüne İngiliz yayıncılık kurallarını, kılavuza göre değişenleri bir **stil profili** olarak ekler: Oxford (New Hart's Rules), MHRA, Kendi kuralım.

Çeviri modülünün 4. bölümü (sayı biçimleri, sözlük eşleştirmesi) de bu modüllerin üzerine kurulacak.

## 2. Hedefler

- Belge dili Türkçe olan projelerde her şey bugünkü gibi çalışır (TDK denetimi aynı sonuçları verir).
- Belge dili İngilizce olan projelerde: İngiliz imla sözlüğü, İngilizce noktalama ve stil denetimleri, İngilizce karışan sözcük listesi.
- Stil profili projenin ayarında durur; Ayarlar penceresinden seçilir, seçenekleri tek tek değiştirilebilir.
- Yeni bir dil (Almanca) ya da yeni bir profil (American, Chicago) eklemek için yalnızca bir modül ya da profil yazmak yeter.

## 3. Hedef olmayanlar

- Dipnot ve kaynakça biçimi: Zotero'nun CSL stilleri (MHRA, OUP stilleri) zaten bunu yapıyor.
- Dilbilgisi denetimi, cümle yapısı, üslup önerileri (insan yargısı gerektirir).
- Almanca ya da American modülü (yapı hazırlanır, içerik yazılmaz).
- Terim eşleştirmesindeki harf katlamanın dile taşınması (bugünkü `foldText` İngilizcede de zararsız; 4. bölümde ele alınır).

## 4. Başarısızlık sayılacaklar

- Türkçe projelerde TDK denetiminin sonuçlarının değişmesi.
- Doğru yazılmış İngilizce metinde çok sayıda yanlış uyarı (her denetimin hatalı uyarı oranı düşük olmalı; emin olunamayan kural ilk sürüme girmez ya da yalnızca "gözden geçir" niteliğinde listelenir).
- İngilizce bir kitapta Türkçe kuralların çalışması ya da Türkçe bir kitapta İngilizce kuralların çalışması.

## 5. Yaklaşımlar

| Yol | Kazanç | Bedel |
|---|---|---|
| **A. Dil başına kod modülü + profil ayarı** (seçilen) | Mevcut TDK denetimiyle aynı yapı; ek bağımlılık yok; 4. bölümün temeli | Kurallar kodda; kullanıcı kendi kuralını yazamaz (sonra eklenebilir) |
| B. Düzenlenebilir regex kural dosyaları | Esnek | -ize istisnaları, tırnak iç içeliği gibi kurallar regex'le kırılgan; kural biçimi tasarlanmalı |
| C. Dış denetleyici (Vale, LanguageTool) | Güçlü | Ayrı program ya da Java sunucusu; hazır Oxford/MHRA kural takımı yok |

Afif A'yı seçti.

## 6. Kararlar

### 6.1 Modül yapısı

```
src/languages/index.js    kayıt: get(code) -> modül; codes()
src/languages/tr.js       Türkçe: TDK noktalama kuralları, karışan sözcük varsayılanı
src/languages/en.js       İngilizce: kurallar, profiller, karışan sözcük varsayılanı
src/languages/en-ize.json -ise/-ize eşlemesi için fiil kökleri listesi (§6.4)
```
Hepsi `projectFormat.js` gibi UMD (ana süreç ve arayüz aynı kodu kullanır).

Bir modülün arayüzü:
```js
{
  code: 'en',
  name: { tr: 'İngilizce', en: 'English' },
  profiles: { oxford: {...}, mhra: {...}, own: {...} },   // tr: yok
  defaultProfile: 'oxford',
  rules(style) -> [{ id, re, check? }],   // satır başına çalışan kurallar
  suspiciousDefault: '…',                  // karışan sözcük listesinin ilk içeriği
  spellDictionary(style) -> 'en-GB-ize' | 'en-GB-ise' | 'en' | 'tr'
}
```
`rules` her kural için bir kimlik (`id`), bir düzenli ifade ve isteğe bağlı bir ek eleme işlevi (`check(match, line) -> boolean`, ör. -ize istisnaları) döner. Bugünkü `PUNCT_RULES` ve `punctuationNow` döngüsü bu listeyi kullanacak biçimde genelleşir; satırın düzyazı olup olmadığına karar veren mevcut kurallar (`proseLine`, `BIBLIO`, `blankMarkup`, kod satırları) dil bağımsız kalır.

### 6.2 Belge dili ve profil

- **Belge dili** bugünkü yerinde kalır: `exportSettings.language` (`tr` | `en`). Tek doğru kaynak budur; arayüzde `Spell.language()` ile okunur ve denetim isteğiyle ana sürece gönderilir. Çeviri projesinde çeviri dilidir: proje kurulurken böyle yazılır, açılırken `translation.targetLang` ile eşitlenir (`ceviri-dil` dalı).
- **Stil**: `project.mentegraf → settings.style = { profile, quotes, spelling, serialComma, dash, titleStops }`. Yalnızca belge dili İngilizce iken anlamlıdır. Yoksa varsayılan: `en` modülünün `defaultProfile`'ı (`oxford`).
- Ayarlar penceresi: Belge dili İngilizce seçilince altında **Stil** satırı açılır: profil seçimi (Oxford (New Hart's Rules) / MHRA / Kendi kuralım) ve profilin seçenekleri (bir profil seçmek seçenekleri doldurur; bir seçeneği değiştirmek profili "Kendi kuralım" yapar).

Profil seçenekleri ve hazır değerleri:

| Seçenek | Oxford | MHRA | Anlamı |
|---|---|---|---|
| `quotes` | `single` | `single` | Dıştaki tırnak tek (‘ ’), içteki çift (“ ”) |
| `spelling` | `ize` | `ize` | -ize/-ization (analyse gibi -yse fiilleri hep -yse) |
| `serialComma` | `true` | `true` | "red, white, and blue" |
| `dash` | `en-spaced` | `en-spaced` | Ara söz çizgisi: boşluklu kısa çizgi ( – ) |
| `titleStops` | `false` | `false` | Dr, Mr, Mrs, St noktasız |

İki profilin bugün bu seçeneklerde farkı yok (fark kaynakça biçiminde, o da CSL'de). Profil ayrımı yine de tutulur: MHRA kitaplarda -ise'ye de izin veriyor, sonradan ayrışabilirler, kullanıcı hangi kılavuzu izlediğini görür.

### 6.3 İngilizce kurallar (ilk sürüm)

Her kural iş listesinde Denetim altında, bölüm ve kural başına bir madde olarak görünür (bugünkü TDK maddeleri gibi); tıklamak sıradaki yere gider; "bilinçli" işaretlenebilir. Çevrilmemiş paragraflar zaten atlanır: ana süreçteki `bodyTexts` çeviri projesinde Orijinal'le aynı kalan paragrafları boşlukla örter (`ceviri-denetim` dalı, `forChecks`), `punctuationNow` da metni oradan alır; önbellek imzası Orijinal dosyasını da içerir.

1. **Tırnak** (`quotes: single`): Bir satırda tek tırnakla açılmış bir alıntının içinde olmayan çift tırnak (“…” ya da "…") uyarılır. Kesme işareti (it’s, Dickens’s) tek tırnak sayılmaz: tek tırnak açılışı yalnızca boşluk, satır başı ya da açılış parantezinden sonra gelen ‘ ya da ' karakteridir. `quotes: double` ise tersi.
2. **-ise / -ize** (`spelling: ize`): `en-ize.json` listesindeki bir kökün -ise biçimi (organise, organised, organising, organisation…) uyarılır. Liste, SCOWL'un en_GB-ize sözlüğünde -ize biçimiyle geçen kökler ile -ise'nin zorunlu olduğu istisnaların (advertise, advise, comprise, compromise, devise, exercise, revise, supervise, surprise, televise…) dışarıda bırakılmasıyla bir kez üretilir ve depoya konur. -yse fiillerinin -yze biçimi (analyze, paralyze, catalyze) de uyarılır. `spelling: ise` ise tersi (-ize uyarılır).
3. **Seri virgül** (`serialComma: true`): "A, B and C" biçimi (A, B, C bir ya da iki sözcük; aynı cümlede) **gözden geçir** niteliğinde uyarılır; yanlış uyarı olasılığı bilindiği için madde metni "seri virgül eksik olabilir" der. `false` ise "A, B, and C" uyarılır.
4. **Tire** (`dash: en-spaced`): sözcükler arasında boşluksuz uzun çizgi (—) ve iki yanı boşluklu kısa tire yerine kullanılan iki yanı boşluklu kısa çizgi işareti (` - `) uyarılır. Sayı aralığında kısa çizgi yerine tire (`1990-1995`) da uyarılır. `dash: em-closed` ise boşluklu kısa çizgi uyarılır.
5. **Unvan noktası** (`titleStops: false`): `Dr.`, `Mr.`, `Mrs.`, `Ms.`, `St.` uyarılır.
6. **Ortak kurallar** (iki dilde de): noktalamadan önce boşluk, noktalamadan sonra boşluk yok, iki ya da dört nokta (bugünkü `spaceBefore`, `spaceAfter`, `dots`). Bunlar `tr` modülünden ortak bir listeye taşınır; Türkçe sonuçlar değişmez.

Türkçeye özgü `dash` (TDK: cümle içinde uzun tire) ve `conj` (ve/veya önünde virgül) `tr` modülünde kalır.

### 6.4 İmla sözlüğü

- `en` + `spelling: ize` → SCOWL **en_GB-ize** sözlüğü; `en` + `spelling: ise` → **en_GB-ise**. Sözlük dosyaları (`.aff`, `.dic`) uygulamayla gelir; npm'de uygun paket yoksa SCOWL'dan alınıp `src/dictionaries/` altına konur (izin: SCOWL'un serbest lisansı, lisans dosyası yanında).
- Türkçe kitaplar bugünkü gibi: Türkçe + ABD İngilizcesi birlikte.
- Çeviri projesinde Türkçe kalan yerler İngilizce sözlükle denetlenmez: Orijinal bölmesi hiç denetlenmez, çevrilmemiş paragraflar editörün imla denetiminden çıkarılır (ikisi de `ceviri-denetim` dalında). 2. bölümdeki "olduğu gibi çevrildi" paragrafları da aynı atlamaya eklenecek. Bu yüzden belge başına tek sözlük yeterli; paragraf başına dil gerekmez. *(Kurucunun kararı.)*
- `main.js`'teki `SPELL_CODES` ve konuşucu süreç (`speller.js`) sözlük adını bu kodla alır.

### 6.5 Karışan sözcükler

- Liste dosyası (`.mentegraf/suspicious.txt`) ilk kez oluşturulurken belge dilinin modülündeki varsayılanla doldurulur. İngilizce varsayılan, British yazımında sık karışan çiftlerden oluşur: affect | effect, principal | principle, complement | compliment, discreet | discrete, stationary | stationery, practice | practise (İngilizcede ad / fiil), licence | license (ad / fiil), dependant | dependent, elicit | illicit, lose | loose.
- Var olan listelere dokunulmaz; tek istisna: belge dili İngilizce olan bir projede liste hâlâ Türkçe varsayılanla **birebir aynıysa** (kullanıcı hiç değiştirmemişse) İngilizce varsayılanla değiştirilir. Kullanıcının içeriği hiçbir zaman silinmez. *(Kurucunun kararı.)*

### 6.6 Arayüz metinleri

Her kuralın iş listesi metni `au_punct_<id>` anahtarıyla `src/lang/tr.json` ve `en.json`'da durur (bugünkü gibi). İngilizce kural kimlikleri `en_` ile başlar (`en_quotes`, `en_ize`, `en_serial`, `en_dash`, `en_titles`).

## 7. Kısıtlar

- Türkçe TDK testlerinin hepsi değişmeden geçmeli.
- Her kural için hem yakalaması gereken hem de yakalamaması gereken örneklerle test (kesme işareti, alıntı içinde alıntı, -ise istisnaları, sayı aralıkları).
- Çekirdeğe dokunuş noktaları: `projectStore.js` (`punctuationNow`), `audit.js` (dil ve stil bilgisini gönderme, madde metinleri), `exportSettings.js` + `index.html` (Ayarlar), `dictionary.js` (varsayılan liste), `main.js` / `speller.js` (sözlük), `lang/*.json`.
- Satır sonu, dal ve kayıt kuralları her zamanki gibi.

## 8. Kurucuya bırakılanlar

- Düzenli ifadelerin ayrıntısı ve -ize kök listesinin üretim betiği (betik `tools/` altında, liste depoda).
- Ayarlar penceresindeki yerleşim.
- Sözlük dosyalarının npm'den mi SCOWL'dan mı geleceği (önce npm'de `en_GB-ize` aranır).

## 9. Doğrulama

- Birim testleri: her kural için olumlu ve olumsuz örnekler; Türkçe noktalama testleri aynen.
- Elle: *Sezginin Gizli Mantığı* çeviri projesinde İngilizce bir bölüm; iş listesinde yalnız İngilizce kurallar; Oxford -ize yazımında "organize" imla hatası sayılmamalı, "organise" stil uyarısı vermeli.
