# Kurulum rehberi

Dosyaların hepsi [en yeni sürümün sayfasındadır](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest). Hesap açman, Node.js veya Docker kurman gerekmez.

## Windows

1. [Dilhane-Windows.exe](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Windows.exe) dosyasını indir ve çift tıkla.
2. Mavi bir **Windows bilgisayarınızı korudu** ekranı çıkarsa **Ek bilgi → Yine de çalıştır**ı seç. Uygulama ücretli bir Windows sertifikasıyla imzalanmadığı için bu uyarı görünür.
3. Kurulum sihirbazını izle. Dilhane masaüstünde ve Başlat menüsünde görünür.

## Android

1. Telefonunda [Dilhane-Android.apk](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Android.apk) dosyasını indir ve aç.
2. Telefon sorarsa tarayıcın için **bilinmeyen uygulamaları yükle** iznini ver.
3. Kurulumu onayla. Android 7 veya üzeri gerekir.

Uygulama telefondaki defterle, sunucusuz açılır. PDF, ZIP yedeği, hikâye sesi ve otomatik sözlük için [kendi sunucuna](SERVER.md) bağlanman gerekir. Android uygulaması kendini güncellemez: yeni sürümün APK'sını aynı şekilde indirip üstüne kur; defterin yerinde kalır.

## Linux

| Dağıtım | Dosya | Komut |
| --- | --- | --- |
| Ubuntu, Debian, Mint | [Dilhane-Debian-Ubuntu.deb](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Debian-Ubuntu.deb) | `sudo apt install ./Dilhane-Debian-Ubuntu.deb` |
| Fedora | [Dilhane-Fedora.rpm](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Fedora.rpm) | `sudo dnf install ./Dilhane-Fedora.rpm` |
| Arch, Manjaro, EndeavourOS | [Dilhane-Arch.pacman](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Arch.pacman) | `sudo pacman -U ./Dilhane-Arch.pacman` |
| Diğerleri | [Dilhane-Linux.AppImage](https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Linux.AppImage) | `chmod +x Dilhane-Linux.AppImage` ve çalıştır |

Paketler x86_64 bilgisayarlar içindir ve uygulamayı ikonuyla menüye ekler; terminalden `english-desk` ile de açılır (uygulamanın eski adı). AppImage kurulum yapmaz, bu yüzden menüye kendiliğinden girmez; Arch tabanlılarda `fuse2` ister.

**Kelimelerin okunması.** 🔊 düğmesi sistemindeki, çalıştığın dile ait sesi kullanır. Linux'ta bunun için `speech-dispatcher` ve `espeak-ng` gerekir; kurduktan sonra uygulamayı yeniden aç:

- Debian, Ubuntu: `sudo apt install speech-dispatcher speech-dispatcher-espeak-ng` (paket bunları kendisi de önerir)
- Fedora: `sudo dnf install speech-dispatcher speech-dispatcher-espeak-ng`
- Arch: `sudo pacman -S speech-dispatcher espeak-ng`
- NixOS: `services.speechd.enable = true;`

### NixOS

AppImage'ı indir ve depodaki Nix paketiyle sar:

```sh
git clone https://github.com/Teknoloji-Filozoflari/Dilhane.git
cd Dilhane
curl -LO https://github.com/Teknoloji-Filozoflari/Dilhane/releases/latest/download/Dilhane-Linux.AppImage
nix-build packaging/nix --arg appimage "\"$PWD/Dilhane-Linux.AppImage\""
./result/bin/english-desk
```

Kalıcı kurmak için `nix-env -i ./result` kullan ya da `configuration.nix` içinde `environment.systemPackages` listesine `(pkgs.callPackage ./Dilhane/packaging/nix/package.nix { appimage = ./Dilhane-Linux.AppImage; })` ekle.

## Docker

Hazır imaj ya da kaynak koddan derleme; ikisi de tarayıcıda **http://127.0.0.1:8081** adresinde açılır. Kaynak koddan:

```sh
git clone https://github.com/Teknoloji-Filozoflari/Dilhane.git
cd Dilhane
docker compose up -d --build --wait
```

Hazır imaj, port değiştirme, taşıma ve sorun giderme: [Docker rehberi](DOCKER.md).

## Kendi sunucun

Aynı deftere her bilgisayardan ve telefondan ulaşmak istersen:

```sh
sh Sunucu-Kur.sh
```

Betik parolayı üretir ve bağlanacağın adresi yazar. Ayrıntılar: [Kendi sunucun](SERVER.md).

## Güncelleme

Güncellemeden önce **Yedeği indir → Tam yedek** ile bir yedek almanı öneririz.

- **Windows ve Linux:** Uygulama açılınca yeni sürüm olup olmadığına bakar; varsa sorar, sen onaylamadan hiçbir şey indirmez. **Alt** tuşuyla açılan menüde **Yardım → Güncellemeleri denetle** elle bakar, **Açılışta güncellemeleri denetle** bunu kapatır. `ENGLISH_DESK_DISABLE_UPDATES=1` ortam değişkeni ve **Çevrimdışı mod** da kapatır. NixOS'ta güncelleme Nix'e bırakılır.
- **Android:** Yeni APK'yı eskisinin üstüne kur. Yalnız 0.3.0 sürümünden geçerken imza değiştiği için bu olmaz: menüden yedek al, eski uygulamayı kaldır, yenisini kur ve yedeği geri yükle.
- **Docker (kaynak koddan):** `git pull --ff-only`, ardından `docker compose up -d --build --wait`.

`docker compose down -v` kayıtları siler; güncellerken kullanma.

## English Desk'ten geçiş

Dilhane'nin eski adı English Desk'tir ve eski defterini olduğu gibi açar; İngilizce masan olur. Yeni biçim ilk yazılmadan önce eski defterin kopyası alınır, ama **eski sürüm yeni defteri açamaz**.

- **Masaüstü:** Yeni paketi indirip kur; defterin aynı klasörde kaldığı için kendiliğinden gelir. Eski uygulama yeni sürümü kendisi bulamaz, bir kez elle kurman gerekir.
- **Kaynak koddan Docker ya da sunucu:** Eski klasöründe `git remote set-url origin https://github.com/Teknoloji-Filozoflari/Dilhane.git` çalıştır, sonra yukarıdaki gibi güncelle.

## Dosyalar nerede?

| Kurulum | Defter ve yedekler |
| --- | --- |
| Windows | `%APPDATA%\English Desk\data` |
| Linux | `~/.config/English Desk/data` |
| Docker | `notebook-data` volume'ü |
| Android | Uygulamanın kendi alanı; uygulamayı kaldırınca silinir |

Klasör eski adını korur; böylece ad değişikliğinden önceki defter yerinde kalır.

## İndirilen dosyayı doğrulama

Sürüm sayfasındaki `SHA256SUMS` dosyası bütün paketlerin özetini içerir. Linux'ta indirdiğin klasörde `sha256sum -c SHA256SUMS --ignore-missing`, Windows PowerShell'de `Get-FileHash .\Dilhane-Windows.exe` çalıştırıp karşılaştır.

## Bir şey ters giderse

**Yardım → Sorun raporu paketini kaydet** sürüm, sistem ve kayıt sayılarını içeren bir dosya oluşturur; kelimelerin, hikâyelerin ve notların rapora girmez. Raporu ekleyip [sorun bildirebilirsin](https://github.com/Teknoloji-Filozoflari/Dilhane/issues).
