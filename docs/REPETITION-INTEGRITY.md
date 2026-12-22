# Tekrar verisi bütünlüğü

Ezber takvimi öğrenme tarihinden sonraki 1, 3, 7, 14, 30 ve 60. günleri kullanır.
Bu günler önceki tekrar tarihine eklenmez. Geç kalınan adımlar bekler; aynı yerel
günde en fazla bir adım tamamlanır. Altıncı tekrar planı tamamlar.

`addedOn`, `learnedOn` ve `reviews` içindeki günler `YYYY-MM-DD` takvim
etiketleridir. Cihazın yerel günü kayıt anında alınır. Gün ekleme ve saklanan
günlerin doğrulanması saat diliminden bağımsızdır; saat dilimi değiştirmek
geçmişte kaydedilen etiketleri değiştirmez. Güncel gün, cihazın yerel saat
dilimine göre belirlenir. Ekran yerel gece yarısında, uygulama yeniden öne
geldiğinde ve periyodik olarak yenilenir.

Arayüzden gelen cevaplar `src/notebook/services/repetition.ts` üzerinden geçer.
Gösterilen kartın tekrar durumu kayıt anındaki durumla eşleşmelidir. Eski bir
cevabın yeniden gönderilmesi sonraki adımı tamamlamaz. Geçersiz, erken veya
saat geri alındığı için geçmişte kalan cevaplar kayıt üretmez. Arayüzde ayrıca
eşzamanlı gönderimleri engelleyen kilit bulunur. Değişiklik yoksa `persist`
dosyaya tekrar yazmaz. Başarısız kayıtta mevcut veriler ve cevap görünümü korunur.

**Tekrar et** alanındaki `review` motoru FSRS-5 kullanır (`src/fsrs.ts`,
varsayılan parametreler, hedef hatırlama oranı %90). Her kartın hafıza
sağlamlığı (`stability`, gün), zorluğu (`difficulty`, 1-10) ve son cevap anı
(`lastReview`) saklanır. Tekrar kartı 10 dakika sonra yeniden sorar ve
sağlamlığı düşürür. Zorlandım ve Bildim, geçen süreye ve kartın zorluğuna göre
sonraki aralığı hesaplar. Yeni bir kartta Zorlandım 1 gün, Bildim 3 gün sonra
sorar; ardışık Bildim cevapları yaklaşık 11, 35 ve 101 güne uzanır (en çok 10
yıl). FSRS öncesinden kalan kartlar (kullanıcı kararıyla) sıfırdan başlar: FSRS
durumu olmayan her kart hemen tekrar sırasına girer ve sonraki cevabı ilk cevap
gibi planlanır. Cevap sayısı ve geçmişi korunur.
`review` ile `memorization` birbirinin geçmişini değiştirmez.

### Tekrar ayarları (`studyPreferences`)

**Bugün → Tekrar ayarların** bölümünden değişen her şey `studyPreferences`
içinde saklanır ve `validateStudyPreferences` ile doğrulanır; bilinmeyen
anahtarlar atılır, geçersiz değer yedekten geri yüklemede reddedilir:

- `desiredRetention` (0,70–0,97; yoksa 0,90): aralık, `intervalDays(stability,
  retention)` ile hesaplanır. Yalnızca bundan sonra verilen cevapların yeni
  `due` değerini etkiler; kayıtlı tarihler yerinde kalır. %80 hedef, ilk Bildim
  cevabında 3 yerine 8 gün verir.
- `dailyReviewLimit` (1–1000; yoksa sınırsız): `src/review-queue.ts` zamanı
  gelen kartları unutulma olasılığına göre (en çok unutulan önce) sıralar ve
  `sınır − bugün cevaplanan` kadarını gösterir. Aynı gün **Tekrar** denilen
  kart ve hiç cevaplanmamış yeni kartlar sınıra girmez. Sınırın bıraktığı
  kartlar `due` değerini korur; sıra ertesi gün yine unutulma olasılığına göre
  kurulur. **Tekrar et** ekranı "10 tekrar daha çalış" ile o günlük sınırı
  yalnızca ekran açıkken artırır, kayda yazmaz.
- `fsrsWeights` (19 sayı) ve `fsrsFit`: kişisel parametre kümesi. Her ağırlık
  `WEIGHT_BOUNDS` aralığında olmalıdır (3. ve 16. ağırlık "kolay" cevap için
  olduğundan hiç değişmez). Kümenin ne zaman ve kaç tekrardan ayarlandığı, ayrı
  tutulan kelimelerdeki hata (`before` / `after`, log kaybı) ile birlikte tutulur.
  **Varsayılana dön** ikisini birden siler.
- `vocabularyTests` (en çok 12 kayıt): kaydedilmiş kelime dağarcığı testi
  sonuçları. Tekrar zamanlamasını etkilemez; **Varsayılana dön** onlara
  dokunmaz. Ayrıntı için [İlerleme içgörüleri](STUDY-INSIGHTS.md).

**Geride kaldım** (`src/catch-up.ts`): bir günden fazla gecikmiş kart sayısı 10'a
ulaşınca **Bugün** sayfasında önerilir. `spreadBacklog`, en çok unutulan kartları
bugüne, kalanları sırayla ertesi günlerin yerel gece yarısına (günde en çok
seçilen sayıda) dağıtır. Yalnızca `review.due` değişir: `stability`,
`difficulty`, `repetitions` ve `lastReview` aynı kalır, böylece sonraki cevap
gerçekte geçen süreye göre değerlendirilir (eski kartlarda `lastReview` o ana
kadarki aralıktan hesaplanıp sabitlenir). Yeni kartlar, bugün tekrarlanan
kartlar ve FSRS durumu olmayan kartlar yerinde kalır. Yayma 180 günü aşıyorsa
reddedilir. İşlem tek bir `persist` çağrısıdır; günlük tekrar sınırı da
aynı kayıtla seçilen sayıya ayarlanır.

**Parametre eniyileme** (`src/fsrs-optimizer.ts`) tarayıcıda/cihazda çalışır;
hiçbir veri dışarı gitmez. `answerHistory` içindeki `legacy` (FSRS) cevaplarından
kart başına bir dizi çıkarılır (cevaplar arasındaki takvim günü; aynı gün
tekrarlar kısa vadeli kuralı kullanır, kayıp hesabına girmez). Zamanlayıcının
kendi modeli her kart için baştan oynatılır ve bir günden uzun aralıklarda
"hatırladı mı?" tahmini gerçek sonuçla karşılaştırılır (log kaybı). 17 ağırlık
Adam ile varsayılana doğru Gauss önsel çekimiyle eniyilenir. Kartların beşte
biri (kimliğinin sabit özetine göre) hiç kullanılmadan ayrılır; yeni ağırlıklar
yalnızca bu kartlarda varsayılandan hem en az %1 hem de kartlar arası
değişkenliğe göre ~%95 güvenle daha iyi tahmin ediyorsa önerilir, aksi hâlde
varsayılan korunur. En az 300 tekrar ve 50 kelime gerekir; 12.000 cevabı aşan
geçmiş sabit bir kart örneğine indirilir ve hesap 25 saniyede durur.

İlgili testler: `tests/review-settings.test.mjs` (hedef oran, ağırlık
doğrulama, kuyruk, günlük sınır, tercih güncelleme), `tests/catch-up.test.mjs`,
`tests/fsrs-optimizer.test.mjs` (sabit tohumlu sentetik öğrenci: model
zamanlayıcıyla birebir, varsayılandan farklı öğrenicide iyileşme, varsayılana
uyan öğrenicide öneri çıkmaması, iptal, ilerleme, zaman sınırı) ve
`tests/e2e/review-settings.spec.mjs`.

Eski kelimelerde bu iki alanın bulunması zorunlu değildir. Hatalı kayıtlar
geçerli eski kayıtlar gibi değerlendirilmez; doğrulama hatası görünür olur ve
mevcut dosyanın üzerine boş defter yazılmaz.

Tam ve kelime yedekleri iki tekrar alanını da taşır. Geri yüklemede mevcutlara
ekle yöntemi aynı kimlik veya kelime/tür eşleşmesinde mevcut kartı korur;
geçmişleri otomatik birleştirmez. Seçili bölümleri değiştir yöntemi seçilen
bölümün yedekteki halini yükler. Revizyon kontrolü eski bir pencerenin daha yeni
kaydı ezmesini engeller.

İlgili testler:

- `tests/memorization.test.mjs`: sabit takvim ve veri doğrulaması.
- `tests/memorization-timezone.test.mjs`: yerel gün, yaz saati ve saat dilimi geçişleri.
- `tests/repetition.test.mjs`: kayıt komutları ve yinelenen cevaplar.
- `tests/repetition-storage.test.mjs`: gerçek dosya deposu, yeniden başlatma,
  web depolama adaptörü, hata durumları ve JSON geri yükleme.
- `tests/backup-archive.test.mjs`: ZIP gidiş/dönüşü ve eski arşivler.
- `tests/e2e/memorization.spec.mjs`: tarayıcıda seçim, cevap, çift tıklama,
  başarısız kayıt, yenileme ve gece yarısı geçişi.
- `tests/e2e/word-review.spec.mjs`: eski tekrar ekranının üç cevap seçeneği,
  çift tıklama, başarısız kayıt ve yeniden açılış.
- `tests/e2e/review-settings.spec.mjs`: hedef oran ve günlük sınır, yığılmayı
  günlere yayma, sınırın tekrar ekranında uygulanması ve parametre eniyileme.

Dosya testleri geçici klasörler, tarayıcı testleri ayrı 8082 test sunucusu
kullanır. Kişisel `data/notebook.json` test verisi olarak kullanılmaz.

Playwright'ın test tarayıcısı indirilemiyorsa kurulu Chrome ile aynı testler
çalıştırılabilir. PowerShell'de:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run test:e2e
```

Bu değişken tanımlı değilken mevcut Chromium yapılandırması kullanılır.

## Faz 1 doğrulaması — 19 Ekim 2026

| Kontrol | Sonuç |
| --- | --- |
| `npm test` | 112 test geçti. |
| `npm run typecheck` | Geçti. |
| `npm run build:web` | Geçti. |
| Ezber tarayıcı testleri | Kurulu Chrome ile masaüstü/mobil görünümde 10 test geçti. |
| Defter, yedekleme, konu ve eski tekrar tarayıcı testleri | Aynı web derlemesinde 38 test geçti. |

Sabit takvim ve eski tekrar motorunun aralık hesapları korunmuştur. Yeni
bağımlılık veya veri alanı eklenmemiştir. Git komutu ve `.git` klasörü
bulunmadığından Git diff doğrulanamamıştır. Android/iOS cihaz testi yapılmamıştır;
mobil tarayıcı testleri cihaz testinin yerine geçmez.
