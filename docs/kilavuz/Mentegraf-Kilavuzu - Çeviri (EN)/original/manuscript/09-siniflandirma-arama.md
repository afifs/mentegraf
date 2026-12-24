# Sınıflandırma ve arama ^8ipwm3

## Kategoriler ^633zof

Düğüm türü bir şeyin *ne olduğunu* söyler (kişi, kavram, kitap). **Kategori** ise sizin kendi konu ağacınızda *nerede durduğunu*: "Sibernetik › Geri besleme" gibi. Bir düğüm birden çok kategoride olabilir; bir düğümün metni de düğümünün kategorilerini taşır. ^4hr9u5

![Sınıflandırma bölmesi: kategori ağacı, etiketler ve süzülmüş düğümler](../assets/siniflandirma.png){#fig:siniflandirma}

Sol araç çubuğundaki **Sınıflandırma** düğmesi bölmeyi açar (@fig:siniflandirma). Ağaç istediğiniz kadar derin olabilir; ilk iki düzey açık gelir, daha derin dallar ▸ ile açılır. ^x4me89

- **+ Kategori** en üst düzeye, satırın üzerindeki **+** alt kategori ekler.
- Çift tıklama yeniden adlandırır; sürükleyip bırakmak taşır.
- Sayılar alt kategorileri de içerir.
- Kullanılan bir kategoriyi silerken Mentegraf sorar; alt kategoriler bir üst düzeye taşınır. ^r65t0m

Düğüme kategori vermek için düğüm panelindeki **Kategoriler** alanına adın bir kısmını yazın ve öneriyi seçin. Hiçbir kategori eşleşmezse Enter yeni bir kategori oluşturur. ^ul6r41

## Etiketler ^5ly9ql

Etiketler düz, geçici işaretlerdir: `doğrulanacak`, `bölüm3-taslak` gibi. Düğüm panelinde virgülle ayrılarak yazılır, Sınıflandırma bölmesinde sayılarıyla listelenir. ^ictv93

## Filtre (mercek) ^krzq2h

Bir kategoriye ya da etikete tıklamak **filtreyi** açar ve her yerde etkisini gösterir: ^zvxqcn

- Haritada eşleşmeyen her şey solar.
- Kitap planında dışarıda kalan bölümler sönükleşir.
- Bölmenin altında eşleşen düğümler listelenir; ✎ metni olanları gösterir.
- Açık metinde, eşleşen düğümlerin adının geçtiği satırlar ve bu kategorideki iddiaların paragrafları vurgulanır. ^vnkoik

Aynı kategoriye yeniden tıklamak ya da **Filtreyi kaldır** filtreyi kapatır. ^helk3m

## Metinlerde arama ^9cb6hk

![Metinlerde arama](../assets/arama.png){#fig:arama}

**Ctrl+Shift+H** ya da bölmenin üstündeki kutu, projedeki bütün metinlerde arar (@fig:arama): `manuscript/` ve `notes/` klasörleri, kaydedilmemiş değişiklikler dahil. ^9am560

- Varsayılan arama esnektir: büyük-küçük harf ve aksan fark etmez; "dusunme" "Düşünme"yi, "kar" "kâr"ı bulur; ı/i/I/İ aynı harf sayılır.
- **Harfleri tam eşle** kutusu bunu kapatır: büyük-küçük harf, şapka ve Türkçe harfler ayırt edilir. "kâr" yalnızca "kâr"ı, "kar" yalnızca "kar"ı bulur.
- **Bütün sözcük** kutusu, sözcüğün bir parçası olarak geçenleri saymaz: "kar" artık "karmaşık"ı bulmaz. Türkçe harfler sözcük harfi sayılır; kesme işareti ve tire sözcüğü bitirir, yani "Ankara" "Ankara'da"yı bulur. İki kutu birlikte de, ayrı ayrı da çalışır.
- Aradığınız metin olduğu gibi aranır: başına ya da sonuna koyduğunuz boşluk aramanın bir parçasıdır ("kar " yalnızca boşlukla biten "kar"ı bulur).
- Kutular projenin varsayılanlarıyla açılır ve yalnızca o aramayı değiştirir. Seçiminiz varsayılandan farklıysa yanlarında **Varsayılan yap** bağlantısı görünür; tıklamak seçimi projeye yazar (`project.mentegraf` → `settings.search`), proje kaydedilince kalıcı olur.
- Dipnotlar ve şekil alt yazıları da aranır; sonuç satırında **dipnot** ya da **alt yazı** etiketi nerede bulunduğunu söyler. Görselin dosya adı ve `#fig:` kimliği aranmaz. ^2ouocy

**Değiştirme.** Arama kutusunun altındaki **Şununla değiştir** kutusuna yazınca her eşleşme yapılacak değişikliği gösterir (~~kar~~ **kâr**) ve iki düğme alır: **Değiştir** ve **Atla**. Toplu değiştirme yoktur; her eşleşme tek tek ele alınır: ^5r5aks

- **Sıradaki** (ya da kutuda Enter) ele alınmamış ilk eşleşmeyi metinde açar ve sözcüğü seçer; karar vermeden önce cümleyi okursunuz.
- **Değiştir** sözcüğü metin bölmesinde değiştirir ve bir sonrakini açar. Değişiklik düzenleyiciden geçer: **Ctrl+Z** geri alır, olağan kayıtla kaydedilir. O arada metni o noktada değiştirdiyseniz hiçbir şey değiştirilmez; arama yenilenir.
- **Atla** eşleşmeyi olduğu gibi bırakır; "atlandı"ya tıklamak onu yeniden ele alır. Zaten istenen biçimde yazılmış eşleşmeler "zaten böyle" olarak soluk gösterilir.
- **Harfleri tam eşle** kapalıyken yeni sözcük bulunanın büyük-küçük harfini alır: "Kar" → "Kâr", "KAR" → "KÂR" (Türkçe kurallarla). Açıkken yazdığınız gibi girer.
- Bir düğüme bağlı olmayan metinler açılamadığı için listede soluk kalır, değiştirilemez.
- Sonuçlar metin metin gruplanır; bir satıra tıklamak metni açar ve bulunan kelimeyi seçer.
- Filtre açıkken arama yalnızca filtredeki metinlerde yapılır; "Yalnızca filtredeki metinler" kutusu bunu açıp kapatır.
- Bir düğüm seçiliyken sonuçlardaki **Bağla** düğmesi o metnin düğümünü seçili düğüme bağlar: arama yaparken haritayı da kurarsınız.
- Editörde seçili kelimeler varsa Ctrl+Shift+H onları arar. ^nn2djj
