# Kılavuz sitesi ve geri bildirim — kısa tasarım

22 Aralık 2026. Onay: Afif (sohbette).

## Amaç

Kullanma kılavuzu web'de okunabilsin ve okuyan her sayfadan kolayca geri bildirim gönderebilsin. Kılavuz bir kez yazılır (Mentegraf projesi, `docs/kilavuz`), Word/EPUB'un yanında web sitesi olarak da yayımlanır. İngilizce kılavuz sonra, Mentegraf'ın çeviri modülüyle yapılacak.

## Kararlar

- **Barındırma:** GitHub Pages, GitHub Actions ile; `master`'a kılavuzu değiştiren her gönderimde yeniden kurulur. Adres şimdilik `https://afifs.github.io/mentegraf/`, Afif CNAME'i ekleyince `mentegraf.afifsay.org` (GitHub eski adresi yeni adrese yönlendirir). afifsay.org'daki ürün sayfası MODX'te kalır, kılavuza bağlanır.
- **Kurulum:** `tools/build-guide-site.js` kılavuzun kitap planını okur, bölümleri Derle'nin yaptığı gibi birleştirir (`compiler.assemble`), Mentegraf'ın Pandoc filtreleriyle (pasaj kimlikleri, şekil numaraları ve göndermeler; dizin işaretleri yalnızca metin) Pandoc `chunkedhtml` ile her bölüm bir sayfa olarak üretir. Pandoc 3.0 ya da sonrası gerekir.
- **Sayfa düzeni:** üstte başlık, dil seçimi (TR / EN) ve afifsay.org bağlantısı; solda kısımlara göre gruplanmış içindekiler (o anki bölüm vurgulu); ortada bölüm; altta önceki/sonraki bölüm ve geri bildirim. Açık zemin, Mentegraf renkleri.
- **Geri bildirim:** her sayfanın sonunda "Bu sayfa hakkında geri bildirim gönder" (e-posta: konu sayfa başlığı, gövdede sayfa adresi) ve "GitHub'da bildir" (başlığı dolu yeni konu).
- **Diller:** `/tr/` kılavuz; `/en/` İngilizce kılavuz gelene kadar tek sayfa (hazırlanıyor, Türkçe kılavuza ve geri bildirime bağlantı). Kök sayfa tarayıcı diline göre `/tr/` ya da `/en/`'e yönlendirir.
- **Uygulama:** yeni **Yardım / Help** menüsü: Kılavuz (arayüz dilindeki sayfa), Geri bildirim gönder (e-posta; sürüm ve işletim sistemi dolu), Güncellemeleri denetle ve otomatik denetim kutusu (Görünüm'den taşınır; Store sürümünde yok), Hakkında (Görünüm'den taşınır).
- **Belgeler:** kılavuzda, PRIVACY.md ve SECURITY.md'de menü yolu Görünüm → Yardım; sürüm 3.2.0 notu.

## Hedef olmayanlar

İngilizce kılavuz metni (ayrı iş); arama kutusu; ziyaret istatistiği; EPUB dizini.
