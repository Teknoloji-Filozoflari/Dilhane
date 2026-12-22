# Katkı rehberi

Dilhane kişisel bir çalışma defteridir; yine de düzeltme ve öneriler
memnuniyetle karşılanır. Başlamadan önce kısa bir sorun (issue) açıp ne yapmak
istediğini yazman, çakışan işi önler.

## Geliştirme ortamı

Node.js 24 ve npm gerekir (CI bu sürümle çalışır).

```sh
npm ci
npm run web          # geliştirme sunucusu: http://localhost:8081
```

Üretim benzeri çalışma için `npm run build:web` ve ardından `npm run preview`.
Masaüstü uygulamasını denemek için `npm run desktop`.

## Göndermeden önce

Aşağıdakilerin hepsi CI'da da çalışır. Yerelde sırayla çalıştır:

```sh
npm run format       # Prettier ile biçimlendir
npm run lint         # ESLint, uyarı kabul edilmez
npm run typecheck    # TypeScript
npm run test:coverage  # birim testleri ve kapsam alt sınırları
npm run build:web
npx playwright install chromium   # yalnız ilk seferde
npm run test:e2e     # tarayıcıda uçtan uca akışlar
```

Kapsam alt sınırının altına düşersen yeni davranış için test ekle; sınırı
düşürmek çözüm değildir.

## Kod kuralları

- Kullanıcıya görünen metinler Türkçedir; kod, değişken adları ve commit
  mesajları İngilizcedir.
- Mantığı arayüzden ayır: saf işlevler `src/*.ts` içinde, ekranlar
  `src/notebook/` altında durur. Yeni mantık için `tests/*.test.mjs` içine
  birim testi yaz.
- Kullanıcı verisini etkileyen her değişiklik (kayıt şeması, yedek, tekrar
  takvimi) eski kayıtlarla uyumlu kalmalı. Şemayı değiştirirsen `validate*`
  işlevlerini ve yedek testlerini de güncelle.
- Harici bir ağ çağrısı eklemeden önce çevrimdışı modda nasıl davranacağını
  düşün ve [Güvenlik ve veri](docs/SECURITY-AND-DATA.md)
  belgesini güncelle.
- Sabit tarih veya saat dilimi varsayma; testlerde saati sabitle.
- Bir ESLint kuralını kapatman gerekiyorsa satır bazında kapat ve nedenini
  yorumla yaz.

## Commit ve değişiklik günlüğü

- Commit mesajı: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`
  önekleri.
- Kullanıcıya görünen her değişikliği `CHANGELOG.md` içindeki
  **Yayınlanmamış** bölümüne ekle.
- Sürüm yükseltirken `package.json` ve `app.json` sürümleri aynı olmalıdır
  (yayın iş akışı bunu denetler;
  adımlar: [Geliştirme](docs/GELISTIRME.md#yeni-sürüm-yayımlama)).

## Güvenlik

Güvenlik açığını herkese açık sorun olarak yazma; [SECURITY.md](SECURITY.md)
dosyasındaki adımları izle. Kişisel defterini, yedeklerini veya seslerini sorun
kayıtlarına ekleme.

## Lisans

Katkıların `GPL-3.0-or-later` lisansı altında yayımlanır.
