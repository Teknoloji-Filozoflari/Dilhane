# İlerleme içgörüleri

**Bugün → İlerlemem · İstatistikleri aç** panelindeki **Haftalık özet** ve
**Çalışma yoğunluğu** bölümleri, **Kelime dağarcığı tahmini** bölümü ile
**Hikâyeler** ekranındaki **Sana uygun sıradaki hikâyeler** kartı. Hepsi
cihazda hesaplanır; dış servis veya bağımlılık yoktur ve çevrimdışı modda da
çalışır. Haftalık özet, yoğunluk haritası ve hikâye önerisi yeni bir veri alanı
kullanmaz, kayıtlı çalışma geçmişinden hesaplanır. Kelime testinin sonucu ise
yalnızca sen **Sonucu kaydet** dersen saklanır (aşağıya bak).

## Haftalık özet

Bu haftanın (pazartesiden bugüne) dört sayısı, geçen haftanın **aynı günleriyle**
karşılaştırılır; çarşamba günü pazartesi–çarşamba, geçen haftanın tam haftasıyla
değil geçen haftanın pazartesi–çarşambasıyla kıyaslanır. Geçen haftanın tamamı
açıklama satırında ayrıca verilir.

| Kart | Ne sayar? |
| --- | --- |
| Çalışılan gün | Kayıtlı bir çalışması olan gün: herhangi bir cevap, eski bir ezber tamamlanması, ilk öğrenme veya kelime çalışma kaydı. Payda, haftanın bugüne kadar geçen gün sayısıdır. |
| İlk öğrenilen | İlk öğrenme günü bu haftaya düşen kelime ve ifadeler. |
| Tekrar | İlk öğrenmeden sonraki tamamlanmış tekrarlar ve kaç tanesinin başarılı olduğu. Gramer ve yanlış soru cevapları dahildir. |
| Cevap başarısı | Kayıtlı tüm cevapların doğru payı (kelime, gramer, yanlış sorular); geçen haftanın aynı günleriyle yüzde puan farkı. |

Sayılar panelin diğer bölümleriyle aynı kayıtlardan ve aynı tekilleştirmeyle
gelir: “Bu hafta kaydedilen tekrar” kartı ile özetteki **tekrar** her zaman aynı
sayıdır (`tests/study-insights.test.mjs` bunu denetler). Bir dönemde cevap
yoksa başarı oranı üretilmez, “Henüz veri yok” yazar.

## Çalışma yoğunluğu (ısı haritası)

Son 16 haftanın takvimi: her sütun bir hafta (en üstte pazartesi), her kare bir
gündür. Rengin koyuluğu o günkü **kayıt sayısını** (kelime, gramer ve yanlış soru
cevapları ile cevabı saklanmamış eski ezber tamamlamaları) gösterir ve
görüntülenen aralıktaki en yoğun güne göre dört kademeye ölçeklenir. İçi boş gri
kare, o gün çalışıldığını ama ayrıntılı cevap kaydı olmadığını (eski kayıtlar),
kalın çerçeve bugünü gösterir; bugünden sonraki kareler boş bırakılır.

Her karenin ekran okuyucu adı sayısını söyler (`2026-10-19 çalışma yoğunluğu: 4
kayıt`). Altında çalışılan gün sayısı, toplam kayıt ve en yoğun gün yazar.

**Bu bir “çalışma saati” haritası değildir.** Uygulama bir cevabın yalnızca
gününü saklar, saatini saklamaz; bu yüzden harita saatleri değil günleri gösterir
ve çalışma süresi sayılmaz. Süre olarak yalnızca sınav oturumlarının ölçülmüş
süresi vardır (İstatistikler → Sınav performansı).

## Sana uygun sıradaki hikâyeler

**Hikâyeler** ekranının üstünde, okunmamış hikâyeler **metindeki sözcüklerin ne
kadarını bildiğine** göre sıralanır; ilk üçü kartta görünür.

- **Bilinen sözcük**: öğrenme kaydı olan (ilk öğrenme günü bulunan veya eskiden
  zaten planlanmış) tek kelimelik kartlar, bunların çekimli biçimleri (`reads`
  için `read`, `stopped` için `stop`, `studies` için `study`) ve `the`, `is`,
  `and`, `don't` gibi temel sözcükler. Çok kelimeli kartlar ayrı sözcükleri
  bildiğini kanıtlamadığı için sayılmaz.
- **Özel adlar** oranın dışında kalır: büyük harfle başlayan ve metinde hiç
  küçük harfle geçmeyen sözcükler.
- **Oran** = bilinen sözcük / değerlendirilen sözcük (tekrarlar dahil). Aşağı
  yuvarlanarak gösterilir, böylece sayı hiçbir zaman bulunduğu bandın üstünü
  göstermez.

| Oran | Anlamı |
| --- | --- |
| %98 ve üstü | Çok rahat okunur; az yeni kelime |
| %95 – %98 | Tam uygun; yeni kelimeleri bağlamdan çıkarabilirsin |
| %90 – %95 | Biraz zorlayıcı; sözlükle okumak gerekebilir |
| %90 altı | Şimdilik zor |

%95 eşiği, metin seviyesi tahmininde kullanılan rahat okuma eşiğiyle aynıdır.
Sıralama en rahat olanı değil, **%96,5'a en yakın** olanı öne alır: birkaç yeni
kelime öğrenmeye yetecek kadar yeni, ama bağlamdan tahmin edilebilecek kadar az.
Eşit oranlarda başlığa göre sıralanır. Kartta oran, bandın açıklaması ve en sık
geçen yeni sözcükler (en çok sekiz) yazar; **Öneriyi oku** hikâyeyi açar.

Sınırlar:

- Bu bir **tahmindir, anlama testi değildir.** Bildiğin ama kartında olmayan
  sözcükler “yeni” görünür; oran gerçekte olduğundan düşük çıkabilir.
- Hiç öğrenme kaydı olan kartın yoksa liste gösterilmez, çünkü yalnızca temel
  sözcüklere göre yapılan bir sıralama seni anlatmaz.
- En az 20 değerlendirilebilir sözcüğü olmayan kısa metinler ve okundu
  işaretlenmiş hikâyeler önerilmez.
- Çekim eşleştirmesi basit bir kural kümesidir (`src/lemma.ts`); sunucudaki
  seviye analiziyle aynı koddur. Nadir düzensiz biçimleri kaçırabilir.

## Kelime dağarcığı tahmini

İlerlemem panelinde iki ayrı sayı durur ve ikisi aynı şey değildir:

- **Kartlarında öğrenilmiş tek kelime**: kesin bir **alt sınırdır**. İlk
  öğrenme kaydı olan tek kelimelik kartlar, aynı yazım bir kez sayılır
  (`house` ve `House` tek kelime, `give up` gibi ifadeler sayılmaz). Kartın
  CEFR seviyesi varsa seviyeye göre dağılım da yazılır. Gerçekte bildiğin kelime
  sayısı genelde bundan fazladır.
- **Son kelime testi tahmini**: **Kelime testini başlat** ile yapılan kısa
  evet/hayır testinin sonucudur. Tahmindir, ölçüm değildir.

### Test nasıl çalışır?

Test 64 kelime gösterir: uygulamanın CEFR listelerinden (CEFR-J 1.5 ve
Octanove C1/C2 tek kelimeleri) **her seviyeden (A1–C2) sekiz gerçek kelime** ve
**on altı uydurma kelime**, karışık sırayla. Her biri için **Biliyorum** ya da
**Bilmiyorum** dersin; son cevabı geri alabilirsin. Kelimeler her testte
rastgele seçilir (seviye başına 40 örnek, 30 uydurma kelimelik havuzdan).

Uydurma kelimeler İngilizce gibi okunur ama ne WordNet'te ne de bir CEFR
tablosunda vardır. Bunlara verilen her “Biliyorum”, gerçekte ne kadar fazla
iddia ettiğini gösterir. Tahmin şöyle hesaplanır:

1. Her seviye için bildim oranı **h** bulunur (örn. 8'de 6).
2. Uydurmalara verilen “Biliyorum” oranı **f** bulunur (16'da 2 ise 0,125).
3. Şansa verilen cevaplar düzeltilir: **p = (h − f) / (1 − f)** (0–1 arasında
   sınırlanır).
4. Tahmin = Σ (seviyenin listedeki kelime sayısı × p); 50'ye yuvarlanır.
   Listelerde A1 1.024, A2 1.218, B1 2.096, B2 2.421, C1 921, C2 882, toplam
   8.562 tek kelime vardır.
5. **Yaklaşık %80 aralık** iki belirsizliği birleştirir: her seviyedeki
   sekiz kelimelik örneklemin binom belirsizliği ve şans düzeltmesini veren on
   altı uydurma kelimenin belirsizliği (aynı düzeltme tüm seviyeleri birlikte
   oynatır). 0 ve 8 gibi uç sonuçlarda kesinlik iddia etmemek için oranlar
   `(x + 1) / (n + 2)` ile yumuşatılır; normal yaklaşım kullanıldığından aralık
   kabadır ve 50'ye yuvarlanır.

Uydurma kelimelerin **%40'ından fazlasına** (16'da 7 veya daha fazlasına)
“Biliyorum” denirse cevaplar bilgiyi değil tahmini ölçer; bu durumda **sayı
üretilmez**, test yeniden başlatılabilir.

### Neyi saklar?

Bir sonuç yalnızca **Sonucu kaydet**'e basınca yazılır; **Kaydetmeden kapat**,
Vazgeç veya testi yarıda kapatmak deftere hiçbir şey yazmaz. Kayıt
`studyPreferences.vocabularyTests` içindedir: gün, tahmin, aralık, seviye başına
`[bildim, soruldu]` ve uydurmalar için `[Biliyorum, soruldu]`. Sorulan kelimeler
saklanmaz. En fazla 12 sonuç tutulur (en yenisi sonda). Alan sıkı doğrulanır
(`validateVocabularyTests`); geçersiz bir kayıt içeren yedek geri yüklenmez.
Sonuçlar, diğer tekrar ayarları gibi, yedeğe girer ve aynı kurallarla geri yüklenir. İkinci ve sonraki kayıtlarda **önceki teste göre değişim**
gösterilir.

### Sınırlar

- Tahmin **yalnızca bu uygulamanın ~8.500 kelimelik CEFR listesi** için
  geçerlidir; İngilizcedeki toplam kelime sayını, özel adları, teknik
  sözcükleri, çekimli biçimleri veya ifadeleri ölçmez. “4.350” “4.350
  İngilizce kelime biliyorum” demek değildir.
- Her seviyeden yalnızca sekiz kelimeye dayanır: sonuç yaklaşık **±%25**
  oynayabilir, aralık bunu gösterir. Aralıkları örtüşen iki test arasındaki fark
  gürültü olabilir; aylar arayla tekrarlayıp eğilime bakmak tek sayıdan daha
  güvenilirdir.
- “Biliyorum” kendi beyanındır. Uydurma kelimeler fazla iddiayı düzeltir ama
  fazla temkinliliği düzeltmez; kararsızken “Bilmiyorum” diyen biri olduğundan
  düşük çıkar. On altı uydurma kelimede her biri oranı 6,25 puan oynattığı için
  düzeltmenin kendisi de kabadır; bu belirsizlik aralığa katılır.
- Bir kelime, **herhangi bir anlamının** en düşük CEFR seviyesindeki yerinde
  sayılır; seviyeler listelerin kendi atamasıdır.
- Resmî bir sınav puanı değildir ve başka testlerin sonuçlarıyla
  karşılaştırılamaz.

Örnek veri `scripts/build-vocabulary-test-data.mjs` ile üretilir (sabit tohumla,
aynı tablolardan aynı sonuç): `node scripts/build-vocabulary-test-data.mjs &&
npx prettier --write src/vocabulary-test-data.ts`. `tests/vocabulary-test.test.mjs`
örneklerin ve seviye boyutlarının tablolarla eşleştiğini, hiçbir uydurma kelimenin
gerçek olmadığını denetler; tablolar değişirse eski veri testi kırar.

## Dosyalar ve testler

| Dosya | Görev |
| --- | --- |
| `src/study-insights.ts` | Gün tablosundan ısı haritası ve haftalık özet (saf işlevler) |
| `src/progress.ts` | `progressReport().daily`: gün başına kayıtlar, mevcut istatistiklerle aynı tekilleştirmeyle |
| `src/story-recommendations.ts` | Bilinen sözcük kümesi, metin kapsamı ve sıralama |
| `src/lemma.ts` | Çekimli sözcüğü köke indirme (sunucu ve uygulama ortak) |
| `src/known-words.ts` | Öğrenilmiş kartlardan bilinen sözcük kümesi ve kart alt sınırı (hikâye önerisi ile kelime tahmini ortak) |
| `src/vocabulary-test.ts` | Test kurma, puanlama, aralık ve kayıt doğrulaması |
| `src/vocabulary-test-data.ts` | Üretilmiş örnek kelimeler (`scripts/build-vocabulary-test-data.mjs`) |
| `src/notebook/components/StudyHeatmap.tsx`, `WeeklySummaryCard.tsx`, `StoryRecommendations.tsx`, `VocabularyEstimateCard.tsx`, `VocabularyTestModal.tsx` | Görünüm |

`tests/study-insights.test.mjs`, `tests/story-recommendations.test.mjs` ve
`tests/vocabulary-test.test.mjs` birim düzeyinde, `tests/e2e/progress.spec.mjs`,
`tests/e2e/story-recommendations.spec.mjs` ve `tests/e2e/vocabulary-test.spec.mjs`
masaüstü ve mobil görünümde (320 px taşma denetimi dahil) çalışır.
