(function () {
  const SUPPORTED = ["uk", "ru", "en"];

  function detectRegionLang() {
    // 1) Check browser locale tags (including explicit region subtags like en-UA, ru-RU, uk-UA)
    const prefs = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ""];

    for (const raw of prefs) {
      const normalized = String(raw || "").trim().toLowerCase();
      if (!normalized) continue;
      const parts = normalized.split(/[-_]/);
      const lang = parts[0];
      const region = parts[1] || "";

      if (lang === "uk" || region === "ua") return "uk";
      if (lang === "ru" || region === "ru" || region === "by" || region === "kz") return "ru";
      if (lang === "en") {
        // If browser UI is English, check timezone to see if user is in UA/RU region
        break;
      }
    }

    // 2) Fallback / refine using IANA timezone region
    try {
      const tz = String(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
      if (/Kyiv|Kiev|Uzhgorod|Zaporozhye|Simferopol/i.test(tz)) return "uk";
      if (
        /Moscow|Kaliningrad|Samara|Volgograd|Saratov|Astrakhan|Ulyanovsk|Kirov|Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr|Minsk|Almaty|Qyzylorda|Aqtobe|Aqtau|Atyrau|Oral/i.test(
          tz
        )
      ) {
        return "ru";
      }
    } catch {
      // ignore Intl errors
    }

    // 3) Check primary browser language code
    const primary = String(prefs[0] || "").toLowerCase().slice(0, 2);
    if (SUPPORTED.includes(primary)) return primary;

    return "en";
  }

  let currentLang = detectRegionLang();

  const GENRES = {
    "Усі": { uk: "Усі", ru: "Все", en: "All" },
    "Фантастика": { uk: "Фантастика", ru: "Фантастика", en: "Sci-Fi" },
    "Драма": { uk: "Драма", ru: "Драма", en: "Drama" },
    "Пригоди": { uk: "Пригоди", ru: "Приключения", en: "Adventure" },
    "Мультфільм": { uk: "Мультфільм", ru: "Мультфильм", en: "Animation" },
    "Комедія": { uk: "Комедія", ru: "Комедия", en: "Comedy" },
    "Сімейний": { uk: "Сімейний", ru: "Семейный", en: "Family" },
    "Бойовик": { uk: "Бойовик", ru: "Боевик", en: "Action" },
    "Трилер": { uk: "Трилер", ru: "Триллер", en: "Thriller" },
    "Біографія": { uk: "Біографія", ru: "Биография", en: "Biography" },
    "Фентезі": { uk: "Фентезі", ru: "Фэнтези", en: "Fantasy" },
    "Кримінал": { uk: "Кримінал", ru: "Криминал", en: "Crime" },
    "Жахи": { uk: "Жахи", ru: "Ужасы", en: "Horror" },
    "Детектив": { uk: "Детектив", ru: "Детектив", en: "Mystery" },
    "Мелодрама": { uk: "Мелодрама", ru: "Мелодрама", en: "Romance" },
    "Історія": { uk: "Історія", ru: "История", en: "History" },
    "Військовий": { uk: "Військовий", ru: "Военный", en: "War" },
    "Документальний": { uk: "Документальний", ru: "Документальный", en: "Documentary" },
    "Музика": { uk: "Музика", ru: "Музыка", en: "Music" },
    "Вестерн": { uk: "Вестерн", ru: "Вестерн", en: "Western" },
    "Спорт": { uk: "Спорт", ru: "Спорт", en: "Sport" }
  };

  const UI = {
    uk: {
      pageTitle: "FilmSpace — Космічний онлайн-кінотеатр",
      authPageTitle: "FilmSpace — Авторизація",
      navCatalog: "Каталог",
      navSeries: "Серіали",
      navTop: "Топ",
      navNew: "Новинки",
      navWatchlist: "Обране",
      navHistory: "Історія",
      searchPlaceholder: " Пошук  . . . ",
      authBtn: "Авторизація",
      guestName: "Кіномане",
      guestProfileName: "Гість FilmSpace",
      greetingPhrases: [
        "Що подивимось сьогодні",
        "Готові до кіновечора",
        "Космос кіно чекає на тебе",
        "Обери свою наступну історію"
      ],
      salutationMorning: "Доброго ранку",
      salutationDay: "Доброго дня",
      salutationEvening: "Доброго вечора",
      salutationNight: "Доброї ночі",
      greetingSub: "Персональна космічна добірка FilmSpace вже чекає",
      heroKicker: "★ Вибір редакції FilmSpace",
      heroKickerSeries: "★ Вибір редакції FilmSpace · Серіал",
      watchNow: "▶ Дивитись зараз",
      details: "Детальніше",
      inWatchlist: "✓ В обраному",
      addWatchlist: "+ В обране",
      collectionsTitle: "Тематичні підбірки",
      titlesCount: "{n} тайтлів",
      rouletteBtn: "🎲 Випадковий фільм",
      clearHistory: "Очистити історію",
      allQualities: "Усі якості",
      yearsLabel: "Роки:",
      yearsAll: "Усі роки",
      years2020s: "2020–2026",
      years2010s: "2010–2019",
      yearsClassic: "Класика до 2010",
      ratingLabel: "Рейтинг:",
      ratingAny: "Будь-який",
      ratingFrom: "Від {v}+",
      sortLabel: "Сортувати:",
      sortPopular: "За популярністю",
      sortRating: "За рейтингом",
      sortNewest: "Найновіші",
      sortTitle: "За назвою (А–Я)",
      foundCount: "Знайдено: {n}",
      tabCatalogTitle: "Каталог фільмів та серіалів",
      tabCatalogSub: "Обирайте улюблене кіно у високій якості",
      tabSeriesTitle: "Серіали",
      tabSeriesSub: "Культові серіали з вибором сезонів та серій",
      tabTopTitle: "Топ рейтингу",
      tabTopSub: "Найвище оцінені фільми та серіали",
      tabNewTitle: "Новинки кіно",
      tabNewSub: "Свіжі релізи та сучасні блокбастери",
      tabWatchlistTitle: "Моє обране",
      tabWatchlistSub: "Тайтли, які ви зберегли для перегляду",
      tabHistoryTitle: "Історія переглядів",
      tabHistorySub: "Нещодавно відкриті вами сторінки",
      searchResultsTitle: "Результати пошуку: «{q}»",
      filmographyTitle: "Фільмографія: {name}",
      chipCollection: "📚 Підбірка: {v}",
      chipPerson: "🎭 Персона: {v}",
      chipYear: "📅 Роки: {v}",
      chipRating: "★ Рейтинг від {v}+",
      emptyWatchlistTitle: "Список обраного порожній",
      emptyWatchlistText: "Натисніть ☆ на будь-якому постері, щоб зберегти фільм на потім.",
      emptyHistoryTitle: "Історія переглядів порожня",
      emptyHistoryText: "Відкрийте будь-який фільм або серіал у каталозі, і він з'явиться тут.",
      emptyDefaultTitle: "Нічого не знайдено",
      emptyDefaultText: "Спробуйте змінити параметри пошуку або скинути фільтри.",
      showAllCatalog: "Показати весь каталог",
      seriesBadge: "СЕРІАЛ",
      watchedBadge: "✓ Переглянуто",
      trailerBtn: "▶ Трейлер",
      backToCatalog: "← Назад до каталогу",
      votesCount: "{n} оцінок",
      yourRating: "Ваша оцінка: {v} / 10",
      rateHint: "Натисніть на зірку, щоб оцінити",
      setRatingHint: "Поставити оцінку: {v} / 10",
      watchOnline: "▶ Дивитись онлайн",
      watchEpisodeBtn: "▶ Дивитись S{s}E{e}",
      markWatched: "○ Позначити переглянутим",
      shareBtn: "↗ Поділитися",
      aboutFilm: "Про що фільм «{t}»",
      aboutSeries: "Про що серіал «{t}»",
      specQuality: "Якість",
      specYear: "Рік виходу",
      specCountry: "Країна",
      specDuration: "Тривалість",
      specDirector: "Режисер",
      specBudget: "Бюджет",
      specCast: "Акторський склад (натисніть для фільтрації)",
      seasonLabel: "Сезон {n}",
      episodeLabel: "Серія {n}",
      currentlySelected: "Зараз обрано: Сезон {s}, Серія {e}",
      watchedEpisodesCount: " · Переглянуто серій: {n}",
      cinemaOn: "🌙 Режим кінотеатру",
      cinemaOff: "☀ Увімкнути світло",
      similarMovies: "Схожі фільми",
      commentsTitle: "Коментарі",
      yourName: "Ваше ім'я",
      yourEmail: "Ваш e-mail",
      commentPlaceholder: "Поділіться враженнями...",
      addCommentBtn: "Додати коментар",
      commentsEmpty: "Поки що немає коментарів. Будьте першим, хто поділиться враженнями!",
      deleteBtn: "Видалити",
      searchEmpty: "Нічого не знайдено за запитом «{q}»",
      seriesTag: "Серіал",
      footerTagline: "Космічна колекція кіно у високій якості",
      footerCopy: "© 2026 FilmSpace. Усі права захищено.",
      menuProfile: "👤 Мій профіль і статистика",
      menuChangeAvatar: "🖼 Змінити аватарку",
      menuAddAvatar: "🖼 Додати аватарку",
      menuRemoveAvatar: "Видалити аватарку",
      menuWatchlist: "Моє обране",
      menuHistory: "Історія переглядів",
      menuLogout: "Вийти",
      profileTitle: "Мій профіль",
      favGenre: "Улюблений жанр: {g}",
      favGenreEmpty: "Ще формується",
      guestProfileHint: "Увійдіть або зареєструйтесь, щоб редагувати ім'я та аватарку",
      saveName: "Зберегти ім'я",
      changePhoto: "Змінити фото",
      loginRegisterBtn: "Увійти / Реєстрація",
      statWatched: "Переглянуто тайтлів",
      statHours: "Проведено за переглядом",
      hoursShort: "{n} год",
      statWatchlist: "Збережено в обраному",
      statRatings: "Виставлено оцінок",
      profileTabWatched: "✓ Переглянуті ({n})",
      profileTabRatings: "★ Мої оцінки ({n})",
      profileTabComments: "💬 Мої коментарі ({n})",
      profileWatchedEmpty: "Ще немає переглянутих фільмів",
      profileWatchedEmptySub: "Натисніть «Позначити переглянутим» на сторінці будь-якого фільму або серіалу.",
      profileRatingsEmpty: "Ви ще не оцінювали фільми",
      profileRatingsEmptySub: "Відкрийте будь-який фільм та натисніть на зірки рейтингу.",
      profileCommentsEmpty: "Ви ще не залишали коментарів",
      profileCommentsEmptySub: "Поділіться враженнями на сторінці переглянутого фільму.",
      yourScoreBadge: "Ваша оцінка: ★ {v} / 10",
      trailerModalSuffix: "— Трейлер",
      closeBtn: "Закрити",
      goToMovieBtn: "Перейти до фільму →",
      rouletteTitle: "🎲 Кіно-рулетка FilmSpace",
      rouletteSpinning: "Обираємо космічний варіант...",
      rouletteSpinningGenre: "Підбираємо з жанру «{g}»...",
      rouletteSpinningAll: "Крутимо каталог FilmSpace...",
      rouletteDone: "Готово! Ось ваша рекомендація на вечір:",
      rouletteSpinAgain: "🎲 Крутити ще",
      rouletteOpenMovie: "▶ Відкрити фільм",
      toastAddedWatchlist: "«{t}» додано в обране",
      toastRemovedWatchlist: "«{t}» видалено з обраного",
      toastMarkedWatched: "«{t}» позначено як переглянуте ✓",
      toastUnmarkedWatched: "Знято позначку переглянутого",
      toastCopied: "Посилання скопійовано в буфер обміну",
      toastCopiedFallback: "Посилання готове в адресному рядку",
      toastRated: "Ви оцінили «{t}» на {v}/10",
      toastQualityChanged: "Якість плеєра змінено на {q}",
      toastFillComment: "Будь ласка, заповніть усі поля коментаря",
      toastInvalidEmail: "Введіть коректну електронну пошту",
      toastCommentAdded: "Коментар опубліковано!",
      toastCommentDeleted: "Коментар видалено",
      toastHistoryCleared: "Історію переглядів очищено",
      toastAvatarUpdated: "Аватарку оновлено!",
      toastAvatarRemoved: "Аватарку видалено",
      toastNameUpdated: "Ім'я профілю оновлено!",
      toastLoggedOut: "Ви вийшли з облікового запису",
      toastPersonFilter: "Фільми та серіали: {name}",
      toastLangSwitched: "Мову перемкнуто: Українська",
      // Auth page
      authBackHome: "← Повернутись до FilmSpace",
      authTabLogin: "Увійти",
      authTabRegister: "Реєстрація",
      authWelcomeBack: "З поверненням!",
      authLoginSub: "Увійдіть, щоб отримати доступ до обраного, оцінок та коментарів.",
      authEmail: "Електронна пошта",
      authPassword: "Пароль",
      authNoAccount: "Немає облікового запису?",
      authRegisterLink: "Зареєструватися",
      authCreateAccount: "Створити акаунт",
      authRegisterSub: "Приєднуйтесь до FilmSpace та зберігайте улюблені фільми.",
      authPhotoBtn: "+ Фото",
      authAvatarTitle: "Аватарка профілю",
      authAvatarSub: "Необов'язково · JPG, PNG або WebP",
      authUsername: "Ім'я користувача",
      authPasswordMin: "Пароль (мін. 6 символів)",
      authConfirmPass: "Підтвердження пароля",
      authBirthDate: "Дата народження",
      authDay: "День",
      authMonth: "Місяць",
      authYear: "Рік",
      authTermsPrefix: "Я погоджуюсь з",
      authTermsLink: "Умовами використання",
      authHaveAccount: "Вже маєте обліковий запис?",
      authLoginLink: "Увійти",
      continueWatchingTitle: "Продовжити перегляд",
      continueEpisodeMeta: "Сезон {s} · Серія {e} ({p}%)",
      continueMovieMeta: "Нещодавно відкрито",
      spoilerCheckbox: "⚠ Містить спойлер",
      spoilerWarning: "⚠ Спойлер — натисніть, щоб показати",
      commentSortNewest: "Спочатку нові",
      commentSortPopular: "Найпопулярніші",
      triviaTitle: "✨ Цікаві факти",
      zoomPosterHint: "🔍 Збільшити",
      recentSearchesTitle: "Останні пошуки",
      popularSearchesTitle: "Популярні запити",
      clearBtn: "Очистити",
      achievementsTitle: "🏆 Кіно-досягнення",
      atmosphereTitle: "🎨 Атмосфера FilmSpace",
      accentLabel: "Неоновий акцент",
      starsToggleLabel: "✨ Анімація зірок і метеорів на фоні",
      achFirstWatchTitle: "Перший крок",
      achFirstWatchDesc: "Позначити перший фільм переглянутим",
      achSciFiTitle: "Космічний мандрівник",
      achSciFiDesc: "Переглянути 3 фантастичні тайтли",
      achCriticTitle: "Кінокритик",
      achCriticDesc: "Оцінити 5 фільмів або серіалів",
      achBingeTitle: "Серіаломан",
      achBingeDesc: "Переглянути 5 серій серіалів",
      achVoiceTitle: "Голос глядача",
      achVoiceDesc: "Залишити перший коментар",
      achCollectorTitle: "Колекціонер",
      achCollectorDesc: "Зберегти 5 тайтлів в обране",
      globalSearchHeading: "🌐 Глобальна база кіно (IMDb)",
      globalSearching: "Шукаємо по всій базі кіно...",
      loadMoreBtn: "⬇ Завантажити ще з бази кіно",
      loadingMoreBtn: "Завантаження з глобальної бази...",
      loadingMovieTitle: "Завантажуємо дані з глобальної бази...",
      loadingMovieSub: "Отримуємо постер, опис, акторів, трейлер та серії",
      trailerFallbackHint: "Для цього тайтла трейлер можна переглянути прямо на YouTube",
      openYoutubeTrailerBtn: "▶ Дивитись трейлер на YouTube",
      awardsFactPrefix: "🏆 Нагороди та номінації: ",
      globalDbConnected: "🌐 Світова база кіно",
      searchAutoFixedTypo: "✨ Автовиправлення запиту:",
      searchAutoFixedLayout: "⌨ Розкладка клавіатури:",
      footerInstallApp: "📲 Встановити додаток",
      footerAdminPanel: "🎬 Адмін-панель",
      menuAdmin: "🎬 Адмін-панель",
      achUnlocked: "✓ Відкрито",
      trailerOfficial: "Офіційний трейлер",
      trailerNum: "Трейлер #{n}",
      trailerLoading: "Шукаємо офіційний трейлер...",
      minutesShort: "{n} хв",
      pwaInstalledToast: "FilmSpace встановлено як додаток!",
      pwaHintIos: "На iPhone/iPad: натисніть «Поділитися» → «На екран «Домой»»",
      pwaHintDesktop: "У меню браузера натисніть «Встановити FilmSpace» (іконка в адресному рядку)",
      popularSearchPills: ["Інтерстеллар", "Breaking Bad", "Лего", "Декстер", "Крістофер Нолан"],
      accentCyan: "Космос Cyan",
      accentGold: "Арракіс Gold",
      accentRose: "Кіберпанк Neon",
      accentEmerald: "Матриця Emerald",
      authMonths: ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень", "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"],
      authTermsNotice: "Умови використання FilmSpace: поважайте інших глядачів у коментарях та насолоджуйтесь кіно!",
      authErrFillLogin: "Заповніть електронну пошту та пароль.",
      authErrFillAll: "Будь ласка, заповніть усі обов'язкові поля.",
      authErrEmail: "Введіть коректну електронну пошту.",
      authErrPassLen: "Пароль має містити щонайменше 6 символів.",
      authErrPassMatch: "Паролі не співпадають.",
      authErrTerms: "Необхідно погодитись з Умовами використання.",
      authErrPhoto: "Не вдалося завантажити фото.",
      authWelcomeRedirect: "Вітаємо, {name}! Перенаправлення до каталогу...",
      authCreatedConfirm: "Акаунт «{name}» створено! Перевірте вашу пошту для підтвердження, а потім увійдіть.",
      authCreatedRedirect: "Акаунт «{name}» створено! Переходимо на FilmSpace...",
      authShowPass: "Показати пароль",
      authHidePass: "Сховати пароль",
      errCloudOffline: "Хмарний сервер недоступний. Перевірте підключення до інтернету.",
      errEmptyName: "Ім'я не може бути порожнім.",
      errLoginRequired: "Увійдіть в акаунт, щоб виконати цю дію.",
      errPickImage: "Оберіть файл зображення (PNG, JPG, WebP).",
      errReadFile: "Не вдалося прочитати файл.",
      errCorruptImage: "Пошкоджене зображення.",
      adminTitle: "🎬 Адмін-панель каталогу",
      adminSubtitle: "Додавайте фільми та серіали в хмарну базу Supabase — вони миттєво з'являться у всіх користувачів",
      adminBreadcrumb: "Адмін-панель",
      adminTabManual: "✍ Додати вручну",
      adminTabTmdb: "🌐 Імпорт із TMDB",
      adminAuthTitle: "Потрібна авторизація",
      adminAuthText: "Увійдіть в обліковий запис FilmSpace, щоб додавати фільми в хмарний каталог.",
      adminFieldTitle: "Назва *",
      adminFieldOrigTitle: "Оригінальна назва",
      adminFieldType: "Тип",
      adminTypeMovie: "Фільм",
      adminTypeSeries: "Серіал",
      adminFieldYear: "Рік виходу",
      adminFieldQuality: "Якість",
      adminFieldRating: "Рейтинг (1–10)",
      adminFieldDuration: "Тривалість",
      adminFieldCountry: "Країна",
      adminFieldGenres: "Жанри (через кому)",
      adminFieldDirector: "Режисер",
      adminFieldPoster: "URL постера *",
      adminFieldTrailer: "YouTube трейлер / посилання на відео",
      adminFieldCast: "Акторський склад (через кому)",
      adminFieldDesc: "Опис",
      adminSubmitBtn: "✦ Опублікувати в хмарний каталог",
      adminSaving: "Зберігаємо...",
      adminTmdbHint: "Вставте ваш безкоштовний TMDB API Key (v3) — він збережеться лише у вашому браузері — і додавайте будь-який фільм чи серіал світу в 1 клік.",
      adminTmdbSearchBtn: "🔍 Знайти",
      adminTmdbSearching: "Шукаємо в TMDB...",
      adminTmdbEmpty: "Нічого не знайдено в TMDB.",
      adminTmdbImportBtn: "+ Імпортувати",
      adminTmdbImported: "«{t}» імпортовано в FilmSpace!",
      adminAddedToast: "«{t}» додано в хмарний каталог!",
      adminListTitle: "Додані в хмару тайтли ({n})",
      adminListEmpty: "Поки що немає кастомних фільмів. Додайте перший вище або імпортуйте з TMDB!",
      adminDeleteBtn: "Видалити",
      adminDeletedToast: "Фільм видалено з каталогу"
    },

    ru: {
      pageTitle: "FilmSpace — Космический онлайн-кинотеатр",
      authPageTitle: "FilmSpace — Авторизация",
      navCatalog: "Каталог",
      navSeries: "Сериалы",
      navTop: "Топ",
      navNew: "Новинки",
      navWatchlist: "Избранное",
      navHistory: "История",
      searchPlaceholder: " Поиск  . . . ",
      authBtn: "Авторизация",
      guestName: "Киноман",
      guestProfileName: "Гость FilmSpace",
      greetingPhrases: [
        "Что посмотрим сегодня",
        "Готовы к киновечеру",
        "Космос кино ждёт тебя",
        "Выбери свою следующую историю"
      ],
      salutationMorning: "Доброе утро",
      salutationDay: "Добрый день",
      salutationEvening: "Добрый вечер",
      salutationNight: "Доброй ночи",
      greetingSub: "Персональная космическая подборка FilmSpace уже ждёт",
      heroKicker: "★ Выбор редакции FilmSpace",
      heroKickerSeries: "★ Выбор редакции FilmSpace · Сериал",
      watchNow: "▶ Смотреть сейчас",
      details: "Подробнее",
      inWatchlist: "✓ В избранном",
      addWatchlist: "+ В избранное",
      collectionsTitle: "Тематические подборки",
      titlesCount: "{n} тайтлов",
      rouletteBtn: "🎲 Случайный фильм",
      clearHistory: "Очистить историю",
      allQualities: "Все качества",
      yearsLabel: "Годы:",
      yearsAll: "Все годы",
      years2020s: "2020–2026",
      years2010s: "2010–2019",
      yearsClassic: "Классика до 2010",
      ratingLabel: "Рейтинг:",
      ratingAny: "Любой",
      ratingFrom: "От {v}+",
      sortLabel: "Сортировка:",
      sortPopular: "По популярности",
      sortRating: "По рейтингу",
      sortNewest: "Новейшие",
      sortTitle: "По названию (А–Я)",
      foundCount: "Найдено: {n}",
      tabCatalogTitle: "Каталог фильмов и сериалов",
      tabCatalogSub: "Выбирайте любимое кино в высоком качестве",
      tabSeriesTitle: "Сериалы",
      tabSeriesSub: "Культовые сериалы с выбором сезонов и серий",
      tabTopTitle: "Топ рейтинга",
      tabTopSub: "Самые высокооценённые фильмы и сериалы",
      tabNewTitle: "Новинки кино",
      tabNewSub: "Свежие релизы и современные блокбастеры",
      tabWatchlistTitle: "Моё избранное",
      tabWatchlistSub: "Тайтлы, которые вы сохранили для просмотра",
      tabHistoryTitle: "История просмотров",
      tabHistorySub: "Недавно открытые вами страницы",
      searchResultsTitle: "Результаты поиска: «{q}»",
      filmographyTitle: "Фильмография: {name}",
      chipCollection: "📚 Подборка: {v}",
      chipPerson: "🎭 Персона: {v}",
      chipYear: "📅 Годы: {v}",
      chipRating: "★ Рейтинг от {v}+",
      emptyWatchlistTitle: "Список избранного пуст",
      emptyWatchlistText: "Нажмите ☆ на любом постере, чтобы сохранить фильм на потом.",
      emptyHistoryTitle: "История просмотров пуста",
      emptyHistoryText: "Откройте любой фильм или сериал в каталоге, и он появится здесь.",
      emptyDefaultTitle: "Ничего не найдено",
      emptyDefaultText: "Попробуйте изменить параметры поиска или сбросить фильтры.",
      showAllCatalog: "Показать весь каталог",
      seriesBadge: "СЕРИАЛ",
      watchedBadge: "✓ Просмотрено",
      trailerBtn: "▶ Трейлер",
      backToCatalog: "← Назад в каталог",
      votesCount: "{n} оценок",
      yourRating: "Ваша оценка: {v} / 10",
      rateHint: "Нажмите на звезду, чтобы оценить",
      setRatingHint: "Поставить оценку: {v} / 10",
      watchOnline: "▶ Смотреть онлайн",
      watchEpisodeBtn: "▶ Смотреть S{s}E{e}",
      markWatched: "○ Отметить просмотренным",
      shareBtn: "↗ Поделиться",
      aboutFilm: "О чём фильм «{t}»",
      aboutSeries: "О чём сериал «{t}»",
      specQuality: "Качество",
      specYear: "Год выхода",
      specCountry: "Страна",
      specDuration: "Длительность",
      specDirector: "Режиссёр",
      specBudget: "Бюджет",
      specCast: "Актёрский состав (нажмите для фильтрации)",
      seasonLabel: "Сезон {n}",
      episodeLabel: "Серия {n}",
      currentlySelected: "Сейчас выбрано: Сезон {s}, Серия {e}",
      watchedEpisodesCount: " · Просмотрено серий: {n}",
      cinemaOn: "🌙 Режим кинотеатра",
      cinemaOff: "☀ Включить свет",
      similarMovies: "Похожие фильмы",
      commentsTitle: "Комментарии",
      yourName: "Ваше имя",
      yourEmail: "Ваш e-mail",
      commentPlaceholder: "Поделитесь впечатлениями...",
      addCommentBtn: "Добавить комментарий",
      commentsEmpty: "Пока нет комментариев. Будьте первым, кто поделится впечатлениями!",
      deleteBtn: "Удалить",
      searchEmpty: "Ничего не найдено по запросу «{q}»",
      seriesTag: "Сериал",
      footerTagline: "Космическая коллекция кино в высоком качестве",
      footerCopy: "© 2026 FilmSpace. Все права защищены.",
      menuProfile: "👤 Мой профиль и статистика",
      menuChangeAvatar: "🖼 Сменить аватарку",
      menuAddAvatar: "🖼 Добавить аватарку",
      menuRemoveAvatar: "Удалить аватарку",
      menuWatchlist: "Моё избранное",
      menuHistory: "История просмотров",
      menuLogout: "Выйти",
      profileTitle: "Мой профиль",
      favGenre: "Любимый жанр: {g}",
      favGenreEmpty: "Ещё формируется",
      guestProfileHint: "Войдите или зарегистрируйтесь, чтобы редактировать имя и аватарку",
      saveName: "Сохранить имя",
      changePhoto: "Сменить фото",
      loginRegisterBtn: "Войти / Регистрация",
      statWatched: "Просмотрено тайтлов",
      statHours: "Проведено за просмотром",
      hoursShort: "{n} ч",
      statWatchlist: "Сохранено в избранном",
      statRatings: "Выставлено оценок",
      profileTabWatched: "✓ Просмотренные ({n})",
      profileTabRatings: "★ Мои оценки ({n})",
      profileTabComments: "💬 Мои комментарии ({n})",
      profileWatchedEmpty: "Пока нет просмотренных фильмов",
      profileWatchedEmptySub: "Нажмите «Отметить просмотренным» на странице любого фильма или сериала.",
      profileRatingsEmpty: "Вы ещё не оценивали фильмы",
      profileRatingsEmptySub: "Откройте любой фильм и нажмите на звёзды рейтинга.",
      profileCommentsEmpty: "Вы ещё не оставляли комментариев",
      profileCommentsEmptySub: "Поделитесь впечатлениями на странице просмотренного фильма.",
      yourScoreBadge: "Ваша оценка: ★ {v} / 10",
      trailerModalSuffix: "— Трейлер",
      closeBtn: "Закрыть",
      goToMovieBtn: "Перейти к фильму →",
      rouletteTitle: "🎲 Кино-рулетка FilmSpace",
      rouletteSpinning: "Подбираем космический вариант...",
      rouletteSpinningGenre: "Подбираем из жанра «{g}»...",
      rouletteSpinningAll: "Крутим каталог FilmSpace...",
      rouletteDone: "Готово! Вот ваша рекомендация на вечер:",
      rouletteSpinAgain: "🎲 Крутить ещё",
      rouletteOpenMovie: "▶ Открыть фильм",
      toastAddedWatchlist: "«{t}» добавлено в избранное",
      toastRemovedWatchlist: "«{t}» удалено из избранного",
      toastMarkedWatched: "«{t}» отмечено как просмотренное ✓",
      toastUnmarkedWatched: "Отметка просмотра снята",
      toastCopied: "Ссылка скопирована в буфер обмена",
      toastCopiedFallback: "Ссылка готова в адресной строке",
      toastRated: "Вы оценили «{t}» на {v}/10",
      toastQualityChanged: "Качество плеера изменено на {q}",
      toastFillComment: "Пожалуйста, заполните все поля комментария",
      toastInvalidEmail: "Введите корректную электронную почту",
      toastCommentAdded: "Комментарий опубликован!",
      toastCommentDeleted: "Комментарий удалён",
      toastHistoryCleared: "История просмотров очищена",
      toastAvatarUpdated: "Аватарка обновлена!",
      toastAvatarRemoved: "Аватарка удалена",
      toastNameUpdated: "Имя профиля обновлено!",
      toastLoggedOut: "Вы вышли из аккаунта",
      toastPersonFilter: "Фильмы и сериалы: {name}",
      toastLangSwitched: "Язык переключён: Русский",
      // Auth page
      authBackHome: "← Вернуться на FilmSpace",
      authTabLogin: "Войти",
      authTabRegister: "Регистрация",
      authWelcomeBack: "С возвращением!",
      authLoginSub: "Войдите, чтобы получить доступ к избранному, оценкам и комментариям.",
      authEmail: "Электронная почта",
      authPassword: "Пароль",
      authNoAccount: "Нет аккаунта?",
      authRegisterLink: "Зарегистрироваться",
      authCreateAccount: "Создать аккаунт",
      authRegisterSub: "Присоединяйтесь к FilmSpace и сохраняйте любимые фильмы.",
      authPhotoBtn: "+ Фото",
      authAvatarTitle: "Аватарка профиля",
      authAvatarSub: "Необязательно · JPG, PNG или WebP",
      authUsername: "Имя пользователя",
      authPasswordMin: "Пароль (мин. 6 символов)",
      authConfirmPass: "Подтверждение пароля",
      authBirthDate: "Дата рождения",
      authDay: "День",
      authMonth: "Месяц",
      authYear: "Год",
      authTermsPrefix: "Я согласен с",
      authTermsLink: "Условиями использования",
      authHaveAccount: "Уже есть аккаунт?",
      authLoginLink: "Войти",
      continueWatchingTitle: "Продолжить просмотр",
      continueEpisodeMeta: "Сезон {s} · Серия {e} ({p}%)",
      continueMovieMeta: "Недавно открыто",
      spoilerCheckbox: "⚠ Содержит спойлер",
      spoilerWarning: "⚠ Спойлер — нажмите, чтобы открыть",
      commentSortNewest: "Сначала новые",
      commentSortPopular: "Популярные",
      triviaTitle: "✨ Интересные факты",
      zoomPosterHint: "🔍 Увеличить",
      recentSearchesTitle: "Последние поиски",
      popularSearchesTitle: "Популярные запросы",
      clearBtn: "Очистить",
      achievementsTitle: "🏆 Кино-достижения",
      atmosphereTitle: "🎨 Атмосфера FilmSpace",
      accentLabel: "Неоновый акцент",
      starsToggleLabel: "✨ Анимация звёзд и метеоров на фоне",
      achFirstWatchTitle: "Первый шаг",
      achFirstWatchDesc: "Отметить первый фильм просмотренным",
      achSciFiTitle: "Космический странник",
      achSciFiDesc: "Посмотреть 3 фантастических тайтла",
      achCriticTitle: "Кинокритик",
      achCriticDesc: "Оценить 5 фильмов или сериалов",
      achBingeTitle: "Сериаломан",
      achBingeDesc: "Посмотреть 5 серий сериалов",
      achVoiceTitle: "Голос зрителя",
      achVoiceDesc: "Оставить первый комментарий",
      achCollectorTitle: "Коллекционер",
      achCollectorDesc: "Сохранить 5 тайтлов в избранное",
      globalSearchHeading: "🌐 Глобальная база кино (IMDb)",
      globalSearching: "Ищем по всей базе кино...",
      loadMoreBtn: "⬇ Загрузить ещё из базы кино",
      loadingMoreBtn: "Загрузка из глобальной базы...",
      loadingMovieTitle: "Загружаем данные из глобальной базы...",
      loadingMovieSub: "Получаем постер, описание, актёров, трейлер и серии",
      trailerFallbackHint: "Для этого тайтла трейлер можно посмотреть прямо на YouTube",
      openYoutubeTrailerBtn: "▶ Смотреть трейлер на YouTube",
      awardsFactPrefix: "🏆 Награды и номинации: ",
      globalDbConnected: "🌐 Мировая база кино",
      searchAutoFixedTypo: "✨ Автоисправление запроса:",
      searchAutoFixedLayout: "⌨ Раскладка клавиатуры:",
      footerInstallApp: "📲 Установить приложение",
      footerAdminPanel: "🎬 Админ-панель",
      menuAdmin: "🎬 Админ-панель",
      achUnlocked: "✓ Открыто",
      trailerOfficial: "Официальный трейлер",
      trailerNum: "Трейлер #{n}",
      trailerLoading: "Ищем официальный трейлер...",
      minutesShort: "{n} мин",
      pwaInstalledToast: "FilmSpace установлен как приложение!",
      pwaHintIos: "На iPhone/iPad: нажмите «Поделиться» → «На экран «Домой»»",
      pwaHintDesktop: "В меню браузера нажмите «Установить FilmSpace» (иконка в адресной строке)",
      popularSearchPills: ["Интерстеллар", "Breaking Bad", "Лего", "Декстер", "Кристофер Нолан"],
      accentCyan: "Космос Cyan",
      accentGold: "Арракис Gold",
      accentRose: "Киберпанк Neon",
      accentEmerald: "Матрица Emerald",
      authMonths: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
      authTermsNotice: "Условия использования FilmSpace: уважайте других зрителей в комментариях и наслаждайтесь кино!",
      authErrFillLogin: "Заполните электронную почту и пароль.",
      authErrFillAll: "Пожалуйста, заполните все обязательные поля.",
      authErrEmail: "Введите корректную электронную почту.",
      authErrPassLen: "Пароль должен содержать минимум 6 символов.",
      authErrPassMatch: "Пароли не совпадают.",
      authErrTerms: "Необходимо согласиться с Условиями использования.",
      authErrPhoto: "Не удалось загрузить фото.",
      authWelcomeRedirect: "Добро пожаловать, {name}! Перенаправление в каталог...",
      authCreatedConfirm: "Аккаунт «{name}» создан! Проверьте вашу почту для подтверждения, а затем войдите.",
      authCreatedRedirect: "Аккаунт «{name}» создан! Переходим на FilmSpace...",
      authShowPass: "Показать пароль",
      authHidePass: "Скрыть пароль",
      errCloudOffline: "Облачный сервер недоступен. Проверьте подключение к интернету.",
      errEmptyName: "Имя не может быть пустым.",
      errLoginRequired: "Войдите в аккаунт, чтобы выполнить это действие.",
      errPickImage: "Выберите файл изображения (PNG, JPG, WebP).",
      errReadFile: "Не удалось прочитать файл.",
      errCorruptImage: "Повреждённое изображение.",
      adminTitle: "🎬 Админ-панель каталога",
      adminSubtitle: "Добавляйте фильмы и сериалы в облачную базу Supabase — они мгновенно появятся у всех пользователей",
      adminBreadcrumb: "Админ-панель",
      adminTabManual: "✍ Добавить вручную",
      adminTabTmdb: "🌐 Импорт из TMDB",
      adminAuthTitle: "Требуется авторизация",
      adminAuthText: "Войдите в аккаунт FilmSpace, чтобы добавлять фильмы в облачный каталог.",
      adminFieldTitle: "Название *",
      adminFieldOrigTitle: "Оригинальное название",
      adminFieldType: "Тип",
      adminTypeMovie: "Фильм",
      adminTypeSeries: "Сериал",
      adminFieldYear: "Год выхода",
      adminFieldQuality: "Качество",
      adminFieldRating: "Рейтинг (1–10)",
      adminFieldDuration: "Длительность",
      adminFieldCountry: "Страна",
      adminFieldGenres: "Жанры (через запятую)",
      adminFieldDirector: "Режиссёр",
      adminFieldPoster: "URL постера *",
      adminFieldTrailer: "YouTube трейлер / ссылка на видео",
      adminFieldCast: "Актёрский состав (через запятую)",
      adminFieldDesc: "Описание",
      adminSubmitBtn: "✦ Опубликовать в облачный каталог",
      adminSaving: "Сохраняем...",
      adminTmdbHint: "Вставьте ваш бесплатный TMDB API Key (v3) — он сохранится только в вашем браузере — и добавляйте любой фильм или сериал мира в 1 клик.",
      adminTmdbSearchBtn: "🔍 Найти",
      adminTmdbSearching: "Ищем в TMDB...",
      adminTmdbEmpty: "Ничего не найдено в TMDB.",
      adminTmdbImportBtn: "+ Импортировать",
      adminTmdbImported: "«{t}» импортировано в FilmSpace!",
      adminAddedToast: "«{t}» добавлено в облачный каталог!",
      adminListTitle: "Добавленные в облако тайтлы ({n})",
      adminListEmpty: "Пока нет кастомных фильмов. Добавьте первый выше или импортируйте из TMDB!",
      adminDeleteBtn: "Удалить",
      adminDeletedToast: "Фильм удалён из каталога"
    },

    en: {
      pageTitle: "FilmSpace — Cosmic Online Cinema",
      authPageTitle: "FilmSpace — Sign In",
      navCatalog: "Catalog",
      navSeries: "Series",
      navTop: "Top",
      navNew: "New",
      navWatchlist: "Saved",
      navHistory: "History",
      searchPlaceholder: " Search  . . . ",
      authBtn: "Sign In",
      guestName: "Cinephile",
      guestProfileName: "FilmSpace Guest",
      greetingPhrases: [
        "What are we watching tonight",
        "Ready for movie night",
        "The universe of cinema awaits",
        "Pick your next great story"
      ],
      salutationMorning: "Good morning",
      salutationDay: "Good afternoon",
      salutationEvening: "Good evening",
      salutationNight: "Good night",
      greetingSub: "Your curated FilmSpace cosmos is ready to explore",
      heroKicker: "★ FilmSpace Editors' Pick",
      heroKickerSeries: "★ FilmSpace Editors' Pick · Series",
      watchNow: "▶ Watch Now",
      details: "Details",
      inWatchlist: "✓ Saved",
      addWatchlist: "+ Watchlist",
      collectionsTitle: "Curated Collections",
      titlesCount: "{n} titles",
      rouletteBtn: "🎲 Random Pick",
      clearHistory: "Clear History",
      allQualities: "All Qualities",
      yearsLabel: "Years:",
      yearsAll: "All Years",
      years2020s: "2020–2026",
      years2010s: "2010–2019",
      yearsClassic: "Classics < 2010",
      ratingLabel: "Rating:",
      ratingAny: "Any",
      ratingFrom: "{v}+",
      sortLabel: "Sort:",
      sortPopular: "Most Popular",
      sortRating: "Top Rated",
      sortNewest: "Newest",
      sortTitle: "Title (A–Z)",
      foundCount: "Found: {n}",
      tabCatalogTitle: "Movies & Series Catalog",
      tabCatalogSub: "Stream your favorite cinema in crisp quality",
      tabSeriesTitle: "TV Series",
      tabSeriesSub: "Iconic series with season & episode selector",
      tabTopTitle: "Top Rated",
      tabTopSub: "Highest-rated films and series",
      tabNewTitle: "New Releases",
      tabNewSub: "Latest hits and modern blockbusters",
      tabWatchlistTitle: "My Watchlist",
      tabWatchlistSub: "Titles you saved to watch later",
      tabHistoryTitle: "Watch History",
      tabHistorySub: "Recently visited movie & series pages",
      searchResultsTitle: "Search results: “{q}”",
      filmographyTitle: "Filmography: {name}",
      chipCollection: "📚 Collection: {v}",
      chipPerson: "🎭 Person: {v}",
      chipYear: "📅 Years: {v}",
      chipRating: "★ Rating {v}+",
      emptyWatchlistTitle: "Your watchlist is empty",
      emptyWatchlistText: "Click ☆ on any poster to save it for later.",
      emptyHistoryTitle: "Watch history is empty",
      emptyHistoryText: "Open any movie or series in the catalog and it will appear here.",
      emptyDefaultTitle: "Nothing found",
      emptyDefaultText: "Try adjusting your search or resetting filters.",
      showAllCatalog: "Show full catalog",
      seriesBadge: "SERIES",
      watchedBadge: "✓ Watched",
      trailerBtn: "▶ Trailer",
      backToCatalog: "← Back to Catalog",
      votesCount: "{n} ratings",
      yourRating: "Your rating: {v} / 10",
      rateHint: "Click a star to rate",
      setRatingHint: "Rate: {v} / 10",
      watchOnline: "▶ Watch Online",
      watchEpisodeBtn: "▶ Watch S{s}E{e}",
      markWatched: "○ Mark as Watched",
      shareBtn: "↗ Share",
      aboutFilm: "About “{t}”",
      aboutSeries: "About the series “{t}”",
      specQuality: "Quality",
      specYear: "Release Year",
      specCountry: "Country",
      specDuration: "Runtime",
      specDirector: "Director",
      specBudget: "Budget",
      specCast: "Cast (click to filter)",
      seasonLabel: "Season {n}",
      episodeLabel: "Episode {n}",
      currentlySelected: "Selected: Season {s}, Episode {e}",
      watchedEpisodesCount: " · Watched episodes: {n}",
      cinemaOn: "🌙 Cinema Mode",
      cinemaOff: "☀ Lights On",
      similarMovies: "Similar Titles",
      commentsTitle: "Comments",
      yourName: "Your name",
      yourEmail: "Your e-mail",
      commentPlaceholder: "Share your thoughts...",
      addCommentBtn: "Post Comment",
      commentsEmpty: "No comments yet. Be the first to share your thoughts!",
      deleteBtn: "Delete",
      searchEmpty: "No matches found for “{q}”",
      seriesTag: "Series",
      footerTagline: "Cosmic cinema collection in high definition",
      footerCopy: "© 2026 FilmSpace. All rights reserved.",
      menuProfile: "👤 Profile & Stats",
      menuChangeAvatar: "🖼 Change Avatar",
      menuAddAvatar: "🖼 Add Avatar",
      menuRemoveAvatar: "Remove Avatar",
      menuWatchlist: "My Watchlist",
      menuHistory: "Watch History",
      menuLogout: "Log Out",
      profileTitle: "My Profile",
      favGenre: "Favorite Genre: {g}",
      favGenreEmpty: "Still learning",
      guestProfileHint: "Sign in or register to customize your name and avatar",
      saveName: "Save Name",
      changePhoto: "Change Photo",
      loginRegisterBtn: "Sign In / Register",
      statWatched: "Titles Watched",
      statHours: "Hours Watched",
      hoursShort: "{n} hrs",
      statWatchlist: "Saved to Watchlist",
      statRatings: "Titles Rated",
      profileTabWatched: "✓ Watched ({n})",
      profileTabRatings: "★ My Ratings ({n})",
      profileTabComments: "💬 My Comments ({n})",
      profileWatchedEmpty: "No watched titles yet",
      profileWatchedEmptySub: "Click “Mark as Watched” on any movie or series page.",
      profileRatingsEmpty: "No ratings yet",
      profileRatingsEmptySub: "Open any title and click the rating stars.",
      profileCommentsEmpty: "No comments yet",
      profileCommentsEmptySub: "Share your thoughts on any movie or series page.",
      yourScoreBadge: "Your score: ★ {v} / 10",
      trailerModalSuffix: "— Trailer",
      closeBtn: "Close",
      goToMovieBtn: "Open Full Page →",
      rouletteTitle: "🎲 FilmSpace Movie Roulette",
      rouletteSpinning: "Picking a cosmic match...",
      rouletteSpinningGenre: "Spinning within “{g}”...",
      rouletteSpinningAll: "Spinning FilmSpace catalog...",
      rouletteDone: "Ready! Here is tonight's pick:",
      rouletteSpinAgain: "🎲 Spin Again",
      rouletteOpenMovie: "▶ Open Title",
      toastAddedWatchlist: "“{t}” added to watchlist",
      toastRemovedWatchlist: "“{t}” removed from watchlist",
      toastMarkedWatched: "“{t}” marked as watched ✓",
      toastUnmarkedWatched: "Watched mark removed",
      toastCopied: "Link copied to clipboard",
      toastCopiedFallback: "Link is ready in your address bar",
      toastRated: "You rated “{t}” {v}/10",
      toastQualityChanged: "Player quality set to {q}",
      toastFillComment: "Please fill in all comment fields",
      toastInvalidEmail: "Please enter a valid e-mail",
      toastCommentAdded: "Comment posted!",
      toastCommentDeleted: "Comment deleted",
      toastHistoryCleared: "Watch history cleared",
      toastAvatarUpdated: "Avatar updated!",
      toastAvatarRemoved: "Avatar removed",
      toastNameUpdated: "Profile name updated!",
      toastLoggedOut: "Signed out",
      toastPersonFilter: "Filmography: {name}",
      toastLangSwitched: "Language switched: English",
      // Auth page
      authBackHome: "← Back to FilmSpace",
      authTabLogin: "Sign In",
      authTabRegister: "Register",
      authWelcomeBack: "Welcome Back!",
      authLoginSub: "Sign in to access your watchlist, ratings, and comments.",
      authEmail: "Email Address",
      authPassword: "Password",
      authNoAccount: "Don't have an account?",
      authRegisterLink: "Register",
      authCreateAccount: "Create Account",
      authRegisterSub: "Join FilmSpace and save your favorite movies.",
      authPhotoBtn: "+ Photo",
      authAvatarTitle: "Profile Avatar",
      authAvatarSub: "Optional · JPG, PNG or WebP",
      authUsername: "Username",
      authPasswordMin: "Password (min. 6 chars)",
      authConfirmPass: "Confirm Password",
      authBirthDate: "Date of Birth",
      authDay: "Day",
      authMonth: "Month",
      authYear: "Year",
      authTermsPrefix: "I agree to the",
      authTermsLink: "Terms of Use",
      authHaveAccount: "Already have an account?",
      authLoginLink: "Sign In",
      continueWatchingTitle: "Continue Watching",
      continueEpisodeMeta: "Season {s} · Ep {e} ({p}%)",
      continueMovieMeta: "Recently viewed",
      spoilerCheckbox: "⚠ Contains spoilers",
      spoilerWarning: "⚠ Spoiler — click to reveal",
      commentSortNewest: "Newest first",
      commentSortPopular: "Most liked",
      triviaTitle: "✨ Behind-the-Scenes Trivia",
      zoomPosterHint: "🔍 Zoom",
      recentSearchesTitle: "Recent Searches",
      popularSearchesTitle: "Trending Searches",
      clearBtn: "Clear",
      achievementsTitle: "🏆 Cinema Achievements",
      atmosphereTitle: "🎨 FilmSpace Atmosphere",
      accentLabel: "Neon Accent",
      starsToggleLabel: "✨ Animated background stars & meteors",
      achFirstWatchTitle: "First Step",
      achFirstWatchDesc: "Mark your first title as watched",
      achSciFiTitle: "Space Voyager",
      achSciFiDesc: "Watch 3 Sci-Fi titles",
      achCriticTitle: "Film Critic",
      achCriticDesc: "Rate 5 movies or series",
      achBingeTitle: "Binge Watcher",
      achBingeDesc: "Watch 5 series episodes",
      achVoiceTitle: "Viewer's Voice",
      achVoiceDesc: "Post your first comment",
      achCollectorTitle: "Curator",
      achCollectorDesc: "Save 5 titles to watchlist",
      globalSearchHeading: "🌐 Global Cinema Database (IMDb)",
      globalSearching: "Searching the global cinema database...",
      loadMoreBtn: "⬇ Load more from global catalog",
      loadingMoreBtn: "Loading from global database...",
      loadingMovieTitle: "Loading from global database...",
      loadingMovieSub: "Fetching poster, overview, cast, trailer & episodes",
      trailerFallbackHint: "You can watch the official trailer for this title directly on YouTube",
      openYoutubeTrailerBtn: "▶ Watch Trailer on YouTube",
      awardsFactPrefix: "🏆 Awards & Nominations: ",
      globalDbConnected: "🌐 Global Cinema DB",
      searchAutoFixedTypo: "✨ Auto-corrected query:",
      searchAutoFixedLayout: "⌨ Keyboard layout fixed:",
      footerInstallApp: "📲 Install App",
      footerAdminPanel: "🎬 Admin Panel",
      menuAdmin: "🎬 Admin Panel",
      achUnlocked: "✓ Unlocked",
      trailerOfficial: "Official Trailer",
      trailerNum: "Trailer #{n}",
      trailerLoading: "Finding official trailer...",
      minutesShort: "{n}m",
      pwaInstalledToast: "FilmSpace installed as an app!",
      pwaHintIos: "On iPhone/iPad: tap Share → Add to Home Screen",
      pwaHintDesktop: "Click “Install FilmSpace” in your browser address bar",
      popularSearchPills: ["Interstellar", "Breaking Bad", "Lego", "Dexter", "Christopher Nolan"],
      accentCyan: "Cosmos Cyan",
      accentGold: "Arrakis Gold",
      accentRose: "Cyberpunk Neon",
      accentEmerald: "Matrix Emerald",
      authMonths: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      authTermsNotice: "FilmSpace Terms: respect other viewers in comments and enjoy cinema!",
      authErrFillLogin: "Please enter your email and password.",
      authErrFillAll: "Please fill in all required fields.",
      authErrEmail: "Please enter a valid email address.",
      authErrPassLen: "Password must be at least 6 characters.",
      authErrPassMatch: "Passwords do not match.",
      authErrTerms: "Please agree to the Terms of Use.",
      authErrPhoto: "Could not load photo.",
      authWelcomeRedirect: "Welcome back, {name}! Redirecting to catalog...",
      authCreatedConfirm: "Account “{name}” created! Check your email to confirm, then sign in.",
      authCreatedRedirect: "Account “{name}” created! Entering FilmSpace...",
      authShowPass: "Show password",
      authHidePass: "Hide password",
      errCloudOffline: "Cloud server unavailable. Check your internet connection.",
      errEmptyName: "Name cannot be empty.",
      errLoginRequired: "Please sign in to perform this action.",
      errPickImage: "Please choose an image file (PNG, JPG, WebP).",
      errReadFile: "Could not read file.",
      errCorruptImage: "Corrupted image file.",
      adminTitle: "🎬 Catalog Admin Panel",
      adminSubtitle: "Publish movies and series to Supabase cloud — they appear instantly for all users",
      adminBreadcrumb: "Admin Panel",
      adminTabManual: "✍ Add Manually",
      adminTabTmdb: "🌐 Import from TMDB",
      adminAuthTitle: "Sign in required",
      adminAuthText: "Sign in to your FilmSpace account to publish titles to the cloud catalog.",
      adminFieldTitle: "Title *",
      adminFieldOrigTitle: "Original Title",
      adminFieldType: "Type",
      adminTypeMovie: "Movie",
      adminTypeSeries: "Series",
      adminFieldYear: "Release Year",
      adminFieldQuality: "Quality",
      adminFieldRating: "Rating (1–10)",
      adminFieldDuration: "Runtime",
      adminFieldCountry: "Country",
      adminFieldGenres: "Genres (comma-separated)",
      adminFieldDirector: "Director",
      adminFieldPoster: "Poster URL *",
      adminFieldTrailer: "YouTube Trailer / Video URL",
      adminFieldCast: "Cast (comma-separated)",
      adminFieldDesc: "Description",
      adminSubmitBtn: "✦ Publish to Cloud Catalog",
      adminSaving: "Saving...",
      adminTmdbHint: "Paste your free TMDB API Key (v3) — stored only in your browser — and import any movie or series in 1 click.",
      adminTmdbSearchBtn: "🔍 Search",
      adminTmdbSearching: "Searching TMDB...",
      adminTmdbEmpty: "No results found on TMDB.",
      adminTmdbImportBtn: "+ Import",
      adminTmdbImported: "“{t}” imported into FilmSpace!",
      adminAddedToast: "“{t}” published to cloud catalog!",
      adminListTitle: "Cloud-Published Titles ({n})",
      adminListEmpty: "No custom titles yet. Add your first one above or import from TMDB!",
      adminDeleteBtn: "Delete",
      adminDeletedToast: "Title removed from catalog"
    }
  };

  // Curated Collections translations (RU & EN; UK is canonical in movies.js)
  const COLLECTIONS_T = {
    space: {
      ru: { title: "Космическая фантастика", subtitle: "Путешествия по галактикам и миры будущего" },
      en: { title: "Cosmic Sci-Fi", subtitle: "Galactic voyages and futuristic worlds" }
    },
    soul: {
      ru: { title: "Шедевры для души", subtitle: "Культовые истории, остающиеся в сердце" },
      en: { title: "Soulful Masterpieces", subtitle: "Timeless stories that stay in your heart" }
    },
    nolan: {
      ru: { title: "Мир Кристофера Нолана", subtitle: "Интеллектуальные блокбастеры и грандиозные идеи" },
      en: { title: "Christopher Nolan's Worlds", subtitle: "Mind-bending blockbusters and grand ideas" }
    },
    lego: {
      ru: { title: "Вселенная LEGO", subtitle: "Весёлые приключения для всей семьи" },
      en: { title: "The LEGO Universe", subtitle: "Playful adventures for the whole family" }
    },
    "top-series": {
      ru: { title: "Культовые сериалы", subtitle: "Истории, которые смотрят запоем" },
      en: { title: "Iconic TV Series", subtitle: "Binge-worthy stories of all time" }
    }
  };

  // Full RU & EN translations for all 22 movies & series (UK is canonical in movies.js)
  const MOVIES_T = {
    interstellar: {
      ru: {
        title: "Интерстеллар",
        tagline: "Человечество родилось на Земле. Оно не должно здесь умереть.",
        country: "США, Великобритания",
        duration: "2 ч 49 мин",
        director: "Кристофер Нолан",
        description: "Когда засуха и пыльные бури ставят человечество на грань вымирания, бывший пилот NASA Купер возглавляет рискованную экспедицию сквозь червоточину у Сатурна, чтобы найти новый дом среди звёзд для своих детей и всей планеты."
      },
      en: {
        title: "Interstellar",
        tagline: "Mankind was born on Earth. It was never meant to die here.",
        country: "USA, United Kingdom",
        duration: "2h 49m",
        director: "Christopher Nolan",
        description: "When Earth becomes uninhabitable in the future, former NASA pilot Cooper joins a daring expedition through a wormhole near Saturn to find a new home among the stars for humanity."
      }
    },
    "lego-movie": {
      ru: {
        title: "Лего Фильм",
        tagline: "Обычный строитель. Необычное приключение.",
        country: "США, Австралия, Дания",
        duration: "1 ч 41 мин",
        director: "Фил Лорд, Крис Миллер",
        description: "История о простом строителе Эммете, который случайно находит таинственный артефакт и попадает в опасное приключение, чтобы спасти мир LEGO от злого диктатора Лорда Бизнеса вместе с командой героев, включая Бэтмена."
      },
      en: {
        title: "The LEGO Movie",
        tagline: "An ordinary builder. An extraordinary adventure.",
        country: "USA, Australia, Denmark",
        duration: "1h 41m",
        director: "Phil Lord, Christopher Miller",
        description: "An ordinary LEGO construction worker, mistakenly thought to be the extraordinary MasterBuilder, is recruited to join a quest to stop an evil tyrant from gluing the LEGO universe into eternal stasis."
      }
    },
    "dune-2": {
      ru: {
        title: "Дюна: Часть вторая",
        tagline: "Да здравствует война. Да здравствует Арракис.",
        country: "США, Канада",
        duration: "2 ч 46 мин",
        director: "Дени Вильнёв",
        description: "Пол Атрейдес объединяется с Чани и фрименами на пути мести заговорщикам, уничтожившим его семью. Стоя перед выбором между любовью всей жизни и судьбой известной вселенной, он пытается предотвратить страшное будущее."
      },
      en: {
        title: "Dune: Part Two",
        tagline: "Long live the fighters.",
        country: "USA, Canada",
        duration: "2h 46m",
        director: "Denis Villeneuve",
        description: "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family, facing a choice between the love of his life and the fate of the universe."
      }
    },
    "spider-verse": {
      ru: {
        title: "Человек-паук: Паутина вселенных",
        tagline: "Как ты носишь маску — решать тебе.",
        country: "США",
        duration: "2 ч 20 мин",
        director: "Жоаким Дос Сантос, Кемп Пауэрс",
        description: "Майлз Моралес отправляется в головокружительное путешествие по мультивселенной, где встречает элитную команду Людей-пауков и должен заново понять, что значит быть героем."
      },
      en: {
        title: "Spider-Man: Across the Spider-Verse",
        tagline: "It's how you wear the mask that matters.",
        country: "USA",
        duration: "2h 20m",
        director: "Joaquim Dos Santos, Kemp Powers",
        description: "Miles Morales catapults across the Multiverse, where he encounters a team of Spider-People charged with protecting its very existence."
      }
    },
    "lego-batman": {
      ru: {
        title: "Лего Фильм: Бэтмен",
        tagline: "Всегда будь собой. Если только не можешь быть Бэтменом.",
        country: "США, Дания",
        duration: "1 ч 44 мин",
        director: "Крис Маккей",
        description: "В Готэме назревают большие перемены. Чтобы спасти город от захвата Джокера, Бэтмену придётся отказаться от образа одиночки и научиться работать в команде."
      },
      en: {
        title: "The LEGO Batman Movie",
        tagline: "Always be yourself. Unless you can be Batman.",
        country: "USA, Denmark",
        duration: "1h 44m",
        director: "Chris McKay",
        description: "A cooler-than-ever Bruce Wayne must deal with the usual suspects as they plan to rule Gotham City, while discovering that he has accidentally adopted a teenage orphan."
      }
    },
    "lego-movie-2": {
      ru: {
        title: "Лего Фильм 2",
        tagline: "Они пришли с миром... по кусочкам.",
        country: "США, Дания, Австралия",
        duration: "1 ч 47 мин",
        director: "Майк Митчелл",
        description: "Спустя пять лет жители Кирпичграда сталкиваются с новой угрозой: захватчиками LEGO DUPLO из космоса. Эммет и его друзья отправляются в далёкие неизведанные миры."
      },
      en: {
        title: "The LEGO Movie 2",
        tagline: "They come in pieces.",
        country: "USA, Denmark, Australia",
        duration: "1h 47m",
        director: "Mike Mitchell",
        description: "Five years after everything was awesome, the citizens face a huge new threat: LEGO DUPLO invaders from outer space, wrecking everything faster than they can rebuild."
      }
    },
    "lego-ninjago": {
      ru: {
        title: "Лего Фильм: Ниндзяго",
        tagline: "Найди своего внутреннего ниндзя.",
        country: "США, Дания",
        duration: "1 ч 41 мин",
        director: "Чарли Бин, Пол Фишер",
        description: "Битва за город Ниндзяго зовёт юного Ллойда — Зелёного Ниндзя — и его друзей под руководством мудрого Мастера Ву сразиться со злодеем Гармадоном, который оказывается отцом Ллойда."
      },
      en: {
        title: "The LEGO Ninjago Movie",
        tagline: "Find your inner ninja.",
        country: "USA, Denmark",
        duration: "1h 41m",
        director: "Charlie Bean, Paul Fisher",
        description: "Shunned by everyone for being the son of an evil warlord, teenager Lloyd fights alongside his secret ninja friends under Master Wu to defend Ninjago City."
      }
    },
    inception: {
      ru: {
        title: "Начало",
        tagline: "Твой разум — место преступления.",
        country: "США, Великобритания",
        duration: "2 ч 28 мин",
        director: "Кристофер Нолан",
        description: "Доминик Кобб — лучший в искусстве извлечения секретов из глубин подсознания во время сна. Он получает шанс вернуть прежнюю жизнь, если выполнит невозможное: не украсть идею, а внедрить её."
      },
      en: {
        title: "Inception",
        tagline: "Your mind is the scene of the crime.",
        country: "USA, United Kingdom",
        duration: "2h 28m",
        director: "Christopher Nolan",
        description: "A thief who steals corporate secrets through dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O."
      }
    },
    dune: {
      ru: {
        title: "Дюна",
        tagline: "По ту сторону страха ждёт судьба.",
        country: "США, Канада",
        duration: "2 ч 35 мин",
        director: "Дени Вильнёв",
        description: "Наследник знаменитого дома Атрейдесов Пол отправляется с семьёй на одну из самых опасных планет во Вселенной — Арракис, где добывают самый ценный ресурс галактики — пряность."
      },
      en: {
        title: "Dune",
        tagline: "Beyond fear, destiny awaits.",
        country: "USA, Canada",
        duration: "2h 35m",
        director: "Denis Villeneuve",
        description: "Paul Atreides, a brilliant and gifted young man born into a great destiny, must travel to the most dangerous planet in the universe to ensure the future of his family and his people."
      }
    },
    "blade-runner-2049": {
      ru: {
        title: "Бегущий по лезвию 2049",
        tagline: "Более человечные, чем сами люди.",
        country: "США, Великобритания, Канада",
        duration: "2 ч 44 мин",
        director: "Дени Вильнёв",
        description: "Офицер полиции Лос-Анджелеса Кей раскрывает давно похороненную тайну, способную погрузить общество в хаос, и отправляется на поиски Рика Декарда, исчезнувшего тридцать лет назад."
      },
      en: {
        title: "Blade Runner 2049",
        tagline: "More human than human.",
        country: "USA, United Kingdom, Canada",
        duration: "2h 44m",
        director: "Denis Villeneuve",
        description: "Young Blade Runner K's discovery of a long-buried secret leads him to track down former Blade Runner Rick Deckard, who's been missing for thirty years."
      }
    },
    "dark-knight": {
      ru: {
        title: "Тёмный рыцарь",
        tagline: "Почему ты такой серьёзный?",
        country: "США, Великобритания",
        duration: "2 ч 32 мин",
        director: "Кристофер Нолан",
        description: "Бэтмен поднимает ставки в войне с преступностью в Готэме. Но на пути героев встаёт гений хаоса — Джокер, проверяющий на прочность моральные границы города."
      },
      en: {
        title: "The Dark Knight",
        tagline: "Why so serious?",
        country: "USA, United Kingdom",
        duration: "2h 32m",
        director: "Christopher Nolan",
        description: "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice."
      }
    },
    "guardians-3": {
      ru: {
        title: "Стражи Галактики. Часть 3",
        tagline: "Ещё раз, с чувством.",
        country: "США",
        duration: "2 ч 30 мин",
        director: "Джеймс Ганн",
        description: "Питер Квилл вновь собирает свою команду, чтобы защитить Вселенную и спасти жизнь одного из Стражей. Миссия, провал которой может стать концом команды."
      },
      en: {
        title: "Guardians of the Galaxy Vol. 3",
        tagline: "Once more with feeling.",
        country: "USA",
        duration: "2h 30m",
        director: "James Gunn",
        description: "Still reeling from the loss of Gamora, Peter Quill rallies his team around him to defend the universe and protect one of their own on a mission that could mean the end of the Guardians."
      }
    },
    intouchables: {
      ru: {
        title: "1+1",
        tagline: "Иногда нужно впустить в свою жизнь кого-то совершенно другого.",
        country: "Франция",
        duration: "1 ч 52 мин",
        director: "Оливье Накаш, Эрик Толедано",
        description: "Пострадав в результате несчастного случая, богатый аристократ Филипп нанимает в помощники Дрисса — парня из пригорода, только вышедшего из тюрьмы. Несмотря на разные миры, между ними зарождается искренняя дружба."
      },
      en: {
        title: "The Intouchables",
        tagline: "Sometimes you have to reach into someone else's world to find what's missing in your own.",
        country: "France",
        duration: "1h 52m",
        director: "Olivier Nakache, Éric Toledano",
        description: "After he becomes a quadriplegic from a paragliding accident, an aristocrat hires a young man from the projects to be his caregiver, sparking an unforgettable friendship."
      }
    },
    "green-mile": {
      ru: {
        title: "Зелёная миля",
        tagline: "Чудеса случаются даже в самых неожиданных местах.",
        country: "США",
        duration: "3 ч 09 мин",
        director: "Фрэнк Дарабонт",
        description: "Пол Эджкомб — начальник блока смертников в тюрьме «Холодная гора». Однажды туда попадает великан Джон Коффи, обвинённый в страшном преступлении, но обладающий необъяснимым божественным даром исцеления."
      },
      en: {
        title: "The Green Mile",
        tagline: "Miracles do happen.",
        country: "USA",
        duration: "3h 09m",
        director: "Frank Darabont",
        description: "A tale set on death row in a Southern jail, where gentle giant John Coffey possesses the mysterious power to heal people's ailments."
      }
    },
    shawshank: {
      ru: {
        title: "Побег из Шоушенка",
        tagline: "Страх держит тебя в плену. Надежда дарит свободу.",
        country: "США",
        duration: "2 ч 22 мин",
        director: "Фрэнк Дарабонт",
        description: "Успешный банкир Энди Дюфрейн несправедливо осуждён на пожизненное заключение в суровой тюрьме Шоушенк. На протяжении десятилетий он сохраняет достоинство, обретает настоящего друга и шаг за шагом воплощает невероятный план."
      },
      en: {
        title: "The Shawshank Redemption",
        tagline: "Fear can hold you prisoner. Hope can set you free.",
        country: "USA",
        duration: "2h 22m",
        director: "Frank Darabont",
        description: "Over the course of several years, two convicts form a friendship, seeking consolation and eventual redemption through basic compassion."
      }
    },
    "forrest-gump": {
      ru: {
        title: "Форрест Гамп",
        tagline: "Жизнь — как коробка шоколадных конфет.",
        country: "США",
        duration: "2 ч 22 мин",
        director: "Роберт Земекис",
        description: "Добродушный и искренний Форрест Гамп из маленького городка в Алабаме невольно становится участником важнейших событий истории XX века, пронося через всю жизнь верность друзьям и любовь к Дженни."
      },
      en: {
        title: "Forrest Gump",
        tagline: "Life is like a box of chocolates.",
        country: "USA",
        duration: "2h 22m",
        director: "Robert Zemeckis",
        description: "The history of the United States from the 1950s to the '70s unfolds from the perspective of an Alabama man with an extraordinary heart."
      }
    },
    arcane: {
      ru: {
        title: "Аркейн",
        tagline: "У каждой легенды есть своё начало.",
        country: "США, Франция",
        duration: "2 сезона · ~42 мин",
        director: "Паскаль Шаррю, Арно Делор",
        description: "На фоне обострения конфликта между процветающим Пилтовером и подпольным Зауном две сестры — Вай и Паудер — оказываются по разные стороны баррикад в мире магических технологий и амбиций."
      },
      en: {
        title: "Arcane",
        tagline: "Every legend has a beginning.",
        country: "USA, France",
        duration: "2 seasons · ~42m",
        director: "Pascal Charrue, Arnaud Delord",
        description: "Amid the escalating conflict between utopian Piltover and the oppressed underground of Zaun, sisters Vi and Powder find themselves on opposite sides of a war over arcane technologies."
      }
    },
    "stranger-things": {
      ru: {
        title: "Очень странные дела",
        tagline: "Один мир перевернётся с ног на голову.",
        country: "США",
        duration: "4 сезона · ~52 мин",
        director: "Мэтт Даффер, Росс Даффер",
        description: "1980-е, тихий городок Хоукинс. После загадочного исчезновения мальчика его друзья и родные сталкиваются с секретными экспериментами, девочкой с телекинезом и пугающим параллельным измерением — Изнанкой."
      },
      en: {
        title: "Stranger Things",
        tagline: "One summer can change everything.",
        country: "USA",
        duration: "4 seasons · ~52m",
        director: "Matt Duffer, Ross Duffer",
        description: "When a young boy vanishes in 1980s Indiana, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces, and one extraordinary little girl."
      }
    },
    "breaking-bad": {
      ru: {
        title: "Во все тяжкие",
        tagline: "Назови моё имя.",
        country: "США",
        duration: "5 сезонов · ~47 мин",
        director: "Винс Гиллиган",
        description: "Школьный учитель химии Уолтер Уайт узнаёт о неизлечимом диагнозе. Чтобы обеспечить будущее своей семьи, он объединяется с бывшим учеником Джесси Пинкманом и постепенно превращается в самого опасного игрока криминального мира."
      },
      en: {
        title: "Breaking Bad",
        tagline: "Say my name.",
        country: "USA",
        duration: "5 seasons · ~47m",
        director: "Vince Gilligan",
        description: "A high school chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student to secure his family's future."
      }
    },
    mandalorian: {
      ru: {
        title: "Мандалорец",
        tagline: "Таков путь.",
        country: "США",
        duration: "3 сезона · ~40 мин",
        director: "Джон Фавро",
        description: "После падения Галактической Империи одинокий охотник за головами Дин Джарин странствует по далёким окраинам галактики и берёт под защиту загадочное дитя, наделённое Силой."
      },
      en: {
        title: "The Mandalorian",
        tagline: "This is the way.",
        country: "USA",
        duration: "3 seasons · ~40m",
        director: "Jon Favreau",
        description: "The travels of a lone bounty hunter in the outer reaches of the galaxy, far from the authority of the New Republic, who takes a mysterious Force-sensitive child under his protection."
      }
    },
    "better-call-saul": {
      ru: {
        title: "Лучше звоните Солу",
        tagline: "Когда закон бессилен — звоните Солу Гудману.",
        country: "США",
        duration: "6 сезонов · ~48 мин",
        director: "Винс Гиллиган, Питер Гулд",
        description: "За шесть лет до встречи с Уолтером Уайтом мелкий адвокат Джимми Макгилл пытается найти своё место под солнцем в Альбукерке. Шаг за шагом борьба за признание превращает его в хитрого и беспринципного Сола Гудмана."
      },
      en: {
        title: "Better Call Saul",
        tagline: "When legal isn't enough — Better Call Saul.",
        country: "USA",
        duration: "6 seasons · ~48m",
        director: "Vince Gilligan, Peter Gould",
        description: "Six years before meeting Walter White, struggling lawyer Jimmy McGill fights to build a name for himself in Albuquerque, slowly transforming into the flamboyant criminal lawyer Saul Goodman."
      }
    },
    dexter: {
      ru: {
        title: "Декстер",
        tagline: "Днём — эксперт по брызгам крови. Ночью — судья для тех, кто избежал правосудия.",
        country: "США",
        duration: "8 сезонов · ~53 мин",
        director: "Джеймс Манос мл.",
        description: "Декстер Морган — обаятельный и тихий судебный эксперт полиции Майами, знающий о крови всё. Но за идеальной маской скрывается тёмный пассажир: следуя строгому Кодексу Гарри, Декстер ведёт двойную жизнь и охотится только на преступников, ушедших от закона."
      },
      en: {
        title: "Dexter",
        tagline: "Forensic analyst by day. Vigilante judge by night.",
        country: "USA",
        duration: "8 seasons · ~53m",
        director: "James Manos Jr.",
        description: "He's smart, he's lovable, and he's Miami Metro's top blood-spatter analyst — but by night, Dexter Morgan follows Harry's Code to hunt down killers who slipped through the cracks of the justice system."
      }
    }
  };

  function interpolate(str, vars) {
    if (!vars) return str;
    return String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
  }

  function applyDocumentLang() {
    document.documentElement.lang = currentLang;
  }

  applyDocumentLang();

  const listeners = new Set();

  window.addEventListener("languagechange", () => {
    const detected = detectRegionLang();
    if (detected !== currentLang) {
      currentLang = detected;
      applyDocumentLang();
      listeners.forEach((fn) => fn(currentLang));
    }
  });

  window.FilmSpaceI18n = {
    escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    },
    getLang() {
      return currentLang;
    },
    setLang(lang) {
      if (!SUPPORTED.includes(lang) || lang === currentLang) return;
      currentLang = lang;
      applyDocumentLang();
      listeners.forEach((fn) => fn(lang));
    },
    onChange(fn) {
      listeners.add(fn);
    },
    t(key, vars) {
      const dict = UI[currentLang] || UI.uk;
      const val = dict[key] !== undefined ? dict[key] : UI.uk[key] !== undefined ? UI.uk[key] : key;
      if (Array.isArray(val)) return val;
      return interpolate(val, vars);
    },
    translateGenre(ukGenre) {
      const entry = GENRES[ukGenre];
      if (!entry) return ukGenre;
      return entry[currentLang] || entry.uk;
    },
    localizeMovie(movie) {
      if (!movie) return null;
      if (movie.isGlobal && window.FilmSpaceCatalogAPI && window.FilmSpaceCatalogAPI.localizeGlobalMovie) {
        return window.FilmSpaceCatalogAPI.localizeGlobalMovie(movie, currentLang);
      }
      if (currentLang === "uk") return movie;
      const tr = MOVIES_T[movie.id] && MOVIES_T[movie.id][currentLang];
      if (!tr) return movie;
      return {
        ...movie,
        title: tr.title || movie.title,
        tagline: tr.tagline || movie.tagline,
        country: tr.country || movie.country,
        duration: tr.duration || movie.duration,
        director: tr.director || movie.director,
        description: tr.description || movie.description
      };
    },
    getMovieTitleVariants(movieId) {
      const trMap = MOVIES_T[movieId];
      if (!trMap) return [];
      return Object.values(trMap)
        .map((t) => t && t.title)
        .filter(Boolean);
    },
    getSearchHaystack(movie) {
      const chunks = [
        movie.title,
        movie.originalTitle,
        movie.director,
        movie.year,
        ...movie.genres,
        ...movie.cast
      ];
      const trMap = MOVIES_T[movie.id];
      if (trMap) {
        Object.values(trMap).forEach((t) => {
          if (t.title) chunks.push(t.title);
          if (t.director) chunks.push(t.director);
        });
      }
      movie.genres.forEach((g) => {
        if (GENRES[g]) {
          chunks.push(GENRES[g].ru, GENRES[g].en);
        }
      });
      return chunks.join(" ").toLowerCase();
    },
    localizeCollection(col) {
      if (!col || currentLang === "uk") return col;
      const tr = COLLECTIONS_T[col.id] && COLLECTIONS_T[col.id][currentLang];
      if (!tr) return col;
      return {
        ...col,
        title: tr.title || col.title,
        subtitle: tr.subtitle || col.subtitle
      };
    }
  };
})();
