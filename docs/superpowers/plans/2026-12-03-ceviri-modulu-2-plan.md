# Çeviri modülü, 2. bölüm: uygulama planı

> superpowers:executing-plans ile görev görev. Tasarım: `docs/superpowers/specs/2026-12-03-ceviri-modulu-2-design.md`. Dal: `ceviri-2`.

**Genel kısıtlar:** normal projelerde hiçbir şey değişmez; işaretler bölüm düğümünde `trMarks: { same: [kök], omit: [kök] }`; başlıklar ilerlemeye girmez; HEAD satır sonu biçimi düzenlemeden *önce* korunur.

**İnceleme odağı:** (1) bölünmüş paragrafın (`^kök-2`) atlanması bütün parçaları götürür, geri getirme Orijinal sırasına koyar; (2) atlanmış ve sonra geri getirilmiş paragraf "çevrilmemiş" sayılır; (3) kimliği silinmiş blok "kayıp" olur, "bitti" sayılmaz; (4) birleştirilmiş blok (`^a ^b`) iki paragrafı da "çevrildi" sayar (metin Orijinal'den farklıysa); (5) işaretler geri al / yinele ile gider gelir.

### Görev 1: saf işlevler (`translationCore.js`)
- `progress(trans, orig, marks) -> { total, done, untranslated: [{from,to,id}], missing: [{at,id}], omitted: [id], same: [id] }`. Birimler: Orijinal'de kimliği olan ve başlık olmayan bloklar (kök kimlik). `missing[].at`: çeviride, Orijinal sırasında bir önceki var olan paragrafın sonu (yoksa 0).
- `omitBlocks(text, root) -> text`: kökü `root` olan bütün blokları (ve aralarındaki boş satırları) çıkarır; birleştirilmiş bir blokta yalnızca o kimliği bırakır mı? Hayır: birleştirilmiş blok atlanamaz (komut uyarır), işlev değiştirmeden döner.
- `restoreBlock(trans, orig, root) -> text`: Orijinal bloğun kopyasını, Orijinal sırasında önceki var olan paragrafın ardına koyar (yoksa başa).
- Testler: yukarıdaki odak maddeleri ve temel durumlar.

### Görev 2: ana süreç
- `translationStore.progress(dir, { overrides, marks }) -> { chapters: { path: { total, done, untranslated: [{line,col,len}], missing: [{line,col,len,id}] } } }` (marks: `{ path: {same, omit} }`).
- `projectStore.forChecks`: "olduğu gibi" blokları da örter; işaretleri kaydedilmiş düğüm dosyalarından (`fragment` → `trMarks`) okur; önbellek imzası düğüm dosyalarını da kapsar.
- IPC `translation-progress`, preload `translationProgress`.
- Testler: `translationStore.test.js`.

### Görev 3: arayüz
- `translation.js`: işaretler (düğüm verisi, `snapshot()` ile geri alınabilir), üç komut ve araç çubuğu düğmeleri (`body.translation` dışında gizli), süslemeler (`tr-untrans`, `tr-same`, Orijinal'de `tr-omit`), imla atlamasına "olduğu gibi" blokları, kitap planı için yüzde ve toplam (`Translation.progressFor(nodeId)`, `Translation.progressTotal()`), iş listesine maddeler (`sub: 'trans'`).
- `binder.js`: çeviri modunda sözcük sütunu yerine yüzde, özet satırında toplam.
- `audit.js` / `queue.js`: `trans` maddeleri, tıklayınca yerlere gitme.
- Testler: `translation.test.js` (komutların metin ve işaret üzerindeki etkisi, geri al).
