# Güncelleme denetimi ve GPL (3.1.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Mentegraf açılışta ve günde bir GitHub'daki son sürüme bakar, yeni sürümü bildirir; lisans GPL-3.0-or-later, sürüm 3.1.0.

**Architecture:** Saf mantık `src/updateCheck.js`'te (UMD, testli). Ana süreç (`main.js`) isteği `net.fetch` ile yapar, durumu `userData/update.json`'da tutar, menüyü kurar, sonucu IPC ile renderer'a yollar. Renderer (`src/updateNotice.js`) açık zeminli bir bildirim şeridi gösterir.

**Tech Stack:** Electron (`net.fetch`, `shell.openExternal`), düz JS, `node test/*.test.js`.

**Spec:** `docs/superpowers/specs/2026-12-20-guncelleme-denetimi-design.md`

## Global Constraints

- Yeni npm paketi yok.
- İstek yalnızca `https://api.github.com/repos/afifs/mentegraf/releases/latest`, başlıklar `User-Agent: Mentegraf/<app.getVersion()>`, `Accept: application/vnd.github+json`; zaman aşımı 10 sn.
- Otomatik denetim başarısızsa sessiz; elle denetim her zaman sonuç söyler.
- `shell.openExternal` yalnızca `https://github.com/afifs/mentegraf/` ile başlayan adrese.
- Arayüz metinleri `src/lang/tr.json` ve `en.json`'da; menü metinleri `MENU_LABELS`'ta. Türkçe metinde cümle içinde uzun tire yok. Açık zemin (CSS değişkenleri).
- Commit'ler `&&` zinciriyle, testler geçmeden kayıt yok.

## Review Focus

1. GitHub 403/429 (hız sınırı) ya da HTML gövde: otomatik denetim sessiz, elle denetimde "Denetlenemedi".
2. `tag_name` biçimleri: `v3.1.0`, `3.1.0`, `v3.1` ; ön sürüm (`prerelease: true`) ya da taslak hiç önerilmez.
3. Atlanan sürümden daha yeni bir sürüm çıkınca yeniden bildirilir.
4. Uygulama açıkken 24 saat dolunca ikinci denetim; aynı sürüm "Sonra" denmişse yeniden gösterilir, ama aynı oturumda bildirim zaten açıksa ikinci kez açılmaz.
5. Otomatik denetim kapalıyken elle denetim yine çalışır.

---

### Task 1: `src/updateCheck.js` saf işlevler

**Files:** Create `src/updateCheck.js`, `test/updateCheck.test.js`; Modify `package.json` (test satırına `&& node test/updateCheck.test.js`).

**Interfaces — Produces:**
- `compare(a: string, b: string) → -1|0|1` — baştaki `v` atılır, `.` ile bölünür, eksik parça 0; `-` sonrası ek varsa o sürüm eksiz olandan küçük.
- `parseRelease(json) → { version, url, headings } | null` — `draft` ya da `prerelease` ise, `tag_name` ya da `html_url` yoksa `null`; `version` = `tag_name` başındaki `v` atılmış; `headings = headingsFor(json.body, version)`.
- `headingsFor(body: string, version: string) → string[]` — `# … v<version>` ile başlayan bölüm (bir sonraki `# ` satırına kadar), yoksa ilk `# ` bölümü; içindeki `## ` başlıkları, en fazla 5.
- `decide(release, current: string, skipped: string|null, manual: boolean) → 'new'|'current'|'skipped'` — `release` null ise `'current'` değil, çağıran 'failed' der (bu işlev null almaz); `compare(release.version, current) <= 0` → `'current'`; `!manual && skipped === release.version` → `'skipped'`; yoksa `'new'`.

- [ ] Step 1: testleri yaz: `compare('v3.1.0','3.0.0')===1`, `compare('3.1','3.1.0')===0`, `compare('3.1.0-beta','3.1.0')===-1`, `compare('3.0.10','3.0.9')===1`; `parseRelease({tag_name:'v3.1.0',html_url:'https://github.com/afifs/mentegraf/releases/tag/v3.1.0',body:'# Mentegraf v3.1.0 — Release Notes\n\n## Update check\n\n## Licence\n\n# Mentegraf v3.0.0 — Release Notes\n\n## Translation projects'})` → `version '3.1.0'`, `headings ['Update check','Licence']`; `prerelease:true` → null; `draft:true` → null; `tag_name` yok → null; body'de sürüm bölümü yoksa ilk bölümün başlıkları; 7 başlıklı bölüm → 5; `decide` dört durum (daha yeni → new; eşit → current; eski → current; atlanmış otomatik → skipped; atlanmış elle → new; atlanmıştan yeni → new).
- [ ] Step 2: `node test/updateCheck.test.js` → FAIL (modül yok).
- [ ] Step 3: uygula.
- [ ] Step 4: aynı komut → PASS; `npm test` → hepsi geçer.
- [ ] Step 5: commit `Güncelleme denetimi: sürüm karşılaştırma ve sürüm notu`.

### Task 2: Ana süreç: istek, durum, zamanlama, menü, IPC

**Files:** Modify `src/main.js`, `src/preload.js`.

**Interfaces — Consumes:** Task 1. **Produces:** IPC `update-available` `{ version, url, headings }`, `update-result` `'current'|'failed'`; renderer'dan `update-open` (url), `update-skip` (version); preload `onUpdateAvailable(cb)`, `onUpdateResult(cb)`, `updateOpen(url)`, `updateSkip(version)`.

- `updateFile()` = `userData/update.json`; `readUpdateState()` → `{ auto: true, skipped: null }` varsayılanla; `writeUpdateState(s)`.
- `checkForUpdate(manual)`: `net.fetch` + `AbortController` 10 sn; `res.ok` değilse ya da JSON değilse başarısız; `UpdateCheck.parseRelease`; `decide`; `'new'` → `send('update-available', r)`; elle ve `'current'` → `send('update-result','current')`; elle ve başarısız → `send('update-result','failed')`. Aynı anda tek istek (bayrak).
- `renderer-ready` sonrası `setTimeout(5000)`, sonra `setInterval(24 saat)`; her ikisi `if (readUpdateState().auto) checkForUpdate(false)`.
- Menü (Görünüm, Hakkında'nın üstünde, ayırıcıyla): `L.checkUpdates` (tıklayınca `checkForUpdate(true)`), `L.autoUpdates` checkbox (durumu yazar, `buildMenu()`). `MENU_LABELS` tr: `checkUpdates: 'Güncellemeleri denetle'`, `autoUpdates: 'Güncellemeleri otomatik denetle'`; en: `'Check for updates'`, `'Check for updates automatically'`.
- `ipcMain.on('update-open', url)`: yalnızca `url.startsWith('https://github.com/afifs/mentegraf/')` ise `shell.openExternal`. `ipcMain.on('update-skip', v)`: `skipped = String(v)`.

- [ ] Step 1: uygula (Electron'a bağlı, otomatik test yok; mantık Task 1'de testli).
- [ ] Step 2: `node -e "require('./src/updateCheck')"` ve `npm test` → geçer; `node --check src/main.js src/preload.js`.
- [ ] Step 3: commit `Güncelleme denetimi: ana süreç ve menü`.

### Task 3: Renderer bildirimi

**Files:** Create `src/updateNotice.js`; Modify `src/index.html` (script etiketi), `src/style.css`, `src/lang/tr.json`, `src/lang/en.json`, `src/app.js` (init çağrısı).

- `UpdateNotice.init()`: `onUpdateAvailable(r)` → zaten açıksa yok say; sağ altta `.update-notice` (açık zemin: `var(--bg2)`/`var(--text)` ya da mevcut panel değişkenleri, ince kenar, gölge): başlık `L('updNew').replace('%v', r.version)`, başlıklar küçük harfle " · " ile tek satır, düğmeler `L('updDownload')` (→ `updateOpen(r.url)`, kapat), `L('updLater')` (kapat), `L('updSkip')` (→ `updateSkip(r.version)`, kapat), köşede ✕. `onUpdateResult(x)` → `showMsg(L(x === 'current' ? 'updCurrent' : 'updFailed'))`.
- Dizgeler tr: `updNew: 'Mentegraf %v çıktı'`, `updDownload: 'İndir'`, `updLater: 'Sonra'`, `updSkip: 'Bu sürümü atla'`, `updCurrent: 'Mentegraf güncel'`, `updFailed: 'Güncelleme denetlenemedi'`; en: `'Mentegraf %v is out'`, `'Download'`, `'Later'`, `'Skip this version'`, `'Mentegraf is up to date'`, `'Could not check for updates'`. Metin `textContent` ile (başlıklar HTML olarak yazılmaz).

- [ ] Step 1: uygula; `node --check src/updateNotice.js`; `npm test`.
- [ ] Step 2: commit `Güncelleme denetimi: bildirim`.

### Task 4: GPL, sürüm, belgeler

**Files:** `LICENSE` (GPL-3 metni, `/usr/share/common-licenses/GPL-3` ile aynı), `package.json` (`"license": "GPL-3.0-or-later"`, `"version": "3.1.0"`), `README.md` (Lisans bölümü: `GPL-3.0-or-later © 2026 Afif Say — www.afifsay.org`, 3.0.0 ve öncesinin MIT ile yayımlandığı notu), `src/about.html` (lisans satırı, varsa), `RELEASE_NOTES.md` (başa `# Mentegraf v3.1.0 — Release Notes`, `## Update check`, `## Licence`, `## Manual`), kılavuz (`docs/kilavuz/.../manuscript/` içinde menülerin ya da Hakkında'nın anlatıldığı bölüme bir paragraf; yoksa `12-kisayollar.md` değil, uygun bölüm seçilir).

- [ ] Step 1: uygula; `npm test`.
- [ ] Step 2: commit `Sürüm 3.1.0: GPL-3.0-or-later, sürüm notu, kılavuz`.

### Task 5: Son denetim

- [ ] Bütün dal için taze bir gözden geçiren (opus) ile review; Critical/Important düzeltmeleri test önce.
- [ ] Cihazda `npm test`; Afif'e: uygulamayı açıp elle denetim ("Güncelsiniz" çıkmalı, çünkü 3.1.0 > 3.0.0 değil; yerel sürüm 3.1.0 iken GitHub'daki son sürüm 3.0.0) ve bildirimi görmek için `package.json` sürümünü geçici 2.9.0 yapıp denemesi.
