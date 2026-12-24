# Proje klasörü ve kaydetme ^t1oomi

## Yeni proje, açma, kaydetme ^4rf2ne

**Dosya → Yeni proje** önce ne yazdığınızı sorar: boş harita, araştırma kitabı, makale, blog dizisi, roman, polisiye roman ya da öykü. Boş harita dışındaki her şablon bir kitap planı (kısımlar ve bölümler), bölümlere bağlı birkaç başlangıç düğümü, bir kategori ağacı ve gerekirse kendi metin şablonlarını getirir. Araştırma kitabında kitabın sorusu ve ana tezi Giriş'e bağlı gelir. Romanda karakterler, mekân, tema ve olay örgüsünün dönüm noktaları bulunur. Polisiyede "Katil kim?" bir soru, ipuçları ve yanlış izler de iddia olarak gelir. Bunların hepsini sonradan değiştirebilirsiniz. Esc boş haritayla başlar. ^ix2hys

Yeni projeyi ilk kez **Kaydet** (Ctrl+S) ile kaydettiğinizde Mentegraf bir klasör adı sorar ve projeyi o klasöre yazar. Sonraki kayıtlar aynı klasöre gider; yalnızca değişen dosyalar yeniden yazılır. ^z2b96z

**Dosya → Aç** ile bir proje klasöründeki `project.mentegraf` dosyasını seçersiniz. Eski, tek dosyalı `.mentegraf` ve `.json` projeleri de açılır: Mentegraf bunları yeni klasör biçimine dönüştürüp bir kopya oluşturur, orijinal dosyaya dokunmaz. ^1azi4i

## Klasörün içi ^69t6a2

```
Kitabım/
  project.mentegraf      ayarlar, düğüm ve bağlantı türleri, dışa aktarma ayarları
  graph/nodes/           her düğüm için bir .json dosyası
  graph/edges.json       bağlantılar
  graph/layout.json      düğümlerin haritadaki yerleri
  graph/manuscript.json  kitap planı
  graph/categories.json  kategori ağacı
  manuscript/            bölüm metinleri (Markdown)
  notes/                 diğer düğümlerin metinleri
  assets/                şekiller ve CSV tablolar
  exports/               derlenmiş kitaplar
  .mentegraf/backups/    otomatik yedekler
```

Bu düzen bilinçli olarak basittir: her şey düz metin, her dosya küçük. Bir eşitleme aracı (ör. Seafile) iki bilgisayar arasında yalnızca değişen dosyaları taşır; iki ayrı değişiklik çakışırsa çakışma kopyası Mentegraf tarafından açılışta bildirilir. ^guvzfm

## Güvenlik ağı ^hb80ts

Mentegraf veri kaybına karşı üç katman tutar: ^3yc1yl

- **Güvenli yazma.** Her dosya önce geçici bir dosyaya yazılır, sonra eskisinin yerine konur; yazma sırasında elektrik kesilse bile yarım dosya kalmaz.
- **Yedekler.** Her kayıtta haritanın bir yedeği `.mentegraf/backups` klasörüne alınır; bir metnin üzerine yazılmadan önce de eski hâli saklanır. En yeni üç yedek her zaman durur; daha eskiler on dakikada bir olacak biçimde seyreltilir (harita için en çok 20, her metin için en çok 10 sürüm). Böylece otomatik kayıt dakikada bir çalışsa da birkaç saat geriye dönülebilir.
- **Kurtarma.** Kaydedilmemiş değişiklikler 30 saniyede bir ayrı bir kurtarma dosyasına yazılır. Program beklenmedik biçimde kapanırsa bir sonraki açılışta bu değişiklikleri geri yüklemeyi önerir. ^a7sux4

**Otomatik kayıt** açıkken (Dosya → Otomatik kaydet, varsayılan olarak açık) değişiklikler dakikada bir ve pencereden ayrıldığınızda kendiliğinden kaydedilir; siz yazarken birkaç saniye beklenir. Henüz bir klasörü olmayan yeni proje otomatik kaydedilmez, ilk kez Kaydet demeniz gerekir. Kayıt anında sağ üstteki küçük nokta bir an yanar. ^zh2qpv

Kaydedilmemiş değişiklik varken programı kapatmaya çalışırsanız Mentegraf sorar; metin bölmesinin alt çubuğunda "kaydedilmedi" yazısı da aynı durumu gösterir. ^6cpa0c

## Ayarlar ^7fqx4h

⚙ düğmesi ayarları açar. Burada düğüm türlerini (renk, ad, simge), bağlantı türlerini ve dışa aktarma ayarlarını (atıf stili, Word şablonu, belge dili) düzenlersiniz. Bu ayarlar projeye kaydedilir; her kitap kendi türlerini ve stilini taşır. ^wkznxr

## Güncellemeler ^uumgqa

Mentegraf açılışta ve açık kaldığı sürece günde bir kez yeni bir sürüm çıkıp çıkmadığına bakar. Bunun için yalnızca GitHub'a son sürümü sorar; sizinle ya da projenizle ilgili hiçbir bilgi gönderilmez. Yeni sürüm varsa sağ altta küçük bir bildirim çıkar: sürüm numarası, sürüm notlarının başlıkları ve üç düğme. **İndir** sürüm sayfasını tarayıcıda açar, **Sonra** bir sonraki denetimde yeniden hatırlatır, **Bu sürümü atla** o sürüm için bir daha sormaz. ^6bbk01

**Yardım → Güncellemeleri denetle** istediğiniz an bakar ve sonucu her durumda söyler. **Yardım → Güncellemeleri otomatik denetle** kutusunun işaretini kaldırırsanız Mentegraf kendiliğinden bakmaz. İnternet yoksa otomatik denetim sessizce atlanır. ^q041gb

Mentegraf açık kaynaklıdır ve GNU GPL 3 (ya da sonraki bir sürümü) ile dağıtılır. ^2c0qb4

## Kılavuz ve geri bildirim ^yqv8yt

**Yardım → Kılavuz** (F1) bu kılavuzu tarayıcıda açar; web’deki kılavuz, kılavuz değiştikçe güncellenir. Her sayfanın sonunda **Bu sayfa hakkında geri bildirim gönder** düğmesi vardır. **Yardım → Geri bildirim gönder** de e-posta programınızda bir ileti açar: konu ve Mentegraf’ın sürümü hazır yazılıdır, siz ne yaptığınızı, ne beklediğinizi ve ne olduğunu yazarsınız. İleti siz göndermeden hiçbir yere gitmez. ^fmwjbo
