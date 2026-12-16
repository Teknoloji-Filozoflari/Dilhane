import type { Level } from "./model.ts";

// Built-in grammar lessons. They are read-only reference text written for
// this project: a short Turkish explanation, formulas, examples with their
// translation and the mistakes learners make most often. The learner keeps
// personal notes elsewhere; "Notuma ekle" only copies a short summary into
// the ordinary note editor, where it can be changed freely.
export type LessonExample = { en: string; tr: string };
export type LessonRow = {
  label: string;
  formula?: string;
  use: string;
  examples: LessonExample[];
};
export type LessonBlock = {
  heading: string;
  text?: string[];
  rows?: LessonRow[];
};
export type LessonMistake = { wrong: string; right: string; why: string };
export type GrammarLesson = {
  id: string;
  title: string;
  level: Level;
  summary: string;
  blocks: LessonBlock[];
  mistakes: LessonMistake[];
  // What "Notuma ekle" puts into the new personal note.
  note: { title: string; body: string };
};

const conditionals: GrammarLesson = {
  id: "conditionals",
  title: "Koşul cümleleri (Conditionals)",
  level: "B1",
  summary:
    "If cümleleri: sıfırıncı, birinci, ikinci, üçüncü ve karma kalıplar; gerçek ve gerçek dışı koşullar.",
  blocks: [
    {
      heading: "Temel fikir",
      text: [
        "If cümlesi bir koşulu (if kısmı) ve onun sonucunu (ana cümle) birleştirir. Hangi kalıbı seçeceğini koşulun ne kadar gerçekçi olduğu ve hangi zamana ait olduğu belirler.",
        "If kısmı cümlenin başındaysa araya virgül konur: If it rains, we stay at home. Sona geçerse virgül gerekmez: We stay at home if it rains.",
      ],
    },
    {
      heading: "Dört temel kalıp",
      rows: [
        {
          label: "Zero conditional",
          formula: "If + Present Simple, Present Simple",
          use: "Her zaman doğru olan genel gerçekler, bilimsel olgular ve alışkanlıklar. If yerine when de kullanılabilir.",
          examples: [
            { en: "If you heat ice, it melts.", tr: "Buzu ısıtırsan erir." },
            {
              en: "If I am tired, I go to bed early.",
              tr: "Yorgunsam erken yatarım.",
            },
          ],
        },
        {
          label: "First conditional",
          formula: "If + Present Simple, will + V1",
          use: "Gelecekte gerçekleşmesi gerçekçi olan durumlar ve olası sonuçları; söz, uyarı ve tahmin.",
          examples: [
            {
              en: "If it rains tomorrow, we will stay at home.",
              tr: "Yarın yağmur yağarsa evde kalacağız.",
            },
            {
              en: "If you don't hurry, you will miss the bus.",
              tr: "Acele etmezsen otobüsü kaçıracaksın.",
            },
          ],
        },
        {
          label: "Second conditional",
          formula: "If + Past Simple, would + V1",
          use: "Şimdi veya gelecek için gerçek olmayan ya da pek olası olmayan durumlar; hayal ve öneri. Geçmiş zaman biçimi burada geçmişi değil, gerçek dışılığı gösterir.",
          examples: [
            {
              en: "If I had more time, I would learn Spanish.",
              tr: "Daha fazla zamanım olsaydı İspanyolca öğrenirdim.",
            },
            {
              en: "If I were you, I would talk to him.",
              tr: "Senin yerinde olsam onunla konuşurdum.",
            },
          ],
        },
        {
          label: "Third conditional",
          formula: "If + Past Perfect, would have + V3",
          use: "Geçmişte gerçekleşmemiş durumlar ve onların hayalî sonuçları; pişmanlık ve eleştiri.",
          examples: [
            {
              en: "If she had studied, she would have passed the exam.",
              tr: "Çalışmış olsaydı sınavı geçerdi.",
            },
            {
              en: "If we had left earlier, we wouldn't have missed the train.",
              tr: "Daha erken çıksaydık treni kaçırmazdık.",
            },
          ],
        },
      ],
    },
    {
      heading: "Karma (mixed) koşullar",
      text: ["Koşul ve sonuç farklı zamanlara aitse iki kalıp karıştırılır."],
      rows: [
        {
          label: "Geçmişteki koşul, şimdiki sonuç",
          formula: "If + Past Perfect, would + V1",
          use: "Geçmişte olmamış bir şeyin şu anki sonucu.",
          examples: [
            {
              en: "If I had taken that job, I would be rich now.",
              tr: "O işi kabul etseydim şimdi zengin olurdum.",
            },
          ],
        },
        {
          label: "Şimdiki durum, geçmişteki sonuç",
          formula: "If + Past Simple, would have + V3",
          use: "Genel bir durumun geçmişteki olası sonucu.",
          examples: [
            {
              en: "If he were more careful, he wouldn't have made that mistake.",
              tr: "Daha dikkatli olsaydı o hatayı yapmazdı.",
            },
          ],
        },
      ],
    },
    {
      heading: "Dikkat edilecek noktalar",
      text: [
        "If kısmında genellikle will veya would kullanılmaz: If it rains, … Nazik rica gibi özel durumlarda görülür: If you would sit down, I will call the manager.",
        "unless = if … not: Unless you hurry, you will be late. Unless zaten olumsuz anlam taşıdığı için yanında ikinci bir olumsuzluk kullanılmaz.",
        "Second conditional'da to be fiili standart kullanımda tüm kişilerde were olur: If I were rich, … Günlük konuşmada If I was da duyulur.",
        "as long as (-dığı sürece), provided that (şartıyla) ve in case (-e karşı) gibi bağlaçlar da koşul bildirir. In case, if ile aynı değildir: Take an umbrella in case it rains. (Yağabilir diye yanına al.)",
      ],
    },
  ],
  mistakes: [
    {
      wrong: "If it will rain, we will stay at home.",
      right: "If it rains, we will stay at home.",
      why: "If kısmında gelecek anlamı olsa bile Present Simple kullanılır.",
    },
    {
      wrong: "If I would have time, I would help you.",
      right: "If I had time, I would help you.",
      why: "If kısmında would yoktur; second conditional'da Past Simple gerekir.",
    },
    {
      wrong: "If she would have studied, she would have passed.",
      right: "If she had studied, she would have passed.",
      why: "Third conditional'ın if kısmı Past Perfect olmalıdır.",
    },
    {
      wrong: "Unless you don't hurry, you will be late.",
      right: "Unless you hurry, you will be late.",
      why: "Unless zaten if not anlamındadır; çift olumsuzluk yapılmaz.",
    },
  ],
  note: {
    title: "Koşul cümleleri (Conditionals)",
    body: [
      "• Zero: If + Present Simple, Present Simple — If you heat ice, it melts.",
      "• First: If + Present Simple, will + V1 — If it rains, we will stay at home.",
      "• Second: If + Past Simple, would + V1 — If I had more time, I would learn Spanish.",
      "• Third: If + Past Perfect, would have + V3 — If she had studied, she would have passed.",
      "• Karma: If + Past Perfect, would + V1 — If I had taken that job, I would be rich now.",
      "• If kısmında will/would kullanılmaz. Unless = if … not (ikinci bir olumsuzluk yok).",
    ].join("\n"),
  },
};

const passive: GrammarLesson = {
  id: "passive",
  title: "Edilgen çatı (Passive voice)",
  level: "B1",
  summary:
    "İşin kendisini öne çıkaran yapı: be + V3. Zamanlara ve modallere göre biçimi.",
  blocks: [
    {
      heading: "Ne zaman kullanılır?",
      text: [
        "Edilgen çatı, işi kimin yaptığından çok işin kendisine veya yapılan şeye odaklanmak istediğinde kullanılır. Yapan kişi bilinmiyorsa, önemsizse ya da apaçıksa söylenmez.",
        "Etken cümlenin nesnesi edilgen cümlenin öznesi olur: Someone stole my bike. → My bike was stolen. Yapanı belirtmek gerekirse by ile sona eklenir: The book was written by Orwell.",
        "Yalnızca nesne alan (geçişli) fiillerin edilgeni olur. happen, arrive, die, sleep gibi nesnesiz fiillerde edilgen yapılmaz.",
      ],
    },
    {
      heading: "Kalıp: be + V3",
      text: [
        "Be fiili zamanı taşır, ana fiil her zaman üçüncü biçimde (V3) gelir.",
      ],
      rows: [
        {
          label: "Present Simple",
          formula: "am / is / are + V3",
          use: "Genel ve süregelen durumlar.",
          examples: [
            {
              en: "English is spoken all over the world.",
              tr: "İngilizce dünyanın her yerinde konuşulur.",
            },
          ],
        },
        {
          label: "Present Continuous",
          formula: "am / is / are being + V3",
          use: "Şu anda yapılmakta olan işler.",
          examples: [
            { en: "The road is being repaired.", tr: "Yol onarılıyor." },
          ],
        },
        {
          label: "Past Simple",
          formula: "was / were + V3",
          use: "Geçmişte tamamlanmış işler.",
          examples: [
            {
              en: "The window was broken last night.",
              tr: "Pencere dün gece kırıldı.",
            },
          ],
        },
        {
          label: "Past Continuous",
          formula: "was / were being + V3",
          use: "Geçmişte bir anda sürmekte olan işler.",
          examples: [
            {
              en: "The house was being painted when we arrived.",
              tr: "Biz geldiğimizde ev boyanıyordu.",
            },
          ],
        },
        {
          label: "Present Perfect",
          formula: "has / have been + V3",
          use: "Sonucu şimdiyi ilgilendiren işler.",
          examples: [
            { en: "The report has been sent.", tr: "Rapor gönderildi." },
          ],
        },
        {
          label: "Past Perfect",
          formula: "had been + V3",
          use: "Geçmişte başka bir olaydan önce tamamlanmış işler.",
          examples: [
            {
              en: "The door had been locked before we got home.",
              tr: "Biz eve gelmeden önce kapı kilitlenmişti.",
            },
          ],
        },
        {
          label: "Future Simple",
          formula: "will be + V3",
          use: "Gelecekte yapılacak işler.",
          examples: [
            {
              en: "The results will be announced tomorrow.",
              tr: "Sonuçlar yarın açıklanacak.",
            },
          ],
        },
        {
          label: "Modal fiiller",
          formula: "can / must / should … + be + V3",
          use: "Zorunluluk, olasılık, tavsiye gibi anlamların edilgeni.",
          examples: [
            { en: "The form must be signed.", tr: "Form imzalanmalı." },
            { en: "This problem can be solved.", tr: "Bu sorun çözülebilir." },
          ],
        },
        {
          label: "Mastar ve -ing biçimi",
          formula: "to be + V3 / being + V3",
          use: "Başka bir fiilden sonra gelen edilgen yapılar.",
          examples: [
            { en: "I want to be invited.", tr: "Davet edilmek istiyorum." },
            {
              en: "She hates being interrupted.",
              tr: "Sözünün kesilmesinden nefret eder.",
            },
          ],
        },
      ],
    },
    {
      heading: "Etken cümleden edilgene",
      text: [
        "1) Etken cümlenin nesnesini özne yap. 2) Fiili zamanına uygun be biçimine ve V3'e çevir. 3) Gerekirse eski özneyi by ile sona ekle.",
      ],
      rows: [
        {
          label: "Örnek",
          use: "Aynı bilgi iki biçimde: önce etken, sonra edilgen.",
          examples: [
            { en: "The chef cooked the meal.", tr: "Şef yemeği pişirdi." },
            {
              en: "The meal was cooked by the chef.",
              tr: "Yemek şef tarafından pişirildi.",
            },
          ],
        },
        {
          label: "İki nesneli fiiller",
          use: "give, send, show, tell gibi fiillerde iki ayrı edilgen cümle kurulabilir; kişiyi özne yapmak genelde daha doğaldır.",
          examples: [
            {
              en: "I was given a book.",
              tr: "Bana bir kitap verildi.",
            },
            { en: "A book was given to me.", tr: "Bir kitap bana verildi." },
          ],
        },
      ],
    },
  ],
  mistakes: [
    {
      wrong: "The accident was happened yesterday.",
      right: "The accident happened yesterday.",
      why: "happen nesnesiz bir fiildir; edilgeni olmaz.",
    },
    {
      wrong: "The letter has written.",
      right: "The letter has been written.",
      why: "Present Perfect edilgeninde has/have + been + V3 gerekir.",
    },
    {
      wrong: "The cake was ate.",
      right: "The cake was eaten.",
      why: "Edilgende ana fiil V2 değil V3 olur.",
    },
    {
      wrong: "The house is building now.",
      right: "The house is being built now.",
      why: "Sürmekte olan iş için am/is/are being + V3 kullanılır.",
    },
  ],
  note: {
    title: "Edilgen çatı (Passive voice)",
    body: [
      "Kalıp: özne + be + V3 (+ by yapan)",
      "• Present Simple: am/is/are + V3 — English is spoken here.",
      "• Present Continuous: am/is/are being + V3 — The road is being repaired.",
      "• Past Simple: was/were + V3 — The window was broken.",
      "• Present Perfect: has/have been + V3 — The report has been sent.",
      "• Future: will be + V3 — The results will be announced.",
      "• Modal: can/must/should + be + V3 — The form must be signed.",
      "Yalnızca geçişli fiillerin edilgeni olur (happen, arrive, die yok). Yapan önemsizse by yazılmaz.",
    ].join("\n"),
  },
};

const reported: GrammarLesson = {
  id: "reported-speech",
  title: "Dolaylı anlatım (Reported speech)",
  level: "B2",
  summary:
    "Başkasının sözünü aktarma: zaman kayması, zaman ve yer sözcüklerinin değişimi, sorular ve emirler.",
  blocks: [
    {
      heading: "Temel fikir",
      text: [
        "Birinin söylediğini olduğu gibi tekrarlamak yerine kendi cümlenin içinde aktarırsın. Aktaran fiil geçmiş zamandaysa (said, told, asked) aktarılan cümlede zaman genellikle bir adım geriye kayar.",
        "Doğrudan: She said, “I am tired.” → Dolaylı: She said (that) she was tired. Zamirler anlatıcının bakış açısına göre değişir: I → she.",
      ],
    },
    {
      heading: "Zaman kayması",
      rows: [
        {
          label: "Present Simple → Past Simple",
          use: "Genel durumlar ve alışkanlıklar.",
          examples: [
            { en: "“I like tea,” she said.", tr: "“Çayı severim,” dedi." },
            {
              en: "She said (that) she liked tea.",
              tr: "Çayı sevdiğini söyledi.",
            },
          ],
        },
        {
          label: "Present Continuous → Past Continuous",
          use: "O sırada süren işler.",
          examples: [
            { en: "“I am working,” he said.", tr: "“Çalışıyorum,” dedi." },
            { en: "He said he was working.", tr: "Çalıştığını söyledi." },
          ],
        },
        {
          label: "Past Simple / Present Perfect → Past Perfect",
          use: "Aktarılan olay, konuşmadan daha önce olmuştur.",
          examples: [
            { en: "“I went home,” she said.", tr: "“Eve gittim,” dedi." },
            {
              en: "She said she had gone home.",
              tr: "Eve gittiğini söyledi.",
            },
            { en: "“I have finished,” he said.", tr: "“Bitirdim,” dedi." },
            { en: "He said he had finished.", tr: "Bitirdiğini söyledi." },
          ],
        },
        {
          label: "will → would, can → could, may → might, must → had to",
          use: "Modallar da bir adım geri gider. should, would, could, might ve ought to değişmez.",
          examples: [
            {
              en: "“I will call you,” she said.",
              tr: "“Seni arayacağım,” dedi.",
            },
            {
              en: "She said she would call me.",
              tr: "Beni arayacağını söyledi.",
            },
            { en: "“I can swim,” he said.", tr: "“Yüzebilirim,” dedi." },
            { en: "He said he could swim.", tr: "Yüzebildiğini söyledi." },
          ],
        },
      ],
    },
    {
      heading: "Zaman ve yer sözcükleri",
      text: [
        "now → then, at that time",
        "today → that day",
        "tomorrow → the next day, the following day",
        "yesterday → the day before, the previous day",
        "last week → the week before",
        "ago → before",
        "here → there",
        "this / these → that / those",
      ],
    },
    {
      heading: "Sorular ve emirler",
      rows: [
        {
          label: "Evet/hayır soruları",
          formula: "asked + if / whether + özne + fiil",
          use: "Soru kalıbı (do/does/did, ters sıra) kaybolur; soru işareti kalkar.",
          examples: [
            {
              en: "“Do you like tea?” she asked.",
              tr: "“Çay sever misin?” diye sordu.",
            },
            {
              en: "She asked if I liked tea.",
              tr: "Çay sevip sevmediğimi sordu.",
            },
          ],
        },
        {
          label: "Wh- soruları",
          formula: "asked + soru sözcüğü + özne + fiil",
          use: "Soru sözcüğü kalır, cümle düz sıraya döner.",
          examples: [
            {
              en: "“Where do you live?” he asked.",
              tr: "“Nerede yaşıyorsun?” diye sordu.",
            },
            {
              en: "He asked where I lived.",
              tr: "Nerede yaşadığımı sordu.",
            },
          ],
        },
        {
          label: "Emir ve rica",
          formula: "told / asked + kişi + (not) to + V1",
          use: "Emir, rica ve uyarılar mastarla aktarılır.",
          examples: [
            {
              en: "“Open the window,” she said to me.",
              tr: "“Pencereyi aç,” dedi bana.",
            },
            {
              en: "She told me to open the window.",
              tr: "Bana pencereyi açmamı söyledi.",
            },
            {
              en: "He told us not to be late.",
              tr: "Bize geç kalmamamızı söyledi.",
            },
          ],
        },
      ],
    },
    {
      heading: "Kayma ne zaman olmaz?",
      text: [
        "Aktaran fiil şimdiki zamandaysa zaman kaymaz: She says she is tired.",
        "Söylenen şey hâlâ geçerliyse ya da genel bir gerçekse kaydırmak şart değildir: The teacher said the Earth goes round the Sun.",
      ],
    },
    {
      heading: "say, tell ve diğer aktarma fiilleri",
      text: [
        "say kişiyi doğrudan almaz: He said (that) he was tired. / He said to me that … tell kişiyi doğrudan alır: He told me that he was tired.",
        "promise, admit, deny, warn, suggest gibi fiiller anlamı daha kesin verir: He promised to help. / He admitted breaking the window.",
      ],
    },
  ],
  mistakes: [
    {
      wrong: "He said me that he was tired.",
      right: "He told me that he was tired.",
      why: "say kişiyi doğrudan almaz; tell alır (ya da said to me).",
    },
    {
      wrong: "She asked me where did I live.",
      right: "She asked me where I lived.",
      why: "Dolaylı soruda ters sıra ve did kullanılmaz.",
    },
    {
      wrong: "He asked if I will come.",
      right: "He asked if I would come.",
      why: "Aktaran fiil geçmişteyse will, would olur.",
    },
    {
      wrong: "She told me don't be late.",
      right: "She told me not to be late.",
      why: "Emirler (not) to + V1 ile aktarılır.",
    },
  ],
  note: {
    title: "Dolaylı anlatım (Reported speech)",
    body: [
      "Zaman kayması (aktaran fiil geçmişteyse):",
      "• Present Simple → Past Simple — I like tea → She said she liked tea.",
      "• Present Continuous → Past Continuous",
      "• Past Simple / Present Perfect → Past Perfect",
      "• will → would, can → could, may → might, must → had to",
      "• now → then, today → that day, tomorrow → the next day, yesterday → the day before, here → there",
      "Sorular: asked + if/whether veya soru sözcüğü + düz sıra (did/do yok).",
      "Emirler: told/asked + kişi + (not) to + V1.",
      "say kişiyi doğrudan almaz (said to me), tell alır (told me).",
    ].join("\n"),
  },
};

const prepositions: GrammarLesson = {
  id: "prepositions",
  title: "Edatlar (Prepositions)",
  level: "A2",
  summary:
    "Zaman (at/on/in), süre (for/since/during), yer ve hareket edatları; birlikte öğrenilen fiil ve sıfat kalıpları.",
  blocks: [
    {
      heading: "Zaman: at / on / in",
      rows: [
        {
          label: "at",
          formula: "at + saat, belirli an",
          use: "Saatler ve belirli anlar: at 5 o'clock, at noon, at midnight, at night, at the weekend (İngiliz İngilizcesi).",
          examples: [
            { en: "The film starts at eight.", tr: "Film sekizde başlıyor." },
            {
              en: "I don't like driving at night.",
              tr: "Geceleri araba sürmeyi sevmem.",
            },
          ],
        },
        {
          label: "on",
          formula: "on + gün, tarih",
          use: "Haftanın günleri, tarihler ve belirli günler: on Monday, on 5 May, on my birthday, on Friday evening.",
          examples: [
            {
              en: "We have a meeting on Monday.",
              tr: "Pazartesi günü bir toplantımız var.",
            },
            {
              en: "My birthday is on 5 May.",
              tr: "Doğum günüm 5 Mayıs'ta.",
            },
          ],
        },
        {
          label: "in",
          formula: "in + ay, yıl, mevsim, uzun dönem",
          use: "Aylar, yıllar, mevsimler, yüzyıllar ve günün bölümleri: in June, in 2024, in summer, in the morning. İstisna: at night.",
          examples: [
            { en: "She was born in 1995.", tr: "1995'te doğdu." },
            {
              en: "It is very hot in summer.",
              tr: "Yazın hava çok sıcak olur.",
            },
          ],
        },
      ],
    },
    {
      heading: "Süre: for, since, during, by, until",
      rows: [
        {
          label: "for",
          formula: "for + süre",
          use: "Ne kadar sürdüğünü söyler.",
          examples: [
            {
              en: "I have lived here for five years.",
              tr: "Beş yıldır burada yaşıyorum.",
            },
          ],
        },
        {
          label: "since",
          formula: "since + başlangıç noktası",
          use: "Ne zamandan beri sürdüğünü söyler; genellikle Present Perfect ile kullanılır.",
          examples: [
            {
              en: "I have lived here since 2019.",
              tr: "2019'dan beri burada yaşıyorum.",
            },
          ],
        },
        {
          label: "during",
          formula: "during + olay veya dönem",
          use: "Bir olay ya da dönem boyunca, onun içinde.",
          examples: [
            {
              en: "Please be quiet during the lesson.",
              tr: "Lütfen ders sırasında sessiz ol.",
            },
          ],
        },
        {
          label: "by / until",
          formula: "by = en geç …; until = -e kadar (sürer)",
          use: "By bir son tarihi, until bir durumun sürdüğü sınırı gösterir.",
          examples: [
            {
              en: "Please finish the report by Friday.",
              tr: "Lütfen raporu en geç cuma günü bitir.",
            },
            {
              en: "I will wait here until Friday.",
              tr: "Cumaya kadar burada bekleyeceğim.",
            },
          ],
        },
      ],
    },
    {
      heading: "Yer: at / in / on",
      rows: [
        {
          label: "at",
          formula: "at + nokta veya belirli yer",
          use: "Bir nokta gibi düşünülen yerler: at home, at work, at school, at the bus stop, at the door.",
          examples: [
            {
              en: "I will meet you at the bus stop.",
              tr: "Seninle otobüs durağında buluşacağım.",
            },
          ],
        },
        {
          label: "in",
          formula: "in + kapalı alan, geniş yer",
          use: "İçinde bulunulan yerler: in the box, in a car, in London, in Turkey, in bed.",
          examples: [
            {
              en: "The keys are in the drawer.",
              tr: "Anahtarlar çekmecede.",
            },
          ],
        },
        {
          label: "on",
          formula: "on + yüzey, toplu taşıma",
          use: "Bir yüzeyin üstü ve temas: on the table, on the wall, on the floor; toplu taşıma: on the bus, on the train, on the plane.",
          examples: [
            {
              en: "There is a book on the table.",
              tr: "Masanın üstünde bir kitap var.",
            },
            { en: "I met her on the train.", tr: "Onunla trende tanıştım." },
          ],
        },
      ],
      text: [
        "Diğer yer edatları: next to / beside (yanında), between (iki şeyin arasında), among (üç veya daha fazlasının arasında), in front of (önünde), behind (arkasında), opposite (karşısında), above / over (üstünde), below / under (altında).",
      ],
    },
    {
      heading: "Hareket",
      text: [
        "to (-e, varış), from (-den), into (içine), out of (dışına), through (içinden), across (bir yanından öbür yanına), along (boyunca), towards (-e doğru).",
      ],
      rows: [
        {
          label: "Örnekler",
          use: "Hareket edatları fiilin gittiği yolu gösterir.",
          examples: [
            {
              en: "She walked into the room and sat down.",
              tr: "Odaya girdi ve oturdu.",
            },
            { en: "We drove through the tunnel.", tr: "Tünelden geçtik." },
            {
              en: "Let's walk along the river.",
              tr: "Nehir boyunca yürüyelim.",
            },
          ],
        },
      ],
    },
    {
      heading: "Birlikte öğrenilen kalıplar",
      text: [
        "depend on — -e bağlı olmak",
        "listen to — -i dinlemek",
        "wait for — -i beklemek",
        "look at — -e bakmak",
        "good at — -de iyi",
        "afraid of — -den korkmak",
        "interested in — -e ilgi duymak",
        "married to — -le evli",
        "proud of — -le gurur duymak",
        "different from — -den farklı",
        "worried about — -den endişeli",
        "arrive in / at — -e varmak (şehir ve ülkeye in, küçük yer ve noktaya at)",
      ],
    },
  ],
  mistakes: [
    {
      wrong: "I'm interested on music.",
      right: "I'm interested in music.",
      why: "interested her zaman in ile kullanılır.",
    },
    {
      wrong: "She is married with a doctor.",
      right: "She is married to a doctor.",
      why: "Kalıp married to biçimindedir.",
    },
    {
      wrong: "We discussed about the plan.",
      right: "We discussed the plan.",
      why: "discuss nesneyi doğrudan alır; about gerekmez.",
    },
    {
      wrong: "I'm waiting you.",
      right: "I'm waiting for you.",
      why: "Kalıp wait for biçimindedir.",
    },
    {
      wrong: "I arrived to Istanbul.",
      right: "I arrived in Istanbul.",
      why: "arrive ile to kullanılmaz; şehir için in, küçük yer için at (arrive at the station).",
    },
    {
      wrong: "See you in Monday.",
      right: "See you on Monday.",
      why: "Günlerle on kullanılır.",
    },
  ],
  note: {
    title: "Edatlar (Prepositions)",
    body: [
      "ZAMAN: at (saat/an: at 5, at night), on (gün/tarih: on Monday, on 5 May), in (ay/yıl/mevsim: in June, in 2024, in summer, in the morning).",
      "SÜRE: for (süre), since (başlangıç), during (olay boyunca), by (en geç), until (-e kadar).",
      "YER: at (nokta: at home, at the bus stop), in (içinde: in London, in a box), on (yüzey: on the table, on the bus).",
      "Birlikte öğren: interested in, good at, afraid of, depend on, listen to, wait for, married to, arrive in/at.",
    ].join("\n"),
  },
};

const articles: GrammarLesson = {
  id: "articles",
  title: "Tanımlıklar (a / an / the / tanımlık yok)",
  level: "A2",
  summary:
    "a/an, the ve tanımlık kullanmama: hangi durumda hangisi gelir; sayılabilir ve sayılamayan isimler.",
  blocks: [
    {
      heading: "Türkçeden farkı",
      text: [
        "Türkçede a/an/the gibi bir sözcük sınıfı yoktur; “bir” ve belirtme hâli (-i) benzer bir iş görür. İngilizcede sayılabilir tekil bir isimden önce neredeyse her zaman bir tanımlık gerekir.",
        "Karar üç soruyla verilir: İsim sayılabilir mi? Tekil mi? Karşımdaki hangisini kastettiğimi biliyor mu?",
      ],
    },
    {
      heading: "a / an",
      rows: [
        {
          label: "a / an",
          formula: "a / an + sayılabilir tekil isim",
          use: "İlk kez söz edilen, belirli olmayan “bir” şey; meslek ve kimlik bildirme. a ünsüz sesinden, an ünlü sesinden önce gelir; yazıya değil sese bakılır.",
          examples: [
            {
              en: "I saw a dog in the garden.",
              tr: "Bahçede bir köpek gördüm.",
            },
            { en: "She is an engineer.", tr: "O bir mühendis." },
            { en: "He waited for an hour.", tr: "Bir saat bekledi." },
            {
              en: "My brother goes to a university in Ankara.",
              tr: "Kardeşim Ankara'da bir üniversiteye gidiyor.",
            },
          ],
        },
      ],
      text: [
        "an hour: h okunmaz, ses ünlüyle başlar. a university: yazı ünlüyle başlasa da ses “yu” ile başlar.",
      ],
    },
    {
      heading: "the",
      rows: [
        {
          label: "the",
          formula: "the + tekil, çoğul veya sayılamayan isim",
          use: "Karşındakinin hangisini kastettiğini bildiği şey: daha önce söz edilen, ortamdan anlaşılan veya dünyada tek olan şeyler.",
          examples: [
            {
              en: "I saw a dog. The dog was very big.",
              tr: "Bir köpek gördüm. Köpek çok büyüktü.",
            },
            { en: "Please close the door.", tr: "Lütfen kapıyı kapat." },
            { en: "The sun rises in the east.", tr: "Güneş doğudan doğar." },
          ],
        },
      ],
      text: [
        "the ile sık görülenler:",
        "üstünlük derecesi: the best, the most expensive",
        "sıra sayıları: the first, the second",
        "nehir, deniz, okyanus ve dağ silsileleri: the Nile, the Black Sea, the Pacific, the Alps",
        "çoğul veya birleşik ülke adları: the United States, the Netherlands",
        "müzik aletleri: play the piano",
        "tek olan kurumlar: the government, the internet",
      ],
    },
    {
      heading: "Tanımlık yok",
      rows: [
        {
          label: "Tanımlık yok",
          formula: "çoğul veya sayılamayan isim (genel anlam)",
          use: "Bir tür veya kavramdan genel olarak söz ederken; çoğu şehir ve ülke adı, diller, öğünler, sporlar ve dersler.",
          examples: [
            {
              en: "Dogs are loyal animals.",
              tr: "Köpekler sadık hayvanlardır.",
            },
            {
              en: "Water is essential for life.",
              tr: "Su yaşam için gereklidir.",
            },
            {
              en: "I have breakfast at seven.",
              tr: "Kahvaltıyı yedide yaparım.",
            },
            {
              en: "She plays tennis on Sundays.",
              tr: "Pazar günleri tenis oynar.",
            },
          ],
        },
      ],
      text: [
        "Bir kurum, asıl amacı için kullanılıyorsa tanımlık gelmez: go to school, go to bed, go to work, go to hospital (öğrenci, hasta vb. olarak). Binaya gidiliyorsa the gelir: I went to the school to talk to the teacher.",
      ],
    },
    {
      heading: "Sayılabilir mi?",
      text: [
        "Sayılamayan isimlerin (advice, information, furniture, news, weather, luggage, money, water) çoğulu ve a/an'ı yoktur. Miktar some veya a piece of ile belirtilir: some advice, a piece of information.",
      ],
    },
  ],
  mistakes: [
    {
      wrong: "I have a breakfast at eight.",
      right: "I have breakfast at eight.",
      why: "Öğün adlarında genellikle tanımlık kullanılmaz.",
    },
    {
      wrong: "She is a engineer.",
      right: "She is an engineer.",
      why: "Engineer ünlü sesiyle başlar; an gerekir.",
    },
    {
      wrong: "I like the music.",
      right: "I like music.",
      why: "Genel anlamda sayılamayan isimlerde the kullanılmaz.",
    },
    {
      wrong: "He plays a football.",
      right: "He plays football.",
      why: "Spor adlarında tanımlık yoktur.",
    },
    {
      wrong: "I need an advice.",
      right: "I need some advice.",
      why: "Advice sayılamaz; a/an almaz.",
    },
    {
      wrong: "What a beautiful weather!",
      right: "What beautiful weather!",
      why: "Weather sayılamaz; a/an almaz.",
    },
    {
      wrong: "The life is short.",
      right: "Life is short.",
      why: "Genel anlamda kavramlarda tanımlık yoktur.",
    },
  ],
  note: {
    title: "Tanımlıklar (a / an / the)",
    body: [
      "• a/an: sayılabilir tekil isim, belirsiz veya ilk kez söz edilen; sese bakılır (an hour, a university).",
      "• the: karşındakinin bildiği, daha önce söz edilen veya tek olan şeyler; üstünlük, sıra sayıları, nehir-deniz-dağ silsileleri, çoğul ülke adları, müzik aletleri.",
      "• tanımlık yok: genel anlamda çoğul ve sayılamayan isimler; öğünler, sporlar, diller, çoğu şehir ve ülke adı; go to school/work/bed.",
      "• Sayılamayan isimler (advice, information, news, weather) a/an almaz.",
    ].join("\n"),
  },
};

export const GRAMMAR_LESSONS: readonly GrammarLesson[] = [
  conditionals,
  passive,
  reported,
  prepositions,
  articles,
];
