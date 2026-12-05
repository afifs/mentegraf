# TDK madde listesi: sözlük önerileri ve terim eşleme: tasarım (kısa)

5 Aralık 2026. Afif'in notu: `https://sozluk.gov.tr/data/autocomplete.json` bütün TDK maddelerini veriyor (`[{ "madde": "…" }]`, ≈1,8 MB). Sürüm 3.0.0'dan önce.

## Neden

İki yerde Türkçe sözcüğün **yalın biçimini** bilmek gerekiyor ve bugün tahmin ediliyor:

1. "(İng. …)" önerilerinde Türkçe terim: "Deacon'ın yokluksal", "söyleyen Mikrop", "kazlarda damgalanmayı", "kısıtlamalardan" gibi yanlış ya da ekli öneriler çıkıyor.
2. Terim eşlemede ünlü düşmesi: "zihin" → "zihni", "akıl" → "aklı" tanınmıyor (4a'dan ertelenen).

## Kararlar

- **Liste:** ilk gerektiğinde ana süreç indirir (`net.fetch`, 20 sn), `userData/tdk-maddeler.json` olarak saklar (yalnızca madde dizisi), sonra hep oradan okur. 90 günden eskiyse arka planda yeniler. İnternet yoksa ya da indirme başarısızsa her şey bugünkü gibi çalışır. Ayrı bir "indir" düğmesi yok *(benim kararım)*.
- **Yalın biçim (lemma):** bir sözcüğün, listede bulunan ve kalanı Türkçe çekim dilbilgisine (4a'nın `suffixRe`'si) uyan en uzun başı; ünsüz yumuşaması geri alınarak (kitabı → kitap) ve ünlü düşmesi geri konarak (zihni → zihin). Bulunamazsa sözcüğün kendisi.
- **Öneriler:** parantezden önceki 1–3 sözcükten, listede madde olarak bulunan en uzun söz öbeği alınır ("tahmin hatası" madde değilse "tahmin" + "hata" maddeleri: iki sözcük de madde olunca ikisi birlikte kalır). İlk sözcük madde değilse (kesmeli özel ad, çekimli fiil: "Deacon'ın", "söyleyen") düşer. Son sözcük yalın biçimine indirilir ("damgalanmayı" → "damgalanma", "kısıtlamalardan" → "kısıtlama"). Liste yoksa bugünkü tahmin.
- **Ünlü düşmesi:** Türkçe terimin son sözcüğü iki heceli ve son hecesi ünlü + ünsüzse (zihin, akıl, oğul, ağız), son ünlüsü düşmüş biçim + ünlüyle başlayan çekim eki de eşlenir ("zihni", "aklın"). Yanlış eşlemeyi önlemek için: o sözcük listede kendi başına bir maddenin çekimiyse ("kalma" ≠ "kalem") eşlenmez. Liste yoksa ünlü düşmesi hiç denenmez (bugünkü gibi).
- Liste yalnızca Türkçe (Orijinal ya da Çeviri tarafı Türkçe olunca) kullanılır. Kodu dil modülünde (`src/languages/tr.js` kural verir; sözlük verisi ana süreçte, `src/tdkWords.js`).

## Hedef olmayanlar

- İmla denetimine TDK listesini eklemek (Hunspell Türkçe sözlüğü var; sonra bakılır).
- TDK'nın anlam verisini sözlük önerisine katmak.

## Başarısızlık sayılacaklar

- Liste yokken bir şeyin bozulması ya da uygulamanın açılışta beklemesi.
- Ünlü düşmesi kuralının bugün doğru olan bir eşleşmeyi bozması ya da kitapta yeni yanlış eşleşme getirmesi (Afif'in kitabında denenecek).
