# Çeviri modülü, 2. bölüm: ilerleme, "olduğu gibi", çeviride atlama: tasarım

3 Aralık 2026. Ana tasarım: `2026-12-01-ceviri-modulu-design.md` (§7.5, §7.7, §7.10). Bu belge 2. bölümün kararlarını ekler.

## Amaç

Çevirmen her bölümde ne kadar iş kaldığını görmeli; bilerek değiştirmediği paragrafları ve bilerek çevirmediği paragrafları kayda geçirebilmeli. Bugün bir paragraf silinemiyor (kimliği korunuyor) ve aynen bırakılan bir paragraf sonsuza kadar "çevrilmemiş" görünüyor.

## Kararlar

### Paragraf durumları

Orijinal'deki her paragraf (başlıklar hariç; kimliği olan metin, alıntı, liste, dipnot blokları) çeviride şu durumlardan birindedir:

| Durum | Ne zaman | İlerlemede |
|---|---|---|
| çevrildi | çevirideki bloğu (ya da kök kimliği aynı blokları) Orijinal'den farklı | bitti |
| olduğu gibi | çevirmen "olduğu gibi çevrildi" dedi | bitti |
| atlandı | çevirmen "çeviride atla" dedi | bitti |
| çevrilmemiş | çevirideki bloğu Orijinal'le birebir aynı | kalan |
| kayıp | çeviride bu kimlikte blok yok, atlandı da işaretlenmemiş | kalan |

Başlıklar ilerlemeye girmez (ana tasarım §7.10).

### İşaretlerin yeri

"Olduğu gibi" ve "atlandı" işaretleri bölüm düğümünün verisinde durur: `trMarks: { same: [kök kimlikler], omit: [kök kimlikler] }`. Böylece kaydetmeyle, geri al / yinele ile ve yedeklerle birlikte gider; yeni bir dosya gerekmez. (Ana tasarımdaki `translation/state.json` 3. bölümde "orijinal değişti" kayıtları için yine düşünülecek; 2. bölüm onu gerektirmiyor.)

### Komutlar (yalnızca çeviri projesinde, Çeviri bölmesinin araç çubuğunda)

- **Olduğu gibi** (⚌ ya da benzeri): imlecin olduğu paragrafı "olduğu gibi çevrildi" yapar; tekrar basmak geri alır.
- **Çeviride atla**: imlecin olduğu paragrafı çeviriden çıkarır ve "atlandı" diye kaydeder. Aynı kökten bölünmüş parçalar (`^kök-2`) birlikte gider. Geri al (Ctrl+Z) hem metni hem işareti geri getirir.
- **Geri getir**: Orijinal bölmesinde atlanmış bir paragrafa tıklanınca etkin olur; Orijinal paragrafın kopyasını çeviride doğru yere (Orijinal sırasındaki önceki paragrafın ardına) koyar ve "atlandı" işaretini kaldırır.

### Görünüm

- Çeviri bölmesinde: çevrilmemiş paragrafların solunda gri, "olduğu gibi" paragrafların solunda yeşil ince çizgi.
- Orijinal bölmesinde: atlanmış paragraflar soluk ve üstü çizili.
- Kitap planında, çeviri projesinde sözcük sayısının yerine bölümün yüzdesi (bitti / toplam); plan özetinde kitabın toplam yüzdesi.

### İş listesi (Denetim)

- **Çevrilmemiş**: bölüm başına bir madde ("%n paragraf çevrilmedi"); tıklamak sıradaki çevrilmemiş paragrafa gider.
- **Kayıp**: bölüm başına bir madde; tıklamak Orijinal'deki paragrafı gösterir; "Geri getir" ile düzelir.
- Atlanan paragraflar iş listesinde madde olmaz (bilinçli bir karar); Orijinal'de soluk görünür ve oradan geri getirilir.

### Denetimler ve imla

"Olduğu gibi" paragraflar da çevrilmemişler gibi iş listesi denetimlerinden ve editör imlasından çıkarılır. Ana süreç işaretleri kaydedilmiş düğüm dosyalarından okur; kaydedilmemiş bir işaret bir sonraki kayıtta denetime yansır.

### Hesap nerede

Saf işlev `TranslationCore.progress(çeviriMetni, orijinalMetni, işaretler) -> { total, done, untranslated, missing, omitted, same }` (kimlik listeleriyle). Ana süreç bütün bölümler için bunu hesaplar (`translation-progress`, açık metinlerin kaydedilmemiş hâlleriyle); arayüz kitap planı ve iş listesi için kullanır.

## Hedef olmayanlar

- Orijinal'i yeniden içe aktarma, "orijinal değişti", mavi işaret (3. bölüm).
- Sayı / dipnot / atıf / sözlük denetimleri (4. bölüm).

## Başarısızlık sayılacaklar

- Atlanan bir paragrafın sessizce kaybolması (geri getirilemez olması) ya da kayıp bir paragrafın ilerlemede "bitti" sayılması.
- Normal projelerde kitap planının ya da iş listesinin değişmesi.
