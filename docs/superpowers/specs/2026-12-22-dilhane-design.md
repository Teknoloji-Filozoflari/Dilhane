# Dilhane: çok dil, yeni kimlik ve yeni telefon tasarımı

Durum: onay bekliyor (22 Aralık 2026)

## Amaç

Uygulama bugün yalnızca İngilizce için çalışıyor. Aynı uygulamada başka diller de
öğrenilebilsin; ilk eklenen dil Almanca olsun. Ad ve logo artık tek bir dili
anlatmasın. Telefonda ekranın neredeyse yarısını kaplayan menü ortadan kalksın.

## Alınan kararlar

| Konu | Karar |
| --- | --- |
| Dillerin düzeni | Her dilin kendi masası var; dil değişince yalnızca o dilin kayıtları görünür |
| İlk yeni dil | Almanca; diğerleri istenince "Dil ekle" ile açılır |
| Ad | Dilhane |
| Logo | Kitap ev ([logo.svg](dilhane/logo.svg)) |
| Telefon | Altta beş sekme, sol üstte dil, sağ üstte menü (aşağıdaki görseller) |

![Bugün, dil değiştirme, hikâyeler, okuma](dilhane/telefon-1.png)
![Kelimeler, gramer, sınavlar, menü](dilhane/telefon-2.png)

## Kapsam dışı

- Arayüzün başka dillere çevrilmesi; arayüz Türkçe kalır.
- Sağdan sola yazılan veya kelimeleri boşlukla ayrılmayan diller (Arapça, Japonca, Çince).
- Almanca için seviye tahmini, kelime ailesi, hazır kelime paketi ve hazır gramer
  anlatımı. Bunlar İngilizcede kalır, Almancada görünmez; sonra ayrı ayrı eklenebilir.
- Bilgisayar görünümünün düzenini değiştirmek. Oraya ad, logo ve dil seçici gelir.
- GitHub deposunun adını değiştirmek ve yeni sürüm yayımlamak.

## 1. Dil masaları

- Hikâyeler, kelimeler, gramer, notlar, sınavlar, tekrarlar, günlük hedef, tekrar
  ayarları ve istatistikler dile göre ayrıdır.
- Şimdiki kayıtlar ilk açılışta kendiliğinden "İngilizce" masası olur. Geçişten önce
  otomatik bir kopya alınır.
- Dil seçici her dilin kelime sayısını ve bekleyen tekrarını gösterir.
- Son seçilen dil cihazda hatırlanır; telefon Almanca, bilgisayar İngilizce açık olabilir.
- "Dil ekle" listesi: Almanca, İspanyolca, Fransızca, İtalyanca, Portekizce, Felemenkçe,
  İsveççe, Lehçe, Rusça (İngilizce kaldırıldıysa o da). Yeni masa boş açılır.
- Bir dil kaldırılabilir: önce otomatik kopya alınır ve kaç kaydın gideceği yazılarak
  onay istenir. Son kalan dil kaldırılamaz. Otomatik kopya tutmayan telefon defterinde
  kaldırmadan önce yedek indirilmesi istenir.
- Yedek ve otomatik kopyalar bütün dilleri içerir. Geri yüklerken diller seçilebilir.
  Eski yedekler açılmaya devam eder ve İngilizce sayılır.
- İki cihaz aynı anda farklı dilde kayıt eklerse ikisi de korunur.

### Nasıl saklanır

| Yol | Artısı | Eksisi |
| --- | --- | --- |
| **Tek dosyada dil başına bir defter (seçilen)** | Tek yedek, tek sunucu, cihazlar arası birleştirme aynen çalışır | Dosyanın biçimi bir kez değişir |
| Her dil için ayrı dosya | Bugünkü biçim değişmez | Yedek, kopya ve eşitleme her dil için ayrı yürür, biri unutulabilir |
| Her karta dil etiketi | En az dosya değişikliği | Her ekranda süzme gerekir; atlanan bir yer dilleri karıştırır |

Kayıt biçimi `{ version: 2, desks: { en: Defter, de: Defter } }` olur; her masa bugünkü
defterle aynı kurallarla denetlenir. Eski bir uygulama sürümü bu dosyayı okumayı
reddeder, sessizce veri silmez. Ekranlar yalnızca seçili masayı görür.

## 2. Dile göre özellikler

Her dilin neleri desteklediği tek bir yerde tanımlanır; ekranlar buna bakar.
Desteklenmeyen özellik gösterilmez.

| Özellik | İngilizce | Almanca | Diğerleri |
| --- | --- | --- | --- |
| Kart, hikâye, PDF, tekrar, ezber, test, not, sınav, grafik, aktarma | var | var | var |
| Sesli okuma (cihazda o dilin sesi varsa) | var | var | var |
| Otomatik sözlük ve Türkçe anlam | var | yeni | yok |
| Çekimli kelimeyi karta bağlama | var | yeni | aynı yazılış |
| Cümle çevirisi (isteğe bağlı kurulum) | var | yeni | yok |
| Seviye tahmini, kelime ailesi, hazır paket, zamanlar, modal, hazır anlatım | var | yok | yok |

### Almanca

- **Kaynak:** Almanca Vikisözlük (CC BY-SA; kaynak kartta yazar). Denemede 37 temel
  kelimenin 33'ünde Türkçe karşılık bulundu. Bulunamazsa alan boş kalır ve elle yazılır;
  çeviri kuruluysa öneri oradan gelir ve makine çevirisi olduğu yazılır.
- **Nerede çalışır:** Bugünkü İngilizce sözlük gibi bilgisayarda ve sunucuya bağlı
  cihazlarda. Sunucuya bağlı olmayan telefon defterinde kelimeler elle yazılır.
- **İsimler:** der/die/das ve çoğul karta kaydedilir: "der Bahnhof, Bahnhöfe". Kartı
  yazarken artikel yazmak da yazmamak da olur; ikisi aynı kelime sayılır. Testte artikel
  yazılmazsa cevap doğru sayılır, yanlış artikel yazılırsa doğrusu gösterilir.
- **Fiiller:** şimdiki zaman (er/sie/es), Präteritum, Partizip II ve haben/sein gösterilir.
- **Okurken:** "Häuser", "ging", "aufgestanden" kendi kartlarına bağlanır. "steht … auf"
  gibi ayrılan fiiller bu sürümde yalnızca bitişik hâlleriyle tanınır.
- **Yazım:** büyük harf ve ä ö ü ß korunur. Cevapta "ae oe ue ss" yazımı da kabul edilir;
  büyük/küçük harf farkı yanlış sayılmaz.
- **Gizlilik:** Sözlüğe bugünkü gibi yalnızca aranan kelime gider. Çevrimdışı modda
  istek yapılmaz.
- **Çeviri:** Almanca → İngilizce → Türkçe iki modelle çalışır. Almanca model yaklaşık
  150 MB'dır, İngilizce model (yaklaşık 125 MB) zaten kuruluysa yeniden inmez.

## 3. Ad ve logo

- Görünen her yerde ad Dilhane, logo Kitap ev olur: uygulama, sekme, masaüstü ve telefon
  ikonları, kurulum dosyaları, belgeler. 32 piksel ve altı için çizgisiz logo kullanılır.
- İçerideki kimlikler eski kalır: uygulama kimliği, veri klasörü, telefondaki kayıt
  anahtarı, `ENGLISH_DESK_*` ayarları, Docker birimleri. Bunlar değişirse mevcut defterler
  kaybolmuş görünür ve güncelleme ayrı bir uygulama kurar.
- Yeni yedek dosyalarının adı `dilhane-…` ile başlar; eskiler de açılır.

## 4. Telefon görünümü

- **Alt sekmeler:** Bugün, Hikâyeler, Kelimeler, Gramer, Sınavlar. Hikâye okurken gizlenir.
- **Üst satır:** solda dil, sağda arama (liste olan sayfalarda) ve menü.
- **Menü:** yedek, geri yükleme, otomatik kopyalar, sunucu bağlantısı, tema, Türkçe
  çeviri, sistem ve gizlilik. O cihazda olmayan satır görünmez.
- **Sayfa:** kısa başlık, tek satır kayan sekmeler, sonra içerik. Tanıtım kutuları,
  "DEFTERİM / …" satırı ve 00–04 numaraları kalkar.
- **Ekleme:** sağ altta tek düğme. Hikâyede "PDF / dosya" ve "Metin yaz"; kelimede "Elle
  yaz", "Hazır paket", "CSV / Anki" seçenekleri açılır.
- **Bugün:** ev kartının pencereleri günün işini gösterir; en fazla 10 pencere vardır, iş
  daha çoksa oranla yanar. Hepsi bitince ev aydınlanır. Hedef ve tekrar ayarları ile
  istatistikler alt sayfalara taşınır.
- **Okuma:** dokunulan kelimenin anlamı alttan açılan panelde görünür.
- Öğrenilen dildeki yazılar tırnaklı (serif), Türkçe arayüz düz yazıyla gösterilir.
- Dokunma alanları en az 44 piksel; koyu tema, ekran okuyucu ve Android geri tuşu çalışır.
- Bugünkü özelliklerin hiçbiri kaldırılmaz; her birinin yeni yeri testle doğrulanır.

## Sıra

1. Dil masaları, eski kayıtların geçişi, yedek ve eşitleme
2. Dil seçici ve dile göre özellikler
3. Almanca sözlük, çekim, ses ve çeviri
4. Ad ve logo
5. Telefon görünümü
6. Belgeler, bütün testler, Android ve masaüstü denemesi

Her adım kendi testleriyle `claude/epic-dirac-ye5s9p` dalına gönderilir. `main` ile
birleştirme ve sürüm yayımlama ayrıca onay ister.

## Başarı ölçütü

- Eski bir defter açıldığında bütün kayıtlar ve tekrar tarihleri İngilizce masasında aynıdır.
- Almancada kelime ekleme, okuma, tekrar ve test baştan sona çalışır; İngilizce etkilenmez.
- Telefonda her ana sayfada içerik ilk ekranda başlar ve beş bölüme tek dokunuşla gidilir.
- Eski yedekler açılır; yeni yedek bütün dilleri geri getirir.

## Benim verdiğim kararlar

Konuşmada geçmeyen, değiştirilebilir seçimler: ek dil listesi, dil kaldırma kuralı,
artikel ve "ae/ss" cevap kuralları, ev kartında en fazla 10 pencere, günlük hedefin dile
göre ayrı olması.
