# Google Play yayını

Play Console'a girilecek metinler ve cevap taslakları. Formlardaki beyanlardan
hesabın sahibi sorumludur; göndermeden önce uygulamanın o günkü hâliyle karşılaştır.

## Sıra

1. Geliştirici hesabını aç ve kimlik doğrulamasını bitir. Hesap türü ve adı
   mağazada görünür.
2. `Dilhane-Google-Play.aab` dosyasını al ve **kapalı test** kanalına yükle.
   Nereden indirileceği ve anahtar seçimi:
   [Geliştirme](GELISTIRME.md#google-play-paketi).
3. Yeni kişisel hesaplarda en az 12 kişiyle kesintisiz 14 gün kapalı test yap.
   Uygulama şimdiye kadar yalnız emülatörde denendi; bu test gerçek telefonlarda
   ilk deneme olur.
4. Aşağıdaki formları doldur, sonra üretim erişimi iste.

## Mağaza metni

Arayüz yalnız Türkçe olduğu için varsayılan dil Türkçe seçilir.

**Ad (en çok 30 karakter):** Dilhane: Kelime ve Dil Öğren

**Kısa açıklama (en çok 80):** Kendi metinlerinden kelime topla, günü gelince tekrar et. Hesap ve reklam yok.

**Açıklama:**

> Dilhane, yabancı dil öğrenirken tuttuğun kişisel defterdir.
>
> • Okuduğun metni ekle, bilmediğin kelimeye dokunup cümlesiyle kaydet
> • Kelimeleri 1, 3, 7, 14, 30 ve 60. günlerde tekrar et
> • Kart, yazılı cevap, boşluk doldurma ve dikte ile çalış
> • Gramer notlarını ve kendi sınavlarını hazırla
> • İngilizcede hazır kelime paketlerinden ve konu anlatımlarından yararlan
> • 10 dil için ayrı masa aç: İngilizce, Almanca, İspanyolca, Fransızca ve ötekiler
> • Yedeğini dosya olarak al ve geri yükle
>
> Defterin telefonunda durur, internet yokken de çalışır. Hesap, reklam ve takip
> aracı yoktur. Kaynak kodu açıktır (GPL-3.0).
>
> PDF, hikâye sesi ve otomatik sözlük için uygulamayı kendi kurduğun Dilhane
> sunucusuna bağlaman gerekir; bu isteğe bağlıdır. Arayüz Türkçedir.
>
> Kelime dağarcığı testi CEFR-J Wordlist 1.5 (Yukio Tono, Tokyo University of
> Foreign Studies) ve Octanove Vocabulary Profile C1/C2 (Octanove Labs,
> CC BY-SA 4.0) listelerinden yararlanır.

**Gizlilik politikası:**
`https://github.com/Teknoloji-Filozoflari/Dilhane/blob/main/docs/GIZLILIK.md`

**Görseller:** 512×512 simge, 1024×500 tanıtım görseli ve uygulama içinden en az
iki ekran görüntüsü. **Android app** iş akışının `android-screenshots` çıktısı
kullanılabilir. Uzun kenar kısa kenarın iki katını geçmemeli; 1080×2400 görüntüyü
1080×2160 olacak biçimde kırp.

## Uygulama erişimi

Ana işlevler girişsiz çalışır. Ama isteğe bağlı sunucu bağlantısı parola sorar;
inceleyen kişi takılmasın diye şu açıklamayı ekle:

> No account or sign-in is needed. The app opens with a notebook stored on the
> phone ("Bu telefonda"). The interface is in Turkish.
>
> 1. Tap "Kelimeler" (Words), then the + button "Kelime ekle" (Add word).
> 2. Tap "Elle yaz" (Type it), enter a word and its meaning, then tap "Kaydet"
>    (Save).
> 3. Tap "Bugün" (Today) to study it.
>
> "Menü → Sunucu bağlantısı" (Server connection) is optional. It connects to a
> server that users host themselves; we do not run one. It shows the same notebook
> from that server and adds PDF import, story audio and automatic dictionary
> lookup.

Play yine de sunucu için erişim isterse geçici bir deneme sunucusu kur ve
parolasını **yalnız Play Console'a** yaz; bu depoya ekleme.

## Veri güvenliği formu (taslak)

Temkinli seçimler. Geliştiriciye veri gelmese de Play, telefondan çıkan veriyi
"toplama" sayabildiği için kullanıcının kendi sunucusuna giden veri beyan edilir.

| Soru | Taslak cevap | Neden |
| --- | --- | --- |
| Kullanıcı verisi topluyor mu? | Evet | İsteğe bağlı sunucuya defter gider |
| Kullanıcının oluşturduğu diğer içerik | Toplanır; isteğe bağlı; uygulama işlevi | Metin, kelime, not ve sınavlar |
| Uygulamadaki diğer işlemler | Toplanır; isteğe bağlı; uygulama işlevi | Cevaplar ve çalışma geçmişi |
| Dosyalar ve dokümanlar | Toplanır; isteğe bağlı; uygulama işlevi | Sunucuya yüklenen PDF ve yedekler |
| Diğer ses dosyaları | Toplanır; isteğe bağlı; uygulama işlevi | Sunucuya yüklenen hikâye sesleri |
| Veri paylaşılıyor mu? | Hayır | Dosya paylaşımını kullanıcı kendisi başlatır |
| Aktarımda şifreleniyor mu? | **Hayır** | Ev ağındaki sunucuya HTTP ile bağlanılabilir |
| Hesap oluşturuluyor mu? | Hayır | Hesap yok |
| Reklam veya analiz amacı | Hayır | Böyle bir araç yok |

## Diğer formlar

- **Reklam:** yok.
- **İçerik derecelendirmesi:** kullanıcılar birbirini görmez, içerik paylaşılmaz.
- **Hedef kitle:** çocuklara yönelik değildir; yaş gruplarını buna göre seç.
- **Finans ve sağlık beyanları:** böyle bir özellik yok.
- **Geliştirici doğrulaması:** paket adının Play Console'da kayıtlı göründüğünü
  kontrol et.
