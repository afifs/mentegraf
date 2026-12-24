# Şekiller ve tablolar ^gzg6oi

Bir görsel ya da tablo metne hangi yoldan girerse girsin, Mentegraf onu haritada bir **Şekil**, **Resim** ya da **Tablo** düğümüne dönüştürür. Böylece bir şeklin hangi bölümlerde kullanıldığı, hangi kavramlarla ilgili olduğu da haritanın parçası olur. ^iqv0lg

## Eklemenin üç yolu ^8qcge7

- **Yapıştırmak:** bir ekran görüntüsünü ya da kopyalanmış bir görseli metne yapıştırın (Ctrl+V).
- **Sürükleyip bırakmak:** bir görsel ya da CSV dosyasını metnin üzerine bırakın.
- **Seçici:** araç çubuğundaki görsel düğmesi (Ctrl+Shift+G) mevcut şekil ve tabloları listeler; aranabilir. Her satırda iki düğme vardır: **Ekle** şekli imlecin olduğu yere koyar, **Atıf** ona bir atıf yazar. Alttaki düğmelerle yeni görsel ya da CSV seçebilirsiniz. ^cmp50z

Her yolda dosya projenin `assets/` klasörüne kopyalanır, düğüm metnin düğümüne bağlanır ve metne standart Markdown yazılır: ^h85kr0

```
![Libet deneyi](../assets/sekil-1-libet-deneyi.png){#fig:libet}
```

Haritada kendiniz bir düğüm oluşturup türünü Şekil ya da Tablo yaparsanız, düğüm panelinde dosya seçme düğmesi belirir; dosyası olan düğümlerde **Değiştir** ile görsel yenilenir. ^ya7vmo

## Şekil ve resim ^x752l6

Çizimler, çizelgeler ve diyagramlar **Şekil**; fotoğraflar ve baskı levhaları **Resim** olur. İkisi ayrı numaralanır: "Şekil 1, Şekil 2…" ve "Resim 1, Resim 2…". Seçicideki **+ Resim (fotoğraf)…** düğmesi görseli doğrudan resim olarak ekler; yapıştırılan ya da sürüklenen görseller şekil olarak gelir. Bir şekli sonradan resim yapmak için düğüm panelinde türünü **Resim** yapmanız yeter: metne dokunmanız gerekmez, numarası ve atıfları dışa aktarımda kendiliğinden resim olarak çıkar. ^h5peja

Resim olarak eklenen görselin kimliği `res:` ile başlar ve ona `@res:…` ile atıf yapılır. Türü sonradan değiştirilen şekil `fig:` kimliğini korur; `@fig:…` atıfları yine doğru numarayı alır. ^nsarij

## Numaralama ve atıf ^mre37s

Şekil, resim ve tablolara numara vermezsiniz; Mentegraf dışa aktarırken bunları kitap boyunca sırayla numaralar ("Şekil 1", "Şekil 2"…). Metinde bir şekle atıf yapmak için `@fig:libet` (resimler için `@res:…`, tablolar için `@tbl:…`) yazarsınız; dışa aktarımda bu "Şekil 4" gibi doğru numaraya dönüşür. Önizleme de numaraları ve görselleri gösterir. ^s6l48n

CSV dosyaları dışa aktarımda gerçek Word ya da EPUB tablosuna dönüşür; başlığı "Tablo N." olarak yazılır. Bulunamayan bir atıf "??" olarak görünür ve uyarı verilir. ^72n0kp

## Word'de resim yazıları ^jmh5m8

Word belgesinde numaralar düz yazı değil, Word'ün kendi **resim yazısı** alanlarıdır (Başvurular → Resim Yazısı Ekle ile konanlarla aynı): "Şekil", "Resim" ve "Tablo" ayrı etiketlerdir. Atıflar da Word **çapraz başvurusudur**. Bu yüzden belgeyi Word'de düzenlerken bir şekil ekler ya da silerseniz, alanları güncellemek (Ctrl+A, F9) bütün numaraları ve atıfları düzeltir. Word'ün **Şekiller Tablosu Ekle** komutu da bu etiketlerle çalışır; Mentegraf'ın derlerken eklediği listeler bunu kullanır (*Derleme* bölümü). ^8o0m65

Word şablonunuzda (Ayarlar → Dışa aktarma → Word şablonu) iki stil bu öğelerin görünüşünü belirler: ^fsamna

- **Caption** (Türkçe Word'de "Resim Yazısı"): şekil, resim ve tablo yazıları. Word'ün standart stilidir; şablonda nasıl biçimlendirdiyseniz öyle çıkar. Tablo yazısı tablonun üstünde, şekil ve resim yazısı görselin altında durur.
- **Captioned Figure**: görselin durduğu paragraf (ortalama, boşluk). Word'de bunun standart bir adı olmadığı için Pandoc'un adı kullanılır; şablonunuza bu adla bir paragraf stili ekleyin. ^e4a1q3
