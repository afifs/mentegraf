# Çeviri modülü, 3. bölüm: uygulama planı

> superpowers:executing-plans ile. Tasarım: `docs/superpowers/specs/2026-12-04-ceviri-modulu-3-design.md`. Dal: `ceviri-3`.

**Genel kısıtlar:** Orijinal'e yazılmaz; çevrilmiş paragrafa yazılmaz, çeviri paragrafı silinmez; kaydedilmemiş proje içe aktarılmaz; `{.orig}` ile `{.mark}` aynı araçlarla çalışır; HEAD satır sonu biçimi düzenlemeden önce korunur.

**İnceleme odağı:** (1) bir paragrafın küçük bir düzeltmesi "değişti" (kimlik korunur), tamamen yeni bir paragraf "eklendi" olur; (2) paragrafların yer değiştirmesi ve aynı metinli iki paragraf; (3) mavi işaretli paragraf çevrilmemiş sayılır, kabul edildikten sonra da; (4) ikinci içe aktarmada ilk "eski metin" korunur; (5) çeviride bölünmüş/birleştirilmiş paragrafın Orijinal'i değişince "Orijinal değişti" olur, metne dokunulmaz.

### Görev 1: saf işlevler (`translationCore.js`)
- `kindOf`: yalnızca `:::` satırlarından oluşan blok (`div`), ayraç `* * *`/`***`/`---`/`___` (`rule`), girintili kod (`code`) kimlik almaz.
- Karşılaştırmada `[…]{.orig}` sarmalayıcısı yok sayılır (`untranslatedRanges`, `progress`).
- `align(oldOrig, newText, newId) -> { text, changed: [{ id, old }], added: [id], removed: [id] }`: yeni Orijinal'e kimlik verir (var olan kimlik → LCS → aralıklarda benzerlik ≥ 0,5 → yeni).
- `applyChanges(trans, newOrig, result, marks) -> { text, stale: { kök: eskiMetin } }`: değişen + çevrilmemiş → mavi işaretli yeni metin; değişen + çevrilmiş → `stale`; eklenen → yerine mavi işaretli kopya.
- `progress`: `marks.stale` kökleri bitti sayılmaz (`stale` listesi); kökü Orijinal'de olmayan çeviri blokları `removed` listesi (`from`, `to`, `id`).

### Görev 2: `translationStore.reimport(dir, opts) -> { summary, warnings }`
Orijinal'i `original.json`'daki yerden (ya da `opts.originPath`) okur; bölümleri eşler; her bölümde `align` + `applyChanges`; yeni bölüm ekler, çıkan bölümü `include: false` yapar; `original/` kopyalarını, çeviri metinlerini (yedekli), düğüm işaretlerini (`trMarks.stale`, ilk eski metin korunur) ve `original.json`'u yazar. Orijinal'e dokunmadığı test edilir. `progress` `stale` ve `removed` yerlerini de döner.

### Görev 3: menü
Dosya → "Orijinali yeniden içe aktar…" (yalnızca çeviri projesinde etkin); kaydedilmemişse uyarı; Orijinal yoksa yer sorulur; sonra proje yeniden açılır ve özet gösterilir.

### Görev 4: arayüz
`writer.js`: işaret düzeneği `{.mark}` ve `{.orig}` (mavi `cm-orig`). `translation.js`: turuncu "Orijinal değişti" (ipucunda eski metin, Orijinal bölmesinde de), kırmızımsı "Orijinal'de silindi", **Güncelledim** düğmesi; iş listesine iki madde türü.
