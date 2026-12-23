# Dilhane · Güvenlik ve veri

Bu belge verinin nerede durduğunu, uygulamanın internete ne zaman bağlandığını ve defterini ağda, yedeklerde ve paylaştığın dosyalarda nasıl koruyacağını anlatır. Güvenlik açığı bildirmek için [SECURITY.md](../SECURITY.md) dosyasına bak.

## Kısaca

- Defter, sesler ve yedekler **yalnızca senin bilgisayarında veya sunucunda** durur. Hesap, bulut veya kullanım ölçümü yoktur. Tek istisna Android'in kendi yedeğidir: telefonunda Google yedeklemesi açıksa uygulamanın verileri de Google hesabına yedeklenebilir ([Android gizlilik politikası](GIZLILIK.md)).
- Sunucu varsayılan olarak **yalnızca bu bilgisayardan** (`127.0.0.1`) erişilir ve parola istemez.
- Uygulamayı **yerel ağa açacaksan** `ENGLISH_DESK_ACCESS_TOKEN` ile parola koruması aç.
- **Çevrimdışı mod** uygulamanın internete hiç bağlanmamasını sağlar.
- Yedekler isteğe bağlı olarak **parola ile şifrelenir**. Klasöre alınan otomatik yedekler şifresizdir.
- Veriler diskte şifrelenmez; bilgisayarının diskini işletim sistemi ile şifrelemen önerilir.

Yerel kullanımdaki ayarların hepsi uygulamada **Sistem ve gizlilik** penceresindedir (bilgisayarda kenar çubuğunun altı, telefonda **Menü**).

## Veriler nerede?

Klasör ve ayar adları uygulamanın eski adını (English Desk) korur; böylece ad değişikliği mevcut defterini yerinden oynatmaz.

| Kurulum                       | Veri klasörü                                                        |
| ----------------------------- | ------------------------------------------------------------------- |
| Masaüstü (Windows)            | `%APPDATA%\English Desk\data`                                       |
| Masaüstü (Linux)              | `~/.config/English Desk/data`                                       |
| Android                       | Telefonda, uygulamanın kendi alanı (sunucuya bağlıyken sunucuda)     |
| Docker                        | `notebook-data` volume'ü, container içinde `/app/data`              |
| Kaynak koddan (`npm run ...`) | Projenin `data/` klasörü veya `ENGLISH_DESK_DATA_DIR` ile seçtiğin yer |

Klasörün içindekiler:

| Dosya / klasör                              | İçerik                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| `notebook.sqlite` (+ `-wal`, `-shm`)        | Hikâyeler, kelimeler, gramer notları, sınavlar, çalışma geçmişi.        |
| `story-audio/`                              | İçe aktardığın hikâye sesleri.                                          |
| `backups/`                                  | Uygulamanın kendi otomatik defter kopyaları ("Otomatik kopyalar").      |
| `settings.json`                             | Bu belgedeki ayarlar (çevrimdışı mod, otomatik yedek programı).         |
| `dictionary-cache/`, `example-cache/`       | Daha önce sorgulanan sözlük ve örnek cümle sonuçları.                   |
| `auto-backups/` (yalnızca Docker)           | Klasöre otomatik yedeklerin varsayılan yeri (aşağıya bak).              |

Bu klasörü doğrudan kopyalamak yerine uygulamadaki **Yedeği indir** yolunu kullan; yedek, uygulama açıkken tutarlı bir kopya verir.

## İnternete ne zaman bağlanır?

Uygulama kendiliğinden hiçbir şey göndermez. İnternete yalnızca aşağıdaki özellikler kullanıldığında bağlanır; her satır, **Çevrimdışı mod** açıldığında durur.

| Özellik                          | Bağlandığı yer                                                                  | Gönderilen                                | Ne zaman                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| Kelime tanımı ve türleri         | `api.dictionaryapi.dev`                                                         | Aranan İngilizce kelime                   | Kelime yerleşik sözlükte ve kayıtlı sonuçlarda yoksa.                                |
| Eş/zıt anlamlı, kısa açıklama    | `api.datamuse.com`                                                              | Aranan İngilizce kelime                   | Aynı durumda.                                                                        |
| Türkçe karşılık                  | `en.wiktionary.org`                                                             | Aranan İngilizce kelime                   | Aynı durumda.                                                                        |
| Almanca kelime                   | `de.wiktionary.org`                                                             | Aranan Almanca kelime                     | Almanca masasında, kelime kayıtlı sonuçlarda yoksa. |
| Örnek cümle                      | `api.dictionaryapi.dev`                                                         | Aranan İngilizce kelime                   | Kelimenin örneği yerleşik kaynaklarda ve kayıtlı sonuçlarda yoksa.                   |
| Türkçe çeviriyi kur (isteğe bağlı) | `github.com` (uv), `pypi.org` ve `files.pythonhosted.org` (Python paketleri), `argos-net.com` (model) | Hiçbir kişisel veri; yalnızca indirme     | Yalnızca **Türkçe çeviriyi kur** dediğinde. Dosyalar sağlama toplamıyla doğrulanır. |
| Güncelleme denetimi (masaüstü) | GitHub Releases (`github.com`, `objects.githubusercontent.com`) | Defter verisi yok; yalnızca sürüm bilgisi dosyası istenir | Açılışta ve **Yardım → Güncellemeleri denetle** ile. Sen onaylamadan indirmez. |

Kelime şu durumlarda aranır: kart eklerken veya **Sözlükten tamamla** dediğinde ve telefon düzeninde hikâyedeki, kartı olmayan bir kelimeye dokunduğunda (anlamı göstermek için). Öbür dillerde internet sözlüğü kullanılmaz.

Bunların dışında defter içeriğin, hikâyelerin, notların ve seslerin hiçbir yere gönderilmez. PDF metin çıkarma ve çeviri (kurulduktan sonra) cihazda çalışır. Sözlük sorgularında giden adrese yalnızca kelime eklenir; seni veya defterini tanıtan bir bilgi eklenmez. Her internet bağlantısında olduğu gibi karşı taraf istek yapan bağlantının IP adresini görür.

### Çevrimdışı mod

**Sistem ve gizlilik → Çevrimdışı mod → İnternete hiç bağlanma** seçeneğini aç. Açıkken:

- İnternet sözlükleri ve örnek cümle araması çalışmaz; yerleşik sözlükler ve daha önce kaydedilen sonuçlar kullanılmaya devam eder. Süresi geçmiş kayıtlı sonuçlar da kullanılır.
- **Türkçe çeviriyi kur** reddedilir.
- Masaüstü uygulaması güncelleme denetimi yapmaz.
- Okuma, kelime çalışma, sınavlar, yedekleme ve geri yükleme etkilenmez.

Ayar `settings.json` içinde saklanır. Bir sunucuyu kesin çevrimdışı çalıştırmak istersen `ENGLISH_DESK_OFFLINE=1` ortam değişkenini ver; bu durumda ayar zorunlu olur ve uygulamadan değiştirilemez. Masaüstünde güncelleme denetimini ayrıca `ENGLISH_DESK_DISABLE_UPDATES=1` veya **Yardım** menüsündeki **Açılışta güncellemeleri denetle** seçeneğiyle kapatabilirsin.

## Erişim parolası (yerel ağ)

Varsayılan kurulum yalnızca bu bilgisayardan erişilebilir olduğu için parola istemez. Uygulamayı telefondan veya başka bir bilgisayardan açmak istiyorsan **parola olmadan ağa açma**: ağdaki herkes defterini okuyabilir ve değiştirebilir.

Hazır kurulum için `sh Sunucu-Kur.sh` kullan: parolayı üretir, internetten erişimde HTTPS'i zorunlu tutar ([Kendi sunucun](SERVER.md)). Aşağıdakiler elle ayar içindir.

Parolayı sunucunun giriş sayfası sorar; masaüstü ve Android uygulamaları parolayı saklamaz, yalnız sunucu adresini hatırlar. Sunucudan gelen sayfa bu uygulamalarda dosyalarına, kamerana, mikrofonuna veya konumuna erişemez ve başka sitelere geçemez; bağlantılar tarayıcında açılır.

### Parolayı ayarlama

`ENGLISH_DESK_ACCESS_TOKEN` ortam değişkenine en az 8, en çok 256 karakterlik bir parola ver. Geçersiz bir değer verilirse sunucu başlamaz; defter sessizce açık kalmaz.

```sh
# Kaynak koddan
ENGLISH_DESK_ACCESS_TOKEN="uzun-ve-tahmin-edilmesi-zor-bir-parola" \
ENGLISH_DESK_BIND_ADDRESS=0.0.0.0 \
ENGLISH_DESK_PUBLIC_ORIGINS="http://127.0.0.1:8081,http://192.168.1.20:8081" \
npm run preview
```

`ENGLISH_DESK_PUBLIC_ORIGINS` tarayıcıda yazacağın adresleri listeler (virgülle ayrılır); bu listede olmayan `Host` ve `Origin` değerleri reddedilir. Docker için aynı üç ayar `.env` dosyasında yapılır; adımlar [docs/DOCKER.md](DOCKER.md) içindedir.

Parola yokken uygulama ağ adresiyle yayımlanıyorsa sunucu başlangıçta bunu uyarı olarak yazar; **Sistem ve gizlilik** penceresi de aynı uyarıyı gösterir.

### Nasıl çalışır?

- Sağlık denetimi (`/api/health`) dışındaki **her istek**, uygulamanın kendi sayfaları dahil, parola ister. Parola girilmeden defterden hiçbir şey okunamaz.
- Tarayıcıda bir giriş sayfası açılır. Doğru parola, 30 gün geçerli, imzalı bir oturum çerezi verir (`HttpOnly`, `SameSite=Strict`; adres `https://` ise `Secure`). Çerezde parola yoktur; parolanın kendisi yalnızca sunucuda bulunur.
- **Sistem ve gizlilik → Erişim → Oturumu kapat** bu tarayıcının oturumunu bitirir. Oturum süresi dolduğunda veya parola değiştiğinde açık sayfa kendiliğinden giriş sayfasına döner.
- Betikler ve araçlar parolayı `Authorization: Bearer <parola>` başlığıyla gönderebilir. Uygulamanın kendi yardımcı betikleri (`npm run start`, içe aktarma betikleri) bunu ortamdaki parolayla kendileri yapar.
- Parolayı tahmin etmeye çalışan denemeler (giriş formu ve hatalı `Bearer` başlığı) sınırlanır: aynı istemciden 10 dakikada 8, tüm istemcilerden toplam 40 hatalı denemeden sonra `429` döner. Geçerli oturum çerezi olan kullanıcı sınırdan etkilenmez.
- **Parolayı değiştirmek** için ortam değişkenini değiştirip sunucuyu yeniden başlat; eski oturumların hepsi geçersiz olur.
- Masaüstü uygulaması her açılışta rastgele bir anahtar üretir ve yalnızca kendi penceresine verir. Aynı bilgisayardaki başka programlar uygulamanın yerel portundan defterine ulaşamaz. Bunun için bir şey yapman gerekmez.

### Sınırı: şifreleme

Parola koruması **ağ trafiğini şifrelemez**. Düz `http://` adresinde parola ve oturum çerezi, ağdaki bir dinleyici tarafından okunabilir. Bu yüzden:

- Yalnızca güvendiğin bir ev ağında kullan; herkese açık Wi-Fi'da kullanma.
- Daha geniş erişim için bir VPN (WireGuard, Tailscale gibi) veya TLS sonlandıran bir ters vekil (Caddy, nginx) arkasına koy. Ters vekil kullanıyorsan dışarıdan görünen `https://` adresini `ENGLISH_DESK_PUBLIC_ORIGINS` listesine ekle; çerez o zaman `Secure` olur. Sunucu `X-Forwarded-For` gibi başlıklara güvenmez; vekil arkasında tüm istemciler vekilin adresi olarak görünür.
- Uygulamayı doğrudan internete **yayımlama**.

## Yedekler

### Tam yedek ve parola ile şifreleme

**Yedeği indir → Tam yedek** taşınabilir bir ZIP verir. Aynı pencerede **Parola ile şifrele**yi açarsan dosya `.zip.enc` uzantısıyla, hiçbir bölümü okunamayacak biçimde şifrelenir:

- Şifreleme AES-256-GCM'dir; anahtar, parolandan scrypt ile (N=32768, r=8, p=1) türetilir. Şifrelenen bütün ZIP'tir: defter ve sesler birlikte. Dosya üstbilgisi yalnızca sürümü ve anahtar türetme ayarlarını (tuz dahil) açık bırakır; üstbilgi de kimlik doğrulamasına dahildir, dosyada oynama yapılırsa açılmaz.
- Parola 8–256 karakterdir. **Parolayı unutursan yedek açılamaz**; kurtarma yolu yoktur. Parolayı yedekten ayrı yerde sakla.
- **Yedekten geri yükle** şifreli dosyayı tanır ve parola sorar. Bir yüklemede en çok 5 yanlış parola denenir; sonra dosyayı yeniden yüklemen gerekir.
- Şifreli yedek yine de dosya boyutundan yaklaşık veri miktarını belli eder.

### Klasöre otomatik yedek

**Sistem ve gizlilik → Klasöre otomatik yedek** defterin (isteğe bağlı sesleriyle) tam yedeğini seçtiğin klasöre düzenli olarak yazar: harici disk, senkronize edilen bir klasör vb.

- Sıklığı (6 saat – haftada bir) ve kaç yedek saklanacağını (3–30) seçersin. Defter son yedekten beri değişmediyse yeni dosya yazılmaz.
- Her yedek `dilhane-auto-YYYYMMDD-HHMMSS.zip` adını (UTC saati) taşır; ad değişikliğinden önceki `english-desk-auto-…` yedekleri de sayılır ve aynı kuralla silinir. Dosya önce gizli bir geçici adla yazılır, tamamlanınca adlandırılır; yarım dosya yedek gibi görünmez.
- Eskiler silinirken **yalnızca bu adla eşleşen düzenli dosyalara** dokunulur. Klasörde başka dosyaların varsa silinmez.
- Klasör seçilirken oluşturulur ve yazılabilirliği denenir. Zamanlanmış çalışma kayıp bir klasörü **yeniden oluşturmaz**; harici disk takılı değilse hata olarak gösterilir ve disk takılınca devam eder.
- Bu yedekler **şifresizdir**. Klasör bir bulut hizmetiyle eşitleniyorsa defterinin kopyası o hizmete de gider. Önemli yedekleri ayrıca parola ile şifreleyerek al.
- Program yalnızca uygulama veya sunucu **açıkken** çalışır; kapalıyken yedek alınmaz. Açıldığında son yedeğin yaşına bakar ve gerekiyorsa hemen yedekler. **Şimdi yedekle** düğmesi aynısını elle yapar.

**Sunucuda yedek klasörünü sınırlama.** Sunucuyu başkaları da kullanıyorsa `ENGLISH_DESK_BACKUP_ROOT` ile yedek klasörünü tek bir dizinin içine hapsedebilirsin; dışındaki yollar, bağlantılarla dolanılsa da reddedilir. Docker imajı bunu `/app/data/auto-backups` olarak ayarlar; harici bir diske yedek almak için o yola bir klasör bağla ([docs/DOCKER.md](DOCKER.md)).

### Uygulamanın kendi kopyaları

Yedekten bağımsız olarak uygulama her değişiklikten önce defterin JSON kopyasını `backups/` klasörüne alır (son 50 kopya ve son 30 günün her günü için bir kopya). **Otomatik kopyalar** penceresinden bu kopyalara dönebilirsin. Bunlar disk arızasına karşı koruma sağlamaz; gerçek yedek için yukarıdakileri kullan.

## Dosya içe aktarma güvenliği

Dışarıdan gelen dosyalar sınırlı ve denetimli okunur:

- **ZIP yedeği:** en çok 2 GB; açılmış içerik toplamı da 2 GB ile, JSON 20 MB ve her ses 512 MB ile sınırlıdır. En çok 20 000 dosya kabul edilir. Dosya yolunda `..`, mutlak yol, ters eğik çizgi, sürücü harfi, sembolik bağlantı ve ZIP içi parola reddedilir. Hiçbir dosya doğrudan veri klasörüne çıkarılmaz; önce geçici bir klasörde doğrulanır.
- **Önizleme ve onay:** İçe aktarma ve geri yükleme önce içeriği gösterir; sen onaylamadan mevcut kayıtlar değiştirilmez.
- **Anki (`.apkg`):** en çok 200 MB; açılmış koleksiyon 512 MB ve not sayısı 10 000 ile sınırlıdır. HTML temizleme doğrusal zamanda çalışır; kötü niyetli kartlar uygulamayı kilitleyemez.
- **PDF, CSV/TSV:** metin cihazda çıkarılır; PDF'in içeriği hiçbir servise gönderilmez.

## Sorun raporu

**Sistem ve gizlilik → Sorun raporu → Sorun raporunu indir**, hata bildirirken ekleyebileceğin bir JSON dosyası verir. Rapor yalnızca şunları içerir: uygulama ve işletim sistemi sürümü, veri dosyalarının boyutları ve boş disk alanı, kayıt sayıları (kaç hikâye, kelime vb.), ses dosyası sayısı ve toplam boyutu, sunucunun son hata satırları.

Rapora **kelime, hikâye, not metni, dosya adı, klasör yolu veya ana klasör adın girmez**; hata satırlarındaki yollar yer imleriyle değiştirilir. Yine de göndermeden önce dosyayı kendin açıp bakabilirsin.

## Güvenlik modeli ve sınırları

Korunanlar:

- Ağdan gelen istekler `Host` ve `Origin` ile denetlenir; tanımsız adresler ve başka sitelerden gelen tarayıcı istekleri reddedilir.
- Parola açıkken defter, sesler, yedekler ve sayfaların kendisi parola olmadan okunamaz; giriş sayfası çerçeve içine alınamaz ve çerezi sayfa betikleri okuyamaz.
- Docker imajı root olmadan çalışır; kişisel veri imaja girmez.
- Yedeklerde ve içe aktarmada yukarıdaki sınırlar uygulanır.

Korunmayanlar:

- **Aynı bilgisayardaki başka kullanıcılar ve programlar.** Veri klasörü diskte şifresiz durur; işletim sisteminin dosya izinlerine güvenir. Başkalarıyla paylaşılan bir bilgisayarda diski BitLocker, FileVault veya LUKS ile şifrele ve ayrı bir kullanıcı hesabı kullan. Masaüstü uygulaması yalnızca kendi penceresinin ağ erişimini korur.
- **Ağ trafiği** (yukarıdaki "Sınırı: şifreleme").
- **Fiziksel erişim** ve zararlı yazılımla ele geçirilmiş bir bilgisayar.
- Üçüncü taraf sözlük servislerinin kendi gizlilik ve güvenlik politikaları. Çevrimdışı mod bunları kapatır.

## Ağa açmadan önce kontrol listesi

1. `ENGLISH_DESK_ACCESS_TOKEN` ile uzun, benzersiz bir parola ayarla; başka bir yerde kullanma.
2. `ENGLISH_DESK_PUBLIC_ORIGINS` yalnızca kullanacağın adresleri içersin.
3. Güvendiğin bir ağda ol veya VPN/HTTPS kullan; internete yayımlama.
4. **Sistem ve gizlilik** penceresinde Erişim bölümünün "Parola koruması açık" dediğini doğrula.
5. Otomatik yedeği ayrı bir diske ayarla ve ara sıra bir yedeği başka bir yere şifreli olarak kopyala.
