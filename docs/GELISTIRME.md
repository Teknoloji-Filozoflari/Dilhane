# Geliştirme

Dilhane, React Native 0.86 ve Expo SDK 57 ile yazılır: web arayüzü, Electron masaüstü uygulaması ve Android uygulaması aynı kaynaktan çıkar. Yerel sunucu Node.js 24, kayıtlar SQLite kullanır. Kod kuralları ve göndermeden önce çalıştırılacaklar [katkı rehberindedir](../CONTRIBUTING.md).

## Kaynak koddan çalıştırma

**Windows:** `Baslat.cmd` dosyasını aç. **Linux x64:** `sh Baslat.sh` çalıştır. İlk kurulum internet gerektirir; yerel sunucu çalışırken uygulamayı kullanabilirsin.

Node.js 24+ ve npm hazırsa:

```sh
npm ci
npm run build:web
npm run preview
```

**http://127.0.0.1:8081** adresini aç. 8081 doluysa başlatıcıyı veya `npm run preview` komutunu `ENGLISH_DESK_LISTEN_PORT=8091` ortam değişkeniyle çalıştır; başlatıcı ve yardımcı betikler bu portu kullanır. Expo geliştirme sunucusu (`npm run web`) tek başına dosya kayıt ve ZIP API'sini sağlamaz; bunlar için `npm run preview` gerekir.

[Yeni bilgisayara kurulum](../YENI-PC-KURULUM.txt) · [Sözlük ve çeviri](../SOZLUK-VE-CEVIRI.md)

## Denetim ve testler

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

22 Aralık 2026 son kalite kontrolünde **519 birim/entegrasyon ve 296 masaüstü/mobil tarayıcı testi geçti** (yalnız bir düzene özgü 10 test öbüründe atlanır). TypeScript, web ve native JavaScript derlemeleri başarılıydı. Android uygulaması yalnız emülatörde denenir; fiziksel telefonda test yapılmadı. Ayrıntılar ve bilinen eksikler: [teslim raporu](DELIVERY-REPORT.md).

GitHub **CI** workflow'u biçim, lint, tip, birim testi ve kapsam, web/native derleme ve tarayıcı kontrollerini çalıştırır; **Security** workflow'u çalışma zamanı bağımlılıklarını haftalık denetler. **Docker** workflow'u imajı derler ve container'da dener, **Desktop app** Windows ve Linux paketlerini, **Android app** APK'yı derleyip açar.

Kaynak koddan masaüstü paketi üretmek için `npm ci` ve ardından `npm run desktop:build` (Linux'ta AppImage, .deb, .rpm ve .pacman, Windows'ta .exe; .rpm için `rpm`, .pacman için `bsdtar` ve `zstd` kurulu olmalı; çıktı `release/` klasöründe). Geliştirme sırasında `npm run desktop` uygulamayı derleyip açar.

## README görselleri

README ve kullanım rehberindeki ekran görüntüleri örnek bir defterle çekilir. Bugün, okuma, dil seçimi, kelimeler, gramer veya Görünüm ekranı değişince yenile:

```sh
npm run build:web
node scripts/draw-screenshots.mjs
```

Kelime grafiği (`graph.png`) ve çalışma haritası (`progress.png`) bu betiğin dışındadır.

## Yeni sürüm yayımlama

1. `package.json`, `package-lock.json` ve `app.json` sürümünü birlikte artır; `app.json` içindeki `versionCode` da büyümeli.
2. `CHANGELOG.md` içinde **Yayınlanmamış** kayıtlarını yeni sürümün başlığına taşı ve başına kısa bir özet yaz. Yayın metni buradan üretilir: `node scripts/release-notes.mjs v0.3.1`.
3. `main` yeşilken GitHub'da **Actions → Release → Run workflow** düğmesine bas. Etiketi (`v0.3.1`) paketler hazır olunca workflow oluşturur. Komut satırından `git tag v0.3.1 && git push origin v0.3.1` de aynı işi görür.

**Release** workflow'u bütün denetimleri çalıştırır ve paketleri derleyip dener. Hepsi geçerse tek seferde yayımlar; biri geçmezse hiçbir şey yayımlanmaz. Dosya adlarında sürüm yoktur, böylece `releases/latest/download/…` bağlantıları her zaman en yeni sürümü verir. Bu yüzden başka bir yayını **latest** olarak işaretleme: masaüstü uygulaması da güncellemeyi oradan bulur.

## Android imza anahtarı

Android bir güncellemeyi yalnız eskisiyle aynı anahtarla imzalıysa kurar. Anahtar bir kez, kendi bilgisayarında üretilir:

```bash
bash scripts/android-key.sh
```

Betik `Dilhane-Android-Anahtari` klasörünü ev dizininde oluşturur. İçindeki `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` ve `ANDROID_KEY_ALIAS` dosyalarının içeriğini aynı adlarla [repo gizli değerlerine](https://github.com/Teknoloji-Filozoflari/Dilhane/settings/secrets/actions) ekle; `gh` ile giriş yaptıysan betik bunu senin için yapabilir.

Klasörü güvenli bir yere yedekle, repoya ekleme ve kimseyle paylaşma. GitHub kayıtlı değeri geri göstermez; klasör kaybolursa ve kayıtlar silinirse kurulu uygulamalar bir daha güncellenemez.

## Google Play paketi

Google Play, APK değil uygulama paketi (`.aab`) ister. İmza anahtarı tanımlıysa **Android app** iş akışı ikisini birlikte üretir: çalışmanın sayfasında **Artifacts → google-play-bundle** altından `Dilhane-Google-Play.aab` indirilir ve Play Console'a elle yüklenir. GitHub sürümüne eklenmez.

İlk yüklemede **Play App Signing** için Google'ın yeni anahtar üretmesini değil, kendi `dilhane.p12` anahtarını kullanmayı seç. Yoksa Play'deki uygulama ile GitHub'daki `Dilhane-Android.apk` farklı imzalanır ve biri ötekinin üstüne kurulamaz. Play'e her yüklemede `versionCode` büyümelidir.

Mağaza metni ve formlar: [Google Play yayını](GOOGLE-PLAY.md).
