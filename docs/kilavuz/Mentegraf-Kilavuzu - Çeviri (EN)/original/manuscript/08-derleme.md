# Derleme ve dışa aktarım ^dku6he

## Kitabı derlemek ^51gxwj

Kitap planındaki **Derle ▾** düğmesi üç biçim sunar: **Word (DOCX)**, **E-kitap (EPUB)** ve **tek Markdown dosyası**. Mentegraf, plana dahil olan bölümleri sırayla birleştirir: ^ydtr8s

- Kısım başlıkları birinci düzey, bölümler ikinci, alt bölümler üçüncü düzey başlık olur; metinlerin içindeki başlıklar buna göre kaydırılır.
- Her bölümün dipnotları ayrı tutulur ve birbirine karışmaz.
- Henüz kaydedilmemiş değişiklikler de derlemeye girer.
- Metni olmayan bölümler yalnızca başlıklarıyla yer alır ve size bildirilir. ^24gbus

Sonuç `exports/` klasörüne yazılır. Word ve EPUB için bilgisayarınızda **Pandoc** (2.17 ya da daha yeni) kurulu olmalıdır. ^ncor3s

## Stil ve şablon ^y0hyuj

Ayarlar → Dışa aktarma bölümünden üç şey seçilir: ^v81qn7

- **Atıf stili** (APA, Chicago… ya da Zotero'dan bir stil),
- **Word şablonu** (başlık, gövde ve dipnot biçimlerini belirleyen bir `reference.docx`),
- **Belge dili** (Türkçe ya da İngilizce; "Şekil/Figure", "Kaynakça/References" gibi sözcükleri de belirler). ^vk1aas

Bu ayarlar projeye kaydedilir; aynı kitap her bilgisayarda aynı biçimde çıkar. ^46iwn7

## Listeler ve dizinler ^przxav

Word kitabına sayfa numaralı listeleri ve dizinleri Word'ün kendisi yapar; Mentegraf yalnızca gerekli işaretleri belgeye koyar. Ayarlar → Dışa aktarma → **Word kitabında listeler ve dizinler** bölümünden seçilir: ^fr1hm2

- **Şekiller, Resimler ve Tablolar listesi:** İçindekiler'in hemen ardından gelir.
- **Terim dizini** ve **Ad dizini** (kişiler, kurumlar, olaylar): kitabın sonunda, kaynakçanın ardından gelir. Dizinler iki sütunlu, harf başlıklıdır ve Türkçe abece sırasına göre dizilir. ^l5oo0u

Kitapta hiç tablo yoksa tablolar listesi, dizine giren bir şey yoksa o dizin konmaz. Word dosyayı açınca "alanlar güncellensin mi?" diye sorar; **Evet** deyince listeler ve dizinler sayfa numaralarıyla dolar. Sormazsa ya da sonradan sayfa düzeni değişirse: Ctrl+A, sonra F9. ^8um3md

**EPUB kitabında** sayfa olmadığı için şekil ve tablo listeleri yoktur; işaretli dizinler ise kitabın sonuna gelir. Her terimin yanında geçtiği bölümlerin adları bağlantı olarak durur; aynı bölümde birden çok kez geçiyorsa 2, 3… diye devam eder. Bağlantıya dokununca metindeki yere gidilir. ^vs3cxm

## Dizine girecek yerler ^6o7a8y

Bir terim ya da ad dizine iki yoldan girer. ^rnsycg

**Haritadan, kendiliğinden.** Kavram, terim ve fikir düğümleri terim dizinine; kişi, kurum ve olay düğümleri ad dizinine girer. Derlerken Mentegraf bu adların metinlerde geçtiği yerleri bulur ve her paragrafta ilk geçtiği yeri işaretler. Metin dosyalarınız değişmez; işaretler yalnızca derlenen Word ve EPUB kitabına konur. ^vun5wn

- Düğümün adındaki parantezli ikinci ad da aranır: "Geri besleme (geribildirim)" düğümü, metinde "geribildirim" geçen yerde de "Geri besleme" olarak dizine girer.
- Ekli hâller bulunur: "geri beslemenin", "karmaşıklığın". Kişi adlarında yalnızca kesmeyle gelen ek sayılır: "Peirce'in" bulunur, "Peirceian" bulunmaz. Dört harften kısa adlar yalnızca tek başına geçtiklerinde bulunur.
- Kişiler dizinde soyadıyla yazılır: "Peirce, Charles Sanders". Metinde yalnızca soyadı geçse de bulunur.
- Başlıklar, şekil satırları, kod, atıflar ve web adresleri taranmaz.
- Bir düğümün dizine girmesini istemiyorsanız düğüm panelindeki **Terim dizininde göster** (ya da **Ad dizininde göster**) kutusunu kaldırın. Bütün kendiliğinden işaretlemeyi kapatmak için ayarlardaki **Dizinlere haritadaki düğümleri kendiliğinden ekle** kutusunu kaldırın. ^7mf225

**Elle.** Sözcükleri seçip **Ctrl+Shift+D** (terim dizini) ya da **Ctrl+Shift+N** (ad dizini) basın; aynı komutlar araç çubuğundaki fosforlu kalem menüsünde de var. Metin `[sözcükler]{.dizin}` ya da `[sözcükler]{.kisi}` olur ve noktalı alt çizgiyle görünür; imleç işaretin içindeyken aynı kısayol işareti kaldırır. Elle işaret, adın geçmediği ama konunun işlendiği yerler içindir: ^kffua2

```
[olumsuz döngü]{.dizin ad="Geri besleme" alt="olumsuz"}
[Hilbert'in programı]{.kisi ad="Hilbert, David"}
```

`ad="…"` dizindeki girdiyi belirler (yazılmazsa seçilen sözcükler girdi olur; sözcükler bir düğümün adıyla başlıyorsa o düğümün girdisi kullanılır). `alt="…"` bir alt girdi açar: dizinde "Geri besleme" altında "olumsuz". Elle işaretlenen girdi, aynı paragrafta kendiliğinden bir daha işaretlenmez. ^t4ok40

EPUB'da dizin işaretleri kalkar, yalnızca sözcükler kalır. Tek Markdown dosyasında işaretler yazıldığı gibi durur. ^ou048h

## Haritayı dışa aktarmak ^ozvgzq

Sol araç çubuğundaki dışa aktar düğmesi haritanın kendisi için başka biçimler sunar: ^adk0xz

- **JSON** — projenin tamamı tek dosyada; tekrar içe aktarılabilir.
- **HTML (yayın)** — etkileşimli, paylaşılabilir bir web sayfası.
- **Obsidian kasası** — her düğüm bir Markdown dosyası, bağlantılar wiki bağlantısı olarak.
- **SVG** — baskı kalitesinde vektör görsel.
- **CSV** — düğüm ve bağlantı tabloları.
- **Tür raporu** — seçtiğiniz düğüm türlerinin açıklama, not ve bağlantıları. ^j0nbj6

## Zotero'dan içe aktarmak ^ov04vx

**Z** düğmesi Zotero kütüphanenizden kitap ve makaleleri haritaya getirir. Yazarlar otomatik olarak kişi düğümü olur ve esere bağlanır; içe aktarılan düğümün panelinde "Zotero'da aç" düğmesi belirir. ^sz72rz
