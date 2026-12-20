# Güncelleme denetimi ve GPL (3.1.0) — kısa tasarım

20 Aralık 2026. Onay: Afif (sohbette).

## Amaç

Mentegraf açık kaynak ve ücretsiz kalacak; güncellemeler ücretsiz. Kullanıcı yeni bir sürüm çıktığında haberdar olsun ve isterse indirsin. Lisans anahtarı, kayıt ya da sunucu yok. Bu, ileride kullanıcıyla temasın (bülten, geri bildirim, eğitim) ilk adımı.

## Hedefler

- Açılışta ve uygulama açık kaldıkça günde bir kez GitHub'daki son sürüme bakmak.
- Yeni sürüm varsa açık zeminli, işi kesmeyen bir bildirim: "Mentegraf 3.1.0 çıktı", altında o sürümün notlarındaki bölüm başlıkları; **İndir** (sürüm sayfası tarayıcıda), **Sonra** (bir sonraki denetimde yine), **Bu sürümü atla** (o sürüm için bir daha yok).
- Menüde **Güncellemeleri denetle** (elle; sonuç her zaman söylenir: yeni sürüm, "Güncelsiniz" ya da "Denetlenemedi") ve **Güncellemeleri otomatik denetle** kutusu (varsayılan açık).
- Lisansı MIT'ten GPL-3.0-or-later'a geçirmek; sürüm 3.1.0.

## Hedef olmayanlar

- Otomatik indirme ve kurma (electron-updater). Taşınabilir sürümde çalışmaz, imzasız kurulum SmartScreen'e takılır; kod imzalama çözülünce ayrı iş.
- Linux/Mac derlemesi (GitHub Actions yalnızca Windows derliyor).
- Kayıt, bülten, telemetri.

## Kısıtlar

- Hiçbir kişisel ya da proje bilgisi gönderilmez; istek yalnızca `User-Agent: Mentegraf/<sürüm>` taşır (GitHub UA istiyor).
- Ağ yoksa, zaman aşımında (10 sn) ya da GitHub hata verirse otomatik denetim sessiz kalır.
- Yeni npm paketi yok (`net.fetch`).
- Arayüz Türkçe/İngilizce dizgelerle; açık zemin.

## Yaklaşımlar

1. **GitHub Releases API** (`/repos/afifs/mentegraf/releases/latest`): depo herkese açık, sürümler zaten GitHub Actions ile etiketten yayımlanıyor. Ek bakım yok. **Seçilen.**
2. afifsay.org'da bir `latest.json`: depo gizli olsaydı gerekirdi; her sürümde elle güncelleme ister.
3. electron-updater ile indirip kurma: yukarıdaki nedenlerle sonraya.

## Tasarım

- **`src/updateCheck.js`** (UMD, saf işlevler, testli): `compare(a, b)` (sürüm numaraları, baştaki `v`, eksik parça 0, ön sürüm eki yok sayılmaz: `3.1.0-beta` < `3.1.0`); `parseRelease(json)` → `{ version, url, headings }` ya da `null` (taslak/ön sürüm/bozuk); `headings(body, version)`: gövdede o sürümün `# … v<sürüm>` bölümündeki `##` başlıkları, bölüm yoksa ilk bölümünkiler, en fazla 5; `decide(release, current, skipped, manual)` → `'new' | 'current' | 'skipped'`.
- **main.js:** `userData/update.json` `{ auto: true, skipped: null }`; `renderer-ready`'den 5 sn sonra ve 24 saatte bir (açık kaldıkça) otomatik denetim; menü öğeleri (Görünüm menüsünde, Hakkında'nın üstünde); sonuç renderer'a `update-available` (bildirim) ya da elle denetimde `update-result` ('current' | 'failed') ile. İndir: `shell.openExternal(url)` yalnızca `https://github.com/afifs/mentegraf/` ile başlayan adreste. Atla: `skipped = version`.
- **Renderer:** küçük bir bildirim şeridi (sağ altta, açık zemin), aynı anda tek bildirim; elle denetimde "Güncelsiniz"/"Denetlenemedi" `showMsg` ile.
- **Lisans:** `LICENSE` GPL-3 metni, `package.json` `"license": "GPL-3.0-or-later"`, README'de lisans satırı, Hakkında'da bir satır.
- **Belgeler:** kılavuzda bir paragraf (Hakkında/ayarların anlatıldığı yer), `RELEASE_NOTES.md` başına v3.1.0 bölümü, `package.json` 3.1.0.

## Kurucuya kalanlar

Bildirimin tam görünümü, menü öğesinin yeri (Görünüm menüsü dışında daha uygun bir yer varsa), dizge metinleri.
