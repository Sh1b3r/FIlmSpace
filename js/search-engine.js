(function () {
  // Bidirectional QWERTY <-> ЙЦУКЕН (RU + UK) keyboard layout maps
  const EN_TO_RU = {
    q: "й", w: "ц", e: "у", r: "к", t: "е", y: "н", u: "г", i: "ш", o: "щ", p: "з", "[": "х", "]": "ъ",
    a: "ф", s: "ы", d: "в", f: "а", g: "п", h: "р", j: "о", k: "л", l: "д", ";": "ж", "'": "э",
    z: "я", x: "ч", c: "с", v: "м", b: "и", n: "т", m: "ь", ",": "б", ".": "ю", "`": "ё"
  };

  const CYR_TO_EN = {
    й: "q", ц: "w", у: "e", к: "r", е: "t", н: "y", г: "u", ш: "i", щ: "o", з: "p", х: "[", ъ: "]", ї: "]",
    ф: "a", ы: "s", і: "s", в: "d", а: "f", п: "g", р: "h", о: "j", л: "k", д: "l", ж: ";", э: "'", є: "'",
    я: "z", ч: "x", с: "c", м: "v", и: "b", т: "n", ь: "m", б: ",", ю: ".", ё: "`", ґ: "u"
  };

  const CYR_TRANSLIT = {
    а: "a", б: "b", в: "v", г: "g", ґ: "g", д: "d", е: "e", є: "e", ё: "e", ж: "zh", з: "z",
    и: "i", і: "i", ї: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
    с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i",
    ь: "", э: "e", ю: "yu", я: "ya"
  };

  const spellCache = new Map();
  const smartSearchCache = new Map();

  function hasCyrillic(str) {
    return /[а-яёіїєґ]/i.test(str);
  }

  function hasLatin(str) {
    return /[a-z]/i.test(str);
  }

  function flipKeyboardLayout(str) {
    const lower = String(str || "").toLowerCase();
    if (!lower.trim()) return "";
    const cyr = hasCyrillic(lower);
    const lat = hasLatin(lower);
    if (lat && !cyr) {
      return lower
        .split("")
        .map((ch) => EN_TO_RU[ch] || ch)
        .join("");
    }
    if (cyr && !lat) {
      return lower
        .split("")
        .map((ch) => CYR_TO_EN[ch] || ch)
        .join("");
    }
    return "";
  }

  function looksLikeWrongLayout(raw, flipped) {
    if (!flipped || flipped === raw.toLowerCase()) return false;
    const cleanRaw = raw.toLowerCase().replace(/[^a-zа-яёіїєґ]/gi, "");
    const cleanFlip = flipped.toLowerCase().replace(/[^a-zа-яёіїєґ]/gi, "");
    if (cleanRaw.length < 3 || cleanFlip.length < 3) return false;

    const vowelRatio = (s, isCyr) => {
      const rx = isCyr ? /[аеёиоуыэюяіїє]/g : /[aeiouy]/g;
      const matches = s.match(rx);
      return (matches ? matches.length : 0) / Math.max(1, s.length);
    };

    const rawIsCyr = hasCyrillic(cleanRaw);
    const rRaw = vowelRatio(cleanRaw, rawIsCyr);
    const rFlip = vowelRatio(cleanFlip, !rawIsCyr);

    // Classic wrong-layout signal: raw string has almost no vowels or heavy punctuation like ';,.[]' while flipped has healthy vowels
    const hasWeirdPunct = /[;,'\[\]\.]/.test(raw) && !/[;,'\[\]\.]/.test(flipped);
    return hasWeirdPunct || (rRaw < 0.22 && rFlip >= 0.25) || (rFlip - rRaw > 0.22);
  }

  function translitCyrToLat(str) {
    return String(str || "")
      .toLowerCase()
      .split("")
      .map((ch) => (CYR_TRANSLIT[ch] !== undefined ? CYR_TRANSLIT[ch] : ch))
      .join("");
  }

  function normalizePhonetic(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[ёэє]/g, "е")
      .replace(/[їіы]/g, "и")
      .replace(/ґ/g, "г")
      .replace(/[ъь]/g, "")
      .replace(/щ/g, "ш")
      .replace(/[^a-z0-9а-я\s]/g, " ")
      .replace(/(.)\1+/g, "$1") // collapse repeated letters: интерстеееллар -> интерстелар, поттер -> потер
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokenize(str) {
    const n = normalizePhonetic(str);
    return n ? n.split(" ").filter((w) => w.length > 0) : [];
  }

  // Optimal String Alignment (Damerau-Levenshtein) with early cutoff
  function damerauLevenshtein(a, b, maxDist = 3) {
    const al = a.length;
    const bl = b.length;
    if (a === b) return 0;
    if (Math.abs(al - bl) > maxDist) return maxDist + 1;
    if (al === 0) return bl;
    if (bl === 0) return al;

    const d = Array.from({ length: al + 1 }, () => new Array(bl + 1).fill(0));
    for (let i = 0; i <= al; i++) d[i][0] = i;
    for (let j = 0; j <= bl; j++) d[0][j] = j;

    for (let i = 1; i <= al; i++) {
      let rowMin = maxDist + 1;
      for (let j = 1; j <= bl; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let val = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          val = Math.min(val, d[i - 2][j - 2] + 1);
        }
        d[i][j] = val;
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxDist) return maxDist + 1;
    }
    return d[al][bl];
  }

  function allowedEditsForLen(len) {
    if (len <= 3) return 0;
    if (len <= 5) return 1;
    if (len <= 9) return 2;
    return 3;
  }

  function getTitleVariantsForMovie(movie) {
    const I18n = window.FilmSpaceI18n;
    const set = new Set();
    if (movie.title) set.add(String(movie.title));
    if (movie.originalTitle) set.add(String(movie.originalTitle));
    if (I18n) {
      const loc = I18n.localizeMovie(movie);
      if (loc && loc.title) set.add(String(loc.title));
      // Also pull all static translations if present in haystack
      if (I18n.getMovieTitleVariants) {
        I18n.getMovieTitleVariants(movie.id).forEach((t) => set.add(t));
      }
    }
    return Array.from(set).filter(Boolean);
  }

  function scoreStringAgainstQuery(targetRaw, queryRaw) {
    const target = normalizePhonetic(targetRaw);
    const query = normalizePhonetic(queryRaw);
    if (!target || !query) return 0;

    if (target === query) return 1000;
    if (target.startsWith(query)) return 820;
    if (target.includes(query)) return 660;

    // Also try transliterated comparison (e.g., "sherlok" vs "Шерлок", "interstelar" vs "Інтерстеллар")
    const targetLat = normalizePhonetic(translitCyrToLat(targetRaw));
    const queryLat = normalizePhonetic(translitCyrToLat(queryRaw));
    if (targetLat && queryLat) {
      if (targetLat === queryLat) return 940;
      if (targetLat.startsWith(queryLat)) return 760;
      if (targetLat.includes(queryLat)) return 600;
    }

    // Whole-string fuzzy distance for single/short titles
    if (query.length >= 4 && Math.abs(target.length - query.length) <= 3) {
      const maxD = allowedEditsForLen(Math.max(query.length, target.length));
      const dist = damerauLevenshtein(query, target, maxD);
      if (dist <= maxD) return 700 - dist * 110;
      if (targetLat && queryLat) {
        const distLat = damerauLevenshtein(queryLat, targetLat, maxD);
        if (distLat <= maxD) return 660 - distLat * 110;
      }
    }

    // Token-by-token fuzzy matching
    const qTokens = tokenize(queryRaw);
    const tTokens = tokenize(targetRaw);
    const tTokensLat = tokenize(translitCyrToLat(targetRaw));
    const qTokensLat = tokenize(translitCyrToLat(queryRaw));

    if (!qTokens.length || !tTokens.length) return 0;

    let matched = 0;
    let totalScore = 0;

    for (let qi = 0; qi < qTokens.length; qi++) {
      const qt = qTokens[qi];
      const qtl = qTokensLat[qi] || qt;
      const maxD = allowedEditsForLen(qt.length);
      let bestTokenScore = 0;

      for (let ti = 0; ti < tTokens.length; ti++) {
        const tt = tTokens[ti];
        const ttl = tTokensLat[ti] || tt;

        if (tt === qt || ttl === qtl) {
          bestTokenScore = Math.max(bestTokenScore, 100);
          break;
        }
        if (tt.startsWith(qt) || ttl.startsWith(qtl)) {
          bestTokenScore = Math.max(bestTokenScore, 85);
          continue;
        }
        if (qt.length >= 3 && (tt.includes(qt) || ttl.includes(qtl))) {
          bestTokenScore = Math.max(bestTokenScore, 72);
          continue;
        }
        if (maxD > 0) {
          const d1 = damerauLevenshtein(qt, tt, maxD);
          if (d1 <= maxD) {
            bestTokenScore = Math.max(bestTokenScore, 76 - d1 * 20);
            continue;
          }
          const d2 = damerauLevenshtein(qtl, ttl, maxD);
          if (d2 <= maxD) {
            bestTokenScore = Math.max(bestTokenScore, 70 - d2 * 20);
          }
        }
      }

      if (bestTokenScore > 0) {
        matched++;
        totalScore += bestTokenScore;
      }
    }

    // Require all tokens to match for 1-2 word queries, or at least 65% for 3+ words
    const minNeeded = qTokens.length <= 2 ? qTokens.length : Math.ceil(qTokens.length * 0.65);
    if (matched < minNeeded) return 0;

    const avg = totalScore / qTokens.length;
    return Math.round(avg * 5.2); // up to ~520
  }

  function scoreMovie(movie, queryList) {
    if (!movie || !queryList.length) return 0;
    const titles = getTitleVariantsForMovie(movie);
    let best = 0;

    for (const q of queryList) {
      if (!q) continue;
      for (const title of titles) {
        const s = scoreStringAgainstQuery(title, q);
        if (s > best) best = s;
      }

      // Secondary fields: director, cast, genres, year
      if (best < 500) {
        if (movie.director) {
          const ds = scoreStringAgainstQuery(movie.director, q);
          if (ds > 0) best = Math.max(best, Math.round(ds * 0.52));
        }
        if (Array.isArray(movie.cast)) {
          for (const actor of movie.cast) {
            const as = scoreStringAgainstQuery(actor, q);
            if (as > 0) best = Math.max(best, Math.round(as * 0.48));
          }
        }
        if (String(movie.year || "") === q.trim()) {
          best = Math.max(best, 320);
        }
        if (Array.isArray(movie.genres)) {
          const I18n = window.FilmSpaceI18n;
          for (const g of movie.genres) {
            const gLabel = I18n ? I18n.translateGenre(g) : g;
            const gs = Math.max(scoreStringAgainstQuery(g, q), scoreStringAgainstQuery(gLabel, q));
            if (gs > 0) best = Math.max(best, Math.round(gs * 0.42));
          }
        }
      }
    }

    if (best <= 0) return 0;

    // Gentle popularity & rating boost so iconic hits rank above obscure shorts
    const ratingBoost = (Number(movie.rating) || 6.5) * 4;
    const curatedBoost = movie.isGlobal ? 0 : 24;
    return best + ratingBoost + curatedBoost;
  }

  function searchLocalFuzzy(movies, rawQuery, extraQuery = "") {
    const q = String(rawQuery || "").trim();
    if (!q) return [];
    const flipped = flipKeyboardLayout(q);
    const variants = [q];
    if (flipped && flipped !== q.toLowerCase()) variants.push(flipped);
    if (extraQuery && !variants.includes(extraQuery)) variants.push(extraQuery);

    const scored = [];
    for (const m of movies) {
      const score = scoreMovie(m, variants);
      if (score >= 210) {
        scored.push({ movie: m, score });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.movie);
  }

  async function fetchWikiSuggestion(query, wikiLang) {
    const cacheKey = `${wikiLang}:${query.toLowerCase()}`;
    if (spellCache.has(cacheKey)) return spellCache.get(cacheKey);
    try {
      const url = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=3&format=json&origin=*`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const info = data && data.query && data.query.searchinfo;
      let sug = info && info.suggestion ? String(info.suggestion).trim() : "";

      // If no explicit suggestion, check if top Wikipedia article title is a clean fuzzy fix (e.g. "Гарри Потер" -> "Гарри Поттер")
      if (!sug && data && data.query && Array.isArray(data.query.search) && data.query.search[0]) {
        const topTitle = String(data.query.search[0].title || "").replace(/\s*\([^)]*\)\s*$/, "").trim();
        if (topTitle && normalizePhonetic(topTitle) !== normalizePhonetic(query)) {
          const sc = scoreStringAgainstQuery(topTitle, query);
          if (sc >= 460 && topTitle.length <= query.length + 6) {
            sug = topTitle;
          }
        }
      }

      const result = sug && sug.toLowerCase() !== query.toLowerCase() ? sug : null;
      spellCache.set(cacheKey, result);
      return result;
    } catch {
      return null;
    }
  }

  async function findSpellCorrection(query) {
    const q = String(query || "").trim();
    if (q.length < 3) return null;

    if (hasCyrillic(q)) {
      const lang = window.FilmSpaceI18n ? window.FilmSpaceI18n.getLang() : "uk";
      const primary = lang === "uk" ? "uk" : "ru";
      const secondary = primary === "uk" ? "ru" : "uk";
      const [r1, r2] = await Promise.all([fetchWikiSuggestion(q, primary), fetchWikiSuggestion(q, secondary)]);
      return r1 || r2 || null;
    }
    if (hasLatin(q)) {
      return fetchWikiSuggestion(q, "en");
    }
    return null;
  }

  async function searchTvMazeFuzzy(query) {
    const CatalogAPI = window.FilmSpaceCatalogAPI;
    if (!CatalogAPI || query.length < 3) return [];
    try {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
      if (!res.ok) return [];
      const list = await res.json();
      if (!Array.isArray(list)) return [];

      const items = [];
      for (const entry of list.slice(0, 8)) {
        const show = entry && entry.show;
        const imdb = show && show.externals && show.externals.imdb;
        if (!imdb || !/^tt\d+$/.test(imdb)) continue;
        const cached = CatalogAPI.getCachedById(imdb);
        if (cached) {
          items.push(cached);
          continue;
        }
        const year = show.premiered ? Number(String(show.premiered).slice(0, 4)) : 2020;
        const rating = show.rating && show.rating.average ? Number(show.rating.average) : 7.4;
        const summary = show.summary ? String(show.summary).replace(/<[^>]+>/g, "").trim() : "";
        const item = {
          id: imdb,
          imdbId: imdb,
          isGlobal: true,
          hasFullMeta: false,
          type: "series",
          title: show.name || "Untitled",
          originalTitle: show.name || "Untitled",
          year: Number.isFinite(year) ? year : 2020,
          releaseInfo: String(year || ""),
          rating: Number.isFinite(rating) ? rating : 7.4,
          votes: Math.round((entry.score || 0.5) * 4000),
          quality: year >= 2018 ? "4K UHD" : "Full HD",
          ageRating: "16+",
          duration: show.averageRuntime ? `~${show.averageRuntime} хв` : "~48 хв",
          durationMin: show.averageRuntime || 48,
          country: (show.network && show.network.country && show.network.country.name) || "—",
          director: "—",
          budget: "IMDb Global",
          awards: "",
          tagline: "",
          genres: ["Драма"],
          cast: [],
          poster: `https://images.metahub.space/poster/medium/${imdb}/img`,
          posterHd: `https://images.metahub.space/poster/large/${imdb}/img`,
          backdrop: `https://images.metahub.space/background/medium/${imdb}/img`,
          description: summary,
          isNew: year >= 2024,
          featured: false,
          sources: [{ label: "Трейлер", voice: "YouTube", url: "" }],
          seasons: [],
          seasonsCount: 0,
          similar: [],
          initialComments: []
        };
        CatalogAPI.rememberItem(item);
        items.push(item);
      }
      return items;
    } catch {
      return [];
    }
  }

  async function smartGlobalSearch(rawQuery) {
    const CatalogAPI = window.FilmSpaceCatalogAPI;
    const q = String(rawQuery || "").trim();
    if (!CatalogAPI || q.length < 2) {
      return { items: [], correctedQuery: null, correctionReason: null };
    }

    const cacheKey = q.toLowerCase();
    if (smartSearchCache.has(cacheKey)) {
      return smartSearchCache.get(cacheKey);
    }

    const flipped = flipKeyboardLayout(q);
    const useFlipped = looksLikeWrongLayout(q, flipped);

    // Phase 1: run primary Cinemeta search + layout-fixed search (if wrong layout) + Wikipedia spell-check + TVMaze fuzzy in parallel
    const tasks = [
      CatalogAPI.searchGlobal(q),
      useFlipped ? CatalogAPI.searchGlobal(flipped) : Promise.resolve([]),
      findSpellCorrection(useFlipped ? flipped : q),
      hasLatin(q) || (useFlipped && hasLatin(flipped)) ? searchTvMazeFuzzy(useFlipped && hasLatin(flipped) ? flipped : q) : Promise.resolve([])
    ];

    const [rawItems, flippedItems, spellFix, tvMazeItems] = await Promise.all(tasks);

    let correctedQuery = null;
    let correctionReason = null;
    let fixedItems = [];

    if (useFlipped && flippedItems.length > rawItems.length) {
      correctedQuery = flipped;
      correctionReason = "layout";
    }

    // Phase 2: if Wikipedia found a spelling fix (e.g. "Ирга престолов" -> "игра престолов", "Опенгеймир" -> "оппенгеймер")
    // AND primary results were weak/empty, query Cinemeta with the corrected spelling!
    if (spellFix) {
      const topRawScore = rawItems.length ? scoreMovie(rawItems[0], [q]) : 0;
      const shouldQuerySpell = rawItems.length < 4 || topRawScore < 650 || useFlipped;
      if (shouldQuerySpell) {
        fixedItems = await CatalogAPI.searchGlobal(spellFix);
        if (fixedItems.length > 0) {
          correctedQuery = spellFix;
          correctionReason = "typo";
        }
      }
    }

    // Merge & deduplicate all discovered global items
    const mergedMap = new Map();
    const addItems = (arr) => {
      (arr || []).forEach((item) => {
        if (item && item.id && !mergedMap.has(item.id)) {
          mergedMap.set(item.id, item);
        }
      });
    };

    // Prefer spell-fixed / layout-fixed items first, then raw, then TVMaze fuzzy
    addItems(fixedItems);
    addItems(flippedItems);
    addItems(rawItems);
    addItems(tvMazeItems);

    const allVariants = [q];
    if (correctedQuery) allVariants.push(correctedQuery);
    if (useFlipped && flipped) allVariants.push(flipped);

    const ranked = Array.from(mergedMap.values())
      .map((item, idx) => {
        const fuzzyScore = scoreMovie(item, allVariants);
        // Preserve Cinemeta relevance rank as a helpful base even when localized query differs from English title
        const sourceBonus = Math.max(0, 260 - idx * 14);
        const ratingBonus = (Number(item.rating) || 6.5) * 18;
        return {
          item,
          total: fuzzyScore + sourceBonus + ratingBonus
        };
      })
      .sort((a, b) => b.total - a.total)
      .map((x) => x.item);

    const result = {
      items: ranked,
      correctedQuery,
      correctionReason
    };
    smartSearchCache.set(cacheKey, result);
    return result;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function highlightMatch(title, rawQuery, correctedQuery = "") {
    const safeTitle = escapeHtml(title);
    const terms = [correctedQuery, rawQuery]
      .filter(Boolean)
      .flatMap((q) => String(q).trim().split(/\s+/))
      .filter((w) => w.length >= 2);
    if (!terms.length) return safeTitle;

    const escaped = terms
      .sort((a, b) => b.length - a.length)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const rx = new RegExp(`(${escaped.join("|")})`, "gi");
    return safeTitle.replace(rx, '<mark class="search-hl">$1</mark>');
  }

  window.FilmSpaceSearch = {
    flipKeyboardLayout,
    looksLikeWrongLayout,
    normalizePhonetic,
    damerauLevenshtein,
    scoreMovie,
    searchLocalFuzzy,
    smartGlobalSearch,
    highlightMatch
  };
})();
