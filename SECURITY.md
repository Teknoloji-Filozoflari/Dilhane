# Güvenlik politikası

## Desteklenen sürümler

Güvenlik düzeltmeleri yalnızca en son yayımlanan sürüme yapılır.

## Güvenlik modeli

English Desk kişisel, yerel kullanım için tasarlanmıştır:

- Sunucu varsayılan olarak yalnızca `127.0.0.1` adresini dinler. Docker
  kurulumunda port yalnızca `127.0.0.1` üzerinden yayımlanır.
- İstekler `Host` ve `Origin` başlıklarıyla denetlenir; yalnızca tanımlı
  uygulama adresleri kabul edilir.
- Hesap ve giriş sistemi yoktur. Uygulamayı yerel ağa açarsan
  `ENGLISH_DESK_ACCESS_TOKEN` ile parola koruması aç (bkz.
  [docs/SECURITY-AND-DATA.md](docs/SECURITY-AND-DATA.md)); açmadan ağa
  yayımlama.
- Defter, sesler ve yedekler cihazında kalır. Yedekler varsayılan olarak
  şifrelenmez; isteğe bağlı parola ile şifrelenebilir.
- Bazı sözlük sorguları kelimeyi internet servislerine gönderir. Çevrimdışı
  modu açarak bunu kapatabilirsin.

## Açık bildirme

Güvenlik açığı bulduysan herkese açık sorun **açma**. GitHub deposunda
**Security → Report a vulnerability** (özel güvenlik bildirimi) yolunu kullan.
Bildirimde şunları yaz:

1. Etkilenen sürüm ve platform (masaüstü, Docker, yerel web).
2. Adım adım yeniden üretme yolu.
3. Beklenen ve gerçekleşen davranış, olası etki.

Kişisel defterini, yedeklerini veya sesli kayıtlarını bildirime ekleme; gerekirse
boş bir defterle yeniden üret. Bildirime birkaç gün içinde yanıt vermeyi
hedefliyoruz; düzeltme yayımlanana kadar ayrıntıları paylaşmamanı rica ederiz.

## Kapsam

Kapsam içinde: sunucu API'leri, yedek ve içe aktarma (ZIP, `.apkg`, CSV, PDF),
masaüstü uygulama kabuğu, Docker imajı.

Kapsam dışında: kullanıcının kendi bilgisayarına zaten tam erişimi olan
saldırılar, parola korumasız ve ağa açık bir kurulumdaki erişim, üçüncü taraf
sözlük servislerinin kendi güvenlik sorunları.
