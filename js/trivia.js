(function () {
  const TRIVIA = {
    interstellar: {
      uk: [
        "Для візуалізації чорної діри Гаргантюа фізик-теоретик Кіп Торн написав реальні рівняння гравітаційного лінзування — з цього навіть вийшли дві наукові статті.",
        "Крістофер Нолан посадив справжні 500 акрів кукурудзи для зйомок ферми Купера, а після завершення зйомок урожай продали з прибутком."
      ],
      ru: [
        "Для визуализации чёрной дыры Гаргантюа физик-теоретик Кип Торн написал реальные уравнения гравитационного линзирования — по итогам вышли две научные статьи.",
        "Кристофер Нолан посадил настоящие 500 акров кукурузы для сцен фермы Купера, а после завершения съёмок урожай продали с прибылью."
      ],
      en: [
        "Physicist Kip Thorne supplied real gravitational-lensing equations to render the black hole Gargantua, leading to two published scientific papers.",
        "Christopher Nolan planted 500 real acres of corn for Cooper's farm and sold the harvest for a profit after filming wrapped."
      ]
    },
    "lego-movie": {
      uk: [
        "Кожна деталька, подряпина та відбиток пальця у фільмі створені на основі реальних цеглинок LEGO — загалом використано понад 3,8 мільйона унікальних деталей.",
        "Вибухи та бризки води у фільмі повністю зібрані з дрібних кубиків LEGO замість звичайних комп'ютерних спецефектів."
      ],
      ru: [
        "Каждая деталь, царапина и отпечаток пальца в фильме смоделированы с настоящих кубиков LEGO — всего задействовано более 3,8 миллиона деталей.",
        "Взрывы, дым и брызги воды полностью собраны из мелких кубиков LEGO вместо обычной CGI-физики."
      ],
      en: [
        "Every brick, scratch, and fingerprint was modeled from real LEGO pieces — using over 3.8 million unique virtual bricks.",
        "Explosions, smoke, and ocean waves were animated entirely out of tiny LEGO studs rather than traditional CGI simulations."
      ]
    },
    "dune-2": {
      uk: [
        "Сцену поїздки Пола на піщаному черв'яку знімали 44 дні в пустелі з використанням справжньої механічної платформи, яка вібрувала під ногами Тімоті Шаламе.",
        "Сцену на арені планети Гіді Прайм знімали на справжні інфрачервоні камери, а не просто перефарбовували в чорно-білий на монтажі."
      ],
      ru: [
        "Сцену поездки Пола на песчаном черве снимали 44 дня в пустыне на реальной вибрирующей платформе под ногами Тимоти Шаламе.",
        "Арену на планете Гьеди Прайм снимали на настоящие инфракрасные камеры, а не просто обесцвечивали на постпродакшене."
      ],
      en: [
        "The sandworm-riding sequence took 44 days to shoot in the desert using a real vibrating mechanical rig.",
        "The Giedi Prime arena sequence was filmed on genuine infrared cameras rather than simply desaturated in post-production."
      ]
    },
    "spider-verse": {
      uk: [
        "Над фільмом працювало понад 1000 аніматорів, які створили 6 абсолютно різних візуальних стилів — від акварелі до панк-колажу з газетних вирізок.",
        "Павук-Панк (Гобі Браун) анімований із різною частотою кадрів для різних частин тіла — його гітара, жилет і контур рухаються в різних ритмах."
      ],
      ru: [
        "Над фильмом работали более 1000 аниматоров, создавших 6 совершенно разных визуальных стилей — от акварели до панк-коллажа из газетных вырезок.",
        "Паук-Панк (Хоби Браун) анимирован с разной частотой кадров для разных частей тела — его гитара и контур живут в разных ритмах."
      ],
      en: [
        "Over 1,000 animators crafted six distinct art styles across the multiverse, from dripping watercolors to cut-out punk zines.",
        "Spider-Punk's body, vest, and guitar were intentionally animated on different frame rates to capture his rebellious energy."
      ]
    },
    "lego-batman": {
      uk: [
        "Більшість звуків пострілів та ударів у фільмі — це реальний голос Вілла Арнетта, який сам озвучував звукові ефекти Бетмена («піу-піу»).",
        "У сцені відкриття фільму Бетмен буквально коментує логотипи кіностудій на чорному екрані — ця імпровізація одразу потрапила у фінальний монтаж."
      ],
      ru: [
        "Большинство звуков выстрелов в фильме — настоящий голос Уилла Арнетта, озвучившего эффекты Бэтмена вручную.",
        "В открывающей сцене Бэтмен комментирует логотипы киностудий на чёрном экране — эта импровизация сразу вошла в финальный монтаж."
      ],
      en: [
        "Many of Batman's weapon sound effects were recorded live by Will Arnett literally making pew-pew noises in the booth.",
        "Batman's commentary over the opening studio logos began as a joke pitch and made it straight into the final theatrical cut."
      ]
    },
    "lego-movie-2": {
      uk: [
        "Кріс Претт озвучив одразу двох головних персонажів — Еммета та Рекса Бронежилета, який є пародією на всіх героїв бойовиків самого Кріса Претта.",
        "Космічний корабель Рекса має форму величезного кулака, а екіпаж складається виключно з велоцирапторів."
      ],
      ru: [
        "Крис Пратт озвучил сразу двух персонажей — Эммета и Рекса Бронежилета, который пародирует все боевые роли самого Пратта.",
        "Космический корабль Рекса выполнен в форме огромного кулака, а весь его экипаж состоит из велоцирапторов."
      ],
      en: [
        "Chris Pratt voiced both Emmet and Rex Dangervest — a parody of Pratt's own action roles in Jurassic World and Guardians of the Galaxy.",
        "Rex's spaceship is shaped like a giant fist and crewed entirely by trained velociraptors."
      ]
    },
    "lego-ninjago": {
      uk: [
        "Джекі Чан особисто ставив бойову хореографію зі своєю каскадерською командою на відео, а аніматори покадрово переносили рухи на мініфігурки.",
        "Справжня жива кішка Мяузра була знята на зеленому екрані і додана у світ LEGO в натуральну величину як гігантський монстр."
      ],
      ru: [
        "Джеки Чан лично ставил боевую хореографию со своей командой каскадёров на видео, а аниматоры покадрово переносили движения на минифигурки.",
        "Настоящую кошку Мяузиру сняли на зелёном экране и поместили в мир LEGO в натуральную величину как гигантского монстра."
      ],
      en: [
        "Jackie Chan and his stunt team choreographed live martial-arts videos that animators translated frame by frame onto LEGO minifigures.",
        "Meowthra was played by real cats filmed against green screen and composited into the LEGO city at giant scale."
      ]
    },
    inception: {
      uk: [
        "Знамениту бійку в коридорі готелю знімали без комп'ютерної графіки — декорацію побудували всередині величезної центрифуги, яка оберталася на 360 градусів.",
        "Музична тема Ганса Ціммера — це сповільнена у багато разів пісня Едіт Піаф «Non, je ne regrette rien», яка звучить у фільмі як сигнал пробудження."
      ],
      ru: [
        "Знаменитую драку в коридоре отеля снимали без CGI — декорацию построили внутри гигантской вращающейся на 360 градусов центрифуги.",
        "Главная музыкальная тема Ханса Циммера — это многократно замедленная песня Эдит Пиаф «Non, je ne regrette rien», звучащая в фильме как сигнал пробуждения."
      ],
      en: [
        "The zero-gravity hotel hallway fight was filmed practically inside a massive rotating corridor rig rather than with CGI.",
        "Hans Zimmer's iconic brass score is actually a dramatically slowed-down arrangement of Édith Piaf's 'Non, je ne regrette rien'."
      ]
    },
    dune: {
      uk: [
        "Ганс Ціммер відмовився від традиційного оркестру і створював нові неземні музичні інструменти з нуля, щоб саундтрек не звучав як земна музика.",
        "Костюми-дистикомби розробляли як реальний функціональний одяг із мікроохолодженням, щоб актори витримували 45-градусну спеку в Йорданії."
      ],
      ru: [
        "Ханс Циммер отказался от привычного оркестра и изобретал новые музыкальные инструменты с нуля, чтобы саундтрек звучал по-настоящему неземным.",
        "Дистикомбы шили как реальную функциональную экипировку с микроохлаждением, чтобы актёры выдерживали 45-градусную жару в Иордании."
      ],
      en: [
        "Hans Zimmer invented brand-new custom instruments so the Arrakis score would sound truly otherworldly.",
        "The Fremen stillsuits were engineered with real cooling layers to help actors endure 45°C desert heat in Jordan."
      ]
    },
    "blade-runner-2049": {
      uk: [
        "Оператор Роджер Дікінс отримав свій перший «Оскар» після 14 номінацій саме за візуальну мову цього фільму.",
        "Більшість міських пейзажів Лос-Анджелеса — це гігантські деталізовані фізичні мініатюри, зняті на камеру, а не повна 3D-графіка."
      ],
      ru: [
        "Оператор Роджер Дикинс получил свой первый «Оскар» после 14 номинаций именно за визуальную работу в этом фильме.",
        "Значительная часть пейзажей Лос-Анджелеса — гигантские детализированные физические миниатюры, снятые на камеру."
      ],
      en: [
        "Cinematographer Roger Deakins finally won his first Academy Award after 14 nominations for his work on this film.",
        "Huge expanses of futuristic Los Angeles were built as intricate physical miniatures and photographed practically."
      ]
    },
    "dark-knight": {
      uk: [
        "Переворот справжньої 18-колісної вантажівки в центрі Чикаго зняли наживо з першого дубля за допомогою гігантського поршня.",
        "Гіт Леджер самостійно придумав грим Джокера з підручної косметики та вів «щоденник Джокера» за місяць до початку зйомок."
      ],
      ru: [
        "Переворот настоящей 18-колёсной фуры в центре Чикаго сняли вживую с первого дубля с помощью гигантского гидравлического поршня.",
        "Хит Леджер сам разработал грим Джокера и целый месяц до съёмок вёл личный «дневник Джокера»."
      ],
      en: [
        "The 18-wheeler truck flip in downtown Chicago was performed practically on location in a single take using a massive piston.",
        "Heath Ledger designed the Joker's smeared makeup himself and kept a character diary for weeks before production began."
      ]
    },
    "guardians-3": {
      uk: [
        "Фільм побив світовий рекорд за кількістю пластичного гриму, використавши понад 22 500 протезів і масок замість суцільного CGI.",
        "Це перший фільм кіновсесвіту Marvel, у якому пролунало нецензурне слово без запикування."
      ],
      ru: [
        "Фильм побил мировой рекорд по количеству пластического грима, использовав свыше 22 500 протезов и масок вместо сплошного CGI.",
        "Саундтрек охватывает сразу несколько десятилетий — от Radiohead и Beastie Boys до Florence + The Machine."
      ],
      en: [
        "The production broke the world record for the most makeup appliances created for a single film, with over 22,500 prosthetics.",
        "Its soundtrack spans the 1970s through the 2000s, reflecting Peter Quill's new Zune music player."
      ]
    },
    intouchables: {
      uk: [
        "Фільм заснований на реальній історії французького аристократа Філіппа Поццо ді Борго та його помічника Абделя Селлу — вони й досі близькі друзі.",
        "Омар Сі став першим темношкірим актором, який здобув головну французьку кінопремію «Сезар» за найкращу чоловічу роль."
      ],
      ru: [
        "Фильм основан на реальной истории французского аристократа Филиппа Поццо ди Борго и его помощника Абделя Селлу — они остались друзьями на всю жизнь.",
        "Омар Си стал первым темнокожим актёром, получившим главную французскую кинопремию «Сезар» за лучшую мужскую роль."
      ],
      en: [
        "Inspired by the real-life friendship of French aristocrat Philippe Pozzo di Borgo and his caregiver Abdel Sellou.",
        "Omar Sy won the César Award for Best Actor, becoming the first Black actor to receive the honor."
      ]
    },
    "green-mile": {
      uk: [
        "Щоб велетень Джон Коффі виглядав ще вищим за Тома Генкса, оператор використовував оптичну перспективу та спеціальні підставки під камеру.",
        "Роль мишеняти Містера Джинглза виконували одразу 15 спеціально навчених мишей — кожна відповідала за окремий трюк."
      ],
      ru: [
        "Чтобы Джон Коффи выглядел ещё выше Тома Хэнкса, оператор использовал принудительную перспективу и скрытые помосты.",
        "Роль мышонка Мистера Джинглса исполнили сразу 15 дрессированных мышей — каждая отвечала за свой трюк."
      ],
      en: [
        "Forced perspective and clever staging made Michael Clarke Duncan tower even higher over Tom Hanks on screen.",
        "Fifteen trained mice shared the role of Mr. Jingles, each specializing in a different trick."
      ]
    },
    shawshank: {
      uk: [
        "У прокаті 1994 року фільм ледь окупив бюджет, але став світовим феноменом після релізу на відеокасетах і роками тримає №1 у рейтингу IMDb.",
        "Сцену, де Ред кидає бейсбольний м'яч протягом розмови з Енді, знімали 9 годин поспіль — наступного дня Морган Фрімен прийшов на майданчик із пов'язкою на руці."
      ],
      ru: [
        "В прокате 1994 года фильм едва окупил бюджет, но стал мировым феноменом на видеокассетах и десятилетиями держит №1 на IMDb.",
        "Сцену, где Ред перебрасывается бейсбольным мячом с Энди, снимали 9 часов подряд — на следующий день Морган Фримен пришёл с перевязанной рукой."
      ],
      en: [
        "After a modest 1994 box-office run, word-of-mouth on home video propelled it to the #1 spot on IMDb's Top 250.",
        "Morgan Freeman played catch for nine straight hours during his first conversation with Andy and showed up the next day with his arm in a sling."
      ]
    },
    "forrest-gump": {
      uk: [
        "Том Генкс відмовився від фіксованого гонорару і погодився на відсоток від зборів — у підсумку це принесло йому понад $60 млн.",
        "Характерний акцент Форреста Том Генкс скопіював у юного актора Майкла Коннера Гамфріса, який грав маленького Форреста."
      ],
      ru: [
        "Том Хэнкс отказался от фиксированного гонорара в пользу процента от сборов — в итоге это принесло ему свыше $60 млн.",
        "Знаменитый акцент Форреста Том Хэнкс скопировал у юного актёра, сыгравшего маленького Форреста в начале фильма."
      ],
      en: [
        "Tom Hanks took a percentage of the box office instead of an upfront salary, earning over $60 million from the film's runaway success.",
        "Hanks modeled adult Forrest's distinctive Southern accent after young actor Michael Conner Humphreys' real voice."
      ]
    },
    arcane: {
      uk: [
        "Перший сезон створювався майже 6 років французькою студією Fortiche — кожен фон намальований вручну у стилі живопису.",
        "«Аркейн» став першим стрімінговим серіалом, який здобув премію «Еммі» як найкращий анімаційний проєкт."
      ],
      ru: [
        "Первый сезон создавался почти 6 лет французской студией Fortiche — каждый фон написан вручную как живописное полотно.",
        "«Аркейн» стал первым стриминговым сериалом, получившим «Эмми» за лучший анимационный проект."
      ],
      en: [
        "Season 1 took nearly six years to craft at French studio Fortiche, blending 3D animation with hand-painted 2D textures.",
        "Arcane became the first streaming series ever to win the Primetime Emmy Award for Outstanding Animated Program."
      ]
    },
    "stranger-things": {
      uk: [
        "Брати Даффери отримали понад 15 відмов від телеканалів, перш ніж Netflix погодився запустити серіал у виробництво.",
        "Роль Стіва Гаррінґтона спочатку мала завершитися в першому сезоні, але харизма Джо Кірі змусила сценаристів зробити його одним із головних улюбленців фанатів."
      ],
      ru: [
        "Братья Дафферы получили более 15 отказов от телеканалов, прежде чем Netflix дал зелёный свет сериалу.",
        "Стив Харрингтон изначально должен был исчезнуть в первом сезоне, но харизма Джо Кири превратила его в одного из главных любимцев зрителей."
      ],
      en: [
        "The Duffer Brothers were rejected by over 15 networks before Netflix greenlit the show.",
        "Steve Harrington was originally written to be killed off in Season 1, but Joe Keery's performance turned him into a fan favorite."
      ]
    },
    "breaking-bad": {
      uk: [
        "Джессі Пінкман мав загинути наприкінці першого сезону, але акторська хімія Аарона Пола та Браяна Кренстона змінила весь сюжет на 5 сезонів уперед.",
        "Знаменитий кадр із піцою на даху будинку Волтера Вайта Браян Кренстон виконав із першого дубля."
      ],
      ru: [
        "Джесси Пинкман должен был погибнуть в конце первого сезона, но химия Аарона Пола и Брайана Крэнстона изменила весь сюжет на 5 сезонов вперёд.",
        "Знаменитый бросок пиццы на крышу дома Уолтера Уайта Брайан Крэнстон выполнил с первого дубля."
      ],
      en: [
        "Jesse Pinkman was originally slated to die at the end of Season 1 before Aaron Paul's chemistry with Bryan Cranston reshaped the entire series.",
        "Bryan Cranston nailed the iconic roof pizza toss on the very first take."
      ]
    },
    mandalorian: {
      uk: [
        "Замість зеленого екрана для серіалу створили революційну технологію StageCraft — гігантський напівкруглий LED-екран, що в реальному часі рендерить фони на Unreal Engine.",
        "Грогу (Малюк Йода) знімався переважно як справжня аніматронна лялька вартістю близько $5 млн."
      ],
      ru: [
        "Вместо зелёного экрана для сериала создали революционную технологию StageCraft — огромный полукруглый LED-экран с рендерингом фонов в реальном времени на Unreal Engine.",
        "Грогу (Малыш Йода) снимали в основном как настоящую аниматронную куклу стоимостью около $5 млн."
      ],
      en: [
        "The series pioneered StageCraft — a wraparound LED video wall rendering real-time Unreal Engine environments instead of green screens.",
        "Grogu was brought to life primarily through a $5 million practical animatronic puppet operated by multiple puppeteers."
      ]
    },
    "better-call-saul": {
      uk: [
        "Назва кожної серії 1 сезону (крім однієї) закінчується на букву «о»: Уно, Міхо, Начо, Герой (Hero), Ріко, Піменто...",
        "Серіал отримав 53 номінації на премію «Еммі» і визнаний критиками одним із найкращих спін-офів в історії телебачення."
      ],
      ru: [
        "Название почти каждой серии 1 сезона заканчивается на букву «о»: Уно, Михо, Начо, Герой (Hero), Рико, Пименто...",
        "Сериал получил 53 номинации на премию «Эмми» и признан критиками одним из величайших спин-оффов в истории ТВ."
      ],
      en: [
        "Almost every Season 1 episode title ends with the letter 'O' (Uno, Mijo, Nacho, Hero, Rico, Pimento...).",
        "The series earned 53 Emmy nominations and is widely celebrated as one of the finest spin-offs in television history."
      ]
    },
    dexter: {
      uk: [
        "Знаменита вступна заставка «ранкової рутини» Декстера здобула премію «Еммі» за найкращий дизайн титрів — звичайний сніданок знято як трилер.",
        "Майкл С. Голл і Дженніфер Карпентер, які грали прийомних брата і сестру, насправді були одружені під час зйомок серіалу."
      ],
      ru: [
        "Знаменитая вступительная заставка с утренней рутиной Декстера получила премию «Эмми» за лучший дизайн титров.",
        "Майкл С. Холл и Дженнифер Карпентер, игравшие сводных брата и сестру, были женаты в реальной жизни во время съёмок."
      ],
      en: [
        "Dexter's famous morning-routine opening sequence won the Emmy Award for Outstanding Main Title Design.",
        "Michael C. Hall and Jennifer Carpenter, who played adoptive siblings on screen, were married in real life during part of the show's run."
      ]
    }
  };

  window.FilmSpaceTrivia = {
    getForMovie(movieId, lang) {
      const entry = TRIVIA[movieId];
      if (!entry) return [];
      return entry[lang] || entry.uk || [];
    }
  };
})();
