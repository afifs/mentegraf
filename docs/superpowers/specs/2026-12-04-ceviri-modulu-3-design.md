# Çeviri modülü, 3. bölüm: Orijinal'i yeniden içe aktarma: tasarım

4 Aralık 2026. Ana tasarım: `2026-12-01-ceviri-modulu-design.md` §7.6. Bu belge 3. bölümün kararlarını ekler; ana tasarımdan ayrıldığı yerler belirtilmiştir.

## Amaç

Yazar Türkçe kitabı kendi projesinde düzelttikçe İngilizce baskı eskir. "Orijinali yeniden içe aktar" komutu Orijinal'in yeni hâlini okur, eski kopyayla paragraf paragraf hizalar ve çeviride neyin etkilendiğini gösterir. Çeviriye hiçbir zaman sessizce yazılmaz; Orijinal'e hiç yazılmaz.

## Akış

1. **Çeviri projesinde** Dosya → **Orijinali yeniden içe aktar…** (normal projelerde görünmez).
2. Kaydedilmemiş değişiklik varsa: "Önce kaydedin" denir, işlem yapılmaz.
3. Orijinal, `original/original.json`'daki yerinden okunur (Mentegraf projesi ya da Markdown dosyası). Bulunamazsa yeri sorulur ve yeni yer kaydedilir. Markdown'da bölüm düzeyi ilk içe aktarmadaki düzeydir.
4. Önce yedek alınır (proje yedeği + değişen metinlerin yedeği).
5. Hizalama yapılır, dosyalar yazılır, proje yeniden açılır, bir özet gösterilir: kaç paragraf değişti, eklendi, silindi; kaç bölüm eklendi, çıktı.

## Hizalama

- **Bölümler:** Mentegraf kaynağında düğüm kimliğiyle; Markdown'da başlıkla, olmazsa sırayla.
- **Paragraflar:** Eski kopyanın kimlikli blokları ile yeni Orijinal'in blokları, normalize edilmiş metinleri üzerinden en uzun ortak alt diziyle eşlenir (birebir aynı olanlar kimliğini korur). Eşleşmeyen aralıklarda, benzerliği eşiği geçen çiftler "değişti" (eski kimlik korunur), kalanlar "eklendi" (yeni kimlik) ya da "silindi" sayılır. Başlıklar da hizalanır.
- Yeni Orijinal'de zaten kimliği olan paragraflar (Mentegraf projesinde iddia/soru için konmuş) önce kimlikle eşlenir.

## Sonuçlar

| Orijinal'de | Çeviri paragrafı çevrilmemişse | Çeviri paragrafı çevrilmişse ("olduğu gibi" dahil) |
|---|---|---|
| değişmedi | dokunulmaz | dokunulmaz |
| değişti | yeni metin **mavi işaretle** konur: `[yeni metin]{.orig} ^kimlik` | **dokunulmaz**; paragraf "Orijinal değişti" olur |
| eklendi | — | çeviride doğru yere Orijinal'in kopyası **mavi işaretle** eklenir (çevrilmemiş sayılır) |
| silindi | çeviri paragrafı **silinmez**; "Orijinal'de silindi" olur | aynı |

Bölümler: Orijinal'e eklenen bölüm çeviri planına eklenir (yeni düğüm, Orijinal kopyası, mavi işaretli çeviri dosyası). Orijinal'den çıkan bölüm çeviri planında kalır, derlemeye girmez (`include: false`) ve iş listesinde "Orijinal'de artık yok" diye görünür.

## Mavi işaret

- `[…]{.orig}`: Orijinal'den gelen değişiklik. Sarı işaretin (`{.mark}`) bütün araçlarıyla çalışır: ✓ kabul eder (sarmalayıcıyı kaldırır), ↓ sonrakine gider; rengi mavidir.
- Mavi işaretli paragraf **çevrilmemiş** sayılır: karşılaştırmada sarmalayıcı yok sayılır. Kabul etmek onu çevrilmiş yapmaz; yalnızca "gördüm" demektir.
- İş listesindeki "kabul bekleyen işaret" denetimi yalnızca sarıyı sayar; mavi, "çevrilmemiş" maddesinin içindedir.

## "Orijinal değişti" ve "Orijinal'de silindi"

- **Orijinal değişti:** çeviri paragrafının solunda turuncu çizgi; üzerine gelince eski Orijinal metni görünür (ipucu). Orijinal bölmesindeki paragraf da turuncu. İş listesinde bölüm başına bir madde. Araç çubuğunda **Güncelledim** (✓ benzeri) düğmesi imlecin olduğu paragrafın kaydını siler. Kayıt bölüm düğümünde: `trMarks.stale: { kök: eski Orijinal metni }` (ana tasarımdaki `state.json` yerine; 2. bölümle aynı yer). Aynı paragraf ikinci kez değişirse ilk eski metin korunur.
- **Orijinal'de silindi:** çeviride kökü yeni Orijinal'de olmayan paragraflar (kayıt gerekmez, hesaplanır). Solunda kırmızımsı çizgi, iş listesinde madde. Kaldırmak için ⊘ (çeviride atla) kullanılır; tutmak istenirse madde "bilinçli" yapılır.
- İlerleme: "Orijinal değişti" paragraflar bitti sayılmaz (yeniden bakılması gerekir); "Orijinal'de silindi" paragraflar toplamı etkilemez.

## Pandoc ayrıntıları (1. bölümden ertelenen karar)

Markdown kaynağı yeniden içe aktarılacağı için şimdi karara bağlanır: yalnızca `:::` satırlarından oluşan bloklar, `* * *` / `***` / `---` ayraçları ve girintili kod blokları kimlik almaz ve paragraf sayılmaz.

## Hedef olmayanlar

- Eski ile yeni Orijinal arasındaki farkın sözcük düzeyinde renkli gösterimi (ilk sürümde ipucunda eski metin yeter).
- Derlemede uyarı (ana tasarım §7.11; ayrı küçük iş).
- 4. bölüm denetimleri.

## Başarısızlık sayılacaklar

- Çevrilmiş bir paragrafın üzerine yazılması ya da bir çeviri paragrafının silinmesi.
- Orijinal'e herhangi bir yazma.
- Kaydedilmemiş bir düzenlemenin içe aktarmayla kaybolması.
