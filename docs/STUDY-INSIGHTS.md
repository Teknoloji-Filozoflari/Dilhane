# İlerleme içgörüleri

**Bugün → İlerlemem · İstatistikleri aç** panelindeki **Haftalık özet** ve
**Çalışma yoğunluğu** bölümleri ile **Hikâyeler** ekranındaki **Sana uygun
sıradaki hikâyeler** kartı. Hepsi cihazda, kayıtlı çalışma geçmişinden
hesaplanır; yeni bir veri alanı, dış servis veya bağımlılık yoktur ve çevrimdışı
modda da çalışır.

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

## Dosyalar ve testler

| Dosya | Görev |
| --- | --- |
| `src/study-insights.ts` | Gün tablosundan ısı haritası ve haftalık özet (saf işlevler) |
| `src/progress.ts` | `progressReport().daily`: gün başına kayıtlar, mevcut istatistiklerle aynı tekilleştirmeyle |
| `src/story-recommendations.ts` | Bilinen sözcük kümesi, metin kapsamı ve sıralama |
| `src/lemma.ts` | Çekimli sözcüğü köke indirme (sunucu ve uygulama ortak) |
| `src/notebook/components/StudyHeatmap.tsx`, `WeeklySummaryCard.tsx`, `StoryRecommendations.tsx` | Görünüm |

`tests/study-insights.test.mjs` ve `tests/story-recommendations.test.mjs` birim
düzeyinde, `tests/e2e/progress.spec.mjs` ile `tests/e2e/story-recommendations.spec.mjs`
masaüstü ve mobil görünümde (320 px taşma denetimi dahil) çalışır.
