# Gramer konu anlatımları

**Gramer → Konu anlatımları** (yan menüde ve başlık kartlarında), uygulamayla
birlikte gelen kısa, salt okunur konu özetlerini gösterir. Metinler cihazdadır;
internet gerekmez ve çevrimdışı modda da çalışır.

## Konular

| Konu | Seviye | İçerik |
| --- | --- | --- |
| Koşul cümleleri (Conditionals) | B1 | Zero, first, second, third ve karma kalıplar; `unless`, `in case`, `were` kullanımı |
| Edilgen çatı (Passive voice) | B1 | `be + V3` kalıbı, tüm zamanlar ve modaller, iki nesneli fiiller, edilgeni olmayan fiiller |
| Dolaylı anlatım (Reported speech) | B2 | Zaman kayması, zaman/yer sözcüklerinin değişimi, soru ve emirlerin aktarımı, `say` ve `tell` |
| Edatlar (Prepositions) | A2 | `at / on / in`, `for / since / during / by / until`, yer ve hareket edatları, birlikte öğrenilen kalıplar |
| Tanımlıklar (a / an / the / tanımlık yok) | A2 | `a/an`, `the`, tanımlık kullanmama, sayılabilir ve sayılamayan isimler |

Her anlatım şunları içerir: kısa Türkçe açıklama, kalıp (formül) satırları, İngilizce
örnekler ve Türkçe çevirileri, “Sık yapılan hatalar” (yanlış ✗ ve doğru ✓ cümle,
nedeniyle birlikte).

## Nasıl kullanılır?

1. Bir konunun başlığına dokun; anlatım açılır. Aynı anda tek anlatım açık kalır.
2. Anlatım **değişmez** ve deftere kaydedilmez. Düzenle veya Sil düğmesi yoktur.
3. **Notuma ekle** kısa bir özeti (kalıplar ve birkaç örnek) normal gramer notu
   düzenleyicisinde açar. İstediğin gibi değiştirip **Kaydet**ersen bu, diğer
   notlar gibi **Genel konular** altında görünen kendi notun olur; **Vazgeç**
   hiçbir şey kaydetmez. Notu sonradan başka bir alt başlığa taşıyabilirsin.

Anlatımlar, mevcut English Tense ve Modality rehberlerindeki gibi konu
başlıklarına bağlı değildir ve onların kişisel notlarını etkilemez.

## Veri ve sınırlar

- Yeni bir veri alanı veya bağımlılık yoktur; JSON/ZIP yedekleri değişmez.
  Yalnızca kaydettiğin **kişisel notlar** yedeklere girer, anlatım metinleri girmez.
- İçerik `src/grammar-lessons.ts` içindedir ve **bu proje için yazılmıştır**;
  uygulamayla aynı lisansla (GPL-3.0-or-later) dağıtılır. Bir ders kitabından
  veya çevrimiçi bir kaynaktan metin kopyalanmamıştır.
- Anlatımlar özettir; ayrıntılı bir ders kitabının yerini tutmaz, her istisnayı
  kapsamaz. Seviye etiketi yaklaşık bir CEFR göstergesidir.
- Alıştırma üretmez: tekrar için mevcut Gramer tekrarı ve kendi notların kullanılır.

## Testler

`tests/grammar-lessons.test.mjs` içeriğin bozulmamasını denetler: beş konunun
varlığı ve benzersizliği; her konuda yeterince blok, kalıp ve hata; metinlerde
fazla boşluk veya yer tutucu olmaması; her örnek cümlenin tamam olması; her hatanın
doğrusundan farklı olması ve hiçbir yanlış cümlenin örnek olarak gösterilmemesi;
“Notuma ekle” notunun geçerli, kısa ve konuya özgü olması.
`tests/e2e/grammar-lessons.spec.mjs` masaüstü ve mobil görünümde konuların
listelenmesini, tek anlatımın açılmasını, salt okunurluğu, yanlış/doğru işaretlerini,
notuma ekleme akışını (vazgeçince kayıt yok, kaydedince normal not), anlatımın
değişmemesini ve yan menüden erişimi dener.
