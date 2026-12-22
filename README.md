<div align="center">

<img src="assets/logo.png" alt="" width="96" />

# Dilhane

**Her gün biraz. Her kelimede ileri.**

Hikâyelerden kelime topla, aktif hatırlamayla çalış, gramerini pekiştir ve ilerlemeni kendi kayıtlarınla takip et.

[![CI](https://github.com/Teknoloji-Filozoflari/English-Desk/actions/workflows/ci.yml/badge.svg)](https://github.com/Teknoloji-Filozoflari/English-Desk/actions/workflows/ci.yml)
[![Docker](https://github.com/Teknoloji-Filozoflari/English-Desk/actions/workflows/docker.yml/badge.svg)](https://github.com/Teknoloji-Filozoflari/English-Desk/actions/workflows/docker.yml)
![Expo](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo)
![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react&logoColor=white)
![License](https://img.shields.io/badge/License-GPL%203.0%2B-blue)

[Hızlı kurulum](#docker-ile-hızlı-kurulum) · [Diller](#birden-çok-dil) · [Özellikler](#çalışma-alanların) · [Yedekleme](#verilerin-ve-yedeklerin) · [Belgeler](#belgeler) · [Geliştirme](#geliştirme-ve-doğrulama)

</div>

![Dilhane günlük çalışma paneli](docs/images/dashboard.png)

Dilhane, React Native ve Expo ile geliştirilen kişisel dil çalışma defteridir (önceki adı: English Desk). Öğrendiğin her dilin kendi masası olur: İngilizce ve Almanca hazır sözlükle gelir, başka diller elle kayıtla çalışılır. Bilgisayarda yerel web uygulaması olarak çalışır; Docker ile kurulduğunda bilgisayarına ayrıca Node.js veya Python yüklemen gerekmez.

**Yeni kurulum boş bir defterle başlar.** Görseller ve testler örnek kayıtlar kullanır. Depo ve Docker imajı kişisel hikâyelerini, kelimelerini, seslerini veya yedeklerini içermez.

## Masaüstü uygulaması (önerilen)

[GitHub Releases](https://github.com/Teknoloji-Filozoflari/English-Desk/releases) sayfasından sistemine uygun dosyayı indir. Node.js, npm, Docker veya tarayıcı gerekmez.

| Sistem  | Dosya                                   | Kurulum                                                                                   |
| ------- | --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Windows | `Dilhane-…-win-x64.exe`            | Çift tıkla, kurulum sihirbazını izle. İmzasız olduğu için SmartScreen'de **Ek bilgi → Yine de çalıştır** gerekebilir. |
| Arch, Manjaro, EndeavourOS | `Dilhane-…-linux-x64.pacman` | `sudo pacman -U ./Dilhane-*.pacman` |
| Fedora | `Dilhane-…-linux-x86_64.rpm` | `sudo dnf install ./Dilhane-*.rpm` |
| Debian/Ubuntu | `Dilhane-…-linux-amd64.deb` | `sudo apt install ./Dilhane-*.deb` |
| NixOS | `Dilhane-…-linux-x86_64.AppImage` | Aşağıdaki NixOS bölümüne bak. |
| Diğer Linux | `Dilhane-…-linux-x86_64.AppImage` | `chmod +x Dilhane-*.AppImage` ve çalıştır. Arch tabanlılarda AppImage için `fuse2` paketi gerekir. |

Paketle kurduğunda uygulama menüde **Dilhane** adıyla görünür; terminalden `english-desk` ile de açılır.

**İkon.** `.deb`, `.rpm` ve `.pacman` paketleri uygulamayı ikonuyla menüye ekler. AppImage kurulum yapmadığı için menüye kendiliğinden girmez, ama açılan pencere ve görev çubuğu ikonu gösterir.

**Ses.** Kelimeleri okuyan 🔊 düğmesi bilgisayarındaki, çalıştığın dile ait sesi kullanır; o dilin sesi yoksa düğme gösterilmez. Linux'ta bunun için `speech-dispatcher` ve `espeak-ng` gerekir: Debian/Ubuntu paketi bunları birlikte önerir (`sudo apt install speech-dispatcher speech-dispatcher-espeak-ng`), Fedora'da `sudo dnf install speech-dispatcher speech-dispatcher-espeak-ng`, Arch'ta `sudo pacman -S speech-dispatcher espeak-ng`, NixOS'ta `services.speechd.enable = true;`. Kurduktan sonra uygulamayı yeniden aç.

**Güncellemeler.** Paketle kurulan masaüstü uygulaması açıldıktan kısa süre sonra GitHub Releases'ta yeni sürüm olup olmadığına bakar; bunun için yalnızca sürüm bilgisi istenir. Yeni sürüm varsa sorar, sen onaylamadan hiçbir şey indirmez; defterin, yedeklerin ve seslerin güncellemeden etkilenmez. Windows kurulumu, AppImage, `.deb`, `.rpm` ve `.pacman` bu yolla güncellenebilir; NixOS paketi güncellemeyi Nix'e bırakır. **Alt** tuşuyla açılan menüde **Yardım → Güncellemeleri denetle** elle denetler, **Açılışta güncellemeleri denetle** seçeneği bunu kapatır (`ENGLISH_DESK_DISABLE_UPDATES=1` ortam değişkeni de kapatır). **Sistem ve gizlilik → Çevrimdışı mod** açıkken güncelleme denetimi de yapılmaz.

**Sorun raporu.** **Yardım → Sorun raporu paketini kaydet** sürüm, sistem, dosya boyutları ve kayıt sayılarını içeren bir JSON dosyası oluşturur. Kelime, hikâye ve not metni ile klasör yolları rapora girmez; bir sorun bildirirken ekleyebilirsin.

Defter ve yedekler uygulama veri klasöründe tutulur: Windows'ta `%APPDATA%\English Desk\data`, Linux'ta `~/.config/English Desk/data`. Klasör eski adını korur; böylece ad değişikliğinden önceki defterin yerinde kalır. Daha önce web sürümünü veya Docker'ı kullandıysan eski uygulamadan **Yedeği indir → Tam yedek** ile ZIP al, masaüstü uygulamasında **Yedekten geri yükle** ile aktar.

Kaynak koddan paket üretmek için: `npm ci` ve ardından `npm run desktop:build` (Linux'ta AppImage, .deb, .rpm ve .pacman, Windows'ta .exe; .rpm için `rpm`, .pacman için `bsdtar` ve `zstd` kurulu olmalı; çıktı `release/` klasöründe). Geliştirme sırasında `npm run desktop` uygulamayı derleyip açar.

### NixOS

AppImage'ı indir ve repodaki Nix paketiyle sar:

```sh
nix-build packaging/nix --arg appimage "\"$PWD/Dilhane-0.2.0-linux-x86_64.AppImage\""
./result/bin/english-desk
```

Kalıcı kurmak için `nix-env -i ./result` kullan ya da `configuration.nix` içinde `environment.systemPackages` listesine `(pkgs.callPackage ./English-Desk/packaging/nix/package.nix { appimage = ./Dilhane-0.2.0-linux-x86_64.AppImage; })` ekle. Hızlıca denemek için `nix-shell -p appimage-run --run "appimage-run Dilhane-*.AppImage"` de yeterli.

## Başka bilgisayardan ve telefondan

Defterini kendi sunucuna kurup aynı deftere başka bir bilgisayardan (tarayıcı veya masaüstü uygulaması) ve Android telefondan bağlanabilirsin; nereden eklersen ekle sunucuya kaydolur:

```sh
sh Sunucu-Kur.sh
```

Betik parolayı üretir ve bağlanacağın adresi yazar. Masaüstünde **⇄ Sunucu bağlantısı**, telefonda **Menü → Sunucu bağlantısı** ile bu adresi seçersin. Sunucu **zorunlu değildir**: masaüstü uygulaması bilgisayardaki, Android uygulaması telefondaki defterle açılır.

[Kurulum, defteri taşıma, Android ve internetten güvenli erişim →](docs/SERVER.md)

## Docker ile hızlı kurulum

Docker Desktop veya Docker Engine + Compose kurulu ve çalışıyor olmalı. Repoyu klonla:

```sh
git clone https://github.com/Teknoloji-Filozoflari/English-Desk.git
cd English-Desk
docker compose up -d --build --wait
```

Git kullanmıyorsan **Code → Download ZIP** ile indir, arşivi aç ve proje klasöründe son komutu çalıştır.

Uygulamayı aç: **[http://127.0.0.1:8081](http://127.0.0.1:8081)**

İlk derleme internet bağlantısı gerektirir. Defter, sesler ve yedekler container dışında kalıcı Docker volume'lerinde tutulur. Sonraki açılışta:

```sh
docker compose up -d --wait
```

### Port doluysa

`Docker.env.example` dosyasını `.env` adıyla kopyalayıp portu değiştir:

```dotenv
ENGLISH_DESK_PORT=8091
```

`docker compose up -d --build --wait` çalıştır; **http://127.0.0.1:8091** adresini aç. Yerel başlatıcıyla açtığın 8081 sürümüyle Docker sürümü farklı veri depoları kullanır; geçiş için ZIP yedeğini aktar.

### Hazır imaj indirmek istersen

[GitHub Releases](https://github.com/Teknoloji-Filozoflari/English-Desk/releases) sayfasında istediğin sürümün **Docker** yayınına bak. Yeni `0.2.0` imajı yalnız GitHub'daki container testleri geçince yayımlanır; eski `0.1.0` indirmesi yeni özellikleri içermez.

Yayının `english-desk-linux-amd64.tar.gz` ve `SHA256SUMS` dosyalarını indir. Arşivi yükle ve başlat:

```sh
docker load -i english-desk-linux-amd64.tar.gz
docker run -d --name english-desk --init --restart unless-stopped -p 127.0.0.1:8081:8081 -v english-desk-data:/app/data -v english-desk-translation:/app/.runtime -v english-desk-python:/app/.venv english-desk:docker
```

Hazır imaj **Linux amd64** içindir; x86_64 Windows/macOS üzerinde Docker Desktop ile çalıştırılır. ARM cihazlarda kaynak kodundan Compose derlemesini kullan. Doğrudan `docker run` ve Compose örnekleri farklı volume adları kullanır.

[Docker kurulumu, doğrulama, taşıma ve sorun giderme →](docs/DOCKER.md)

## Birden çok dil

Her dilin hikâyeleri, kelimeleri, gramer notları, sınavları, tekrarları ve hedefleri ayrıdır. Dili değiştirince yalnız o dilin kayıtları görünür; öbür dilinki olduğu gibi bekler. Dil seçici bilgisayarda sol menünün, telefonda ekranın üstündedir; **+ Dil ekle** ile yeni masa açılır. Son açık dil o cihazda hatırlanır.

| Dil | Hazır gelenler |
| --- | --- |
| **İngilizce** | Otomatik sözlük, cümle çevirisi, çekimli hâlleri tanıma, seviye tahmini, kelime ailesi, hazır kelime paketleri, zamanlar, modal fiiller ve konu anlatımları |
| **Almanca** | Otomatik sözlük (artikel, çoğul ve fiil hâlleriyle), cümle çevirisi, çekimli hâlleri tanıma |
| İspanyolca, Fransızca, İtalyanca, Portekizce, Felemenkçe, İsveççe, Lehçe, Rusça | Hikâye, kelime, ezber, test, gramer notu, sınav ve cihazda sesi varsa okuma; anlamları kendin yazarsın |

Almanca isimler artikeliyle görünür (**der Bahnhof, Bahnhöfe**). Yazılı cevapta artikel yazmazsan cevap doğru sayılır, yanlış yazarsan belirtilir. `ß` yerine `ss` de kabul edilir.

**Yedeği indir → Tam yedek** bütün dilleri tek dosyaya koyar. Eski yedekler ve eski defter İngilizce masası olarak açılır. Bir dili kaldırmadan önce kaç kayıt silineceği gösterilir ve onayın istenir; bilgisayarda ve sunucuda defterin önceki hâli **Otomatik kopyalar**da kalır.

## Telefon görünümü

![Telefonda Bugün, dil seçimi, okuma ve kelimeler](docs/images/phone.png)

Dar ekranda (900 pikselin altında) sayfalar alttaki beş sekmededir: **Bugün, Hikâyeler, Kelimeler, Gramer, Sınavlar**. Android uygulaması ve telefon tarayıcısı aynı görünümü kullanır.

- **Bugün** kartındaki tek düğme sıradaki çalışmayı açar; iş bittikçe evin pencereleri yanar.
- Ekleme işleri sağ alttaki **+** düğmesinde, yedek, tema, sunucu bağlantısı ve gizlilik **Menü**dedir.
- Hikâyede bir kelimeye dokununca anlamı altta açılır; **Kelimelerime ekle** ile kaydedersin. Okurken sekmeler gizlenir.
- Okurken üstteki hoparlör düğmesi metni, o dilin sesi varsa cihazın sesiyle okur.

Bu belgede bilgisayar düzenindeki adlar kullanılır; telefonda karşılıkları farklıysa ayrıca yazılır.

## Çalışma alanların

| Alan                | Neler yapabilirsin?                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bugün**           | Bekleyen ve tamamlanan tekrarları gör; günlük yeni kelime hedefini değiştir; çalışma ekranlarına doğrudan geç.                                     |
| **Hikâyeler**       | PDF, TXT veya Markdown ekle; seviyeye göre ara/filtrele; okundu işaretle; bildiğin kelime oranına göre sıradaki uygun hikâyeyi öğren; kayıtlı ses ve cümle zamanlamalarıyla çalış. |
| **Kelimelerim**     | Hikâyeden kelime ve ifade kaydet; çoklu anlam, özgün kaynak cümle, kendi örneklerin, etiket ve fiil çekimlerini aynı kartta tut.                   |
| **Bağlantı grafiği** | **Kelimelerim** içinde: eş/zıt anlamlı kelimeleri, kelime ailelerini ve kelimelerin geçtiği hikâyeleri tek haritada gör; bir noktaya dokunup bağlantılarını, kartını veya hikâyesini aç. |
| **Kelime ailesi**   | place → replace → replacement gibi aynı kökten kelimeleri kartta aile ağacı olarak gör; önerilen bağı onayla ya da reddet, eksik üyeleri tek tıkla ekle. |
| **Ezber**           | Seçtiğin kelimeleri ilk öğrenme tarihine bağlı **1, 3, 7, 14, 30 ve 60. günlerde** tekrar et.                                                      |
| **Kelime testleri** | Klasik kart, öğrendiğin dilden Türkçeye, Türkçeden o dile, yazılı cevap, cümleden boşluk doldurma ve dikte (dinle ve yaz) modlarıyla çalış.                  |
| **Gramer**          | Kişisel başlıklarda not tut; İngilizcede zamanlar, modal fiiller ve koşul cümleleri, edilgen çatı, dolaylı anlatım, edatlar ve tanımlıklar için hazır Türkçe konu anlatımlarından yararlan ve özetini notuna kopyala; kural hatırlama, örnek seçme ve cümle tamamlama alıştırmaları yap. |
| **Sınavlar**        | Test hazırla, çalışma/deneme modunu kullan, yarım oturuma devam et; yanlışlarını yeniden çöz ve haftalık karma mini sınav yap.                     |
| **İstatistikler**   | İlk öğrenme ve başarılı tekrarı ayrı izle; haftalık özeti (geçen haftanın aynı günleriyle) ve son 16 haftanın çalışma yoğunluğu haritasını, son 14 günün doğru/yanlış grafiğini, zorlandığın içerikleri, günlük/haftalık hedefleri ve kayıtlı sınav sürelerini gör; sık unuttuğun kelimelerle tekrar tarihlerini değiştirmeyen mini sınav çöz; kartlarının kanıtladığı kelime sayısını ve 64 kelimelik evet/hayır testiyle (uydurma kelimelerle düzeltilmiş, aralıklı) kelime dağarcığı tahminini gör. |
| **Hazır paketler**  | İngilizcede altı hazır kelime paketinden (günlük hayat, seyahat, iş hayatı, öbek fiiller, fikir ve tartışma, deyimler) birini önizle, tek tıkla ekle; defterinde olan kelimeler atlanır. |
| **Aktarım**         | CSV/TSV ya da Anki .apkg dosyasını önizle ve sütunları eşleştir; onayla içe aktar; CSV, TSV, Anki metni veya Anki paketi olarak dışa aktar.                                      |

### Tek tıkla kelime ve telaffuz

Okuma işlemleri hikâye kartının sağ üstündeki **Menü** düğmesinde toplanır: kelime/ifade kaydetme, ifade veya cümleye not, okundu işareti, okuma görünümü, düzenleme ve silme. Menüden **⚡ Tek tıkla kaydet** açıkken bir kelimeye dokunmak onu cümlesiyle birlikte hemen kartlarına ekler; bilgisayardaki sürümde anlamı sözlükten doldurulur. Kartlardaki 🔊 düğmesi kelimeyi cihazın o dildeki kendi sesiyle okur (tarayıcıda Web Speech, telefonda expo-speech).

Bu hikâyeden kaydettiğin kelimeler metinde, çekimli hâlleriyle birlikte işaretlenir: "call" kartı "called" içinde **call** kısmını renklendirir, ek normal kalır. "look at" gibi ifadeler tek parça işaretlenir. İşaretli yere dokunmak kartı açar; çekimli hâli ayrı kart yapmak için **Menü → Kelime/ifade kaydet** ile aynı kelimeye iki kez dokun.

İngilizce hikâye açıldığında metnin **tahmini CEFR seviyesi** gösterilir: kelimeler CEFR-J, Octanove ve Words-CEFR-Dataset listelerinden (çekimli hâlleri kök kelimeye indirilerek) eşleştirilir; metnin en az %95'ini kapsayan en düşük seviye tahmin olarak seçilir. Özel isimler ve listede olmayan kelimeler hesaba katılmaz. **Zor kelimeleri göster** seçilen seviyenin üstünde olup defterinde bulunmayan kelimelerin altını noktalı çizgiyle çizer; seviyen bu bilgisayarda hatırlanır. Kutu **×** ile kapatılır ve bütün hikâyelerde kapalı kalır; **Menü → Tahmini seviyeyi göster** geri getirir.

### Tema ve kısayollar

Sol menüdeki **Tema** bağlantısı Sistem, Açık ve Koyu arasında geçiş yapar; Sistem seçiliyken bilgisayarının ayarı izlenir. Telefonda tema **Menü** içindedir. Kelime testlerinde ve **Tekrar et** alanında kartı **Boşluk** veya **Enter** ile çevirir, cevabı **1** (hatırlamadım), **2** (zorlandım) veya **3** (hatırladım) ile kaydedersin.

### İlk çalışma günün

1. **Hikâyeler** bölümünden bir metin ekle veya **Kelimelerim → + Kelime ekle** ile kart oluştur (telefonda **Kelimeler → Kelime ekle → Elle yaz**).
2. Karttaki **Ezbere ekle** düğmesini kullan. **Ezber → Ezberlenecekler** içinde çalışıp **Ezberledim** ile başlangıç gününü kaydet.
3. **Bugün** panelindeki tekrar kısayollarını kullan; telefonda **Çalışmaya başla** sıradaki işi açar. Kartı açmak veya cevabı görmek yeterli değildir; cevabını kaydettiğinde sayaçlar güncellenir.
4. **Bugün → İlerlemem · İstatistikleri aç** (telefonda **Bugün → İlerlemem**) ile kaydedilmiş çalışma geçmişini incele.

Gecikmiş ezber tekrarlarında gerçek cevap günü saklanır; ilk öğrenme gününe bağlı takvim kaymaz ve günde bir adım tamamlanır. Ezber dışındaki **Tekrar et** alanı FSRS aralıklı tekrar algoritmasını kullanır: her kelimenin ne kadar zor olduğunu ve ne kadar sağlam hatırlandığını cevaplarından öğrenir, kartı unutmak üzereyken tekrar sorar. FSRS öncesinden kalan kartlar bir kez sıfırdan başlar: hepsi tekrar sırasına girer ve ilk cevaptan itibaren yeniden planlanır. **Bugün** sayfasındaki **Çalışma serisi** art arda kelime çalıştığın günleri sayar.

**Bugün → Tekrar ayarların** (telefonda **Bugün → Hedef ve tekrar ayarları**) ile tekrarı kendine göre ayarlarsın:

- **Hedef hatırlama oranı** (%80–%95, önerilen %90): yüksek oran daha sık, düşük oran daha seyrek tekrar demektir.
- **Günlük tekrar sınırı**: zamanı gelen kelime çoksa en çok unutulanlar önce gelir, kalanlar sonraki günleri bekler; yeni kelime hedefinden ayrıdır.
- **Geride kaldım**: bir günden fazla gecikmiş kelime sayısı 10'a ulaşınca çıkar. Yığılmayı günde 10/20/30/50 kelimeyle günlere yayar; kelimelerin hafıza bilgisi değişmez, yalnız tekrar günleri ileri alınır.
- **Parametreleri cevaplarına göre uyarla**: yeterli geçmişin (en az 300 tekrar ve 50 kelime) olunca zamanlayıcının sayılarını kendi cevaplarına göre bu cihazda ayarlar. Kelimelerin beşte biri hesaptan ayrı tutulur; yeni sayılar yalnızca bu kelimelerde belirgin biçimde daha iyi tahmin ediyorsa önerilir. **Varsayılana dön** ile geri alınır.

Hikâyeden kaydedilen ifadenin özgün cümlesi korunur. Aynı ifade farklı hikâyelerde geçtiğinde kaynaklar birlikte saklanır. Phrasal verbs, collocations, farklı anlamlara ait örnekler ve kişisel cümleler desteklenir.

![Gramer başlıkları ve kişisel notlar](docs/images/grammar.png)

**Alt başlıkları yönet** (telefonda **Başlık ekle veya düzenle**) ile gramer ve sınav başlıklarını düzenleyebilirsin. Başlığı silmek içerikleri silmez: notlar **Genel konular**, testler **Genel testler** altında kalır. Gramer/yanlış soru tekrarları ayrı geçmişe yazılır; eski sınav sonuçları değiştirilmez.

## Verilerin ve yedeklerin

**Yedeği indir → Tam yedek → Sesleri de ekle** ile taşınabilir ZIP yedeği al. **Yedekten geri yükle** dosyayı önce inceler; **Mevcutlara ekle** veya yalnız seçtiğin bölümleri değiştirme yöntemini seçip onaylarsın.

| Kayıt                                       | Nerede tutulur?                                                |
| ------------------------------------------- | -------------------------------------------------------------- |
| Defter, çalışma geçmişi, hedefler, sınavlar | Docker'da `notebook-data` volume'ü → `/app/data/notebook.sqlite`|
| Önceki otomatik defter sürümleri            | Aynı volume içinde `/app/data/backups/` (son 50 + son 30 gün)  |
| Hikâye sesleri                              | Aynı volume içinde `/app/data/story-audio/`                    |
| İsteğe bağlı çeviri ortamı                  | `translation-runtime` ve `translation-python` volume'leri      |
| Docker dışında yerel web                    | Proje klasöründeki `data/` dizini                              |

`docker compose down` verileri korur. **`docker compose down -v` volume'leri ve kayıtları siler; normal durdurma veya güncellemede kullanma.** Docker kurulumu yeni bir defter açıyorsa eski kurulumundan tam ZIP yedeği alıp geri yükle.

Defter `data/notebook.sqlite` SQLite veritabanında tutulur; her kayıtta yalnız değişen kartlar yazılır. Önceki sürümden kalan `notebook.json` ilk kayıtta otomatik taşınır ve `notebook.pre-sqlite.json` adıyla korunur. Defter değişmeden önce en fazla 10 dakikada bir (geri yüklemelerden önce her zaman) JSON kopyası alınır; son 50 kopya ve son 30 günün her günü için bir kopya saklanır. **Otomatik kopyalar** bağlantısından istediğin kopyaya dönebilirsin; defter dosyası bozulursa da aynı ekran açılır ve bozuk dosya `backups/corrupt-…` adıyla korunur.

CSV/TSV kelime aktarımı tam yedek değildir; çalışma geçmişi, sınav sonuçları ve sesler için JSON/ZIP kullan. ZIP sınırı 2 GB, JSON içeriği sınırı 20 MB'dır. İçe aktarma önizleme ve onay olmadan mevcut kayıtları topluca değiştirmez.

**Parola ile şifreli yedek.** **Yedeği indir** penceresinde **Parola ile şifrele**yi seçersen yedek AES-256-GCM ile şifrelenir (`.zip.enc`); geri yüklerken parola sorulur. Parolayı unutursan yedek açılamaz.

**Klasöre otomatik yedek.** **Sistem ve gizlilik → Klasöre otomatik yedek** tam yedeği (isteğe bağlı sesleriyle) seçtiğin klasöre düzenli yazar ve eskileri siler; harici disk veya eşitlenen bir klasör seçebilirsin. Bu yedekler şifresizdir. Uygulama ya da sunucu açıkken çalışır.

Gizlilik, parola koruması, çevrimdışı mod ve yedeklerin ayrıntıları: [Güvenlik ve veri](docs/SECURITY-AND-DATA.md).

### Güncelleme ve durdurma

Güncellemeden önce uygulamadan tam ZIP yedeği al. Compose kurulumu için:

```sh
git pull --ff-only
docker compose up -d --build --wait
```

Durdurmak veya durumu görmek için:

```sh
docker compose down
docker compose ps
docker compose logs --tail=100 english-desk
```

ZIP ile kurduysan yeni kaynak arşivini ayrı klasöre açıp Docker rehberindeki taşıma adımlarını kullan. Volume adlarını değiştirmenin farklı bir veri deposu açabileceğini unutma.

## Çevrimdışı kullanım ve platformlar

- Yerel sunucu açıkken kayıtlı içerik ve çalışma akışları internet gerektirmez. Bulut hesabı ve çevrimdışı yazma kuyruğu yoktur; birden çok cihaz, kendi sunucundaki tek deftere bağlanarak kullanılır ([ayrıntı](docs/SERVER.md)).
- Docker imajında temel yerel kaynaklar vardır. Argos Türkçe çeviri modeli ayrıca kurulur; bazı sözlük sorguları kelimeyi internet servislerine gönderir. PDF metin çıkarma cihazda yapılır. **Sistem ve gizlilik → Çevrimdışı mod** internet sözlüklerini, çeviri kurulumunu ve güncelleme denetimini tamamen kapatır; uygulamanın hangi durumda hangi adrese bağlandığı [Güvenlik ve veri](docs/SECURITY-AND-DATA.md#internete-ne-zaman-bağlanır) belgesinde tablo olarak yer alır.
- **Linux ve Windows** masaüstü uygulaması ile yerel web sürümü bütün özellikleri içerir. **Android** uygulaması telefondaki defterle sunucusuz çalışır; PDF, ZIP yedeği, hikâye sesi ve otomatik sözlük için sunucuna bağlanır. APK'yı GitHub'daki **Android app** iş akışı derler ve emülatörde dener. iOS için paket yoktur. [Platform ayrıntıları](docs/PLATFORMS-AND-SYNC.md)
- Anki `.apkg` paketlerinden not alanları ve etiketler alınır; ses, resim, cloze ve Anki tekrar takvimi aktarılmaz. Dışa aktarılan paket kelimeleri yeni kart olarak “Dilhane” destesine ekler.
- Hesap sistemi yoktur. Varsayılan kurulum yalnız bu bilgisayardan (`127.0.0.1`) erişilir ve parola istemez. Uygulamayı yerel ağa açacaksan `ENGLISH_DESK_ACCESS_TOKEN` ile erişim parolası belirle; Docker için [ağdan erişim adımları](docs/DOCKER.md#yerel-ağdan-erişim-isteğe-bağlı) ve güvenlik notları belgededir. Masaüstü uygulaması her açılışta rastgele bir anahtar kullanır.

İki pencere aynı defteri değiştirirse eski revizyonla yazma reddedilir; sayfayı yenileyip güncel kayıttan devam et. Dosya okunamayacak kadar bozulduysa uygulama içi geri yükleme de revizyonu okuyamaz: bozuk dosyayı ve yedekleri koruyarak ayrı dosya kurtarma gerekir.

[Platform ayrımları ve bilinen sınırlar →](docs/PLATFORMS-AND-SYNC.md)

## Docker kullanmadan çalıştırma

**Windows:** `Baslat.cmd` dosyasını aç. **Linux x64:** `sh Baslat.sh` çalıştır. İlk kurulum internet gerektirir; yerel sunucu çalışırken uygulamayı kullanabilirsin.

Node.js 24+ ve npm hazırsa:

```sh
npm ci
npm run build:web
npm run preview
```

**http://127.0.0.1:8081** adresini aç. 8081 doluysa başlatıcıyı veya `npm run preview` komutunu `ENGLISH_DESK_LISTEN_PORT=8091` ortam değişkeniyle çalıştır; başlatıcı ve yardımcı betikler bu portu kullanır. Expo geliştirme sunucusu (`npm run web`) tek başına dosya kayıt ve ZIP API'sini sağlamaz; bunlar için `npm run preview` gerekir.

[Yeni bilgisayara kurulum](YENI-PC-KURULUM.txt) · [Sözlük ve çeviri](SOZLUK-VE-CEVIRI.md)

## Geliştirme ve doğrulama

```sh
npm ci
npm run lint
npm run typecheck
npm run test:coverage
npm run build:web
npx playwright install chromium
npm run test:e2e
npm run check:native
```

Derleme ve uçtan uca testleri sırayla çalıştır. Kurulu Chrome için PowerShell'de `$env:PLAYWRIGHT_CHANNEL = 'chrome'` ayarla. `check:native` yalnız Android/iOS JavaScript çıktılarının bozulmadığını denetler; kurulabilir paket üretmez; APK'yı **Android app** iş akışı derler.

22 Aralık 2026 son kalite kontrolünde **519 birim/entegrasyon ve 296 masaüstü/mobil tarayıcı testi geçti** (yalnız bir düzene özgü 10 test öbüründe atlanır). TypeScript, web ve native JavaScript derlemeleri başarılıydı. Android uygulaması yalnız emülatörde denenir; fiziksel telefonda test yapılmadı. Ayrıntılar ve bilinen eksikler: [teslim raporu](docs/DELIVERY-REPORT.md).

GitHub **CI** workflow'u biçim, lint, tip, birim testi ve kapsam, web/native derleme ve tarayıcı kontrollerini çalıştırır; **Security** workflow'u çalışma zamanı bağımlılıklarını haftalık denetler. **Docker** workflow'u imajı derler; yerel API, veri volume'ü, yeniden oluşturma ve yedekleme testlerinden sonra yeni sürümün amd64 arşivini yayımlar. Yayımlanan sürüm tekrar yazılmaz; yeni yayın için uygulama sürümü artırılır.

## Belgeler

| Rehber                                                      | Kapsam                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| [Docker](docs/DOCKER.md)                                    | Kurulum, hazır imaj, port, taşıma, çeviri ve sorun giderme |
| [Kendi sunucun](docs/SERVER.md)                             | Başka bilgisayar, Android, HTTPS ve defteri taşıma         |
| [Güvenlik ve veri](docs/SECURITY-AND-DATA.md)               | Veri konumu, internet bağlantıları, parola, şifreli yedek  |
| [Günlük panel](docs/DAILY-STUDY.md)                         | Hedefler, sayaçlar ve süre tahmini                         |
| [Tekrar sistemi](docs/REPETITION-INTEGRITY.md)              | Sabit takvim, kalıcılık ve veri bütünlüğü                  |
| [Kelime testleri](docs/WORD-PRACTICE.md)                    | Modlar, cevap değerlendirme ve tekrar kaydı                |
| [Bağlam ve ifadeler](docs/CONTEXT-LEARNING.md)              | Kaynak cümleleri, çoklu anlam, kelime ailesi ve bağlantı grafiği |
| [Gramer ve sınav tekrarları](docs/GRAMMAR-EXAM-LEARNING.md) | Yanlışlar, gramer alıştırmaları ve haftalık karma          |
| [Gramer konu anlatımları](docs/GRAMMAR-LESSONS.md)          | Hazır anlatımlar, kalite kuralları ve notuma ekleme        |
| [İstatistikler](docs/LEARNING-PROGRESS.md)                  | Gerçek geçmiş, tekilleştirme ve ölçüm sınırları            |
| [İlerleme içgörüleri](docs/STUDY-INSIGHTS.md)               | Haftalık özet, yoğunluk, hikâye önerisi, kelime tahmini    |
| [Kelime aktarımı](docs/WORD-TRANSFER.md)                    | CSV/TSV, eşleştirme, yinelenenler ve Anki metni            |
| [Hazır kelime paketleri](docs/WORD-PACKS.md)                | Paket içeriği, ekleme kuralları ve yeni paket hazırlama    |
| [Arayüz](docs/UI-POLISH.md)                                 | Bilgisayar ve telefon düzeni, korunan tema               |

## Lisans ve katkı

Copyright © 2026 Dilhane contributors. Kaynak kodu [GNU GPL 3.0 veya sonraki sürümleri](LICENSE) altında sunulur (`GPL-3.0-or-later`). Yerel dil kaynakları kendi lisanslarını korur: [WordNet](resources/WORDNET-LICENSE.txt), [CEFR-J / Octanove](resources/cefr/README.md), [Words-CEFR-Dataset](resources/cefr/Words-CEFR-Dataset-LICENSE.txt).

Katkı vermek için [CONTRIBUTING.md](CONTRIBUTING.md), değişiklikler için [CHANGELOG.md](CHANGELOG.md), güvenlik bildirimleri için [SECURITY.md](SECURITY.md) dosyasına bak.

Bir sorun bildirirken ekranı, beklediğin davranışı ve tekrar etme adımlarını [Issues](https://github.com/Teknoloji-Filozoflari/English-Desk/issues) üzerinden paylaşabilirsin. Kişisel defterini veya yedeklerini eklemene gerek yoktur.
