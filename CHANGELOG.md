# Değişiklik günlüğü

Bu dosya [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) düzenini ve
[anlamsal sürümlemeyi](https://semver.org/lang/tr/) izler. Yayın notları için
aynı kayıtlar kullanılır.

## [Yayınlanmamış]

## [0.5.0] - 2026-12-30

Almanca isimler artık renkli artikelleriyle, fiiller hâlleriyle görünür;
ikisini de kendi alıştırmasıyla çalışabilirsin.

**Telefonunda 0.3.1 veya üstü varsa** yeni APK'yı üstüne kur, defterin yerinde
kalır. 0.3.0 varsa önce yedek alıp eski uygulamayı kaldırman gerekir.

**Windows Defender indirmeyi engellerse** (`Wacatac.B!ml`): uygulama henüz ücretli
bir sertifikayla imzalanmadığı için bu uyarı çıkabilir. Dosyayı
[doğrulayabilir](https://github.com/Teknoloji-Filozoflari/Dilhane/blob/main/docs/KURULUM.md#indirilen-dosyayı-doğrulama)
ve Microsoft'a [yanlış alarm olarak bildirebilirsin](https://www.microsoft.com/en-us/wdsi/filesubmission).

### Eklenenler

- Almanca: isimlerin yanında renkli **der / die / das** etiketi, kelime
  listesinde artikele göre filtre ve **Kelime testleri** içinde **Artikel**
  alıştırması.
- İngilizce ve Almanca: fiillerin yanında hâlleri (went · gone, geht · ging · ist
  gegangen) ve **Kelime testleri** içinde **Fiil hâlleri** alıştırması.

### Değişenler

- Windows ve Linux uygulamasının Electron sürümü 45.8.2 oldu.

## [0.4.0] - 2026-12-29

Uygulamanın rengini, arka planını, köşelerini ve çerçevelerini artık sen
seçersin; istersen arka plana kendi görselini koyarsın. Telefondaki ev de
logodaki kitap biçimli ev oldu.

**Telefonunda 0.3.1 veya üstü varsa** yeni APK'yı üstüne kur, defterin yerinde
kalır. 0.3.0 varsa önce yedek alıp eski uygulamayı kaldırman gerekir. Android'de
kendi görselini seçme gerçek bir telefonda henüz denenmedi; sorun görürsen
[yaz](https://github.com/Teknoloji-Filozoflari/Dilhane/issues).

### Eklenenler

- **Görünüm** penceresi: 12 hazır renk veya kendi rengin, 6 arka plan deseni
  veya kendi görselin, kartların doluluğu, köşelerin yuvarlaklığı ve kart
  çerçevesinin kalınlığı. Seçimler **Uygula** demeden önce örnek ekranda görünür
  ve yalnız o cihazda saklanır.
- Android: açık ve koyu mod uygulamanın içinden seçilebilir.

### Değişenler

- Menüdeki **Tema** seçimi **Görünüm** penceresine taşındı; önceki seçimin korunur.
- Telefonda **Bugün** ekranındaki ev ve alt menüdeki simgesi logodaki kitap biçimli
  ev oldu; çalıştıkça pencereler yerine kitabın satırları yanar.

### Düzeltilenler

- Koyu modda başlıktaki kitabın üstündeki "Aa" yazısı okunuyor.

## [0.3.3] - 2026-12-23

Android uygulaması Google Play'e hazırlandı: menüye gizlilik politikası eklendi,
kullanılmayan kod paketten çıkarıldı.

**Telefonunda 0.3.1 veya 0.3.2 varsa** yeni APK'yı üstüne kur, defterin yerinde
kalır. 0.3.0 varsa önce yedek alıp eski uygulamayı kaldırman gerekir. Windows,
Linux ve Docker'da değişen bir şey yok.

### Eklenenler

- Android: menüde **Gizlilik politikası**
  ([docs/GIZLILIK.md](docs/GIZLILIK.md)).
- Android: imza anahtarı tanımlıyken derleme, Google Play'e yüklenecek paketi de
  (`.aab`) üretir. Hazırlık: [docs/GOOGLE-PLAY.md](docs/GOOGLE-PLAY.md).

### Değişenler

- Android: kullanılmayan kod ve kaynaklar pakete girmez (R8).

## [0.3.2] - 2026-12-23

Android'de büyüyen defterin bir sonraki açılışta okunamamasını düzeltir.

**Defterini telefonda tutuyorsan** bu sürüme geç: yeni APK'yı eskisinin üstüne
kur, defterin yerinde kalır. Defterin zaten açılmıyorsa uygulamayı kaldırma;
güncelledikten sonra son yedeğini geri yükle. Telefonunda 0.3.0 varsa önce yedek
alıp eski uygulamayı kaldırman gerekir. Windows, Linux ve Docker'da değişen bir
şey yok.

### Düzeltilenler

- Android: telefondaki defter yaklaşık 2 MB'ı geçince kaydediliyor ama sonraki
  açılışta okunamıyordu; toplam sınır da 6 MB'tı. Defter artık uygulamanın kendi
  dosyalarında durur. Mevcut defterin ilk kayıtta kendiliğinden taşınır.
- Android: yarıda kesilen bir kayıt defteri bozamaz; bir önceki kayıt ikinci
  dosyada kalır ve gerekirse o açılır.

## [0.3.1] - 2026-12-22

Android uygulaması artık projenin kendi anahtarıyla imzalanır.

**Telefonunda 0.3.0 varsa** bu sürüm üstüne kurulmaz: önce menüden yedek al,
eski uygulamayı kaldır, yenisini kur ve yedeği geri yükle. Sonraki sürümler
yeniden üstüne kurulur. Windows, Linux ve Docker'da bir şey yapman gerekmez.

### Güvenlik

- APK, herkese açık test anahtarı yerine projeye ait anahtarla imzalanır;
  böylece başkasının hazırladığı bir paket güncelleme gibi kurulamaz. Anahtar
  eksikse sürüm yayımlanmaz.

## [0.3.0] - 2026-12-22

Dilhane adıyla ilk sürüm. English Desk artık birden çok dil öğreniyor: her
dilin kendi masası, baştan tasarlanan telefon görünümü, Android uygulaması ve
istersen her cihazdan ulaştığın kendi sunucun.

- **Birden çok dil.** İngilizce ve Almanca hazır sözlükle gelir; sekiz dil daha
  tek dokunuşla eklenir.
- **Android uygulaması.** Hesapsız ve sunucusuz çalışır.
- **Kendi sunucun.** Aynı deftere her bilgisayardan ve telefondan ulaş.
- **Kelime ailesi ve bağlantı grafiği.** Kelimelerinin birbirine nasıl
  bağlandığını gör.
- **Hazır kelime paketleri, konu anlatımları, dikte** ve sana uygun sıradaki
  hikâye.

Güncellemeden önce tam yedek al: eski sürüm, bu sürümün kaydettiği defteri
açamaz.

### Eklendi

- **Birden çok dil**: öğrendiğin her dilin kendi masası (hikâyeler, kelimeler,
  gramer, sınavlar, tekrarlar, hedefler) vardır; dil değişince yalnız o dilin
  kayıtları görünür. İngilizce ve Almancanın yanında sekiz dil daha
  **+ Dil ekle** ile açılır. Eski defter ve eski yedekler İngilizce masası olur;
  yeni biçim ilk yazılmadan önce eski defterin kopyası alınır.
- **Almanca**: Almanca Wiktionary'den Türkçe anlam, artikel, çoğul, fiil hâlleri
  ve örnek cümle; hikâyede çekimli kelimeyi tanıma (Häuser → Haus, ging →
  gehen); yazılı cevapta artikel ve `ß`/`ss` kuralları; İngilizce üzerinden
  çevrimdışı cümle çevirisi (isteğe bağlı kurulum).
- **Telefon görünümü** baştan tasarlandı: altta beş sekme, tek **Menü**, sağ
  altta ekleme düğmesi, ev biçiminde günlük ilerleme kartı, okurken altta açılan
  anlam paneli.
- Telefonda okuma ekranının üstündeki hoparlör düğmesi hikâyeyi cihazın sesiyle
  okur.
- Kendi sunucundaki deftere başka bilgisayardan ve telefondan erişim
  ([docs/SERVER.md](docs/SERVER.md)): `Sunucu-Kur.sh` parola üretip sunucuyu
  yerel ağda ya da alan adıyla HTTPS üzerinden (Caddy) kurar.
- **Android uygulaması (APK)**: telefondaki defterle sunucusuz çalışır; istersen
  **⇄ Sunucu bağlantısı** ile kendi sunucundaki deftere bağlanır. GitHub'da
  derlenir ve emülatörde denenir.
- Masaüstü uygulamasında **⇄ Sunucu bağlantısı**: bu bilgisayardaki defter
  (varsayılan) ya da kendi sunucun. İki defter ayrı kalır.
- Birden çok cihaz aynı anda açıkken değişiklikler kayıt kayıt birleştirilir ve
  açık sayfalar kendiliğinden güncellenir. Aynı kayıt iki yerde değiştiyse
  uyarı gösterilir; önceden ikinci cihazın her kaydı reddediliyordu.
- `ENGLISH_DESK_TRUST_PROXY=1`: ters vekil sunucu arkasında hatalı parola
  denemeleri cihaz başına sayılır.
- Kelime ailesi: içinde başka bir kelime geçen kelimeler (place → replace →
  replacement, displace, misplace) kartta **Aile ağacı** olarak görünür.
  Uygulama olası bağı sorar, **Aileye ekle** ya da **İlgisiz** ile sen karar
  verirsin; onaylanan bağlar grafikte de çizilir. Ön ek ve son ekin anlamı
  **Nasıl oluşmuş?** bölümünde yazar. Bağ `Word.rootWord`, reddedilenler
  `Word.notRoots` alanında durur ve yedeklerde taşınır.
- **Kelimelerim → Bağlantı grafiği**: birbirine bağlı kelimeleri ve geçtikleri
  hikâyeleri tek haritada gösterir (eş/zıt anlamlı, kelime ailesi, hikâye).
  Bir noktaya dokununca bağlantıları parlar ve yanda listelenir; oradan kart
  veya hikâye açılır. Ayrı kayıt tutulmaz, kartlardan ve metinlerden hesaplanır
  (`src/word-graph.ts`, yerleşim `d3-force` ile).
- Kelime kartında, kendi kartı olan eş ve zıt anlamlılar düğme olur ve o kartı
  açar; **← … kartına dön** geri götürür. Bağ iki yönlüdür: "consecutive"
  kartında "successive" yazıyorsa "successive" kartı da "consecutive"i gösterir
  (`src/word-links.ts`; kartların metni değiştirilmez).
- Örnek cümlelerde kartın kendi kelimesi renkli gösterilir: kelime kartında,
  tekrar ve testlerde kartın arkasında, bağlam cümlelerinde ve ekleme formunda.
  Çekimli hâli ve uzun kelimelerde küçük yazım hatası da bulunur.
- Hikâye notunda asıl konunun işaretlenmesi: **Seçilen metin** içindeki
  kelimelere dokununca o kısım ("Tomiko likes London" içinde "likes") hikâyede
  ve notta mavi, cümlenin geri kalanı kırmızı görünür. İsteğe bağlıdır
  (`StoryNote.focus`) ve yedeklerde taşınır.
- ESLint (TypeScript ve React Hooks kuralları) ve `npm run lint` komutu; CI'da
  uyarısız geçmesi gerekir.
- `npm run test:coverage` ile birim test kapsamı ve alt sınırlar (satır %80,
  dal %85, işlev %85). CI özeti kapsamı gösterir.
- Haftalık Dependabot güncellemeleri (npm, GitHub Actions, Docker) ve
  çalışma zamanı bağımlılıkları için ayrı `Security` iş akışı.
- Docker iş akışında imaj güvenlik taraması (düzeltilebilir kritik açıklar
  yayını durdurur).
- `CHANGELOG.md`, `CONTRIBUTING.md` ve `SECURITY.md`.
- Masaüstü uygulamasında isteğe bağlı otomatik güncelleme (electron-updater):
  yeni sürüm bulunursa sorar, onaysız indirmez. Yardım menüsünden elle
  denetlenebilir veya kapatılabilir; NixOS paketinde kapalıdır.
- Sorun raporu paketi: `GET /api/system/diagnostics` ve masaüstü **Yardım**
  menüsü. Rapor yalnızca sürüm, sistem, boyut ve kayıt sayısı içerir; kelime,
  hikâye, not metni ve klasör yolları girmez.
- Sunucu, 4xx/5xx API yanıtlarını (yol ve durum kodu olarak) bellekte kısa bir
  günlükte tutar; rapor bunları gösterir.
- Parolalı yedek: yedek, indirirken isteğe bağlı olarak parolayla şifrelenir
  (AES-256-GCM, scrypt ile türetilen anahtar; `.zip.enc`). Şifreli dosya
  geri yüklenirken önce parola sorulur; yanlış parola birkaç denemeden sonra
  oturumu kapatır. Parola hiçbir yerde saklanmaz.
- Çevrimdışı mod (`ENGLISH_DESK_OFFLINE=1` ile de zorlanabilir): açıkken
  uygulama internete hiç bağlanmaz. Dış sözlükler (dictionaryapi.dev,
  Datamuse, Wiktionary), örnek cümle araması, çeviri kurulumu ve masaüstü
  güncelleme denetimi durur; kayıtlı önbellek ve yerleşik sözlükler çalışır.
- Otomatik yedek: seçilen klasöre 1–168 saatte bir tam ZIP yedeği yazılır.
  Dosya önce geçici adla yazılıp yeniden adlandırılır, en eski yedekler
  yalnızca `english-desk-auto-*.zip` adlı dosyalar arasından silinir ve
  klasör kaydedilmeden önce yazılabilirliği denenir. Sunucu yöneticisi
  `ENGLISH_DESK_BACKUP_ROOT` ile klasörü tek bir dizinle sınırlayabilir.
- `GET/PUT /api/system/settings` ve `POST /api/system/auto-backup/run`.
- İsteğe bağlı erişim parolası (`ENGLISH_DESK_ACCESS_TOKEN`, en az 8 karakter):
  ayarlandığında `/api/health` dışındaki her istek, uygulamanın kendi sayfaları
  dahil, giriş yapılana kadar reddedilir. Giriş sayfası betiksiz de çalışır;
  oturum 30 gün geçerli, imzalı, `HttpOnly` ve `SameSite=Strict` bir çerezdir.
  Hatalı denemeler istemci başına ve genel olarak sınırlanır; betikler
  `Authorization: Bearer` kullanabilir. Parola ayarlı ama geçersizse sunucu
  açılmaz; ağdan erişilecek adreste parola yoksa uyarı verir.
- Masaüstü uygulaması her açılışta rastgele bir gizli anahtar üretir ve
  pencereye çerez olarak verir; bilgisayardaki diğer programlar açık porttan
  defteri okuyamaz.
- Oturum süresi dolarsa sayfa kendiliğinden giriş ekranına döner.
- Yedek ZIP'i için güvenlik testleri: dizin dışına çıkan ya da sembolik bağlantı
  içeren girdiler, yinelenen adlar, ZIP bombası ve yalan söyleyen boyut
  alanları.
- **Sistem ve gizlilik** penceresi (kenar çubuğunun altı): çevrimdışı mod,
  klasöre otomatik yedek (klasör, sıklık, saklanacak yedek sayısı, sesler,
  **Şimdi yedekle**, son yedek ve hata durumu), erişim durumu ve **Oturumu
  kapat**, sorun raporu indirme.
- `docs/SECURITY-AND-DATA.md`: veri konumu, uygulamanın internete bağlandığı
  her yer (sunucu, gönderilen bilgi, ne zaman), erişim parolası, şifreli yedek,
  otomatik yedek, içe aktarma sınırları ve güvenlik modelinin sınırları.
- Docker Compose ile ağdan erişim: `ENGLISH_DESK_BIND`,
  `ENGLISH_DESK_PUBLIC_ORIGINS` ve `ENGLISH_DESK_ACCESS_TOKEN` `.env`
  dosyasından verilebilir (varsayılan yalnızca `127.0.0.1`). Docker imajında
  otomatik yedek klasörü `/app/data/auto-backups` ile sınırlıdır; Docker
  doğrulaması bu yolu da dener.
- **Bugün → Tekrar ayarların**: hedef hatırlama oranı (%70–%97, varsayılan %90;
  FSRS aralıklarını buna göre ölçekler), günlük tekrar sınırı (1–1000; en çok
  unutulan kartlar önce gelir, kalanlar bekler, tekrar ekranında "10 tekrar
  daha çalış" ile aşılabilir) ve kişisel FSRS parametreleri.
- **Geride kaldım**: bir günden fazla gecikmiş 10 ve üzeri kelimede, birikimi
  günde 10/20/30/50 kelimeyle sonraki günlere yayar. Yalnızca tekrar günü
  ileri alınır; hafıza bilgisi ve son cevap anı korunur, günlük sınır aynı
  kayıtla ayarlanır.
- FSRS parametre eniyileme (`src/fsrs-optimizer.ts`): cevap geçmişinden 17
  ağırlığı cihazda ayarlar (varsayılana çekimli, kartların beşte biri ayrı
  tutulur); yeni ağırlıklar yalnızca ayrı tutulan kartlarda belirgin biçimde
  daha iyi tahmin ediyorsa önerilir. En az 300 tekrar ve 50 kelime gerekir.
  Sabit tohumlu sentetik öğrenciyle sınanır.
- `tests/helpers/fsrs-learner.mjs`: sabit tohumlu sentetik öğrenci (birim ve
  tarayıcı testlerinde ortak).
- Kelime testlerinde **Dikte** modu: kayıtlı cümle cihazın sesiyle (normal ve
  yavaş) okunur, duyduğun yazılır; sözcük sözcük doğru / yazımı yakın / yanlış /
  eksik olarak işaretlenir. Karar hedef kelimeye bağlıdır; yanlışta yalnızca
  “sonraki kart” sunulur. Ses kaydı veya dış servis kullanılmaz.
- **Hazır kelime paketleri** (Kelimelerim → Hazır kelime paketleri): altı çevrimdışı
  paket (günlük hayat A1, seyahat A2, iş hayatı B1, öbek fiiller B1, fikir ve
  tartışma B2, deyimler B2; her biri 40 kelime). İçerik bu proje için yazıldı,
  dışarıdan liste alınmadı. Paket önizlenir; yalnızca defterinde olmayan
  kelimeler etiketli ve seviyeli yeni kart olarak eklenir. Mevcut kartlar (türü
  henüz boş olanlar dahil) hiç değişmez; her örnek cümlede kelimenin kendisi
  geçtiği için kartlar boşluk doldurma ve dikte modlarında hemen kullanılabilir.
- **Gramer → Konu anlatımları**: koşul cümleleri, edilgen çatı, dolaylı anlatım,
  edatlar ve tanımlıklar için salt okunur, çevrimdışı Türkçe anlatımlar
  (kalıplar, örnekler ve çevirileri, sık yapılan hatalar). **Notuma ekle**, kısa
  bir özeti normal gramer notu düzenleyicisinde açar; kaydedersen kendi notun
  olur. Anlatımların kendisi deftere kaydedilmez ve veri modeli değişmez.
- **Haftalık özet** (İlerlemem): çalışılan gün, ilk öğrenilen, tekrar ve cevap
  başarısı; geçen haftanın aynı günleriyle karşılaştırılır. Sayılar panelin
  diğer bölümleriyle aynı kayıtlardan gelir.
- **Çalışma yoğunluğu** haritası (İlerlemem): son 16 haftanın gün gün kayıt
  sayısı. Uygulama cevabın saatini saklamadığı için saat değil gün gösterir ve
  çalışma süresi iddia etmez.
- **Sana uygun sıradaki hikâyeler** (Hikâyeler): okunmamış hikâyeler, metindeki
  sözcüklerin ne kadarını bildiğine (öğrenme kaydı olan kartlar, çekimleri ve
  temel sözcükler; özel adlar hariç) göre %96,5 hedefine yakınlıkla sıralanır;
  yeni sözcükler listelenir. Öğrenilmiş kart yoksa sıralama yapılmaz.
- **Kelime dağarcığı tahmini** (İlerlemem): kartlarının kanıtladığı tek kelime
  sayısı (alt sınır) ve 64 kelimelik evet/hayır testi. Test her CEFR
  seviyesinden sekiz gerçek ve toplam on altı uydurma kelime sorar; uydurmalara
  verilen “Biliyorum” cevapları tahmini düzeltir, oranları %40'ı aşarsa sayı
  üretilmez. Sonuç, uygulamanın ~8.500 kelimelik CEFR listesinden yaklaşık %80
  aralıkla verilir ve yalnızca **Sonucu kaydet** denirse
  `studyPreferences.vocabularyTests` içinde (en çok 12) saklanır.

### Değişti

- Uygulamanın adı **Dilhane**, logosu ev biçiminde bir kitap oldu. Paketler
  `Dilhane-…`, otomatik yedekler `dilhane-auto-…` adını alır. Veri klasörü,
  uygulama kimliği, `english-desk` komutu ve `ENGLISH_DESK_…` ayarları aynı
  kalır; mevcut kurulumun üstüne güncellenir ve eski yedekler geçerlidir.
- Yedek bütün dilleri içerir; geri yüklerken hangi dillerin değişeceği seçilir.
- Hikâyeler sayfasında **Tümü** seçiliyken hikâyeler, Kelimelerim'deki gibi
  seviye başlıkları altında (A1, A2, B1…) gruplanır; önceden seviyeler
  karışık sıralanıyordu.
- Hikâyedeki **Tahmini seviye** kutusu × ile kapatılabilir. Tercih bu
  bilgisayarda hatırlanır; menüdeki **Tahmini seviyeyi göster** geri açar.
- Hikâyede kayıtlı kelimenin çekimli hâlleri de (calls, called, calling,
  children, went, bigger…) işaretlenir: kök renkli, ek normal görünür.
  Kaydedilen ifadeler ("look at") ve çekimli hâlleri ("looked at") metinde tek
  parça işaretlenir. İşaretli kelimeye dokununca kökün kartı açılır; ayrı kart
  için **Menü → Kelime/ifade kaydet** kullanılır. Kurallar yazıma bakar,
  yanıltan benzerler (new/news, even/evening) listeyle ayıklanır.
- Fiil hâlleri tablosu yaklaşık 140 düzensiz fiile genişledi.
- Hikâye üstündeki düğmeler (Kelime/ifade kaydet, Tek tıkla kaydet, İfade seç,
  Cümleyi seç, Okudum, Okuma görünümü, Düzenle, Sil) kartın sağ üstündeki tek
  **Menü** düğmesinde toplandı. Menü klavyeyle de gezilir; açık seçim modu
  metnin üstündeki kutudan kapatılabilir, okunan hikâyede "✓ Okundu" yazar.
- `Choices` seçim satırı `ui.tsx` içine taşındı (Sistem ve gizlilik ile
  Tekrar ayarları ortak kullanır).
- Zamanlayıcı artık `src/review.ts` içindeki `reviewWord(word, sonuç, an,
  ayarlar)` ile hedef oranı ve kişisel ağırlıkları alır; ayar yoksa önceki
  davranış ve aralıklar aynıdır.
- Çekimli sözcükleri köke indiren kod `src/lemma.ts` içine taşındı; metin
  seviyesi analizi ve hikâye önerileri aynı kuralları kullanır (davranış
  değişmedi). Öğrenilmiş kartlardan bilinen sözcük kümesi `src/known-words.ts`
  içine taşındı; hikâye önerisi ve kelime tahmini ortak kullanır.

### Düzeltildi

- Çalışma zamanı bağımlılık denetimindeki yüksek önemli uyarılar: Expo'nun iOS
  proje aracındaki `plist`, `package.json` içindeki `overrides` ile 5.x
  sürümüne alındı (GHSA-rwwr-mcmf-whxp); `semver` güncellendi. `simple-plist`
  yeni `plist` sürümünü kendisi isteyince `overrides` kaydı kaldırılabilir.
- Kelime formundaki **Fiilin halleri** etiketlerinde bozuk Türkçe karakterler
  ("D?zenli") düzeltildi.
- Linux uygulamasında 🔊 düğmesi ve dikte ses çıkarmıyordu: uygulama sistemin
  konuşma servisine (speech-dispatcher) bağlanması için gereken ayar olmadan
  açılıyordu ve her okuma isteği hata veriyordu. Ayar eklendi; `.deb` paketi
  gereken ses paketlerini önerir. İngilizce ses bulunamayan cihazda düğme artık
  gösterilmez, dikte de nedenini söyler.
- Masaüstü uygulaması her açılışta, çevrimdışı modda bile, kullanılmayan bir
  yazım denetimi sözlüğünü Google sunucusundan istemeye çalışıyordu; artık
  istemez.
- Hikâyede kelimenin üzerine gelince çıkan anlam balonu okunmuyordu: koyu
  temada açık zeminde beyaz yazı vardı, tarayıcının kendi balonu da üstüne
  biniyordu. Artık tek ve okunaklı bir balon çıkar, metin sütununa sığar,
  yukarıda yer yoksa kelimenin altında açılır; Esc ile kapanır.
- Linux uygulamasının ikonu menüde ve görev çubuğunda görünmüyordu: paketler
  yalnızca 1024×1024 boyutlu ikonu kuruyordu, masaüstü ortamları ise bu
  klasöre hiç bakmıyor. Paketler artık 16–512 piksel arası bütün standart
  boyutları kurar; pencere de kendi ikonunu taşır, böylece AppImage görev
  çubuğunda ikonuyla görünür.
- Anki `.apkg` içe aktarma: alan metnini temizleyen düzenli ifadeler özel
  hazırlanmış girdilerde saniyelerce kilitlenebiliyordu (ReDoS). Temizleme
  doğrusal zamanlı yazıldı ve rastgele girdilerle eski sonuçla birebir aynı
  çıktı verdiği doğrulandı.
- Anki koleksiyonu açılırken zstd çıktısı sınırsızdı; artık üst sınırı aşan
  koleksiyon "çok büyük" hatasıyla reddediliyor.
- Otomatik yedek durumu başka bir klasörün son yedeğini ve hatasını
  gösterebiliyordu; durum artık seçili klasöre aittir ve klasör değişince
  sıfırlanır.
- Sunucu yöneticisinin yedek kökü dışındaki bir klasör seçilirse klasör
  oluşturulmadan önce reddedilir (önceden önce oluşturulup sonra
  reddediliyordu); eski bir ayar kökün dışını gösteriyorsa zamanlanmış çalışma
  da bu sınıra uyar.

### Değişti

- `npm audit fix` ile geçişli bağımlılıklardaki kritik ve yüksek riskli
  açıklar giderildi (`cross-spawn`, `shell-quote`, `node-forge`, `ws`, `zod`
  ve diğerleri). Kalan uyarılar yalnızca derleme araçlarındadır.
- `word-transfer.ts` (dosya okuma / içe aktarma planı) ve `backup-core.ts`
  (türler / yedek oluşturma / geri yükleme planı) davranışı değiştirmeden
  modüllere bölündü; dışa açık adlar aynı kaldı.
- Kullanılmayan `onEdit` özelliği `StoryLibrary` bileşeninden kaldırıldı; hata
  zincirleri artık `cause` ile korunuyor.

## [0.2.0] - 2026-12-08

### Eklendi

- Electron masaüstü uygulaması: Windows kurulumu, Linux AppImage, `.deb`,
  `.rpm`, `.pacman` ve NixOS paketi.
- Uygulama içinden Türkçe çeviri kurulumu.
- FSRS aralıklı tekrar ve çalışma serisi.
- Hikâyenin tahmini CEFR seviyesi ve muhtemelen bilinmeyen kelimelerin
  işaretlenmesi.
- Anki `.apkg` paketlerini içe ve dışa aktarma.
- Defterin SQLite'ta saklanması; her kayıtta yalnız değişen kartlar yazılır.
- Koyu tema, çalışma kartı klavye kısayolları, tek tıkla kelime kaydı ve sesli
  telaffuz, istatistiklerde günlük cevap grafiği ve zayıf kelime mini testi.
- Otomatik defter kopyaları sınırlandı ve geri yüklenebilir hâle geldi.

### Değişti

- Uygulama adresi tek yerden okunur; 8081 sabit kodlanmadı.
- Tüm kod Prettier ile biçimlendirildi ve CI'da denetleniyor.
- Android ve iOS kaynakları deneysel olarak işaretlendi.

## [0.1.0] - 2026-10-20

### Eklendi

- Hikâye, kelime, ezber, gramer ve sınav çalışma alanları.
- 1, 3, 7, 14, 30 ve 60. gün ezber takvimi.
- Kapsamlı ve bölümlü yedekleme, kalıcı Docker kurulumu, GPL-3.0-or-later
  lisansı.

[Yayınlanmamış]: https://github.com/Teknoloji-Filozoflari/Dilhane/compare/v0.5.0...main
[0.5.0]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.5.0
[0.4.0]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.4.0
[0.3.3]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.3.3
[0.3.2]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.3.2
[0.3.1]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.3.1
[0.3.0]: https://github.com/Teknoloji-Filozoflari/Dilhane/releases/tag/v0.3.0
