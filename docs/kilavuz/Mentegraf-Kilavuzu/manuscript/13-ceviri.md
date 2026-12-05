---
mentegraf-node: ch13
---

# Çeviri

Mentegraf bir kitabın çevirisini de ayrı bir proje olarak tutar. Çeviri projesinde harita yoktur: solda kitap planı, ortada **Orijinal**, sağda **Çeviri** durur. Orijinal salt okunurdur; Mentegraf onu hiçbir zaman değiştirmez. Yazar Orijinal'i kendi projesinde düzeltmeyi sürdürür, çeviri bu değişiklikleri sonradan alır.

## Çeviri projesi açmak

**Dosya → Yeni çeviri projesi…** iki kaynaktan çeviri projesi kurar:

- **Mentegraf projesi:** kitap planındaki bölümler, kısımlarıyla birlikte gelir.
- **Markdown dosyası:** örneğin Pandoc ile bir e-kitaptan dönüştürülmüş tek bir `.md`. Pencere bölüm başlığının düzeyini sorar; her bölüm başlığı bir bölüm olur, ilk başlıktan önceki metin "Ön metin" bölümü olur.

![Orijinal'in nereden geleceğini soran pencere](../assets/ceviri-yeni-proje.png){#fig:ceviri-yeni-proje}

Çeviri dilini de seçersiniz. Çeviri projesinin belge dili çeviri dilidir: imla, noktalama denetimi ve derleme o dile göre çalışır.

Mentegraf Orijinal'in bir kopyasını projenin `original/` klasörüne koyar ve her paragrafa görünmeyen bir kimlik verir. Çeviri dosyaları Orijinal'in tam kopyasıyla başlar: çeviri, Orijinal paragrafın üzerine yazılarak yapılır.

## İki bölme

![Solda Orijinal, sağda Çeviri; ilk paragraf çevrilmiş, ötekiler henüz Orijinal'in metniyle duruyor](../assets/ceviri-iki-bolme.png){#fig:ceviri-iki-bolme}

Kitap planında bir bölüme tıklamak çevirisini sağda, Orijinal'ini solda açar (@fig:ceviri-iki-bolme). İmlecin bulunduğu Çeviri paragrafının Orijinal'i solda vurgulanır ve hizaya gelir; Orijinal'de bir paragrafa tıklamak da Çeviri'deki karşılığını gösterir.

- **Enter** bir paragrafı ikiye böler; iki parça aynı Orijinal paragrafa bağlı kalır.
- Paragrafın başında **Backspace**, sonunda **Delete** onu komşusuyla birleştirir.
- Paragraf kimlikleri görünmez ve silinemez; derlenen çıktıda da yer almaz.

## Paragrafların durumu

Her Orijinal paragraf şu durumlardan birindedir:

- **Çevrilmemiş:** Çeviri'deki metin Orijinal'le aynı. Solunda gri çizgi vardır. İmla ve iş listesi denetimleri bu paragrafları atlar.
- **Çevrildi:** metin değişmiş.
- **Olduğu gibi:** bilerek aynı bırakılmış (özel ad, formül, özgün dilinde bırakılan alıntı). Araç çubuğundaki **≡** imlecin olduğu paragrafı böyle işaretler; solunda yeşil çizgi olur, çevrilmiş sayılır.
- **Atlandı:** çeviride bilerek yer almıyor. **⊘** paragrafı çeviriden çıkarır; Orijinal'de soluk ve üstü çizili görünür. **↶** Orijinal'de tıklanan paragrafı geri getirir.
- **Kayıp:** çeviride yok ama atlandı diye işaretlenmemiş (örneğin yanlışlıkla silinmiş).

![Atlanan paragraf Orijinal'de soluk ve üstü çizili; Çeviri'de ise yer almıyor](../assets/ceviri-durumlar.png){#fig:ceviri-durumlar}

Kitap planında her bölümün yanında çevrilen paragrafların yüzdesi, özette kitabın toplamı görünür. İş listesinde her bölüm için "çevrilmemiş" ve "kayıp" maddeleri vardır; kayıp maddeye tıklamak Orijinal'deki paragrafı gösterir.

## Orijinal değişince

Yazar Orijinal'i düzelttikçe çeviri eskir. **Dosya → Orijinali yeniden içe aktar…** Orijinal'in yeni hâlini okur, eski kopyayla paragraf paragraf karşılaştırır ve sonucu bir özetle bildirir. Önce bir yedek alınır; kaydedilmemiş değişiklik varken komut çalışmaz.

![Orijinal'i değişen çevrilmemiş paragraf: yeni metin mavi işaretle geldi](../assets/ceviri-orijinal-degisti.png){#fig:ceviri-orijinal-degisti}

- **Çevrilmemiş** bir paragrafın Orijinal'i değiştiyse yeni metin **mavi işaretle** gelir: `[yeni metin]{.orig}`. Mavi işaret sarı işaretin araçlarıyla kabul edilir; paragraf yine çevrilmemiş sayılır.
- **Çevrilmiş** ya da "olduğu gibi" bir paragrafın Orijinal'i değiştiyse çeviriye dokunulmaz. Paragraf **Orijinal değişti** olur: iki bölmede turuncu çizgi, üzerine gelince eski Orijinal metni. Çeviriyi güncelledikten sonra araç çubuğundaki **⟳ Güncelledim** işareti kaldırır.
- Orijinal'e **eklenen** paragraf çeviride doğru yere mavi işaretle eklenir.
- Orijinal'den **silinen** paragrafın çevirisi silinmez; "Orijinal'de silindi" diye işaretlenir. Kaldırmak isterseniz ⊘ ile çeviriden çıkarırsınız.
- Orijinal'den çıkan bir bölüm çeviri planında kalır ama kitap dışına alınır; geri gelirse aynı bölüm olarak döner. Yeni bölüm planın sonuna eklenir.

## Dil ve İngilizce stil

**Ayarlar → Belge dili** projenin dilini söyler; denetimler o dilin kurallarıyla çalışır. İngilizce için bir stil seçilir:

- **Oxford (New Hart's Rules):** tek tırnak (içte çift), -ize yazımı (organize, analyse), boşluklu kısa çizgi ( – ), unvanlarda nokta yok (Dr).
- **MHRA** ve **Kendi kuralım:** tırnak, yazım, ara söz çizgisi, seri virgül ve unvan noktası tek tek seçilebilir.

İngilizce imla British English sözlüğüyle yapılır; -ize biçimleri de tanınır.

## Sözlük

![Kitap planının altında Sözlük bölümü](../assets/ceviri-sozluk.png){#fig:ceviri-sozluk}

Kitap planının altındaki **Sözlük** bölümü kitabın terimlerini ve karşılıklarını tutar (@fig:ceviri-sozluk). **+** yeni terim ekler; bir satıra tıklamak düzenleme formunu açar:

- **Orijinal:** terim, örneğin `tahmin hatası`.
- **Karşılık:** çeviride kullanılacak söz. Birden çok karşılık `;` ile ayrılır: `prediction error; predictive error`.
- **Not** ve **Tam sözcük** kutusu. Tam sözcük işaretliyse terim ek almış biçimleriyle aranmaz.

Orijinal bölmede bir sözcüğü seçip sağ tıkta **Sözlüğe ekle…** demek formu o terimle açar.

**Önerileri getir…** sözlüğü başlatmak için öneri listesi verir: Orijinal projenin haritasındaki kavram ve terim düğümleri, metinde "(İng. …)" diye verilmiş karşılıklar. Eklemek istediklerinizi işaretlersiniz; Türkçe terim gerekirse orada düzeltilir (@fig:ceviri-sozluk-oneriler).

![Sözlük önerileri: metindeki "(İng. …)" karşılıklarından gelenler, altlarında geçtikleri yer](../assets/ceviri-sozluk-oneriler.png){#fig:ceviri-sozluk-oneriler}

Terimler ek almış biçimleriyle bulunur: Türkçede yalnızca çekim ekleri sayılır (*tahmin hatası* → *tahmin hatasının*, *kitap* → *kitabı*), yapım ekleri sayılmaz (*değer* → *değerlendirme* bulunmaz). İngilizcede düzenli biçimler tanınır (*theory* → *theories*); düzensiz biçimler karşılık alanına ayrıca yazılır.

Mentegraf, Türkçe bir çeviri projesi açıkken TDK'nın madde listesini arka planda bir kez indirir. Liste öneriler için Türkçe terimin yalın biçimini bulur (*kazlarda damgalanmayı* → *damgalanma*) ve ünlü düşmesini tanır (*zihin* → *zihni*, *akıl* → *aklı*). İnternet yoksa her şey listesiz çalışır.

## Çeviri denetimleri

İş listesinin **Denetim** bölümü çevrilmiş paragrafları Orijinal'leriyle karşılaştırır:

- **Sayılar:** Orijinal'deki bir sayı çeviride yoksa ya da çeviride fazladan bir sayı varsa. Her dilin biçimi tanınır: Türkçe *1.000,5* ile İngilizce *1,000.5* aynı sayıdır; *19.* ile *19th*, *1990'lar* ile *1990s* de öyle.
- **Dipnot göndermeleri** ve **atıflar** (`[@anahtar]`, `@fig:` gibi çapraz göndermeler dahil): eksik ya da fazla olanlar.
- **Sözlük terimleri:** Orijinal'de sözlükteki bir terim geçiyor ama çeviride karşılığı yok.

Çevrilmemiş, olduğu gibi, atlanmış ve "Orijinal değişti" paragraflar bu denetimlere girmez.

![İş listesinde çeviri denetimleri: çevrilmemiş paragraflar, tutmayan bir sayı, farklı bir dipnot göndermesi](../assets/ceviri-is-listesi.png){#fig:ceviri-is-listesi}

## Sözlükte bakma

Orijinal'de ya da Çeviri'de bir sözcüğe sağ tıklayınca **Sözlükte bak** menüsü açılır. Varsayılan sözlükler: Tureng, TDK ve Oxford Learner's Dictionaries. TDK'nın anlamları Mentegraf'ın içinde küçük bir pencerede görünür; öbürleri tarayıcıda açılır.

![Sağ tık menüsü: Sözlükte bak, Daha önce nasıl çevirmiştim?, Sözlüğe ekle…](../assets/ceviri-sozlukte-bakma.png){#fig:ceviri-sozlukte-bakma}

Menünün altındaki **Sözlükleri düzenle…** listeyi değiştirir: her sözlük açılıp kapatılabilir, dili ve adresi değiştirilebilir, yenisi eklenebilir. Adreste `{q}` sözcüğün yerini tutar, örneğin `https://www.collinsdictionary.com/dictionary/english/{q}`. Liste bu bilgisayardaki bütün çeviri projeleri için geçerlidir. Bir site "insan mısınız?" denetimiyle yavaşlatıyorsa (Cambridge gibi) onu buradan kapatabilirsiniz.

## Daha önce nasıl çevirmiştim?

Bir terime geldiğinizde kitabın başka yerlerinde onu nasıl çevirdiğinizi görmek için:

- çeviri projesinde **Ctrl+Shift+H**,
- seçili bir sözcükte sağ tık → **Daha önce nasıl çevirmiştim?**,
- ya da sözlükteki bir terimin yanındaki **🔍**.

Arama, Orijinal bölmesinin yerinde açılır. Her sonuçta Orijinal paragraf (bulunan söz vurgulu) ve altında çevirisi görünür; sözcük sözlükteyse karşılığı en üstte yazılır ve çevirilerde vurgulanır (@fig:ceviri-nasil-cevirmistim).

!["lohusa" araması: sonuçlar Orijinal bölmesinin yerinde](../assets/ceviri-nasil-cevirmistim.png){#fig:ceviri-nasil-cevirmistim}

- **Orijinal'de / Çeviri'de:** hangi tarafta aranacağı.
- **Sözcük içinde de ara:** ek kuralları yerine düz arama (*değer* → *değerlendirme* de bulunur).
- **Yalnız çevrilmiş:** çevrilmemiş paragrafları gizler, sayılarını yazar.

Bir sonuca tıklamak o paragrafı Çeviri bölmesinde açar; arama açık kalır. **✕** aramayı kapatır ve Orijinal'i o paragrafta geri getirir.

## Derleme

Çeviri projesi normal bir proje gibi derlenir (Word, EPUB, tek Markdown). Paragraf kimlikleri çıktıya girmez. Mavi işaretli (henüz kabul edilmemiş) metin Word'de düz metin olarak çıkar; derlemeden önce iş listesindeki çevrilmemiş maddelere bakmak iyi olur.
