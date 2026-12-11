(function () {
  const KEYS = {
    USERS: "filmspace_users_v1",
    SESSION: "filmspace_session_v1",
    GUEST_AVATAR: "filmspace_guest_avatar_v1",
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
      // Ignore storage quota errors
    }
  }

  window.FilmSpaceStore = {
    // --- Auth ---
    getUsers() {
      return readJSON(KEYS.USERS, []);
    },
    getCurrentUser() {
      return readJSON(KEYS.SESSION, null);
    },
    registerUser({ username, email, password, birthDate, avatar = "" }) {
      const users = this.getUsers();
      const normalizedEmail = email.trim().toLowerCase();
      if (users.some((u) => u.email === normalizedEmail)) {
        return { ok: false, error: "Користувач із такою електронною поштою вже існує." };
      }
      const newUser = {
        id: "u-" + Date.now(),
        username: username.trim(),
        email: normalizedEmail,
        password,
        birthDate,
        avatar: avatar || "",
        createdAt: new Date().toISOString()
      };
      users.push(newUser);
      writeJSON(KEYS.USERS, users);
      const session = { id: newUser.id, username: newUser.username, email: newUser.email, avatar: newUser.avatar };
      writeJSON(KEYS.SESSION, session);
      return { ok: true, user: session };
    },
    loginUser({ email, password }) {
      const users = this.getUsers();
      const normalizedEmail = email.trim().toLowerCase();
      const found = users.find((u) => u.email === normalizedEmail && u.password === password);
      if (!found) {
        return { ok: false, error: "Невірна електронна пошта або пароль." };
      }
      const session = { id: found.id, username: found.username, email: found.email, avatar: found.avatar || "" };
      writeJSON(KEYS.SESSION, session);
      return { ok: true, user: session };
    },
    logout() {
      localStorage.removeItem(KEYS.SESSION);
    },
    updateUsername(newName) {
      const clean = String(newName || "").trim();
      if (!clean) return { ok: false, error: "Ім'я не може бути порожнім." };
      const user = this.getCurrentUser();
      if (!user) return { ok: false, error: "Увійдіть в акаунт, щоб змінити ім'я." };
      user.username = clean;
      writeJSON(KEYS.SESSION, user);
      const users = this.getUsers().map((u) => (u.id === user.id ? { ...u, username: clean } : u));
      writeJSON(KEYS.USERS, users);
      return { ok: true, user };
    },
    getAvatar() {
      const user = this.getCurrentUser();
      return user && user.avatar ? user.avatar : "";
    },
    setAvatar(dataUrl) {
      const user = this.getCurrentUser();
      if (user) {
        user.avatar = dataUrl || "";
        writeJSON(KEYS.SESSION, user);
        const users = this.getUsers().map((u) => (u.id === user.id ? { ...u, avatar: user.avatar } : u));
        writeJSON(KEYS.USERS, users);
      } else {
        writeJSON(KEYS.GUEST_AVATAR, dataUrl || "");
      }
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
            const size = 180;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            resolve(canvas.toDataURL("image/jpeg", 0.84));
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
    },
    clearHistory() {
      writeJSON(KEYS.HISTORY, []);
    },

    // --- Ratings ---
    getUserRatings() {
      return readJSON(KEYS.RATINGS, {});
    },
    getUserRating(movieId) {
      return this.getUserRatings()[movieId] || 0;
    },
    setUserRating(movieId, value) {
      const map = this.getUserRatings();
      map[movieId] = value;
      writeJSON(KEYS.RATINGS, map);
      return map;
    },

    // --- Comments ---
    getUserCommentsMap() {
      return readJSON(KEYS.COMMENTS, {});
    },
    getCommentsForMovie(movie) {
      return this.getUserCommentsMap()[movie.id] || [];
    },
    getAllUserComments() {
      const map = this.getUserCommentsMap();
      const result = [];
      Object.keys(map).forEach((movieId) => {
        (map[movieId] || []).forEach((comment) => {
          result.push({ movieId, comment });
        });
      });
      result.sort((a, b) => new Date(b.comment.date) - new Date(a.comment.date));
      return result;
    },
    addComment(movieId, { author, email, text, avatar = "" }) {
      const map = this.getUserCommentsMap();
      const list = map[movieId] || [];
      const item = {
        id: "c-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        author: author.trim(),
        email: email.trim(),
        text: text.trim(),
        avatar: avatar || "",
        date: new Date().toISOString(),
        likes: 0,
        isOwn: true
      };
      list.unshift(item);
      map[movieId] = list;
      writeJSON(KEYS.COMMENTS, map);
      return item;
    },
    deleteComment(movieId, commentId) {
      const map = this.getUserCommentsMap();
      if (!map[movieId]) return;
      map[movieId] = map[movieId].filter((c) => c.id !== commentId);
      writeJSON(KEYS.COMMENTS, map);
    },
    getLikedComments() {
      return readJSON(KEYS.COMMENT_LIKES, {});
    },
    toggleCommentLike(commentId) {
      const liked = this.getLikedComments();
      liked[commentId] = !liked[commentId];
      writeJSON(KEYS.COMMENT_LIKES, liked);
      return liked[commentId];
    }
  };
})();
