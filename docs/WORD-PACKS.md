# Hazır kelime paketleri

**Kelimelerim → Hazır kelime paketleri**, uygulamayla birlikte gelen küçük kelime
setlerini tek tıkla defterine eklemeni sağlar. Paketler cihazda durur; internet,
hesap veya sözlük çağrısı gerekmez (çevrimdışı modda da çalışır).

## Paketler

| Paket | Seviye | Kapsam |
| --- | --- | --- |
| Günlük hayat | A1 | Ev, market ve gün içinde en sık geçen isim, sıfat ve fiiller |
| Seyahat | A2 | Havalimanı, otel, yol tarifi ve gezi |
| İş hayatı | B1 | Toplantı, başvuru, sözleşme, ekip çalışması |
| Öbek fiiller | B1 | Günlük konuşmada çok geçen 40 öbek fiil |
| Fikir ve tartışma | B2 | Görüş bildirme, savunma, karşı çıkma ve bağlaçlar |
| Deyimler ve kalıplar | B2 | Sık duyulan deyimler, Türkçe karşılıkları ve örnekleriyle |

Her pakette 40 kelime vardır. Her kelimenin Türkçe anlamı, kelimeyi olduğu gibi
içeren bir İngilizce örnek cümlesi ve cümlenin Türkçe çevirisi bulunur.

## Nasıl çalışır?

1. **Hazır kelime paketleri** düğmesiyle pencereyi aç. Her paket için kaç kelime
   olduğu, kaçının yeni olduğu ve kaçının zaten defterinde bulunduğu görünür.
2. **Kelimeleri gör** paketin kelimelerini, anlamlarını ve örneklerini gösterir;
   her satırda “Yeni” veya “Defterinde var” yazar. Bakmak defteri değiştirmez.
3. **N yeni kartı ekle** paketteki yeni kelimeleri kaydeder. Eklenen her karta
   paketin seviyesi ve `paket: …` etiketi verilir; kartları Kelimelerim
   arama kutusuna etiketi yazarak bulabilirsin.

Yeni kartlar tekrar geçmişi olmayan, “yeni kelime” kartlarıdır. Ezber listesine
otomatik eklenmez ve günlük yeni kelime hedefine göre sıraya girer; 40 kelime
aynı gün gelmez.

## Mevcut kartlar

Ekleme, mevcut CSV/TSV aktarımıyla aynı yolu kullanır ([Kelime aktarımı](WORD-TRANSFER.md)):

- Kelime, boşluklar, harf büyüklüğü ve apostrof farkı sayılmadan karşılaştırılır.
- Aynı kelime ve aynı türdeki kart **atlanır**; hiçbir alanı değiştirilmez
  (anlam, örnek, etiket, seviye, ek anlamlar, hikâye bağlantıları, ezber ve
  tekrar geçmişi olduğu gibi kalır).
- Türü henüz boş olan bir kart aynı kelime sayılır ve atlanır. Böylece yeni bir
  çift oluşmaz.
- Aynı kelime **farklı bir türle** kayıtlıysa (örneğin sen `book` kelimesini
  isim olarak kaydettiysen ve paket fiil olarak sunuyorsa) paket ayrı bir kart
  ekler. Türleri bilerek karıştırmayız.
- Ekleme anında, kaydedilmek üzere olan güncel defter yeniden kontrol edilir; bu
  yüzden iki ekleme veya paralel bir değişiklik aynı kelimeyi iki kez eklemez.
  Kayıt başarısız olursa hiçbir kart eklenmez ve yeniden denenebilir.
- Defter toplam 10.000 kart sınırını aşacaksa ekleme reddedilir.

## Paket hazırlama ve kalite kuralları

Paketler `src/word-pack-data.ts` içindedir ve **bu proje için yazılmıştır**; uygulamayla
aynı lisansla (GPL-3.0-or-later) dağıtılır. Oxford 3000/5000, Akademik Kelime Listesi
(AWL) gibi telifli veya lisanslı listelerin içeriği kopyalanmamıştır. Yeni bir paket
eklemek için `WORD_PACKS` listesine şu alanlarla bir kayıt eklemek yeterlidir:
`id`, `title`, `description`, `level` (A1–C2), `tag` (en fazla 40 karakter) ve
kelimeler (`word`, `type`, `meaning`, `example`, `translation`).

`tests/word-packs.test.mjs` her paket için şunları denetler; biri bozulursa test
düşer:

- Kimlikler ve etiketler benzersizdir; her pakette 36–60 kelime vardır.
- Hiçbir kelime iki pakette (ya da bir pakette iki kez) bulunmaz.
- Kelime türü tanınan türlerden biridir; alan başında/sonunda boşluk yoktur.
- Anlamda parantez, eğik çizgi veya satır sonu yoktur: “;” ile ayrılmış kısa
  karşılıklar yazılı cevapta alternatif sayılır, diğer biçimler “belirsiz” olur.
- Örnek cümle kelimeyi **olduğu gibi** içerir; böylece kart boşluk doldurma ve
  dikte modlarında kullanılabilir.
- Her paket boş bir deftere hatasız eklenir; geçerli bir defter oluşur.
- Mevcut kartlar değişmez; ikinci ekleme hiçbir şey eklemez; paketler art arda
  eklenince yineleme olmaz.

Tarayıcı senaryoları `tests/e2e/word-packs.spec.mjs` içindedir: önizleme, yeni ve
mevcut kelime ayrımı, mevcut kartların bire bir korunması, yenilemeden sonra
kalıcılık, başarısız kayıtta defterin korunması ve eklenen kartlarla boşluk
doldurma.

## Bilinen sınırlar

- Paketlerdeki Türkçe anlamlar ve çeviriler elle yazılmıştır; bağlama göre
  başka karşılıklar da olabilir. Beğenmediğin bir kartı kendi düzenleme
  ekranından değiştirebilirsin; ekleme bunu bir daha ezmez.
- Paketler yalnızca kelime kartı ekler; ses, görsel veya hikâye oluşturmaz.
- Kullanıcıların kendi paket dosyalarını yüklemesi yoktur; bunun için CSV/TSV
  aktarımı kullanılır.
