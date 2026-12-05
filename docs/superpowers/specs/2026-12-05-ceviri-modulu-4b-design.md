# Çeviri modülü, 4b: çift dilli arama ("daha önce nasıl çevirmiştim?"): tasarım

5 Aralık 2026. Ana tasarım: `2026-12-01-ceviri-modulu-design.md` §7.9. 4a'nın (sözlük) devamı.

## Amaç

Çevirmen bir terime ya da söze geldiğinde, kitabın başka yerlerinde onu nasıl çevirdiğini görmek ister. Ticari çeviri araçlarında buna "concordance" denir. Ölçüt: Afif bir Türkçe sözcüğü seçip birkaç saniyede bütün kitapta o sözcüğün geçtiği Orijinal paragrafları ve çevirilerini görür, birine tıklayıp oraya gider.

## Hedefler

1. Bir sözcüğü ya da sözü Orijinal'de (ya da Çeviri'de) aramak; her sonuçta Orijinal paragraf ile ona ait çeviri birlikte.
2. Sonuçlar **Orijinal bölmesinin yerinde** görünür; ekran daralmaz *(Afif'in kararı)*.
3. Aramayı açmanın üç yolu: Ctrl+Shift+H (çeviri projesinde bu arama açılır), seçili sözcükte sağ tık → **Daha önce nasıl çevirmiştim?**, sözlükteki bir terimin yanındaki arama düğmesi.

## Hedef olmayanlar

- Bulanık eşleme, çeviri belleği, bir sonraki paragraf için öneri.
- Aramadan değiştirme (normal projelerdeki "Değiştir" burada yok).
- Orijinal'e ya da çeviriye herhangi bir yazma.

## Başarısızlık sayılacaklar

- Normal projelerde bir şeyin değişmesi (normal "Metinlerde ara" olduğu gibi kalır).
- Kaydedilmemiş çeviri metninin aranmaması (editördeki metinler de aranır).
- Bir sonucun yanlış paragrafın çevirisini göstermesi.
- Arama yazarken uygulamanın takılması.

## Görünüm

```
┌ Kitap planı ┬──── Arama (Orijinal bölmesinin yerinde) ─┬──── Çeviri ─────────┐
│             │ [ ehven            ] Orijinal'de ▾   ✕   │                     │
│             │ ☐ Sözcük içinde de ara  ☑ Yalnız çevrilmiş│                     │
│             │ Sözlükte: ehven → satisficing             │                     │
│             │ 14 paragraf · 3 çevrilmemiş gizli          │                     │
│             │ ── Giriş ───────────────────────────────   │                     │
│             │ …ehven olanı seçeriz…                      │                     │
│             │   → We choose what is good enough…         │                     │
│             │ ── Bölüm 2 ─────────────────────────────   │                     │
│             │ …ehvenini bulmak…                          │                     │
│             │   → …finding the satisficing option…       │                     │
└─────────────┴────────────────────────────────────────────┴─────────────────────┘
```

- Arama görünümü Orijinal bölmesinin üstünü kaplar; **✕** (ya da Escape) onu kapatır, Orijinal yeniden görünür.
- **Orijinal'de / Çeviri'de:** hangi taraf aranır. Sağ tıkla açılınca, sözcüğün seçildiği bölmenin tarafı seçili gelir; Ctrl+Shift+H ile Orijinal.
- Her sonuç iki satır grubu: üstte Orijinal paragraftan arananın çevresi (bulunan söz vurgulu), altta `→` ile o paragrafın çeviri bloklarının metni (bölünmüşse hepsi, kısaltılmış). Çeviri tarafında aranınca vurgu çeviride olur.
- Sorgu sözlükteki bir terime denk geliyorsa (harf katlamalı) üstte "Sözlükte: terim → karşılık" satırı; çeviri metninde karşılık(lar) vurgulanır.
- Sonuçlar bölüme göre, kitap planı sırasıyla, bölüm içinde paragraf sırasıyla.
- **Bir sonuca tıklamak:** o bölüm Çeviri bölmesinde açılır ve paragraf görünür olur; arama görünümü açık kalır (başka sonuçlara bakılabilsin). ✕ ile kapatınca Orijinal bölmesi o paragrafta açılır.

## Eşleme

- Varsayılan: 4a'daki terim eşlemesi (dil modülünün kuralları; Türkçede çekim ekleri, İngilizcede düzenli biçimler). "ehven" → "ehvenini" bulunur, "değer" → "değerlendirme" bulunmaz. Çok sözcüklü sorgu sırayla eşlenir.
- **Sözcük içinde de ara** kutusu: harf katlamalı düz arama (normal "Metinlerde ara" gibi; "değer" → "değerlendirme" de bulunur).
- En az 2 harf. Yazarken 250 ms bekleyip arar.

## Ne aranır

- Orijinal tarafı: `original/` kopyaları (salt okunur).
- Çeviri tarafı: çeviri dosyaları; editörde açık olanların kaydedilmemiş metni de.
- Kimlikler, işaret sarmalayıcıları (`{.orig}`, `{.mark}`), dipnot etiketleri, atıf anahtarları ve adresler aranmaz (4a'nın `checkable` ayıklaması).
- Gruplar 4a'daki gibi: Orijinal paragraf ile aynı kökü taşıyan bütün çeviri blokları; birleştirilmiş blok bütün kökleriyle.
- **Yalnız çevrilmiş** kutusu (varsayılan işaretli): çevrilmemiş, atlanmış ve kayıp paragraflar gösterilmez, sayıları "N çevrilmemiş gizli" diye yazılır. Kutu kaldırılınca onlar da gelir, çeviri satırında durumları yazılır ("çevrilmemiş", "atlandı"). "Olduğu gibi" ve "Orijinal değişti" paragraflar çevrilmiş sayılır, yanlarında küçük bir etiketle.
- En çok 300 sonuç; fazlası varsa "ilk 300 sonuç" yazılır.

## Kodun yeri

- `src/translationCore.js`: bir bölümün eşleşen gruplarını bulan saf işlev (sorgu, taraf, kurallar).
- `src/translationStore.js`: bütün bölümler üzerinde arama (`translationSearch(dir, query, opts)`), kaydedilmemiş metinler (`overrides`) ve işaretlerle.
- `src/main.js` / `src/preload.js`: IPC `translation-search`; sağ tık menüsüne "Daha önce nasıl çevirmiştim?".
- Yeni `src/concordance.js`: arama görünümü, Orijinal bölmesinin üstünde.
- `src/app.js`: çeviri projesinde Ctrl+Shift+H bu aramayı açar.
- `src/glossaryPanel.js`: terim satırında arama düğmesi.

## Kararlar

- Sonuçlar Orijinal bölmesinin yerinde *(Afif)*.
- Varsayılan eşleme terim eşlemesi, "Sözcük içinde de ara" ile düz arama *(benim kararım: sözlük denetimiyle aynı sonuçları verir)*.
- "Yalnız çevrilmiş" varsayılan açık *(benim kararım: soru "nasıl çevirmiştim")*.
- Tıklama aramayı kapatmaz *(benim kararım)*.
- Hesap ana süreçte, bir kez okunan metinler üzerinde *(benim kararım; 4a'daki gibi)*.

## Uygulayıcıya bırakılanlar

- Görünümün ayrıntılı biçemi (açık zemin, mevcut arama bölmesiyle uyumlu).
- Kısaltma uzunlukları.
