# Sözlüklerde bakma: düzenlenebilir liste ve TDK uygulama içinde: tasarım (kısa)

5 Aralık 2026. 4a'daki "Sözlükte bak" menüsünün devamı.

## Neden

Cambridge açılırken "insan mısınız?" denetimi istiyor; her gün defalarca bu denetimden geçmek yorucu. Sitelerin bu tutumu zamanla değişebilir. Afif menüdeki sözlükleri kendisi seçebilmeli, TDK da tarayıcıya hiç gitmeden açılmalı.

## Kararlar (Afif)

- **Düzenlenebilir sözlük listesi** (yaklaşım 2): hangi sözlüklerin menüde görüneceği ve adresleri Afif'in elinde.
- **TDK uygulama içinde** (yaklaşım 3): `https://sozluk.gov.tr/gts?ara=<sözcük>` JSON'u okunur, anlam Mentegraf'ın içinde küçük bir pencerede gösterilir.
- Varsayılan listede İngilizce için **Oxford Learner's Dictionaries** açık, **Cambridge** listede ama kapalı.

## Liste

- Uygulama genelinde (projeye değil, bilgisayara bağlı): `userData/dictionaries.json`, `{ version: 1, items: [{ id, label, lang, url, on }] }`.
- `url` içinde `{q}` sözcüğün, `{other}` öbür bölmenin dilinin Tureng'deki adının (turkish, german…) yerini tutar. Özel değer `tdk:app`: TDK uygulama içinde.
- Bir öğe yalnızca dili bölmenin diliyle aynıysa (`lang`) ve açıksa menüde görünür. `lang: '*'` her dilde görünür (Tureng; `{other}` yoksa görünmez).
- Varsayılanlar: Tureng (`*`, açık), TDK (`tr`, açık, uygulama içinde), Oxford Learner's (`en`, açık, `https://www.oxfordlearnersdictionaries.com/definition/english/{q}`), Cambridge (`en`, kapalı).
- Dosya yoksa ya da bozuksa varsayılanlar kullanılır. Varsayılanlardan biri silinirse geri gelmez (Afif'in kararı kalıcı); "Varsayılanlara dön" düğmesi hepsini geri getirir.

## Arayüz

- Sağ tık → "Sözlükte bak" alt menüsünün en altında **Sözlükleri düzenle…**. Pencere: her satırda açık/kapalı kutusu, ad, dil (tr, en, de, es, fr, her dil), adres; satır silme, **+ Sözlük ekle**, **Varsayılanlara dön**, Kaydet. Adres `http`/`https` ile başlamalı ve `{q}` içermeli (ya da `tdk:app`); değilse kaydedilmez, satır kırmızı işaretlenir.
- **TDK penceresi:** madde başlığı; numaralı anlamlar (tür bilgisi `ozelliklerListe`'den, örnekler eğik); "Tarayıcıda aç" bağlantısı; birden çok madde varsa hepsi. Sonuç yoksa "TDK'da bulunamadı". Ağ hatası ya da beklenmeyen yanıt: kısa bir hata ve "Tarayıcıda aç". İstek ana süreçte (`net.fetch`), 8 saniye zaman aşımı; aynı sözcük oturum boyunca bellekte saklanır. Açık zemin.

## Hedef olmayanlar

- `autocomplete.json` madde listesi (öneriler, ünlü düşmesi, imla): sonra.
- Tureng ya da İngilizce sözlükler için uygulama içi gösterim (API yok).
- Herhangi bir sitenin insan denetimini aşmaya çalışmak.

## Başarısızlık sayılacaklar

- Normal projelerde bir şeyin görünmesi (menü yalnızca çeviri projesinde).
- Kullanıcının yazdığı adresle `http(s)` dışı bir şeyin açılması.
- TDK yanıtındaki metnin kaçışsız HTML olarak sayfaya girmesi.
