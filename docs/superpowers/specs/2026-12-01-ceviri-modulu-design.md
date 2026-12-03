# Çeviri modülü: tasarım

1 Aralık 2026. Mentegraf 2.8.0 üzerine.

## 1. Amaç ve gerekçe

Mentegraf'a kitap çevirisi için ayrı bir proje türü eklenir. İki kullanım var:

1. **Afif'in kendi kitaplarının çevirisi.** İlk deneme: *Sezginin Gizli Mantığı*'nın İngilizce baskısı. Yazar ile çevirmen aynı kişi; asıl risk iki baskının zamanla birbirinden kopması. Orijinal kitap düzeltildikçe çeviride neyin eskidiği görülebilmeli.
2. **Kitaplarda atıf verilen ama Türkçeye çevrilmemiş önemli eserler** (2. kullanım, sonraki sürüm). Orijinal sabit; öncelik sadakat ve kavram tutarlılığı.

Bu belge ilk sürümü (1. kullanım) tanımlar, ama 2. kullanımın önünü kapatmaz.

**Adlandırma:** Modül dil çiftine bağlı değildir (Türkçeden İngilizceye, İngilizceden ya da Almancadan Türkçeye…). Arayüzde ve bu belgede iki taraf **Orijinal** ve **Çeviri** diye anılır; dil adları yalnızca proje ayarında durur.

## 2. Hedefler

- Bir çeviri projesi, bir orijinal kitabı **salt okunur** olarak içe alır ve bölüm bölüm, paragraf paragraf çevrilmesini sağlar.
- Orijinal ve çeviri yan yana çalışılır; imlecin bulunduğu paragraf iki tarafta eşlenir.
- Orijinal kitabın yeni hâli içe aktarıldığında değişen, eklenen ve silinen paragraflar bulunur, çevirideki karşılıkları işaretlenir. **En değerli özellik budur.**
- Karşılaştırmalı denetimler iş listesine düşer; bölüm başına çeviri ilerlemesi görünür.
- Çeviri projesi Mentegraf'ın bugünkü olanaklarını (editör, sarı işaret, imla denetimi, yedekler, kitap planı, Word/EPUB derleme) olduğu gibi kullanır.

## 3. Hedef olmayanlar (ilk sürümde yok)

- Harita, sınıflandırma, iddia katmanı, düğüm detayı: çeviri projesinde görünmez.
- EPUB, DOCX ya da PDF'den doğrudan içe aktarma (2. kullanım). İlk sürüm Mentegraf projesi ve Markdown alır; başka biçimler önceden Pandoc ile Markdown'a çevrilir.
- Çevirmen notları, projeler arası ortak sözlük, TBX/TMX/XLIFF.
- Yapay zekâ taslağı (sarı işaretle gelecek; mekanizma hazır, bağlantısı sonraki adım). Geldiğinde model yalnızca paragrafı değil, sözlüğü, komşu paragrafları ve önceki bölümlerin onaylı çevirisini bağlam olarak alır (Trados ve memoQ'nun bellek ve terimlerle beslenen yaklaşımı gibi).
- Özel ad denetimi (sayılar, dipnotlar ve atıflar ilk sürümde var; özel adlar sonra).

## 4. Başarısızlık sayılacaklar

Teknik olarak çalışsa bile şunlar olursa iş başarısızdır:

- **Orijinal projeye ya da orijinal dosyaya herhangi bir yazma.** Orijinal her koşulda salt okunur.
- Normal (çeviri olmayan) projelerde arayüzün değişmesi ya da çeviriye ait bir düğmenin görünmesi.
- Orijinal yeniden içe aktarılınca çevirideki bir paragrafın sessizce silinmesi ya da üzerine yazılması. Değişiklikler yalnızca işaretlenir; karar çevirmenindir.
- Paragraf kimliklerinin Word, EPUB ya da Markdown çıktısına sızması.

## 5. Kısıtlar

- Çekirdeğe yalnızca belirli noktalardan bağlanılır; çeviri kodu kendi dosyalarında durur (`translation.js` arayüz, `translationStore.js` ana süreç, `translationAlign.js` saf hizalama mantığı, test edilebilir).
- Proje biçimi 3.x içinde kalır; eski sürümler çeviri projesini açarsa bozmadan normal proje gibi görebilmeli (bilinmeyen alanlar korunur, `kind` yok sayılır).
- Senkronlama (Seafile) güvenliği: çeviri durumu dosyaları da tek tek ve atomik yazılır, çakışma kopyaları uyarı verir.
- Türkçe arayüz metinleri TDK noktalamasına uyar; açık zemin.
- Her iş ayrı dalda; değişen dosyalarda HEAD'deki satır sonu biçimi korunur.

## 6. Yaklaşımlar

| Yol | Ne | Kazanç | Bedel |
|---|---|---|---|
| **1. Aynı pencere, türe göre arayüz** (seçilen) | Manifest'te `kind: "translation"`. Çeviri projesinde harita ve haritaya bağlı her şey gizlenir; kitap planı + iki bölme gelir. Bölümler içeride yine düğümdür. | Editör, kitap planı, kaydetme, yedek, sarı işaret, imla, iş listesi, derleme olduğu gibi kullanılır. En az kod. | `app.js`'te türe göre arayüz açıp kapatan bir dal. |
| 2. Ayrı çeviri penceresi | Haritasız ayrı sayfa (`translation.html`). | Arayüz ayrımı kodda da tam. | `writer.js` ve `binder.js` `cy` düğümlerine bağlı; bunları ayırmak ortak çekirdek işi demek, şimdilik istenmiyor. |
| 3. Fork | Ayrı uygulama. | Bağımsızlık. | Paylaşılan kod büyük ve hâlâ değişiyor; zaten elendi. |

Afif 1. yolu seçti. İleride ayrı bir ürün gerekirse `translation*.js` sınırı ortak çekirdek paketi çıkarmanın başlangıcı olur.

## 7. Kararlar

### 7.1 Proje türü

- `project.mentegraf` manifest'ine `"kind": "translation"` ve bir `translation` bölümü eklenir:
  ```json
  "kind": "translation",
  "translation": { "originalLang": "tr", "targetLang": "en", "originalTitle": "Sezginin Gizli Mantığı" }
  ```
  `lang` alanı hedef dildir (imla denetimi buna göre çalışır).
- Yeni proje akışında (proje şablonları penceresi) bir seçenek daha olur: **Çeviri projesi**. Bu seçenek orijinal seçimi ve içe aktarmayla devam eder (7.3).
- `kind` olmayan her proje bugünkü gibi davranır.

### 7.2 Arayüz (çeviri projesi açıkken)

Gizlenir: harita (`#cy`), `+` düğmesi, tür filtreleri, sınıflandırma, düğüm detayı paneli, iddia/argüman araçları, harita dışa aktarmaları, Zotero ekleme menüleri (atıflar orijinalden kopyalanır, çevirmen yeni atıf eklemez; ileride gerekirse açılır).

Görünür:
```
┌ Kitap planı ┬──── Orijinal (salt okunur) ────┬──── Çeviri        ─────────────┐
│ ▸ Önsöz 100%│ ▌Sezgi bir sıçramadır…           │ ▌Intuition is a leap…        │
│ ▸ Giriş  40%│  Ehven olanı seçeriz…            │  We satisfice…               │
│ ▸ Bölüm 1 ⚠ │                                  │ ⚠ Orijinal değişti (göster)    │
└─────────────┴──────────────────────────────────┴──────────────────────────────┘
İş listesi (Denetim): çevrilmemiş · orijinal değişti · sayı · dipnot · atıf · sözlük
```

- Kitap planında bölüme tıklamak çeviri bölümünü sağda, orijinalin aynı bölümünü solda açar. Ayrı ◫ seçimi gerekmez; orijinal bölme bu projede hep açıktır (kapatılabilir).
- **Orijinal bölme salt okunurdur** (`EditorView.editable.of(false)` ve `EditorState.readOnly`). Kopyalama ve seçme serbest.
- **Paragraf eşleme:** çeviri bölmesinde imlecin olduğu paragrafın kimliği alınır, orijinalde aynı kimlikli paragraf vurgulanır ve hizaya kaydırılır. Orijinalde tıklamak da çeviride karşılığını vurgular (imleci taşımaz).
- **Kimlik işaretleri gizlenir:** her paragrafın sonundaki ` ^kimlik` iki bölmede de görünmez (CodeMirror dekorasyonu, `Decoration.replace`). Normal projelerde bugünkü görünüm sürer.
- Paragraf durumu kenar çubuğunda küçük bir işaretle gösterilir: çevrilmemiş (gri), orijinal değişti (turuncu ⚠).
- İş listesi yalnızca **Denetim** sekmesini çeviri denetimleriyle gösterir.

### 7.3 Orijinal ve içe aktarma

İki orijinal türü:

- **Mentegraf projesi:** orijinal projenin klasörü seçilir. Yalnızca okunur: `graph/manuscript.json` (kitap planı, `include` olanlar), bölüm düğümlerinin adları ve metin dosyaları. Kısımlar ve bölümler aynen alınır. Metinlerin baştaki üst veri bloğu atılır. Orijinal projede bulunan ` ^kimlik` işaretleri korunur ve kopyada kullanılır; eksik olanlara yeni kimlik verilir (yalnızca kopyada).
- **Markdown dosyası:** tek bir `.md` (ör. Pandoc ile EPUB'dan dönüştürülmüş). İçe aktarma penceresi bölüm başlığı düzeyini sorar (varsayılan: belgede bulunan en üst düzey; `#` yoksa `##`). Her bölüm başlığı bir bölüm olur, ilk başlıktan önceki metin "Ön metin" bölümü olur. Kısım düzeyi isteğe bağlıdır (bir üst düzey seçilirse).

Orijinal kitabın kopyası çeviri projesinin içinde durur:
```
<Çeviri projesi>/
├── project.mentegraf          kind: translation
├── original/
│   ├── original.json            orijinalin nereden geldiği, içe aktarma tarihi, bölüm listesi
│   └── <bölüm>.md             orijinal bölümler, her parçada ^kimlik
├── manuscript/<bölüm>.md      çeviri bölümleri, aynı ^kimlikler
├── translation/state.json     paragraf durumları (7.6)
└── translation/glossary.json  sözlük (7.8)
```
`original.json` örneği:
```json
{ "origin": { "kind": "mentegraf", "path": "../Sezginin Gizli Mantığı", "imported": "2026-12-01T20:00:00Z" },
  "chapters": [ { "key": "n-abc", "title": "Giriş", "file": "original/giris.md", "part": null } ] }
```
`origin.path` çeviri projesine göre göreli tutulur (Seafile ile başka makinede de çalışsın); bulunamazsa yeniden içe aktarmada sorulur.

### 7.4 Parça (paragraf) ve kimlik

- **Parça:** boş satırla ayrılmış blok. Başlık, alıntı, liste (tümü tek parça), tablo, resim satırı ayrı parçadır. Dipnot tanımları (`[^n]: …`) ayrı parça sayılır. Kod bloğu ve çizelge tek parçadır.
- Kimlik biçimi bugünküyle aynı: blok sonunda ` ^[a-z0-9]{4,12}`. Başlıklarda da blok sonuna eklenir (Pandoc filtresi ve `compiler.js` zaten satır sonundaki kimliği siliyor; başlıklar için çalıştığı test ile doğrulanmalı).
- Kimlik orijinal kopyasında ve çeviri dosyasında aynıdır; eşlemenin tek anahtarı budur.
- **Bölme ve birleştirme serbesttir** (Afif'in kararı). Çevirmen bir orijinal paragrafı birkaç paragrafa bölebilir, birkaç paragrafı birleştirebilir:
  - Bölünen paragrafın sonraki parçaları alt kimlik alır: `^abc123-2`, `^abc123-3`. Editör Enter ile bölmede bunu kendisi yapar.
  - Birleşen blok bütün kimlikleri taşır: `… ^abc123 ^def456`.
  - Eşleme ve denetimler bir orijinal parçayı, ona ait bütün çeviri bloklarıyla (aynı kök kimlik) bir **grup** olarak karşılaştırır. İlerleme orijinal parça sayısı üzerinden sayılır.
  - Kimlikler görünmez ama korunur: atomik aralık olarak tutulur, yanlışlıkla silinmeleri bir işlem süzgeciyle engellenir. Bir kimlik yine de kaybolursa (dış düzenleyici, yapıştırma) "çevrilmemiş / eksik" denetimi onu yakalar; aynı kimlik iki kez görünürse ayrı bir uyarı çıkar.

### 7.5 Çeviri dosyasının başlangıcı

Bağlarken her çeviri bölümü **orijinal bölümün tam kopyası** olarak oluşturulur (Afif'in kararı). Çevirmen paragrafların üzerine yazar. Dipnotlar, `[@atıf]`lar, resim satırları ve kimlikler yerinde kalır.

- **Çevrilmemiş paragraf:** metni (kimlik ve boşluklar dışında) orijinal parçayla birebir aynı olan paragraf.
- **Bilerek aynı bırakılan parçalar** (özel adlar, formüller, resim satırları, özgün dilinde bırakılan alıntılar): çevirmen paragrafı "olduğu gibi çevrildi" diye işaretler; `state.json`'a `{ "state": "same" }` yazılır ve paragraf çevrilmiş sayılır. Başlıklar ve resim satırları ilerleme sayımına zaten girmez. *(Kurucunun kararı.)*

### 7.6 Orijinalde değişen paragraflar

**Yeniden içe aktar** komutu orijinalin yeni hâlini okur ve eski kopya ile hizalar (`translationAlign.js`, saf işlev, birim testli):

1. Bölümler anahtarla eşlenir (Mentegraf orijinalinda düğüm kimliği; Markdown'da başlık metni, olmazsa sıra).
2. Bölüm içinde parçalar önce kimlikle (Mentegraf orijinalinda kimliği olan paragraflar), sonra normalize edilmiş metin üzerinden en uzun ortak alt dizi ile eşlenir. Eşleşmeyen komşu parçalar benzerlik eşiğini geçerse "değişti", geçmezse "eklendi" / "silindi" sayılır.
3. Sonuç:
   - **değişti:** eski kimlik korunur, kopyadaki metin yenilenir. Çeviri paragrafı hâlâ eski orijinal kopyayla birebir aynıysa (yani henüz çevrilmemişse) yeni orijinal metin konur, ama **mavi işaretle** (`[…]{.orig}`) gelir; çevirmen sarı işaret gibi ✓ ile kabul eder. Aksi hâlde çeviriye dokunulmaz ve `state.json`'a eski orijinal metni ile birlikte `stale` yazılır. Bir paragraf ikinci kez eskirse ilk `oldOriginal` korunur (çevirmen en son hangi metne göre çevirdiyse o). *(Kurucunun kararı.)*
   - **eklendi:** yeni kimlik; çeviri dosyasında doğru yere orijinal metnin kopyası eklenir (bu da "çevrilmemiş" sayılır).
   - **silindi:** kopyadan çıkar; çeviri paragrafı **silinmez**, mavi işaretle sarılır ve `state.json`'da `orphan` olarak işaretlenir.
   - **Modül hiçbir zaman orijinal projeye ya da dosyaya yazmaz.** "Orijinal değişti" yalnızca yazarın orijinali kendi projesinde düzeltip çeviri projesine yeniden içe aktarması demektir.
   - Mavi işaret (`.orig`) sarı işaretin (`.mark`) bütün araçlarını kullanır (✓ kabul, ↓ sonraki), ama rengi ve anlamı ayrıdır: sarı = yapay zekâ ya da başkasının önerisi, mavi = orijinalden gelen değişiklik.
   - Yeni ya da silinmiş bölümler: yeni bölüm düğümü ve dosyası eklenir; silinen bölüm planda kalır, "orijinalde yok" diye işaretlenir.
4. Yeniden içe aktarmadan önce `.mentegraf/backups` altına yedek alınır; ardından bir özet gösterilir (kaç değişti, eklendi, silindi).

`state.json`:
```json
{ "abc123": { "state": "stale", "oldOriginal": "Eski orijinal metin…", "since": "2026-12-15" },
  "def456": { "state": "orphan" } }
```
Çevirmen paragrafı güncelleyince iş listesinden "Tamam" der; kayıt silinir. `orphan` için "Tamam" iki seçenek sunar: paragrafı onayla sil, ya da bilerek tut (kayıt `kept` olur). Yazar orijinal kitaptan bütün bir bölümü çıkarırsa (ya da iki bölümü birleştirirse), çevirideki karşılığı silinmez: planda kalır, derlemeye girmez (`include: false`), iş listesinde "orijinalde artık yok" diye görünür; çevirmen silmeye ya da tutmaya kendisi karar verir. *(Kurucunun kararı.)* Orijinal paneli `stale` paragrafta eski ile yeni orijinal arasındaki farkı sözcük düzeyinde gösterebilir (ilk sürümde eski metni bir ipucu kutusunda göstermek yeterli).

### 7.7 Denetimler (iş listesi → Denetim)

Mevcut `audit.js` yapısına yeni alt türler olarak eklenir, ama yalnızca çeviri projesinde çalışır (kodları `translation.js` içinde, `Audit`'e kayıt yoluyla bağlanır):

- **untranslated:** çevrilmemiş ya da çeviri dosyasında bulunmayan kimlikler.
- **stale / orphan:** 7.6.
- **numbers:** orijinal ve çeviri paragrafındaki sayıların (yıllar dahil) kümesi farklı. Binlik ayırıcı farkı (1.000 / 1,000) ve ondalık virgül/nokta normalize edilir.
- **footnotes:** dipnot göndermelerinin sayısı farklı.
- **citations:** `[@anahtar]` kümeleri farklı.
- **glossary:** paragrafın orijinalinda sözlükteki bir terim geçiyor, çevirisinde karşılığı geçmiyor.
- Bugünkü `marks` denetimi (kabul edilmemiş sarı işaretler) çeviri projesinde de çalışır.
- Türkçeye özgü noktalama denetimi yalnızca hedef dil Türkçe ise çalışır.

### 7.8 Sözlük

- `translation/glossary.json`: `[{ "original": "ehven", "target": "satisficing", "note": "" }]`.
- Çeviri projesinde kitap planının altında küçük bir sözlük listesi: ekle, düzenle, sil. Orijinal bölmede seçili sözcükten "Sözlüğe ekle".
- Mentegraf orijinalindan içe aktarırken orijinal projedeki kavram/terim düğümlerinin adları sözlüğe hedefi boş olarak önerilir (isteğe bağlı onay kutusu).
- Orijinal tarafta eşleştirme, ek almış biçimleri (ör. Türkçede) yakalamak için kök başlangıcıyla yapılır (`foldText` + önek). Çeviri tarafında tam sözcük; çeviri dili eklemeli bir dilse orada da önek.

### 7.9 Çift dilli arama ("daha önce nasıl çevirmiştim?")

- Arama kutusu orijinalde ya da çeviride arar; her sonuç **iki paragrafı yan yana** gösterir: orijinal parça ve ona ait çeviri blokları (kimlik grubu üzerinden). Aranan sözcük orijinalde vurgulanır.
- Mevcut metin aramasının (`searchTexts`, harf katlama, bütün sözcük) üzerine kurulur; çeviri projesinde sınıflandırma bölmesinin yerini alan arama bölmesinde durur.
- Sonuca tıklamak iki bölmeyi o paragrafa götürür.
- Sözlükteki bir terime tıklamak aynı aramayı o terimle açar.
- Bu, ticari araçların çeviri belleği "concordance" aramasının karşılığıdır; bulanık eşleme ve TM ilk sürümde yok.

### 7.10 İlerleme

- Bölüm başına: çevrilmiş parça / toplam parça (başlıklar dahil değil), kitap planında yüzde olarak.
- Kitap planı özetinde toplam yüzde; bugünkü sözcük sayısı da kalır.
- Bölüm durumları (Fikir → Taslak → Gözden geçirme → Bitti) çeviri projesinde de kullanılır.

### 7.11 Derleme

Bugünkü derleme (DOCX, EPUB, tek Markdown) olduğu gibi çalışır; kimlikler zaten siliniyor. `stale`, `orphan` ya da çevrilmemiş paragraf varken derleme bir uyarı verir ama engellemez.

## 8. Uygulama sırası (önerilen)

1. Proje türü (`kind`), arayüzü gizleme/gösterme, boş çeviri projesi.
2. İçe aktarma: Mentegraf projesi ve Markdown, parçalama, kimlik verme, `original/` ve çeviri dosyaları.
3. Yan yana iki bölme, salt okunur orijinal, paragraf eşleme, kimlik gizleme.
4. İlerleme ve "çevrilmemiş" denetimi.
5. Yeniden içe aktarma ve hizalama (`stale`, `orphan`, eklenen).
6. Diğer denetimler, sözlük ve çift dilli arama.

Her adım ayrı dal ya da en azından ayrı kayıtlar; 1 ve 2 ilk birleştirme olabilir.

## 9. Kurucuya bırakılanlar

- Gizlenecek arayüz öğelerinin tam listesi ve CSS düzeni (bir `body.translation` sınıfı önerilir).
- Benzerlik eşiğinin değeri ve normalizasyon ayrıntıları (testlerle belirlenir).
- Orijinal bölmede eski/yeni farkının nasıl gösterileceği (ilk sürümde ipucu kutusu yeter).
- `kind` bilmeyen eski Mentegraf sürümlerinde açılan çeviri projesinin davranışı: bozulmaması yeterli; uyarı gerekmez.
- Arayüz metinlerinin İngilizce karşılıkları (`src/lang`).
- Mavi işaretin (`.orig`) dışa aktarımda nasıl davranacağı: kabul edilmemiş sarı işaretle aynı kural uygulanır.

## 10. Test

- `translationAlign.js` ve parçalama için birim testler (değişti / eklendi / silindi, kimliği olan ve olmayan orijinal, başlık düzeyi seçimi).
- `projectStore` testlerine: `kind` ve `translation` alanlarının gidiş-dönüşü, eski projelerin etkilenmemesi.
- Derleme testi: başlıklarda ve paragraflarda kimliklerin çıktıya sızmadığı (Pandoc testleri için yeni Pandoc PATH'in önünde).
- Elle deneme: *Sezginin Gizli Mantığı* projesinin bir kopyasından çeviri projesi kurmak; orijinalde bir paragrafı değiştirip yeniden içe aktarmak.
