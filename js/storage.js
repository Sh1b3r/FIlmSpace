(function () {
  const KEYS = {
    SESSION: "filmspace_session_v2",
    WATCHLIST: "filmspace_watchlist_v1",
    WATCHED: "filmspace_watched_v1",
    SERIES_PROGRESS: "filmspace_series_progress_v1",
    HISTORY: "filmspace_history_v1",
    RATINGS: "filmspace_ratings_v1",
    COMMENTS: "filmspace_comments_v1",
    COMMENT_LIKES: "filmspace_comment_likes_v1",
    CUSTOM_MOVIES: "filmspace_custom_movies_v1",
    TMDB_KEY: "filmspace_tmdb_key_v1",
    RECENT_SEARCHES: "filmspace_recent_searches_v1",
    PREFS: "filmspace_prefs_v1"
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors
    }
  }

  function getClient() {
    return window.supabaseClient || null;
  }

  function msg(key, fallback) {
    return window.FilmSpaceI18n ? window.FilmSpaceI18n.t(key) : fallback;
  }

  function clearUserScopedLocalData() {
    [KEYS.WATCHLIST, KEYS.WATCHED, KEYS.SERIES_PROGRESS, KEYS.HISTORY, KEYS.RATINGS, KEYS.COMMENT_LIKES].forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
    cloud.likedCommentIds = {};
    cloud.allUserComments = [];
  }

  function pinGlobalIfCached(movieId) {
    if (window.FilmSpaceCatalogAPI && window.FilmSpaceCatalogAPI.isGlobalId(movieId)) {
      const m = window.FilmSpaceCatalogAPI.getCachedById(movieId);
      if (m) window.FilmSpaceCatalogAPI.rememberItem(m);
    }
  }

  // In-memory cloud caches hydrated from Supabase
  const cloud = {
    ready: false,
    user: readJSON(KEYS.SESSION, null), // { id, username, email, avatar }
    lastSyncedUserId: null,
    commentsByMovie: {}, // { [movieId]: [comment, ...] }
    allUserComments: [], // [{ movieId, comment }]
    likedCommentIds: {}, // { [commentId]: true }
    communityRatings: {}, // { [movieId]: { sum, count } }
    customMovies: readJSON(KEYS.CUSTOM_MOVIES, [])
  };

  function mapDbMovie(row) {
    const trailer = row.trailer_url || "https://www.youtube.com/embed/zSWdZVtXT7E";
    return {
      id: row.id,
      type: row.type === "series" ? "series" : "movie",
      title: row.title,
      originalTitle: row.original_title || row.title,
      tagline: row.tagline || "",
      poster: row.poster_url,
      year: Number(row.year) || 2024,
      quality: row.quality || "4K UHD",
      ageRating: row.age_rating || "12+",
      country: row.country || "США",
      genres: Array.isArray(row.genres) && row.genres.length ? row.genres : ["Драма"],
      durationMin: Number(row.duration_min) || 110,
      duration: row.duration || "1 год 50 хв",
      rating: Number(row.rating) || 8.0,
      votes: 120,
      director: row.director || "—",
      cast: Array.isArray(row.cast_list) ? row.cast_list : [],
      budget: row.budget || "—",
      description: row.description || "",
      featured: Boolean(row.featured),
      isNew: row.is_new !== false,
      sources: [{ label: "Трейлер", voice: "HD", url: trailer }],
      seasons:
        row.type === "series"
          ? [
              {
                number: 1,
                title: "Сезон 1",
                episodes: [{ number: 1, title: "Пілот", duration: "45 хв", url: trailer }]
              }
            ]
          : undefined,
      similar: [],
      defaultComments: [],
      isCustom: true,
      createdBy: row.created_by || null
    };
  }

  async function hydrateCustomMovies() {
    const sb = getClient();
    if (!sb) return;
    try {
      const { data, error } = await sb
        .from("custom_movies")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && data) {
        cloud.customMovies = data.map(mapDbMovie);
        writeJSON(KEYS.CUSTOM_MOVIES, cloud.customMovies);
      }
    } catch {
      // keep cached custom movies
    }
  }

  const syncListeners = new Set();
  function emitSync() {
    syncListeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore listener errors
      }
    });
  }

  function mapDbComment(row, currentUserId) {
    return {
      id: row.id,
      movieId: row.movie_id,
      userId: row.user_id || null,
      author: row.author,
      avatar: row.avatar_url || "",
      text: row.body,
      isSpoiler: Boolean(row.is_spoiler),
      date: row.created_at,
      likes: Number(row.likes_count) || 0,
      isOwn: Boolean(currentUserId && row.user_id === currentUserId)
    };
  }

  async function upsertLibraryRow(movieId) {
    const sb = getClient();
    const user = cloud.user;
    if (!sb || !user || !user.id) return;

    const watchlist = readJSON(KEYS.WATCHLIST, []);
    const watched = readJSON(KEYS.WATCHED, []);
    const history = readJSON(KEYS.HISTORY, []);
    const progMap = readJSON(KEYS.SERIES_PROGRESS, {});

    const histEntry = history.find((h) => h.id === movieId);
    const prog = progMap[movieId] || { season: 1, episode: 1, watchedEps: [] };

    try {
      await sb.from("user_library").upsert(
        {
          user_id: user.id,
          movie_id: movieId,
          in_watchlist: watchlist.includes(movieId),
          is_watched: watched.includes(movieId),
          last_viewed_at: histEntry ? histEntry.viewedAt : null,
          series_season: prog.season || 1,
          series_episode: prog.episode || 1,
          watched_episodes: Array.isArray(prog.watchedEps) ? prog.watchedEps : [],
          updated_at: new Date().toISOString()
        },
        { onConflict: "user_id,movie_id" }
      );
    } catch {
      // keep optimistic local state
    }
  }

  async function hydrateProfile(authUser) {
    const sb = getClient();
    if (!sb || !authUser) {
      cloud.user = null;
      localStorage.removeItem(KEYS.SESSION);
      return null;
    }

    const fallbackName =
      (authUser.user_metadata && authUser.user_metadata.username) ||
      (authUser.email ? authUser.email.split("@")[0] : "User");
    const fallbackAvatar = (authUser.user_metadata && authUser.user_metadata.avatar_url) || "";

    try {
      const { data: profile } = await sb
        .from("profiles")
        .select("id, username, email, avatar_url")
        .eq("id", authUser.id)
        .maybeSingle();

      if (profile) {
        cloud.user = {
          id: profile.id,
          username: profile.username || fallbackName,
          email: profile.email || authUser.email || "",
          avatar: profile.avatar_url || ""
        };
      } else {
        // Ensure profile row exists
        const row = {
          id: authUser.id,
          username: fallbackName,
          email: authUser.email || "",
          avatar_url: fallbackAvatar
        };
        await sb.from("profiles").upsert(row, { onConflict: "id" });
        cloud.user = {
          id: row.id,
          username: row.username,
          email: row.email,
          avatar: row.avatar_url
        };
      }
    } catch {
      cloud.user = {
        id: authUser.id,
        username: fallbackName,
        email: authUser.email || "",
        avatar: fallbackAvatar
      };
    }

    writeJSON(KEYS.SESSION, cloud.user);
    return cloud.user;
  }

  async function hydrateUserData() {
    const sb = getClient();
    const user = cloud.user;
    if (!sb || !user || !user.id) return;

    try {
      const [libRes, ratingsRes, likesRes, myCommentsRes] = await Promise.all([
        sb.from("user_library").select("*").eq("user_id", user.id),
        sb.from("ratings").select("movie_id, score").eq("user_id", user.id),
        sb.from("comment_likes").select("comment_id").eq("user_id", user.id),
        sb
          .from("comments")
          .select("id, movie_id, user_id, author, avatar_url, body, is_spoiler, likes_count, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
      ]);

      if (libRes.data) {
        const watchlist = [];
        const watched = [];
        const history = [];
        const progMap = {};

        libRes.data.forEach((row) => {
          if (row.in_watchlist) watchlist.push(row.movie_id);
          if (row.is_watched) watched.push(row.movie_id);
          if (row.last_viewed_at) {
            history.push({ id: row.movie_id, viewedAt: row.last_viewed_at });
          }
          if (row.series_season > 1 || row.series_episode > 1 || (row.watched_episodes && row.watched_episodes.length)) {
            progMap[row.movie_id] = {
              season: row.series_season || 1,
              episode: row.series_episode || 1,
              watchedEps: row.watched_episodes || []
            };
          }
        });

        history.sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt));
        writeJSON(KEYS.WATCHLIST, watchlist);
        writeJSON(KEYS.WATCHED, watched);
        writeJSON(KEYS.HISTORY, history.slice(0, 20));
        writeJSON(KEYS.SERIES_PROGRESS, progMap);
      }

      if (ratingsRes.data) {
        const map = {};
        ratingsRes.data.forEach((r) => {
          map[r.movie_id] = Number(r.score);
        });
        writeJSON(KEYS.RATINGS, map);
      }

      if (likesRes.data) {
        const lMap = {};
        likesRes.data.forEach((l) => {
          lMap[l.comment_id] = true;
        });
        cloud.likedCommentIds = lMap;
        writeJSON(KEYS.COMMENT_LIKES, lMap);
      }

      if (myCommentsRes.data) {
        cloud.allUserComments = myCommentsRes.data.map((row) => ({
          movieId: row.movie_id,
          comment: mapDbComment(row, user.id)
        }));
      }
    } catch {
      // fallback to local cache
    }
  }

  async function hydrateCommunityRatings() {
    const sb = getClient();
    if (!sb) return;
    try {
      const { data } = await sb.from("ratings").select("movie_id, score");
      if (!data) return;
      const agg = {};
      data.forEach((r) => {
        if (!agg[r.movie_id]) agg[r.movie_id] = { sum: 0, count: 0 };
        agg[r.movie_id].sum += Number(r.score);
        agg[r.movie_id].count += 1;
      });
      cloud.communityRatings = agg;
    } catch {
      // ignore
    }
  }

  window.FilmSpaceStore = {
    isCloudEnabled() {
      return Boolean(getClient());
    },
    onSync(fn) {
      syncListeners.add(fn);
    },

    async initCloud() {
      const sb = getClient();
      if (!sb) {
        cloud.ready = true;
        return;
      }

      try {
        const { data } = await sb.auth.getSession();
        const sessionUser = data && data.session ? data.session.user : null;
        if (sessionUser) {
          await hydrateProfile(sessionUser);
          await hydrateUserData();
          cloud.lastSyncedUserId = sessionUser.id;
        } else {
          cloud.user = null;
          cloud.lastSyncedUserId = null;
          localStorage.removeItem(KEYS.SESSION);
        }
        await Promise.all([hydrateCommunityRatings(), hydrateCustomMovies()]);
      } catch {
        // stay resilient offline
      }

      cloud.ready = true;
      emitSync();

      // Keep auth state synchronized across tabs / refreshes without duplicate boot/refresh storms
      sb.auth.onAuthStateChange(async (event, session) => {
        if (event === "INITIAL_SESSION") return;
        const nextUid = session && session.user ? session.user.id : null;
        if (event === "TOKEN_REFRESHED" && nextUid === cloud.lastSyncedUserId) return;

        if (session && session.user) {
          const userChanged = nextUid !== cloud.lastSyncedUserId;
          await hydrateProfile(session.user);
          if (userChanged) {
            await hydrateUserData();
            cloud.lastSyncedUserId = nextUid;
            emitSync();
          }
        } else if (event === "SIGNED_OUT" || cloud.lastSyncedUserId !== null) {
          cloud.user = null;
          cloud.lastSyncedUserId = null;
          localStorage.removeItem(KEYS.SESSION);
          clearUserScopedLocalData();
          emitSync();
        }
      });
    },

    // --- Auth ---
    getCurrentUser() {
      return cloud.user || readJSON(KEYS.SESSION, null);
    },

    async registerUser({ username, email, password, birthDate, avatar = "" }) {
      const sb = getClient();
      const normalizedEmail = email.trim().toLowerCase();
      const cleanName = username.trim();

      if (!sb) {
        return { ok: false, error: msg("errCloudOffline", "Хмарний сервер недоступний. Перевірте підключення до інтернету.") };
      }

      try {
        const { data, error } = await sb.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              username: cleanName,
              avatar_url: avatar || "",
              birth_date: birthDate || ""
            }
          }
        });

        if (error) {
          return { ok: false, error: error.message };
        }

        if (data && data.session && data.user) {
          await hydrateProfile(data.user);
          await hydrateUserData();
          emitSync();
          return { ok: true, user: cloud.user, needsEmailConfirm: false };
        }

        return {
          ok: true,
          needsEmailConfirm: true,
          user: { username: cleanName, email: normalizedEmail }
        };
      } catch (err) {
        return { ok: false, error: err.message || "Помилка реєстрації." };
      }
    },

    async loginUser({ email, password }) {
      const sb = getClient();
      const normalizedEmail = email.trim().toLowerCase();

      if (!sb) {
        return { ok: false, error: msg("errCloudOffline", "Хмарний сервер недоступний. Перевірте підключення до інтернету.") };
      }

      try {
        const { data, error } = await sb.auth.signInWithPassword({
          email: normalizedEmail,
          password
        });

        if (error) {
          return { ok: false, error: error.message };
        }

        if (data && data.user) {
          await hydrateProfile(data.user);
          await hydrateUserData();
          emitSync();
          return { ok: true, user: cloud.user };
        }
        return { ok: false, error: "Не вдалося увійти в акаунт." };
      } catch (err) {
        return { ok: false, error: err.message || "Помилка входу." };
      }
    },

    async logout() {
      const sb = getClient();
      cloud.user = null;
      cloud.lastSyncedUserId = null;
      localStorage.removeItem(KEYS.SESSION);
      clearUserScopedLocalData();
      if (sb) {
        try {
          await sb.auth.signOut();
        } catch {
          // ignore
        }
      }
      emitSync();
    },

    async updateUsername(newName) {
      const clean = String(newName || "").trim();
      if (!clean) return { ok: false, error: msg("errEmptyName", "Ім'я не може бути порожнім.") };
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: msg("errLoginRequired", "Увійдіть в акаунт, щоб виконати цю дію.") };

      user.username = clean;
      cloud.user = user;
      writeJSON(KEYS.SESSION, user);

      const sb = getClient();
      if (sb && user.id) {
        try {
          await sb
            .from("profiles")
            .update({ username: clean, updated_at: new Date().toISOString() })
            .eq("id", user.id);
        } catch {
          // keep local update
        }
      }
      emitSync();
      return { ok: true, user };
    },

    getAvatar() {
      const user = this.getCurrentUser();
      return user && user.avatar ? user.avatar : "";
    },

    async setAvatar(dataUrl) {
      const user = this.getCurrentUser();
      if (!user) return;
      user.avatar = dataUrl || "";
      cloud.user = user;
      writeJSON(KEYS.SESSION, user);

      const sb = getClient();
      if (sb && user.id) {
        try {
          await sb
            .from("profiles")
            .update({ avatar_url: user.avatar, updated_at: new Date().toISOString() })
            .eq("id", user.id);
        } catch {
          // keep optimistic update
        }
      }
      emitSync();
    },

    compressAvatarFile(file) {
      return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith("image/")) {
          reject(new Error(msg("errPickImage", "Оберіть файл зображення (PNG, JPG, WebP).")));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error(msg("errReadFile", "Не вдалося прочитати файл.")));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error(msg("errCorruptImage", "Пошкоджене зображення.")));
          img.onload = () => {
            const size = 160;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    },

    // --- Watchlist ---
    getWatchlist() {
      return readJSON(KEYS.WATCHLIST, []);
    },
    isInWatchlist(movieId) {
      return this.getWatchlist().includes(movieId);
    },
    toggleWatchlist(movieId) {
      const list = this.getWatchlist();
      const idx = list.indexOf(movieId);
      let added = false;
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift(movieId);
        added = true;
      }
      writeJSON(KEYS.WATCHLIST, list);
      if (added) pinGlobalIfCached(movieId);
      upsertLibraryRow(movieId);
      return { added, list };
    },

    // --- Watched Status ---
    getWatched() {
      return readJSON(KEYS.WATCHED, []);
    },
    isWatched(movieId) {
      return this.getWatched().includes(movieId);
    },
    toggleWatched(movieId) {
      const list = this.getWatched();
      const idx = list.indexOf(movieId);
      let watched = false;
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift(movieId);
        watched = true;
      }
      writeJSON(KEYS.WATCHED, list);
      if (watched) pinGlobalIfCached(movieId);
      upsertLibraryRow(movieId);
      return { watched, list };
    },

    // --- Series Episode Progress ---
    getAllSeriesProgress() {
      return readJSON(KEYS.SERIES_PROGRESS, {});
    },
    getSeriesProgress(seriesId) {
      return this.getAllSeriesProgress()[seriesId] || { season: 1, episode: 1, watchedEps: [] };
    },
    setSeriesEpisode(seriesId, season, episode) {
      const map = this.getAllSeriesProgress();
      const prev = map[seriesId] || { season: 1, episode: 1, watchedEps: [] };
      const key = `S${season}E${episode}`;
      const watchedEps = Array.isArray(prev.watchedEps) ? prev.watchedEps : [];
      if (!watchedEps.includes(key)) watchedEps.push(key);
      map[seriesId] = { season, episode, watchedEps };
      writeJSON(KEYS.SERIES_PROGRESS, map);
      pinGlobalIfCached(seriesId);
      upsertLibraryRow(seriesId);
      return map[seriesId];
    },

    // --- History ---
    getHistory() {
      return readJSON(KEYS.HISTORY, []);
    },
    addToHistory(movieId) {
      const list = this.getHistory().filter((item) => item.id !== movieId);
      list.unshift({ id: movieId, viewedAt: new Date().toISOString() });
      writeJSON(KEYS.HISTORY, list.slice(0, 20));
      pinGlobalIfCached(movieId);
      upsertLibraryRow(movieId);
    },
    clearHistory() {
      writeJSON(KEYS.HISTORY, []);
      const sb = getClient();
      const user = this.getCurrentUser();
      if (sb && user && user.id) {
        sb.from("user_library")
          .update({ last_viewed_at: null, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .then(() => {})
          .catch(() => {});
      }
    },

    // --- Shared Community Ratings ---
    getUserRatings() {
      return readJSON(KEYS.RATINGS, {});
    },
    getUserRating(movieId) {
      return this.getUserRatings()[movieId] || 0;
    },
    getCommunityRatingStats(movieId) {
      return cloud.communityRatings[movieId] || { sum: 0, count: 0 };
    },
    setUserRating(movieId, value) {
      const map = this.getUserRatings();
      const prev = map[movieId] || 0;
      map[movieId] = value;
      writeJSON(KEYS.RATINGS, map);
      pinGlobalIfCached(movieId);

      // Optimistic community aggregate update
      if (!cloud.communityRatings[movieId]) cloud.communityRatings[movieId] = { sum: 0, count: 0 };
      if (prev > 0) {
        cloud.communityRatings[movieId].sum += value - prev;
      } else {
        cloud.communityRatings[movieId].sum += value;
        cloud.communityRatings[movieId].count += 1;
      }

      const sb = getClient();
      const user = this.getCurrentUser();
      if (sb && user && user.id) {
        sb.from("ratings")
          .upsert(
            {
              user_id: user.id,
              movie_id: movieId,
              score: value,
              updated_at: new Date().toISOString()
            },
            { onConflict: "user_id,movie_id" }
          )
          .then(() => hydrateCommunityRatings())
          .catch(() => {});
      }
      return map;
    },

    // --- Shared Comments ---
    getCommentsForMovie(movie) {
      const uid = (cloud.user && cloud.user.id) || null;
      const list = cloud.commentsByMovie[movie.id] || readJSON(KEYS.COMMENTS, {})[movie.id] || [];
      return list.map((c) => ({
        ...c,
        isOwn: Boolean(c.isOwn || (uid && c.userId && c.userId === uid))
      }));
    },

    async fetchCommentsForMovie(movieId) {
      const sb = getClient();
      if (!sb) return this.getCommentsForMovie({ id: movieId });

      try {
        const { data, error } = await sb
          .from("comments")
          .select("id, movie_id, user_id, author, avatar_url, body, is_spoiler, likes_count, created_at")
          .eq("movie_id", movieId)
          .order("created_at", { ascending: false });

        if (!error && data) {
          const uid = cloud.user ? cloud.user.id : null;
          const mapped = data.map((row) => mapDbComment(row, uid));
          cloud.commentsByMovie[movieId] = mapped;
          return mapped;
        }
      } catch {
        // fallback to local
      }
      return this.getCommentsForMovie({ id: movieId });
    },

    getAllUserComments() {
      const user = this.getCurrentUser();
      if (user && cloud.allUserComments.length) {
        return cloud.allUserComments;
      }
      const map = readJSON(KEYS.COMMENTS, {});
      const result = [];
      Object.keys(map).forEach((movieId) => {
        (map[movieId] || []).forEach((comment) => {
          result.push({ movieId, comment });
        });
      });
      result.sort((a, b) => new Date(b.comment.date) - new Date(a.comment.date));
      return result;
    },

    async addComment(movieId, { author, email, text, avatar = "", isSpoiler = false }) {
      const sb = getClient();
      const user = this.getCurrentUser();
      const cleanAuthor = author.trim();
      const cleanText = text.trim();

      if (sb) {
        try {
          const payload = {
            movie_id: movieId,
            user_id: user && user.id ? user.id : null,
            author: cleanAuthor,
            avatar_url: avatar || "",
            body: cleanText,
            is_spoiler: Boolean(isSpoiler)
          };
          const { data, error } = await sb
            .from("comments")
            .insert(payload)
            .select("id, movie_id, user_id, author, avatar_url, body, is_spoiler, likes_count, created_at")
            .single();

          if (!error && data) {
            const mapped = mapDbComment(data, user ? user.id : null);
            const list = cloud.commentsByMovie[movieId] || [];
            cloud.commentsByMovie[movieId] = [mapped, ...list.filter((c) => c.id !== mapped.id)];
            if (user && user.id) {
              cloud.allUserComments = [{ movieId, comment: mapped }, ...cloud.allUserComments];
            }
            return mapped;
          }
        } catch {
          // fallback to local below
        }
      }

      // Offline / fallback local comment
      const map = readJSON(KEYS.COMMENTS, {});
      const list = map[movieId] || [];
      const item = {
        id: "c-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        movieId,
        author: cleanAuthor,
        email: (email || "").trim(),
        text: cleanText,
        avatar: avatar || "",
        isSpoiler: Boolean(isSpoiler),
        date: new Date().toISOString(),
        likes: 0,
        isOwn: true
      };
      list.unshift(item);
      map[movieId] = list;
      writeJSON(KEYS.COMMENTS, map);
      cloud.commentsByMovie[movieId] = [item, ...(cloud.commentsByMovie[movieId] || [])];
      return item;
    },

    async deleteComment(movieId, commentId) {
      const sb = getClient();
      const user = this.getCurrentUser();
      if (sb && user && user.id && !String(commentId).startsWith("c-")) {
        try {
          await sb.from("comments").delete().eq("id", commentId).eq("user_id", user.id);
        } catch {
          // ignore
        }
      }
      if (cloud.commentsByMovie[movieId]) {
        cloud.commentsByMovie[movieId] = cloud.commentsByMovie[movieId].filter((c) => c.id !== commentId);
      }
      cloud.allUserComments = cloud.allUserComments.filter((e) => e.comment.id !== commentId);
      const map = readJSON(KEYS.COMMENTS, {});
      if (map[movieId]) {
        map[movieId] = map[movieId].filter((c) => c.id !== commentId);
        writeJSON(KEYS.COMMENTS, map);
      }
    },

    getLikedComments() {
      return Object.keys(cloud.likedCommentIds).length
        ? cloud.likedCommentIds
        : readJSON(KEYS.COMMENT_LIKES, {});
    },

    async toggleCommentLike(movieId, commentId) {
      const liked = { ...this.getLikedComments() };
      const willLike = !liked[commentId];
      liked[commentId] = willLike;
      cloud.likedCommentIds = liked;
      writeJSON(KEYS.COMMENT_LIKES, liked);

      // Optimistic likes_count update on cached cloud comment
      const list = cloud.commentsByMovie[movieId];
      if (list) {
        const target = list.find((c) => c.id === commentId);
        if (target) {
          target.likes = Math.max(0, (target.likes || 0) + (willLike ? 1 : -1));
        }
      }

      const sb = getClient();
      const user = this.getCurrentUser();
      if (sb && user && user.id && !String(commentId).startsWith("c-")) {
        try {
          if (willLike) {
            await sb.from("comment_likes").insert({ comment_id: commentId, user_id: user.id });
          } else {
            await sb.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", user.id);
          }
        } catch {
          // keep optimistic
        }
      }
      return willLike;
    },

    // --- Cloud Custom Movies (Admin Panel & TMDB Import) ---
    getCustomMovies() {
      return cloud.customMovies || [];
    },

    async addCustomMovie(input) {
      const sb = getClient();
      const user = this.getCurrentUser();
      if (!sb || !user || !user.id) {
        return { ok: false, error: msg("errLoginRequired", "Увійдіть в акаунт, щоб додавати фільми в хмарний каталог.") };
      }

      const slug =
        "custom-" +
        String(input.originalTitle || input.title || "movie")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 28) +
        "-" +
        Date.now().toString(36);

      const row = {
        id: slug,
        type: input.type === "series" ? "series" : "movie",
        title: String(input.title || "").trim(),
        original_title: String(input.originalTitle || input.title || "").trim(),
        tagline: String(input.tagline || "").trim(),
        poster_url: String(input.poster || "").trim(),
        year: Number(input.year) || new Date().getFullYear(),
        quality: input.quality || "4K UHD",
        age_rating: input.ageRating || "12+",
        country: String(input.country || "США").trim(),
        genres: Array.isArray(input.genres) && input.genres.length ? input.genres : ["Драма"],
        duration_min: Number(input.durationMin) || 110,
        duration: String(input.duration || "1 год 50 хв").trim(),
        rating: Math.max(1, Math.min(10, Number(input.rating) || 8.0)),
        director: String(input.director || "—").trim(),
        cast_list: Array.isArray(input.cast) ? input.cast : [],
        budget: String(input.budget || "—").trim(),
        description: String(input.description || "").trim(),
        trailer_url: String(input.trailerUrl || "").trim(),
        featured: false,
        is_new: true,
        created_by: user.id
      };

      try {
        const { data, error } = await sb.from("custom_movies").insert(row).select("*").single();
        if (error) return { ok: false, error: error.message };
        const mapped = mapDbMovie(data);
        cloud.customMovies = [mapped, ...cloud.customMovies.filter((m) => m.id !== mapped.id)];
        writeJSON(KEYS.CUSTOM_MOVIES, cloud.customMovies);
        emitSync();
        return { ok: true, movie: mapped };
      } catch (err) {
        return { ok: false, error: err.message || "Помилка збереження." };
      }
    },

    async deleteCustomMovie(movieId) {
      const sb = getClient();
      const user = this.getCurrentUser();
      if (!sb || !user || !user.id) return { ok: false, error: msg("errLoginRequired", "Потрібна авторизація.") };

      try {
        const { error } = await sb.from("custom_movies").delete().eq("id", movieId).eq("created_by", user.id);
        if (error) return { ok: false, error: error.message };
        cloud.customMovies = cloud.customMovies.filter((m) => m.id !== movieId);
        writeJSON(KEYS.CUSTOM_MOVIES, cloud.customMovies);
        emitSync();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || "Не вдалося видалити." };
      }
    },

    getTmdbApiKey() {
      try {
        return localStorage.getItem(KEYS.TMDB_KEY) || "";
      } catch {
        return "";
      }
    },
    setTmdbApiKey(key) {
      try {
        localStorage.setItem(KEYS.TMDB_KEY, String(key || "").trim());
      } catch {
        // ignore
      }
    },

    // --- Recent Searches ---
    getRecentSearches() {
      return readJSON(KEYS.RECENT_SEARCHES, []);
    },
    addRecentSearch(query) {
      const clean = String(query || "").trim();
      if (clean.length < 2) return;
      const list = this.getRecentSearches().filter((q) => q.toLowerCase() !== clean.toLowerCase());
      list.unshift(clean);
      writeJSON(KEYS.RECENT_SEARCHES, list.slice(0, 6));
    },
    clearRecentSearches() {
      writeJSON(KEYS.RECENT_SEARCHES, []);
    },

    // --- Visual Preferences (Neon Accent & Star Animation) ---
    getPreferences() {
      const def = { accent: "cyan", stars: true };
      return { ...def, ...readJSON(KEYS.PREFS, {}) };
    },
    setPreferences(partial) {
      const next = { ...this.getPreferences(), ...partial };
      writeJSON(KEYS.PREFS, next);
      return next;
    }
  };
})();
