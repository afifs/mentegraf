# Çeviri modülü, 4a: sözlük, çeviri denetimleri, sözlüklerde bakma: tasarım

4 Aralık 2026. Ana tasarım: `2026-12-01-ceviri-modulu-design.md` §7.7–7.8. 4. bölüm ikiye ayrıldı: **4a** (bu belge: sözlük, denetimler, dış sözlüklerde bakma) ve **4b** (çift dilli arama, §7.9; sözlüğe dayandığı için sonra).

## Amaç

Çevirmen kitabın terimlerini tutarlı çevirmek, sayıların, dipnotların ve atıfların çeviride kaybolmadığından emin olmak ister. 4a bunları iş listesine getirir ve terim kararlarının tutulduğu bir sözlük verir. Ölçüt: Afif'in "Sezginin Gizli Mantığı" İngilizce çevirisinde iş listesi gerçek sorunları gösterir, yanlış alarmla dolmaz.

## Hedefler

1. Çeviri projesine özel bir sözlük: Orijinal terim, karşılığı, not.
2. Sözlüğü başlatmak için öneriler: Orijinal projenin kavram ve terim düğümleri, Orijinal metindeki "(İng. …)" karşılıkları. Yazar işaretlediklerini alır.
3. İş listesinde dört yeni denetim: sayılar, dipnotlar, atıflar, sözlük.
4. Seçili sözcüğü Tureng, TDK ya da Cambridge'de tarayıcıda açmak.

## Hedef olmayanlar

- Çift dilli arama (4b).
- Wiktionary (kaikki.org) verisinden karşılık önerisi: sonra; zenginleştirme iç sözlüğün işi.
- Projeler arası ortak sözlük: sonra; çeviri projesi açılırken "başka bir projenin sözlüğünü al" diyalogu olabilir.
- Herhangi bir sözlük sitesinin API'si (Tureng'in açık API'si yok; Cambridge'inki başvuruya bağlı, deneme amaçlı lisans; TDK'nın JSON adresi belgelenmemiş).
- Özel ad denetimi; yazıyla yazılmış sayılar ("iki" / "two"); bulanık eşleme, çeviri belleği; TBX/TMX dışa aktarma.

## Başarısızlık sayılacaklar

- Normal (çeviri olmayan) projelerde bu bölümden herhangi bir şeyin görünmesi.
- Orijinal'e ya da Orijinal kopyasına (`original/`) yazılması.
- Sözlükte yapılan bir değişikliğin kaybolması (kayıt, Farklı Kaydet, yedek).
- İş listesinin yanlış alarmla dolması: sayı biçimi (1.000 / 1,000), dipnot etiketleri, yıllar, resim ve çapraz göndermeler yüzünden ya da çevrilmemiş paragraflar yüzünden.

## Yaklaşım (seçilen: A)

| | Yaklaşım | Artısı | Eksisi |
|---|---|---|---|
| **A** | Çeviri projesinde ayrı dosya `translation/glossary.json`; denetimler `translationCore`'da saf işlevler | Sade, çeviriye özel, kolay test | Haritadan ayrı (çeviri projesinde harita zaten yok) |
| B | Sözlük kayıtları çeviri projesinde "terim" düğümleri | Düğüm altyapısı hazır | Harita gizliyken düğümü sözlük gibi göstermek için ayrı arayüz; karşılık/not düğüm biçimine zorla sığar |
| C | Uygulama ayarlarında projeler arası tek sözlük | Beş kitaplık dizinde ortak terimler | Hangi kitapta nasıl çevrildiği karışır; ana tasarımda bilerek dışarıda |

Afif A'yı seçti; C ileride çeviri projesi açılırken bir diyalogla gelebilir.

## Sözlük

### Kayıt

`translation/glossary.json` (çeviri projesinin klasöründe):

```json
{ "version": 1, "terms": [ { "id": "g1a2b3", "original": "ehven", "target": "satisficing", "note": "", "exact": false } ] }
```

- `target` birden çok karşılık tutabilir, `;` ile ayrılır ("tahmin hatası" → "prediction error; predictive error"). Karşılıklardan biri çeviride geçerse yeter.
- Karşılığı boş kayıt geçerlidir (henüz karar verilmemiş); denetime girmez.
- Dosya `atomicWrite` ile yazılır, eski hâli metin yedeklerine alınır. Farklı Kaydet `translation/` klasörünü de kopyalar. Proje kaydedilmese de sözlük değişikliği hemen diske yazılır (kendi dosyası, kendi kaydı).

### Arayüz

- Kitap planının altında açılır-kapanır **Sözlük (n)** bölümü. Her satır: `Orijinal → karşılık` (karşılık boşsa soluk "—"). Satıra tıklamak küçük bir düzenleme formu açar: Orijinal, karşılık, not, "tam sözcük" kutusu, Sil. Üstte **+** (yeni kayıt) ve **Önerileri getir…**.
- Orijinal bölmede bir sözcük ya da söz öbeği seçip sağ tık → **Sözlüğe ekle**: form, Orijinal alanı dolu açılır.
- Liste Orijinal terime göre alfabetik (Türkçe harf sırası, `localeCompare` ile).

### Öneriler

**Önerileri getir…** bir pencere açar. Öneriler iki kaynaktan gelir, kaynakları etiketli:

1. **Haritadan:** Orijinal Mentegraf projesinin (yalnızca okunur) `concept` ve `term` türündeki düğümlerinin adları; karşılık boş. Orijinal bir Markdown dosyasıysa bu kaynak yoktur.
2. **Metinden:** Orijinal kopyadaki (`original/`) "(İng. *karşılık*)" ve "(İng. karşılık)" kalıpları. Karşılık hazır gelir. Orijinal terim olarak parantezden önceki 1–3 sözcük önerilir. Bu tahmin her zaman doğru olmadığı için ("kısıtlamalardan → constraints") Orijinal alanı pencerede düzenlenebilir ve bulunduğu cümle parçası yanında gösterilir.

- Sözlükte zaten olan terimler (harf katlamalı karşılaştırma) önerilmez. Aynı terim iki kaynaktan geliyorsa tek satır, metindeki karşılıkla.
- Her satırda onay kutusu; varsayılan işaretsiz. **Ekle** yalnızca işaretlileri sözlüğe yazar.
- Kalıp, Orijinal'in diline göre dil modülünden gelir (Türkçe: `İng.`). Kalıbı olmayan dilde bu kaynak boştur.

### Eşleme

- **Orijinal tarafta:** harf katlamalı (`foldText`: ı/i, şapkalar, büyük-küçük) ve sözcük başından. Çok sözcüklü terimde sözcükler sırayla ve aralarında yalnızca boşluk; Türkçe gibi eklemeli dilde **son sözcük önek** olarak eşlenir ("tahmin hatası" → "tahmin hatasının").
- **Çeviri tarafında:** hedef dilin modülüne göre. Eklemeli dil (Türkçe) Orijinal taraftaki gibi önekle eşlenir. İngilizce'de son sözcük tam sözcük ya da şu eklerden biriyle eşlenir: `s`, `es`, `'s`, `’s`, `ed`, `d`, `ing`.
- **Ek sınırı** (eklemeli dilde önekle eşlemede): Afif'in kararıyla 5 harfle başlandı. Kitapta denenince 5 harfin türetilmiş sözcükleri de yakaladığı görüldü ("zihin" → "zihinsel", "anlatı" → "anlatıyor", "değer" → "değerli"). Bu yüzden Türkçe modülü terimden sonra yalnızca **çekim eklerini** kabul eder: çoğul, iyelik, hâl, ek-fiil (sıçramasının, modeliydi, çerçevelerimizden). Yapım ekleri kabul edilmez (-sel, -li, -ci, -ma, -yor, -ken…). Bu dilbilgisi olduğu için uzunluk sınırı 12 harfe çıkarıldı (kitaplarımızdaki). Ek-fiil sert ünsüzden sonra da tanınır (süreçtir, kitaptı); tamlama terimleri çoğulda da bulunur (tahmin hatası → tahmin hataları). Ünlü düşmesi (zihin → zihni, akıl → aklı) tanınmaz; gerekirse ikinci biçim ayrı terim olarak eklenir.
- **İngilizce:** son sözcüğe `s, es, 's, ed, d, ing` ekleri ve düzenli değişimler (theory → theories, estimate → estimating, analysis → analyses) kabul edilir; düzensiz biçimler (mouse → mice) karşılık alanına `;` ile eklenir.
- **Ünsüz yumuşaması** (Türkçe): terim p, ç, t, k ile bitiyorsa son harfi b, c, d, ğ/g olan biçimi de eşlenir ("kitap" → "kitabı", "tuzak" → "tuzağı"). *(Benim kararım.)*
- **Tam sözcük** kutusu: her kayıtta `"exact": true` olabilir; işaretliyse o terim iki tarafta da yalnızca tam sözcük olarak eşlenir (çok sözcüklüde bütün sözcükler). Ek sınırının yanılttığı terimler için. *(Afif'in kararı.)*
- **Bütün bu kurallar dil modülündedir, eşleme kodunda değil.** Ek sınırı, ünsüz yumuşaması ve "İng." kalıbı Türkçe modülüne aittir; başka bir dil (ör. Almanca) kendi modülünde kendi kurallarını verir. Modülü olmayan ya da kural vermeyen dilde terim yalnızca tam sözcük olarak eşlenir.
- Dil modülü yeni bir alan verir: `termSuffixes` (dizi; İngilizce için yukarıdaki) ya da `agglutinative: true` ve `softening` (Türkçe).

## Denetimler

### Hangi paragraflara

Bir Orijinal paragrafı ile ona ait bütün çeviri blokları (aynı kök kimlik; bölünmüş parçalar birlikte, birleştirilmiş blok kendi kökleriyle) bir **grup** olarak karşılaştırılır. Yalnızca **çevrilmiş** gruplar denetlenir; "çevrilmemiş", "olduğu gibi", "atlandı", "kayıp" olanlar denetlenmez. "Orijinal değişti" paragraflar da denetlenmez (iş listesinde zaten maddeleri var; yeni Orijinal'e karşı sayı ve terim farkları aynı paragrafı ikinci kez işaretlerdi); "Güncelledim" denince denetime girerler. "Orijinal'de silindi" paragrafların karşılaştırılacak Orijinal'i yoktur, denetlenmez. *(Benim kararım.)* Mavi işaretli metin çevrilmemiş sayıldığı için o da girmez. Başlıklar da gruptur ve denetlenir.

Karşılaştırmadan önce iki taraftan şunlar çıkarılır: paragraf kimlikleri (`^…`), bağlantı adresleri (`](…)`), resim satırları, `{#…}` öznitelikleri, kod. Sayı, dipnot ve atıf denetimleri her biri kendi bulduğunu kendi çıkarır.

### Sayılar

- Her dil modülü sayı biçimini verir: `numberFormat: { group: '.', decimal: ',' }` (Türkçe), `{ group: ',', decimal: '.' }` (İngilizce). Yalnızca rakam dizileri okunur; değer olarak normalize edilir (1.000,5 ile 1,000.5 aynı).
- Belirsiz durum: Türkçede "1.000" binlik, İngilizcede "1.000" ondalık olabilir. Kural: grup ayırıcısının ardından tam üç rakam geliyorsa ve ondalık okumayla sonuç farklıysa, iki okuma da kabul edilir (karşı taraftaki sayıyla hangisi tutarsa).
- Sıra sayıları: Türkçe "19." ile İngilizce "19th" aynı sayı; sayının ardındaki nokta ve `st/nd/rd/th` atılır.
- Yüzde, aralık ("1914–1918") ve saat ("10.30" / "10:30") içindeki sayılar ayrı ayrı sayılır.
- Karşılaştırma **küme** üzerinden: Orijinal'de olup çeviride olmayan ve çeviride olup Orijinal'de olmayan değerler. İkisi de boşsa sorun yok.
- Dipnot etiketlerindeki, atıf anahtarlarındaki, çapraz göndermelerdeki (`@fig:…`), adreslerdeki ve kimliklerdeki rakamlar sayılmaz.

### Dipnotlar

Gruptaki dipnot göndermelerinin (`[^etiket]`) etiket kümeleri karşılaştırılır. Çeviri Orijinal'in tam kopyasıyla başladığı için etiketler aynıdır. Eksik etiket: göndermenin çeviride kaybolduğunu gösterir; fazla etiket: başka paragraftan taşınmış ya da yanlışlıkla çoğaltılmış gönderme. Dipnot tanımları (`[^x]: …`) kendi paragraflarıdır ve normal çeviri paragrafı gibi denetlenir.

### Atıflar

Gruptaki `@anahtar` kümeleri karşılaştırılır (köşeli parantez içinde ya da dışında; Pandoc sözdizimi). Çapraz göndermeler (`@fig:`, `@tbl:`, `@res:`, `@sec:`…) de dahil, çünkü onların kaybolması da sorun. E-posta adresleri (`a@b.c`) sayılmaz.

### Sözlük

Karşılığı dolu her terim için: Orijinal grupta terim geçiyorsa ve çeviride karşılıklarından hiçbiri geçmiyorsa sorun. Aynı terim paragrafta birkaç kez geçse de bir kez sayılır.

### İş listesinde

- `sub: 'trans'` altında, bölüm başına denetim türü başına bir madde, mevcut çeviri maddeleri gibi: **Sayılar tutmuyor (n)**, **Dipnot göndermesi farklı (n)**, **Atıf farklı (n)**, **Sözlük terimi karşılanmamış (n)**. Anahtarlar `tr:n:`, `tr:f:`, `tr:c:`, `tr:g:` + bölüm yolu.
- Her isabet çeviri paragrafına götürür ve kısa bir açıklama taşır: hangi sayı, etiket, anahtar ya da terim eksik ya da fazla ("1847 yok", "fazla: 1848", "[^3] yok", "@kahneman2011 yok", "ehven → satisficing yok").
- Madde "bilinçli" yapılınca bugünkü gibi o bölüm için gizlenir (2. bölümden ertelenen konu; burada değişmez).
- Denetimler bugünkü çeviri ilerlemesiyle birlikte ana süreçte hesaplanır (`translationStore.progress` sonucuna eklenir), editördeki kaydedilmemiş metinlerle (`overrides`) ve işaretlerle. Sözlük ana süreçte dosyadan okunur.

## Sözlüklerde bakma

- Çeviri projesinde, Orijinal ya da Çeviri bölmesinde sağ tık menüsüne, **seçili metin varsa** (yoksa imlecin altındaki sözcük) bir **Sözlükte bak** alt menüsü eklenir:
  - **Tureng:** her iki tarafta, dil çifti Tureng'in desteklediği bir çiftse (Türkçe-İngilizce, Almanca-İngilizce, İspanyolca-İngilizce, Fransızca-İngilizce).
  - **TDK:** o bölmenin dili Türkçeyse.
  - **Cambridge:** o bölmenin dili İngilizceyse.
- Seçilen öğe sözcüğü sistemin tarayıcısında açar (`shell.openExternal`). Adresler bir tabloda tutulur; uygulayıcı her adresin bugün çalıştığını doğrular.
- Normal projelerde bu alt menü görünmez.
- İmla önerisi menüsü (yanlış yazılmış sözcükte açılan) olduğu gibi kalır; "Sözlükte bak" onun yanına eklenir.

## Kodun yeri

- `src/translationCore.js`: sayı, dipnot, atıf, terim çıkarma ve grup karşılaştırması (saf işlevler; dil modülü bilgisi parametreyle gelir).
- `src/languages/*.js`: `numberFormat`, `termSuffixes` / `agglutinative`, öneri kalıbı (`glossHint`, Türkçe için `İng.`).
- `src/translationStore.js`: sözlüğü okuma/yazma, öneriler, `progress` içine denetimler.
- `src/glossaryPanel.js` (yeni; `src/glossary.js` zaten var ve sözlük/dizin dışa aktarımını yapıyor, ona karışmaz): Sözlük bölümü, form, öneriler penceresi, "Sözlüğe ekle".
- `src/audit.js`: dört yeni madde.
- `src/main.js`: IPC, sağ tık menüsüne "Sözlükte bak" ve "Sözlüğe ekle".
- `src/projectStore.js`: Farklı Kaydet'te `translation/` kopyası.

## Uygulayıcıya bırakılanlar

- Sözlük formunun ve öneriler penceresinin ayrıntılı görünümü (mevcut diyalog ve kitap planı biçemiyle uyumlu, açık zemin).
- Sayı çıkarma düzenli ifadelerinin ayrıntıları (yukarıdaki kurallarla ve testlerle).
- Tureng, TDK ve Cambridge'in güncel arama adresleri.
