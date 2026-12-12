(function () {
  const KEYS = {
    SESSION: "filmspace_session_v2",
    WATCHLIST: "filmspace_watchlist_v1",
    WATCHED: "filmspace_watched_v1",
    SERIES_PROGRESS: "filmspace_series_progress_v1",
    HISTORY: "filmspace_history_v1",
    RATINGS: "filmspace_ratings_v1",
    COMMENTS: "filmspace_comments_v1",
    COMMENT_LIKES: "filmspace_comment_likes_v1"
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

  // In-memory cloud caches hydrated from Supabase
  const cloud = {
    ready: false,
    user: readJSON(KEYS.SESSION, null), // { id, username, email, avatar }
    commentsByMovie: {}, // { [movieId]: [comment, ...] }
    allUserComments: [], // [{ movieId, comment }]
    likedCommentIds: {}, // { [commentId]: true }
    communityRatings: {} // { [movieId]: { sum, count } }
  };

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
          .select("id, movie_id, user_id, author, avatar_url, body, likes_count, created_at")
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
        } else {
          cloud.user = null;
          localStorage.removeItem(KEYS.SESSION);
        }
        await hydrateCommunityRatings();
      } catch {
        // stay resilient offline
      }

      cloud.ready = true;
      emitSync();

      // Keep auth state synchronized across tabs / refreshes
      sb.auth.onAuthStateChange(async (_event, session) => {
        if (session && session.user) {
          await hydrateProfile(session.user);
          await hydrateUserData();
        } else {
          cloud.user = null;
          cloud.allUserComments = [];
          localStorage.removeItem(KEYS.SESSION);
        }
        emitSync();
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
        return { ok: false, error: "Хмарний сервер недоступний. Перевірте підключення до інтернету." };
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
        return { ok: false, error: "Хмарний сервер недоступний. Перевірте підключення до інтернету." };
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
      cloud.allUserComments = [];
      localStorage.removeItem(KEYS.SESSION);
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
      if (!clean) return { ok: false, error: "Ім'я не може бути порожнім." };
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: "Увійдіть в акаунт, щоб змінити ім'я." };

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
          reject(new Error("Оберіть файл зображення (PNG, JPG, WebP)."));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Не вдалося прочитати файл."));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("Пошкоджене зображення."));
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
          .then(() => {});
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
          .then(() => hydrateCommunityRatings().then(emitSync));
      }
      return map;
    },

    // --- Shared Comments ---
    getCommentsForMovie(movie) {
      if (cloud.commentsByMovie[movie.id]) {
        return cloud.commentsByMovie[movie.id];
      }
      return readJSON(KEYS.COMMENTS, {})[movie.id] || [];
    },

    async fetchCommentsForMovie(movieId) {
      const sb = getClient();
      if (!sb) return this.getCommentsForMovie({ id: movieId });

      try {
        const { data, error } = await sb
          .from("comments")
          .select("id, movie_id, user_id, author, avatar_url, body, likes_count, created_at")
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

    async addComment(movieId, { author, email, text, avatar = "" }) {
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
            body: cleanText
          };
          const { data, error } = await sb
            .from("comments")
            .insert(payload)
            .select("id, movie_id, user_id, author, avatar_url, body, likes_count, created_at")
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
      if (sb && !String(commentId).startsWith("c-")) {
        try {
          await sb.from("comments").delete().eq("id", commentId);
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
    }
  };
})();
