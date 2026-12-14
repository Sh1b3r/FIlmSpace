(function () {
  const CINEMETA_BASE = "https://v3-cinemeta.strem.io";
  const CACHE_STORAGE_KEY = "filmspace_global_cache_v1";
  const TRANSLATION_CACHE_KEY = "filmspace_global_tr_v1";
  const MAX_PERSISTED_ITEMS = 80;
  const MAX_TRANSLATION_ITEMS = 80;
  const MAX_MEMORY_ITEMS = 400;
  const MAX_FEED_CACHE = 80;

  // Map EN / RU / UK genre labels -> canonical Ukrainian keys used by FilmSpace
  const GENRE_ALIAS_TO_UK = {
    action: "Бойовик",
    "action & adventure": "Бойовик",
    "боевик": "Бойовик",
    "бойовик": "Бойовик",
    adventure: "Пригоди",
    "приключения": "Пригоди",
    "пригоди": "Пригоди",
    animation: "Мультфільм",
    "мультфильм": "Мультфільм",
    "мультфільм": "Мультфільм",
    "анімація": "Мультфільм",
    biography: "Біографія",
    "биография": "Біографія",
    "біографія": "Біографія",
    comedy: "Комедія",
    "комедия": "Комедія",
    "комедія": "Комедія",
    crime: "Кримінал",
    "криминал": "Кримінал",
    "кримінал": "Кримінал",
    documentary: "Документальний",
    "документальный": "Документальний",
    "документальний": "Документальний",
    drama: "Драма",
    "драма": "Драма",
    family: "Сімейний",
    "семейный": "Сімейний",
    "сімейний": "Сімейний",
    fantasy: "Фентезі",
    "фэнтези": "Фентезі",
    "фентезі": "Фентезі",
    history: "Історія",
    "история": "Історія",
    "історія": "Історія",
    horror: "Жахи",
    "ужасы": "Жахи",
    "жахи": "Жахи",
    music: "Музика",
    musical: "Музика",
    "музыка": "Музика",
    "музика": "Музика",
    mystery: "Детектив",
    "детектив": "Детектив",
    romance: "Мелодрама",
    "мелодрама": "Мелодрама",
    "sci-fi": "Фантастика",
    "science fiction": "Фантастика",
    "sci-fi & fantasy": "Фантастика",
    "фантастика": "Фантастика",
    sport: "Спорт",
    "спорт": "Спорт",
    thriller: "Трилер",
    "триллер": "Трилер",
    "трилер": "Трилер",
    war: "Військовий",
    "war & politics": "Військовий",
    "военный": "Військовий",
    "військовий": "Військовий",
    western: "Вестерн",
    "вестерн": "Вестерн"
  };

  const UK_TO_CINEMETA_GENRE = {
    "Бойовик": "Action",
    "Пригоди": "Adventure",
    "Мультфільм": "Animation",
    "Біографія": "Biography",
    "Комедія": "Comedy",
    "Кримінал": "Crime",
    "Документальний": "Documentary",
    "Драма": "Drama",
    "Сімейний": "Family",
    "Фентезі": "Fantasy",
    "Історія": "History",
    "Жахи": "Horror",
    "Музика": "Music",
    "Детектив": "Mystery",
    "Мелодрама": "Romance",
    "Фантастика": "Sci-Fi",
    "Спорт": "Sport",
    "Трилер": "Thriller",
    "Військовий": "War",
    "Вестерн": "Western"
  };

  const FALLBACK_POSTER =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0b1228"/>
            <stop offset="100%" stop-color="#162952"/>
          </linearGradient>
        </defs>
        <rect width="400" height="600" fill="url(#g)"/>
        <circle cx="200" cy="265" r="58" fill="none" stroke="#0de4ee" stroke-width="5" opacity="0.7"/>
        <ellipse cx="200" cy="272" rx="95" ry="24" fill="none" stroke="#209cff" stroke-width="5" transform="rotate(-14 200 272)" opacity="0.75"/>
        <text x="200" y="395" fill="#9bc2e8" font-family="Montserrat,Arial,sans-serif" font-size="22" font-weight="700" text-anchor="middle">FILM SPACE</text>
      </svg>`
    );

  const itemCache = new Map();
  const fullMetaLoaded = new Set();
  const inFlightRequests = new Map();
  const feedMemoryCache = new Map();

  function safeParseJson(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function setBoundedMap(map, key, value, maxSize) {
    if (map.has(key)) map.delete(key);
    map.set(key, value);
    if (map.size > maxSize) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
  }

  function getPinnedGlobalIds() {
    const pinned = new Set();
    const Store = window.FilmSpaceStore;
    if (!Store) return pinned;
    try {
      (Store.getWatchlist() || []).forEach((id) => pinned.add(id));
      (Store.getWatched() || []).forEach((id) => pinned.add(id));
      (Store.getHistory() || []).forEach((h) => h && h.id && pinned.add(h.id));
      Object.keys(Store.getUserRatings() || {}).forEach((id) => pinned.add(id));
      Object.keys(Store.getAllSeriesProgress() || {}).forEach((id) => pinned.add(id));
    } catch {
      // ignore
    }
    return pinned;
  }

  // Hydrate persisted summaries from localStorage
  const persisted = safeParseJson(localStorage.getItem(CACHE_STORAGE_KEY), {});
  Object.values(persisted).forEach((m) => {
    if (m && m.id) {
      // Backfill immutable English source fields for older persisted records
      if (m.originalDescription === undefined) m.originalDescription = m.description || "";
      if (m.originalCountry === undefined) m.originalCountry = m.country || "—";
      if (m.originalAwards === undefined) m.originalAwards = m.awards || "";
      itemCache.set(m.id, m);
    }
  });

  const translationCache = safeParseJson(localStorage.getItem(TRANSLATION_CACHE_KEY), {});

  function persistCacheItem(movie) {
    if (!movie || !movie.id) return;
    try {
      const stored = safeParseJson(localStorage.getItem(CACHE_STORAGE_KEY), {});
      const compact = {
        ...movie,
        // Always persist canonical immutable English fields (translations live in TRANSLATION_CACHE_KEY)
        title: movie.originalTitle || movie.title,
        description: movie.originalDescription !== undefined ? movie.originalDescription : movie.description || "",
        country: movie.originalCountry !== undefined ? movie.originalCountry : movie.country || "—",
        awards: movie.originalAwards !== undefined ? movie.originalAwards : movie.awards || ""
      };
      if (Array.isArray(compact.seasons) && compact.seasons.length > 0) {
        compact.seasonsCount = compact.seasons.length;
        compact.seasons = compact.seasons.slice(0, 12).map((s) => ({
          number: s.number,
          episodes: (s.episodes || []).slice(0, 30).map((ep) => ({
            number: ep.number,
            title: ep.title,
            durationMin: ep.durationMin || movie.durationMin || 45,
            url: ep.url
          }))
        }));
      }
      stored[movie.id] = compact;

      const keys = Object.keys(stored);
      if (keys.length > MAX_PERSISTED_ITEMS) {
        const pinned = getPinnedGlobalIds();
        const evictable = keys.filter((k) => k !== movie.id && !pinned.has(k));
        const toDrop = keys.length - MAX_PERSISTED_ITEMS;
        evictable.slice(0, toDrop).forEach((k) => delete stored[k]);
      }
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Ignore storage quota issues
    }
  }

  function persistTranslations() {
    try {
      const keys = Object.keys(translationCache);
      if (keys.length > MAX_TRANSLATION_ITEMS) {
        keys.slice(0, keys.length - MAX_TRANSLATION_ITEMS).forEach((k) => delete translationCache[k]);
      }
      localStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(translationCache));
    } catch {
      // ignore
    }
  }

  function fetchJson(url) {
    if (inFlightRequests.has(url)) return inFlightRequests.get(url);
    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .finally(() => {
        inFlightRequests.delete(url);
      });
    inFlightRequests.set(url, p);
    return p;
  }

  function parseYear(raw) {
    const str = String(raw || "");
    const m = str.match(/(19|20)\d{2}/);
    return m ? Number(m[0]) : 2024;
  }

  function parseRuntimeMinutes(rawRuntime, isSeriesType) {
    const str = String(rawRuntime || "");
    const m = str.match(/(\d+)\s*min/i);
    if (m) return Number(m[1]);
    const h = str.match(/(\d+)\s*h/i);
    const mn = str.match(/(\d+)\s*m/i);
    if (h) return Number(h[1]) * 60 + (mn ? Number(mn[1]) : 0);
    return isSeriesType ? 48 : 112;
  }

  function formatDuration(minutes, isSeriesType, seasonsCount, langOverride) {
    const lang = langOverride || (window.FilmSpaceI18n ? window.FilmSpaceI18n.getLang() : "uk");
    const minsNum = Number(minutes) || (isSeriesType ? 48 : 112);
    if (isSeriesType && seasonsCount > 0) {
      if (lang === "en") return `${seasonsCount} ${seasonsCount === 1 ? "season" : "seasons"} · ~${minsNum}m`;
      if (lang === "ru") return `${seasonsCount} сез. · ~${minsNum} мин`;
      return `${seasonsCount} сез. · ~${minsNum} хв`;
    }
    const hrs = Math.floor(minsNum / 60);
    const mins = minsNum % 60;
    if (hrs > 0) {
      if (lang === "en") return mins ? `${hrs}h ${mins}m` : `${hrs}h`;
      if (lang === "ru") return mins ? `${hrs} ч ${mins} мин` : `${hrs} ч`;
      return mins ? `${hrs} год ${mins} хв` : `${hrs} год`;
    }
    if (lang === "en") return `${minsNum}m`;
    if (lang === "ru") return `${minsNum} мин`;
    return `${minsNum} хв`;
  }

  function mapGenres(rawGenres) {
    const arr = Array.isArray(rawGenres) ? rawGenres : [];
    const mapped = [];
    arr.forEach((g) => {
      const key = String(g || "").trim().toLowerCase();
      const uk = GENRE_ALIAS_TO_UK[key] || null;
      if (uk && !mapped.includes(uk)) mapped.push(uk);
    });
    return mapped.length ? mapped : ["Драма"];
  }

  function upgradePosterUrl(rawPoster, imdbId, large = false) {
    if (imdbId && /^tt\d+$/.test(imdbId)) {
      return `https://images.metahub.space/poster/${large ? "large" : "medium"}/${imdbId}/img`;
    }
    if (rawPoster && rawPoster.includes("/poster/small/")) {
      return rawPoster.replace("/poster/small/", large ? "/poster/large/" : "/poster/medium/");
    }
    return rawPoster || FALLBACK_POSTER;
  }

  function buildSources(raw, title, year) {
    const sources = [];
    const seen = new Set();
    const list = Array.isArray(raw.trailers) ? raw.trailers : [];
    list.forEach((tr, idx) => {
      const yt = tr && tr.source ? String(tr.source).trim() : "";
      if (!yt || seen.has(yt)) return;
      seen.add(yt);
      sources.push({
        labelKey: idx === 0 ? "trailerOfficial" : "trailerNum",
        labelIdx: idx + 1,
        label: idx === 0 ? "Trailer" : `Trailer #${idx + 1}`,
        voice: "YouTube HD",
        url: `https://www.youtube.com/embed/${encodeURIComponent(yt)}`
      });
    });

    const streams = Array.isArray(raw.trailerStreams) ? raw.trailerStreams : [];
    streams.forEach((st) => {
      const yt = st && st.ytId ? String(st.ytId).trim() : "";
      if (!yt || seen.has(yt)) return;
      seen.add(yt);
      sources.push({
        labelKey: "trailerOfficial",
        label: st.title || "Trailer",
        voice: "YouTube HD",
        url: `https://www.youtube.com/embed/${encodeURIComponent(yt)}`
      });
    });

    if (sources.length === 0) {
      sources.push({
        labelKey: "trailerOfficial",
        label: "Trailer",
        voice: "YouTube",
        url: "",
        searchQuery: `${title} ${year} official trailer`
      });
    }
    return sources;
  }

  function buildSeasons(raw, fallbackUrl, durationMin) {
    const videos = Array.isArray(raw.videos) ? raw.videos : [];
    if (!videos.length) return [];

    const bySeason = new Map();
    videos.forEach((v) => {
      const sNum = Number(v.season);
      const eNum = Number(v.episode || v.number);
      if (!Number.isFinite(sNum) || sNum <= 0 || !Number.isFinite(eNum) || eNum <= 0) return;
      if (!bySeason.has(sNum)) bySeason.set(sNum, []);
      bySeason.get(sNum).push({
        number: eNum,
        title: v.name || v.title || `Episode ${eNum}`,
        durationMin,
        overview: v.overview || v.description || "",
        released: v.firstAired || v.released || "",
        rating: v.rating ? String(v.rating) : "",
        thumbnail: v.thumbnail || "",
        url: fallbackUrl
      });
    });

    return Array.from(bySeason.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([num, eps]) => ({
        number: num,
        episodes: eps.sort((a, b) => a.number - b.number)
      }));
  }

  function normalizeMeta(raw, fallbackType = "movie", isFullMeta = false) {
    if (!raw || (!raw.id && !raw.imdb_id)) return null;
    const id = String(raw.imdb_id || raw.id);
    if (!/^tt\d+$/.test(id)) return null;

    const existing = itemCache.get(id);
    const type = raw.type === "series" || fallbackType === "series" ? "series" : "movie";
    const isSeriesType = type === "series";
    const originalTitle = String(raw.name || (existing && existing.originalTitle) || "Untitled").trim();
    const year = parseYear(raw.releaseInfo || raw.year || (existing && existing.year));
    const ratingNum = parseFloat(raw.imdbRating);
    const rating =
      Number.isFinite(ratingNum) && ratingNum > 0
        ? Math.min(10, Math.max(1, ratingNum))
        : existing
        ? existing.rating
        : 7.2;
    const popRaw = Number(raw.popularity) || (raw.popularities && Number(raw.popularities.moviedb)) || 0;
    const votes = Math.max(120, Math.round(popRaw * 40) || Math.round(rating * 350));
    const durationMin = parseRuntimeMinutes(raw.runtime, isSeriesType);
    const genres = mapGenres(raw.genres || raw.genre);
    const sources =
      isFullMeta || (raw.trailers && raw.trailers.length)
        ? buildSources(raw, originalTitle, year)
        : existing && existing.sources && existing.sources.length
        ? existing.sources
        : buildSources(raw, originalTitle, year);

    const firstTrailerUrl = sources[0] ? sources[0].url : "";
    const seasons =
      isFullMeta && isSeriesType
        ? buildSeasons(raw, firstTrailerUrl, durationMin)
        : existing && Array.isArray(existing.seasons)
        ? existing.seasons
        : [];

    const seasonsCount = seasons.length || (existing && existing.seasonsCount) || 0;
    const directorList = Array.isArray(raw.director)
      ? raw.director.filter(Boolean)
      : raw.director
      ? [String(raw.director)]
      : Array.isArray(raw.writer)
      ? raw.writer.slice(0, 2).filter(Boolean)
      : [];
    const castList = Array.isArray(raw.cast) ? raw.cast.filter(Boolean).slice(0, 12) : (existing && existing.cast) || [];

    const originalDescription = raw.description || (existing && existing.originalDescription) || "";
    const originalCountry = raw.country || (existing && existing.originalCountry) || "—";
    const originalAwards = raw.awards || (existing && existing.originalAwards) || "";

    const movie = {
      id,
      imdbId: id,
      isGlobal: true,
      hasFullMeta: Boolean(isFullMeta || (existing && existing.hasFullMeta)),
      type,
      title: originalTitle,
      originalTitle,
      originalDescription,
      originalCountry,
      originalAwards,
      year,
      releaseInfo: String(raw.releaseInfo || year),
      rating,
      votes,
      quality: year >= 2018 ? "4K UHD" : "Full HD",
      ageRating: genres.includes("Жахи") ? "18+" : genres.includes("Сімейний") || genres.includes("Мультфільм") ? "6+" : "16+",
      duration: formatDuration(durationMin, isSeriesType, seasonsCount),
      durationMin,
      country: originalCountry,
      director: directorList.length ? directorList.join(", ") : (existing && existing.director) || "—",
      budget: originalAwards ? "🏆 IMDb" : (existing && existing.budget) || "IMDb Global",
      awards: originalAwards,
      tagline: "",
      genres,
      cast: castList,
      poster: upgradePosterUrl(raw.poster, id, false),
      posterHd: upgradePosterUrl(raw.poster, id, true),
      backdrop: raw.background || `https://images.metahub.space/background/medium/${id}/img`,
      description: originalDescription,
      isNew: year >= 2024,
      featured: false,
      sources,
      seasons,
      seasonsCount,
      similar: (existing && existing.similar) || []
    };

    setBoundedMap(itemCache, id, movie, MAX_MEMORY_ITEMS);
    if (isFullMeta) {
      fullMetaLoaded.add(id);
      persistCacheItem(movie);
    }
    return movie;
  }

  // Non-destructive localization view (never mutates itemCache!)
  function localizeGlobalMovie(movie, lang) {
    if (!movie || !movie.isGlobal) return movie;
    const I18n = window.FilmSpaceI18n;
    const activeLang = lang || (I18n ? I18n.getLang() : "uk");
    const tr = activeLang !== "en" ? translationCache[`${movie.id}:${activeLang}`] : null;
    const duration = formatDuration(
      movie.durationMin,
      movie.type === "series",
      (movie.seasons && movie.seasons.length) || movie.seasonsCount || 0,
      activeLang
    );

    const localizedSources = (movie.sources || []).map((s) => {
      if (!I18n || !s.labelKey) return s;
      return { ...s, label: I18n.t(s.labelKey, { n: s.labelIdx || 1 }) };
    });

    const localizedSeasons = (movie.seasons || []).map((season) => ({
      ...season,
      episodes: (season.episodes || []).map((ep) => ({
        ...ep,
        duration: I18n
          ? I18n.t("minutesShort", { n: ep.durationMin || movie.durationMin || 45 })
          : `${ep.durationMin || movie.durationMin || 45}m`
      }))
    }));

    return {
      ...movie,
      title: (tr && tr.title) || movie.originalTitle || movie.title,
      description: (tr && tr.description) || movie.originalDescription || movie.description || "",
      country: (tr && tr.country) || movie.originalCountry || movie.country || "—",
      awards: (tr && tr.awards) || movie.originalAwards || movie.awards || "",
      duration,
      sources: localizedSources,
      seasons: localizedSeasons
    };
  }

  async function translateMovie(movie, lang) {
    if (!movie || !movie.isGlobal || !lang || lang === "en") return movie;
    const cacheKey = `${movie.id}:${lang}`;
    if (translationCache[cacheKey]) return movie;

    const tl = lang === "ru" ? "ru" : "uk";
    // Always translate from immutable English source fields!
    const parts = [
      movie.originalTitle || movie.title || "",
      movie.originalDescription || "",
      movie.originalCountry && movie.originalCountry !== "—" ? movie.originalCountry : "",
      movie.originalAwards || ""
    ];
    if (!parts.some((p) => p.trim().length > 0)) return movie;

    const sep = "\n§§§\n";
    const joined = parts.join(sep);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${tl}&dt=t&q=${encodeURIComponent(joined)}`;
      const data = await fetchJson(url);
      if (!Array.isArray(data) || !Array.isArray(data[0])) return movie;
      const fullTranslated = data[0].map((seg) => (seg && seg[0] ? seg[0] : "")).join("");
      const split = fullTranslated.split(/\s*§§§\s*/);
      translationCache[cacheKey] = {
        title: (split[0] || "").trim() || movie.originalTitle,
        description: (split[1] || "").trim() || movie.originalDescription,
        country: (split[2] || "").trim() || movie.originalCountry,
        awards: (split[3] || "").trim() || movie.originalAwards
      };
      persistTranslations();
    } catch {
      // Keep original English gracefully
    }
    return movie;
  }

  function getCatalogUrl(type, catalogId, { genre, search, skip } = {}) {
    const parts = [];
    if (search) {
      parts.push(`search=${encodeURIComponent(search)}`);
    } else if (genre) {
      parts.push(`genre=${encodeURIComponent(genre)}`);
    }
    if (skip && skip > 0) {
      parts.push(`skip=${skip}`);
    }
    const extra = parts.length ? `/${parts.join("&")}` : "";
    return `${CINEMETA_BASE}/catalog/${type}/${catalogId}${extra}.json`;
  }

  async function fetchFeed({ tab = "catalog", genreUk = "Усі", yearRange = "all", skip = 0 } = {}) {
    const cacheKey = `${tab}|${genreUk}|${yearRange}|${skip}`;
    if (feedMemoryCache.has(cacheKey)) {
      return feedMemoryCache.get(cacheKey);
    }

    const cinemetaGenre = genreUk && genreUk !== "Усі" ? UK_TO_CINEMETA_GENRE[genreUk] || null : null;
    const requests = [];

    if (tab === "series") {
      if (yearRange === "2020s" && !cinemetaGenre) {
        requests.push({ type: "series", url: getCatalogUrl("series", "year", { genre: "2025", skip }) });
        requests.push({ type: "series", url: getCatalogUrl("series", "year", { genre: "2024", skip }) });
      } else {
        requests.push({ type: "series", url: getCatalogUrl("series", "top", { genre: cinemetaGenre, skip }) });
      }
    } else if (tab === "top") {
      requests.push({ type: "movie", url: getCatalogUrl("movie", "imdbRating", { genre: cinemetaGenre, skip }) });
      requests.push({ type: "series", url: getCatalogUrl("series", "imdbRating", { genre: cinemetaGenre, skip }) });
    } else if (tab === "new") {
      if (cinemetaGenre) {
        requests.push({ type: "movie", url: getCatalogUrl("movie", "top", { genre: cinemetaGenre, skip }) });
        requests.push({ type: "series", url: getCatalogUrl("series", "top", { genre: cinemetaGenre, skip }) });
      } else {
        requests.push({ type: "movie", url: getCatalogUrl("movie", "year", { genre: "2026", skip }) });
        requests.push({ type: "movie", url: getCatalogUrl("movie", "year", { genre: "2025", skip }) });
        requests.push({ type: "series", url: getCatalogUrl("series", "year", { genre: "2026", skip }) });
      }
    } else {
      requests.push({ type: "movie", url: getCatalogUrl("movie", "top", { genre: cinemetaGenre, skip }) });
      requests.push({ type: "series", url: getCatalogUrl("series", "top", { genre: cinemetaGenre, skip }) });
    }

    const settled = await Promise.allSettled(
      requests.map((r) => fetchJson(r.url).then((d) => ({ type: r.type, metas: d.metas || [] })))
    );

    const lists = settled
      .filter((s) => s.status === "fulfilled")
      .map((s) => s.value.metas.map((m) => normalizeMeta(m, s.value.type, false)).filter(Boolean));

    const merged = [];
    const seen = new Set();
    const maxLen = Math.max(0, ...lists.map((l) => l.length));
    for (let i = 0; i < maxLen; i++) {
      for (const list of lists) {
        const item = list[i];
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }

    const result = {
      items: merged,
      hasMore: lists.some((l) => l.length >= 20)
    };
    setBoundedMap(feedMemoryCache, cacheKey, result, MAX_FEED_CACHE);
    return result;
  }

  async function searchGlobal(query) {
    const q = String(query || "").trim();
    if (q.length < 2) return [];

    const cacheKey = `search:${q.toLowerCase()}`;
    if (feedMemoryCache.has(cacheKey)) {
      return feedMemoryCache.get(cacheKey);
    }

    const [movRes, serRes] = await Promise.allSettled([
      fetchJson(getCatalogUrl("movie", "top", { search: q })),
      fetchJson(getCatalogUrl("series", "top", { search: q }))
    ]);

    const movies =
      movRes.status === "fulfilled"
        ? (movRes.value.metas || []).map((m) => normalizeMeta(m, "movie", false)).filter(Boolean)
        : [];
    const series =
      serRes.status === "fulfilled"
        ? (serRes.value.metas || []).map((m) => normalizeMeta(m, "series", false)).filter(Boolean)
        : [];

    const merged = [];
    const seen = new Set();
    const maxLen = Math.max(movies.length, series.length);
    for (let i = 0; i < maxLen; i++) {
      if (movies[i] && !seen.has(movies[i].id)) {
        seen.add(movies[i].id);
        merged.push(movies[i]);
      }
      if (series[i] && !seen.has(series[i].id)) {
        seen.add(series[i].id);
        merged.push(series[i]);
      }
    }

    setBoundedMap(feedMemoryCache, cacheKey, merged, MAX_FEED_CACHE);
    return merged;
  }

  async function fetchFullMeta(imdbId, preferredType) {
    if (!imdbId || !/^tt\d+$/.test(imdbId)) return null;
    const cached = itemCache.get(imdbId);
    if (fullMetaLoaded.has(imdbId) && cached) {
      return cached;
    }

    const firstType = preferredType || (cached && cached.type) || "movie";
    const secondType = firstType === "series" ? "movie" : "series";

    for (const tryType of [firstType, secondType]) {
      try {
        const data = await fetchJson(`${CINEMETA_BASE}/meta/${tryType}/${encodeURIComponent(imdbId)}.json`);
        if (data && data.meta && data.meta.id) {
          return normalizeMeta(data.meta, tryType, true);
        }
      } catch {
        // try next type
      }
    }
    return cached || null;
  }

  function createGlobalItem(raw, fallbackType = "movie") {
    return normalizeMeta(raw, fallbackType, false);
  }

  function getCachedById(id) {
    return itemCache.get(id) || null;
  }

  function rememberItem(movie) {
    if (!movie || !movie.id || !movie.isGlobal) return;
    setBoundedMap(itemCache, movie.id, movie, MAX_MEMORY_ITEMS);
    persistCacheItem(movie);
  }

  window.FilmSpaceCatalogAPI = {
    FALLBACK_POSTER,
    UK_TO_CINEMETA_GENRE,
    mapGenres,
    formatDuration,
    createGlobalItem,
    localizeGlobalMovie,
    fetchFeed,
    searchGlobal,
    fetchFullMeta,
    translateMovie,
    getCachedById,
    rememberItem,
    isGlobalId(id) {
      return /^tt\d+$/.test(String(id || ""));
    },
    getAllCached() {
      return Array.from(itemCache.values());
    }
  };
})();
