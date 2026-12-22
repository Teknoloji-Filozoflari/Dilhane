# Kendi sunucunda: başka bilgisayardan ve telefondan aynı defter

Defter normalde kullandığın bilgisayarda durur ve hiçbir sunucu gerekmez. İstersen onu her zaman açık bir bilgisayara ya da kiraladığın bir sunucuya kurabilir, oradaki **tek deftere** başka bilgisayarlardan ve telefondan bağlanabilirsin. Nereden eklersen ekle, kayıt sunucudaki deftere yazılır.

| Nereden                  | Nasıl                                                                          |
| ------------------------ | ------------------------------------------------------------------------------ |
| Herhangi bir tarayıcı    | Sunucunun adresini aç, parolanı gir.                                           |
| Masaüstü uygulaması      | Sol menü → **⇄ Sunucu bağlantısı** → **Kendi sunucumda** → adresi yaz.         |
| Android uygulaması (APK) | Menü → **⇄ Sunucu bağlantısı** → **Kendi sunucumda** → adresi yaz.             |

Bağlanmak zorunlu değildir: masaüstü uygulaması **bilgisayardaki**, Android uygulaması **telefondaki** defterle açılır ve sunucusuz çalışır. Aynı ekrandan istediğin zaman geri dönersin. Cihazdaki defter ile sunucudaki defter **ayrı iki defterdir**; geçiş yapmak hiçbirini silmez ve birini diğerine kopyalamaz.

## 1. Sunucuyu kur

Sunucuda Docker (Compose ile) ve Git kurulu olmalı:

```sh
git clone https://github.com/Teknoloji-Filozoflari/English-Desk.git
cd English-Desk
sh Sunucu-Kur.sh
```

Betik adresi sorar, rastgele bir parola üretir, ayarları `.env` dosyasına yazar ve uygulamayı başlatır. Sonunda **adresi ve parolayı** gösterir. Sorusuz kullanmak için adresi yanına yaz:

| Kullanım                                 | Komut                                 | Bağlanacağın adres          |
| ---------------------------------------- | ------------------------------------- | --------------------------- |
| Yalnız evdeki / iş yerindeki ağdan       | `sh Sunucu-Kur.sh 192.168.1.20`       | `http://192.168.1.20:8081`  |
| Tailscale gibi bir VPN ile her yerden    | `sh Sunucu-Kur.sh 100.101.102.103`    | `http://100.101.102.103:8081` |
| Alan adıyla internetten                  | `sh Sunucu-Kur.sh defter.ornek.com`   | `https://defter.ornek.com`  |

- **Yerel ağ:** Sunucunun adresi değişmesin diye modeminden ona sabit adres ver. Güvenlik duvarı varsa 8081 portuna yerel ağdan izin ver.
- **Alan adı:** Adın bu sunucuyu göstermeli, 80 ve 443 portları açık olmalı. HTTPS sertifikasını Caddy kendisi alır ve yeniler; uygulamanın kendi portu dışarı açılmaz.
- **Alan adın yoksa** ve evin dışından da bağlanacaksan en kolay güvenli yol bir VPN'dir (ör. Tailscale). Betik, internete açık bir IP adresini şifresiz yayımlamayı reddeder.

`.env` zaten varsa betik dokunmaz; parolan değişmez. Güncellemek için `git pull` ve ardından `docker compose up -d --build --wait` yeterlidir. Parolayı değiştirmek için `.env` içindeki `ENGLISH_DESK_ACCESS_TOKEN` satırını düzenleyip aynı komutu çalıştır; bütün cihazlarda yeniden giriş gerekir.

## 2. Şimdiki defterini sunucuya taşı

1. Bugün kullandığın uygulamada **Yedeği indir → Tam yedek** ile ZIP al.
2. Sunucuya bağlan ve **Yedekten geri yükle** ile bu ZIP'i seç.

Eski defterin yerinde durur; sonra ona eklediklerin sunucuya gitmez.

## 3. Bağlan

Masaüstünde **⇄ Sunucu bağlantısı**, Android uygulamasında **Menü → Sunucu bağlantısı** kullanılır. Adres kaydedilmeden önce denenir; ulaşılamıyorsa nedeni yazılır. Parolayı sunucunun kendi giriş sayfası sorar, uygulama parolayı saklamaz. Oturum 30 gün sürer.

Şifresiz `http://` yalnız özel adreslere (yerel ağ, VPN) kabul edilir; internetteki bir adres `https://` ile başlamalıdır.

### Android uygulaması

APK'yı sürüm yayımlandığında [GitHub Releases](https://github.com/Teknoloji-Filozoflari/English-Desk/releases) sayfasından, ara sürümleri ise GitHub'a giriş yapıp **Actions → Android app → son başarılı çalışma → english-desk-android** bölümünden indir (ZIP içindedir). APK dosyasını telefonunda aç ve kurulumu onayla; tarayıcın veya dosya yöneticin için **bilinmeyen uygulamaları yükle** izni istenir. Android 7 ve üzeri gerekir. Uygulama telefondaki defterle açılır. Telefondaki defterde kelime, ezber, test, gramer, sınav ve metin hikâyeleri çalışır; PDF, ZIP yedeği, hikâye sesi ve otomatik sözlük sunucu ister ve sunucuya bağlanınca hepsi kullanılır.

## Birden çok cihaz açıkken

- Açık bir sayfa, başka cihazda yapılan değişikliği sayfaya döndüğünde ya da en geç 15 saniyede bir bakışında alır ve **“Başka cihazda yapılan değişiklikler yüklendi.”** der. Yazmakta olduğun form kapanmaz.
- İki cihaz farklı kayıtları eklerse veya değiştirirse ikisi de korunur.
- İkisi **aynı kaydı** farklı değiştirirse sonradan kaydeden bir uyarı görür, güncel hâli yüklenir ve değişikliğini yeniden yapar. Hiçbir kayıt sessizce ezilmez.
- Sunucuya bağlıyken internet ya da ağ yoksa kayıt yapılmaz ve bu açıkça yazılır; bekleyen değişiklik kuyruğu yoktur. Çevrimdışı çalışacaksan cihazdaki defteri kullan.

Uygulama tek kişilik bir defterdir: parolayı bilen herkes aynı defteri görür ve değiştirir. Yedek alma ve parola ayrıntıları: [Güvenlik ve veri](SECURITY-AND-DATA.md).

## Sorun giderme

| Görünen                                 | Bak                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Sunucuya ulaşılamadı                    | Sunucu açık mı (`docker compose ps`), aynı ağda mısın, güvenlik duvarı 8081'e izin veriyor mu?                                  |
| Bu adrese izin verilmiyor               | `.env` içindeki `ENGLISH_DESK_PUBLIC_ORIGINS`, bağlandığın adresi aynen içermeli.                                                |
| Çok fazla hatalı deneme                 | On dakika bekle. Kendi ters vekil sunucunu kullanıyorsan `ENGLISH_DESK_TRUST_PROXY=1` ayarla ki denemeler cihaz başına sayılsın. |
| HTTPS adresi açılmıyor                  | Alan adı sunucuyu gösteriyor mu, 80/443 açık mı? `docker compose logs caddy`                                                    |
