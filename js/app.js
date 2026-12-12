(function () {
  const MOVIES = window.FILMSPACE_MOVIES || [];
  const COLLECTIONS = window.FILMSPACE_COLLECTIONS || [];
  const Store = window.FilmSpaceStore;
  const I18n = window.FilmSpaceI18n;
  const t = (key, vars) => I18n.t(key, vars);

  const state = {
    view: "catalog", // catalog | detail | profile
    tab: "catalog", // catalog | series | top | new | watchlist | history
    profileTab: "watched", // watched | ratings | comments
    genre: "Усі", // canonical UK key
    quality: "all",
    yearRange: "all",
    minRating: 0,
    collectionId: null,
    personFilter: null,
    sort: "popular",
    search: "",
    activeMovieId: null,
    activeSourceIdx: 0,
    activeSeason: 1,
    activeEpisode: 1,
    heroIdx: 0,
    cinemaMode: false
  };

  let heroTimer = null;
  let trailerMovieId = null;
  let rouletteWinnerId = null;
  let rouletteTimer = null;
  const greetingPhraseIdx = Math.floor(Math.random() * 4);

  // DOM refs
  const els = {
    catalogView: document.getElementById("catalog-view"),
    detailView: document.getElementById("detail-view"),
    profileView: document.getElementById("profile-view"),
    greetingBanner: document.getElementById("greeting-banner"),
    heroStage: document.getElementById("hero-stage"),
    heroSection: document.getElementById("hero-section"),
    hyperspaceCanvas: document.getElementById("hyperspace-canvas"),
    collectionsSection: document.getElementById("collections-section"),
    catalogTitle: document.getElementById("catalog-title"),
    catalogSubtitle: document.getElementById("catalog-subtitle"),
    resultsCount: document.getElementById("results-count"),
    rouletteOpenBtn: document.getElementById("roulette-open-btn"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),
    activeFilterBar: document.getElementById("active-filter-bar"),
    yearSelect: document.getElementById("year-select"),
    ratingSelect: document.getElementById("rating-select"),
    sortSelect: document.getElementById("sort-select"),
    filtersRow: document.getElementById("filters-row"),
    advancedFiltersRow: document.getElementById("advanced-filters-row"),
    genreChips: document.getElementById("genre-chips"),
    qualityChips: document.getElementById("quality-chips"),
    moviesGrid: document.getElementById("movies-grid"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyText: document.getElementById("empty-text"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    searchSubmit: document.getElementById("search-submit"),
    searchDropdown: document.getElementById("search-dropdown"),
    navBtns: document.querySelectorAll(".nav-btn"),
    watchlistBadge: document.getElementById("watchlist-badge"),
    userActions: document.getElementById("user-actions"),
    avatarFileInput: document.getElementById("avatar-file-input"),
    brandLink: document.getElementById("brand-link"),
    cinemaBackdrop: document.getElementById("cinema-backdrop"),
    trailerModal: document.getElementById("trailer-modal"),
    trailerModalTitle: document.getElementById("trailer-modal-title"),
    trailerModalMeta: document.getElementById("trailer-modal-meta"),
    trailerModalIframe: document.getElementById("trailer-modal-iframe"),
    trailerOpenMovieBtn: document.getElementById("trailer-open-movie-btn"),
    rouletteModal: document.getElementById("roulette-modal"),
    rouletteTitle: document.getElementById("roulette-title"),
    rouletteSubtitle: document.getElementById("roulette-subtitle"),
    rouletteBody: document.getElementById("roulette-body"),
    rouletteSpinAgain: document.getElementById("roulette-spin-again"),
    rouletteGoBtn: document.getElementById("roulette-go-btn"),
    toastContainer: document.getElementById("toast-container")
  };

  // --- Utilities ---
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      const locale = I18n.getLang() === "ru" ? "ru-RU" : I18n.getLang() === "en" ? "en-US" : "uk-UA";
      return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return "";
    }
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 2600);
  }

  function getAllGenres() {
    const set = new Set(["Усі"]);
    MOVIES.forEach((m) => m.genres.forEach((g) => set.add(g)));
    return Array.from(set);
  }

  function getRawMovieById(id) {
    return MOVIES.find((m) => m.id === id) || null;
  }

  function getMovieById(id) {
    const raw = getRawMovieById(id);
    return raw ? I18n.localizeMovie(raw) : null;
  }

  function isSeries(movie) {
    return movie && movie.type === "series" && Array.isArray(movie.seasons) && movie.seasons.length > 0;
  }

  function getEffectiveRating(movie) {
    const community = Store.getCommunityRatingStats ? Store.getCommunityRatingStats(movie.id) : { sum: 0, count: 0 };
    if (community.count > 0) {
      const totalVotes = movie.votes + community.count;
      const avg = (movie.rating * movie.votes + community.sum) / totalVotes;
      return { score: avg.toFixed(1), votes: totalVotes };
    }
    const userRating = Store.getUserRating(movie.id);
    if (!userRating) return { score: movie.rating.toFixed(1), votes: movie.votes };
    const totalVotes = movie.votes + 1;
    const avg = (movie.rating * movie.votes + userRating) / totalVotes;
    return { score: avg.toFixed(1), votes: totalVotes };
  }

  function hasActiveFilters() {
    return (
      Boolean(state.search.trim()) ||
      state.genre !== "Усі" ||
      state.quality !== "all" ||
      state.yearRange !== "all" ||
      state.minRating > 0 ||
      Boolean(state.collectionId) ||
      Boolean(state.personFilter)
    );
  }

  function resetAllFilters() {
    state.search = "";
    state.genre = "Усі";
    state.quality = "all";
    state.yearRange = "all";
    state.minRating = 0;
    state.collectionId = null;
    state.personFilter = null;
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    els.yearSelect.value = "all";
    els.ratingSelect.value = "0";
    renderGenreChips();
    els.qualityChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.quality === "all"));
  }

  // --- Static Shell i18n ---
  function applyStaticI18n() {
    document.title = t("pageTitle");

    const navLabels = {
      catalog: t("navCatalog"),
      series: t("navSeries"),
      top: t("navTop"),
      new: t("navNew"),
      history: t("navHistory")
    };
    els.navBtns.forEach((btn) => {
      const key = btn.dataset.nav;
      if (key === "watchlist") {
        btn.childNodes[0].textContent = `${t("navWatchlist")} `;
      } else if (navLabels[key]) {
        btn.textContent = navLabels[key];
      }
    });

    els.searchInput.placeholder = t("searchPlaceholder");
    els.rouletteOpenBtn.textContent = t("rouletteBtn");
    els.clearHistoryBtn.textContent = t("clearHistory");
    els.emptyResetBtn.textContent = t("showAllCatalog");

    const allQualBtn = els.qualityChips.querySelector('[data-quality="all"]');
    if (allQualBtn) allQualBtn.textContent = t("allQualities");

    // Selects & labels
    const yearCtrl = els.yearSelect.closest(".sort-control");
    if (yearCtrl) yearCtrl.querySelector("span").textContent = t("yearsLabel");
    els.yearSelect.options[0].textContent = t("yearsAll");
    els.yearSelect.options[1].textContent = t("years2020s");
    els.yearSelect.options[2].textContent = t("years2010s");
    els.yearSelect.options[3].textContent = t("yearsClassic");

    const ratingCtrl = els.ratingSelect.closest(".sort-control");
    if (ratingCtrl) ratingCtrl.querySelector("span").textContent = t("ratingLabel");
    els.ratingSelect.options[0].textContent = t("ratingAny");
    els.ratingSelect.options[1].textContent = t("ratingFrom", { v: "8.5" });
    els.ratingSelect.options[2].textContent = t("ratingFrom", { v: "8.0" });
    els.ratingSelect.options[3].textContent = t("ratingFrom", { v: "7.0" });

    const sortCtrl = els.sortSelect.closest(".sort-control");
    if (sortCtrl) sortCtrl.querySelector("span").textContent = t("sortLabel");
    els.sortSelect.options[0].textContent = t("sortPopular");
    els.sortSelect.options[1].textContent = t("sortRating");
    els.sortSelect.options[2].textContent = t("sortNewest");
    els.sortSelect.options[3].textContent = t("sortTitle");

    // Modals static buttons
    const trailerCloseBtn = els.trailerModal.querySelector(".fs-modal-foot .secondary-btn");
    if (trailerCloseBtn) trailerCloseBtn.textContent = t("closeBtn");
    els.trailerOpenMovieBtn.textContent = t("goToMovieBtn");
    els.rouletteTitle.textContent = t("rouletteTitle");
    els.rouletteSpinAgain.textContent = t("rouletteSpinAgain");
    els.rouletteGoBtn.textContent = t("rouletteOpenMovie");

    // Footer
    const footerTag = document.querySelector(".footer-brand p");
    if (footerTag) footerTag.textContent = t("footerTagline");
    const footerCopy = document.querySelector(".footer-copy");
    if (footerCopy) footerCopy.textContent = t("footerCopy");
  }

  // --- Gemini-style Greeting Banner ---
  function getTimeSalutation() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return t("salutationMorning");
    if (h >= 12 && h < 18) return t("salutationDay");
    if (h >= 18 && h < 23) return t("salutationEvening");
    return t("salutationNight");
  }

  function renderGreeting() {
    const show = state.tab === "catalog" && !hasActiveFilters();
    els.greetingBanner.hidden = !show;
    if (!show) return;

    const phrases = t("greetingPhrases");
    const phrase = Array.isArray(phrases) ? phrases[greetingPhraseIdx % phrases.length] : phrases;
    const user = Store.getCurrentUser();
    const displayName = user ? user.username : t("guestName");
    els.greetingBanner.innerHTML = `
      <p class="greeting-headline">
        ${escapeHtml(phrase)}, <span class="greeting-name">${escapeHtml(displayName)}</span>
      </p>
      <p class="greeting-sub">
        <span>✦ ${escapeHtml(getTimeSalutation())}</span>
        <span>•</span>
        <span>${escapeHtml(t("greetingSub"))}</span>
      </p>
    `;
  }

  // --- Auth & Avatar Header UI ---
  function renderAvatarInner(name, avatarUrl, fallbackEmoji = null) {
    if (avatarUrl) {
      return `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(name || "Avatar")}">`;
    }
    if (fallbackEmoji) return fallbackEmoji;
    return escapeHtml(getInitials(name));
  }

  function triggerAvatarUpload() {
    els.avatarFileInput.value = "";
    els.avatarFileInput.click();
  }

  function renderUserActions() {
    const user = Store.getCurrentUser();

    if (!user) {
      els.userActions.innerHTML = `<a href="authorization.html" class="auth-btn">${escapeHtml(t("authBtn"))}</a>`;
      return;
    }

    const avatarUrl = user.avatar || "";
    els.userActions.innerHTML = `
      <div class="auth-user-controls">
        <button type="button" class="user-avatar-trigger ${avatarUrl ? "has-photo" : ""}" id="user-avatar-trigger" title="${escapeHtml(avatarUrl ? t("menuChangeAvatar") : t("menuAddAvatar"))}">
          ${avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(user.username)}">` : `<span class="avatar-initials">${escapeHtml(getInitials(user.username))}</span><span class="avatar-add-badge">+</span>`}
        </button>
        <button type="button" class="user-pill" id="user-pill-btn" aria-expanded="false" aria-haspopup="menu">
          <span>${escapeHtml(user.username)}</span>
          <span class="user-caret" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="user-menu" id="user-menu" role="menu" hidden>
        <div class="user-menu-header">
          <div class="user-menu-name">${escapeHtml(user.username)}</div>
          <div class="user-menu-email">${escapeHtml(user.email)}</div>
        </div>
        <button type="button" role="menuitem" data-user-action="profile">${escapeHtml(t("menuProfile"))}</button>
        <button type="button" role="menuitem" data-user-action="avatar">${escapeHtml(avatarUrl ? t("menuChangeAvatar") : t("menuAddAvatar"))}</button>
        ${avatarUrl ? `<button type="button" role="menuitem" data-user-action="remove-avatar">${escapeHtml(t("menuRemoveAvatar"))}</button>` : ""}
        <button type="button" role="menuitem" data-user-action="watchlist">${escapeHtml(t("menuWatchlist"))}</button>
        <button type="button" role="menuitem" data-user-action="history">${escapeHtml(t("menuHistory"))}</button>
        <button type="button" role="menuitem" class="danger-item" data-user-action="logout">${escapeHtml(t("menuLogout"))}</button>
      </div>
    `;

    document.getElementById("user-avatar-trigger").addEventListener("click", (e) => {
      e.stopPropagation();
      triggerAvatarUpload();
    });

    const pillBtn = document.getElementById("user-pill-btn");
    const menu = document.getElementById("user-menu");
    pillBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      pillBtn.setAttribute("aria-expanded", String(willOpen));
    });

    menu.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-user-action]");
      if (!btn) return;
      const action = btn.dataset.userAction;
      menu.hidden = true;
      if (action === "profile") {
        navigateToProfile();
      } else if (action === "avatar") {
        triggerAvatarUpload();
      } else if (action === "remove-avatar") {
        await Store.setAvatar("");
        renderUserActions();
        if (state.view === "detail" && state.activeMovieId) renderDetailView(state.activeMovieId);
        if (state.view === "profile") renderProfileView();
        showToast(t("toastAvatarRemoved"));
      } else if (action === "watchlist") {
        navigateToTab("watchlist");
      } else if (action === "history") {
        navigateToTab("history");
      } else if (action === "logout") {
        await Store.logout();
        renderUserActions();
        renderGreeting();
        if (state.view === "detail" && state.activeMovieId) renderDetailView(state.activeMovieId);
        if (state.view === "profile") renderProfileView();
        showToast(t("toastLoggedOut"));
      }
    });
  }

  function updateWatchlistBadge() {
    const count = Store.getWatchlist().length;
    els.watchlistBadge.textContent = count;
    els.watchlistBadge.hidden = count === 0;
  }

  // --- Navigation & Routing ---
  function navigateToTab(tab) {
    state.view = "catalog";
    state.tab = tab;
    state.activeMovieId = null;
    renderDetailView._fetchedFor = null;
    exitCinemaMode();
    window.location.hash = `#${tab}`;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToProfile() {
    state.view = "profile";
    state.activeMovieId = null;
    exitCinemaMode();
    window.location.hash = "#profile";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToMovie(movieId, scrollToPlayer = false) {
    const movie = getMovieById(movieId);
    if (!movie) return;
    state.view = "detail";
    state.activeMovieId = movieId;
    state.activeSourceIdx = 0;

    if (isSeries(movie)) {
      const prog = Store.getSeriesProgress(movie.id);
      state.activeSeason = prog.season || 1;
      state.activeEpisode = prog.episode || 1;
    }

    exitCinemaMode();
    Store.addToHistory(movieId);
    els.searchDropdown.hidden = true;
    window.location.hash = `#movie/${movieId}`;
    render();
    if (scrollToPlayer) {
      setTimeout(() => {
        const player = document.getElementById("player-section");
        if (player) player.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function filterByPerson(personName) {
    resetAllFilters();
    state.personFilter = personName;
    state.view = "catalog";
    state.tab = "catalog";
    state.activeMovieId = null;
    window.location.hash = "#catalog";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(t("toastPersonFilter", { name: personName }));
  }

  function filterByGenre(genreName) {
    resetAllFilters();
    state.genre = genreName;
    renderGenreChips();
    state.view = "catalog";
    state.tab = "catalog";
    state.activeMovieId = null;
    window.location.hash = "#catalog";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncFromHash() {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash === "profile") {
      state.view = "profile";
      state.activeMovieId = null;
      render();
      return;
    }
    if (hash.startsWith("movie/")) {
      const id = hash.slice("movie/".length);
      const movie = getMovieById(id);
      if (movie) {
        state.view = "detail";
        state.activeMovieId = id;
        state.activeSourceIdx = 0;
        if (isSeries(movie)) {
          const prog = Store.getSeriesProgress(movie.id);
          state.activeSeason = prog.season || 1;
          state.activeEpisode = prog.episode || 1;
        }
        Store.addToHistory(id);
        render();
        return;
      }
    }
    const validTabs = ["catalog", "series", "top", "new", "watchlist", "history"];
    state.view = "catalog";
    state.activeMovieId = null;
    state.tab = validTabs.includes(hash) ? hash : "catalog";
    render();
  }

  // --- Drag-to-Scroll Helper ---
  function attachDragScroll(container) {
    let dragging = false;
    let dragged = false;
    let activePointerId = null;
    let startX = 0;
    let startScroll = 0;
    let lastX = 0;
    let velocity = 0;
    let momentumRaf = null;

    function stopMomentum() {
      if (momentumRaf) {
        cancelAnimationFrame(momentumRaf);
        momentumRaf = null;
      }
    }

    container.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      stopMomentum();
      dragging = true;
      dragged = false;
      activePointerId = e.pointerId;
      startX = e.clientX;
      lastX = e.clientX;
      startScroll = container.scrollLeft;
      velocity = 0;
    });

    container.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!dragged && Math.abs(dx) > 6) {
        dragged = true;
        container.classList.add("is-dragging");
        if (activePointerId !== null) {
          try {
            container.setPointerCapture(activePointerId);
          } catch {
            // ignore
          }
        }
      }
      if (!dragged) return;
      velocity = e.clientX - lastX;
      lastX = e.clientX;
      container.scrollLeft = startScroll - dx;
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      activePointerId = null;
      container.classList.remove("is-dragging");
      if (dragged && Math.abs(velocity) > 1.5) {
        let v = velocity * 1.15;
        function glide() {
          container.scrollLeft -= v;
          v *= 0.92;
          if (Math.abs(v) > 0.4) {
            momentumRaf = requestAnimationFrame(glide);
          } else {
            momentumRaf = null;
          }
        }
        momentumRaf = requestAnimationFrame(glide);
      }
      setTimeout(() => {
        dragged = false;
      }, 40);
    }

    container.addEventListener("pointerup", endDrag);
    container.addEventListener("pointercancel", endDrag);
    container.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          stopMomentum();
          container.scrollBy({ left: e.deltaY * 1.15, behavior: "smooth" });
        }
      },
      { passive: false }
    );

    return {
      wasDragged: () => dragged,
      stopMomentum
    };
  }

  // --- Hero Carousel (Infinite Loop Pop Shop Swipe + Continuous S-Curve Hyperspace Warp) ---
  const FEATURED_RAW = MOVIES.filter((m) => m.featured);
  let heroBuilt = false;
  let heroTrackPos = 1;
  let isHeroWarping = false;
  let warpRafId = null;
  let loopSnapTimer = null;

  function clearWarpTimers() {
    clearTimeout(loopSnapTimer);
    if (warpRafId) {
      cancelAnimationFrame(warpRafId);
      warpRafId = null;
    }
    isHeroWarping = false;
    els.heroStage.classList.remove("is-hyperspace");
    const track = els.heroSection.querySelector(".hero-track");
    if (track) track.classList.remove("is-dragging");
  }

  function hyperspaceEase(tVal) {
    const k = 12;
    const sig = (x) => 1 / (1 + Math.exp(-k * (x - 0.5)));
    const s0 = sig(0);
    const s1 = sig(1);
    const normSig = (sig(tVal) - s0) / (s1 - s0);
    return 0.08 * tVal + 0.92 * normSig;
  }

  function runHyperspaceTransition({ durationMs, fromPos, toPos, direction, onComplete }) {
    const canvas = els.hyperspaceCanvas;
    const track = els.heroSection.querySelector(".hero-track");
    if (!canvas || !track) {
      if (onComplete) onComplete();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width;
    const h = rect.height;

    const streakCount = 72;
    const streaks = Array.from({ length: streakCount }, () => {
      const band = Math.random();
      let y;
      if (band < 0.42) y = 3 + Math.random() * 26;
      else if (band < 0.84) y = h - 29 + Math.random() * 26;
      else y = Math.random() * h;
      return {
        x: Math.random() * w,
        y,
        speed: 0.65 + Math.random() * 1.15,
        width: 1.2 + Math.random() * 1.8,
        isCyan: Math.random() > 0.4
      };
    });

    const start = performance.now();
    els.heroStage.classList.add("is-hyperspace");
    track.classList.add("is-dragging");
    track.classList.remove("is-warping");

    function frame(now) {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / durationMs);

      const eased = hyperspaceEase(p);
      const currentPos = fromPos + (toPos - fromPos) * eased;
      track.style.transform = `translate3d(-${currentPos * 100}%, 0, 0)`;

      ctx.clearRect(0, 0, w, h);
      const intensity = Math.sin(p * Math.PI) * 1.15;

      ctx.lineCap = "round";
      for (let i = 0; i < streaks.length; i++) {
        const s = streaks[i];
        const vx = direction * (6 + 36 * intensity) * s.speed;
        s.x += vx;
        if (direction < 0 && s.x < -160) s.x = w + 20 + Math.random() * 120;
        else if (direction > 0 && s.x > w + 160) s.x = -20 - Math.random() * 120;

        const len = (20 + 130 * intensity) * s.speed;
        const headX = s.x;
        const tailX = s.x - direction * len;

        const grad = ctx.createLinearGradient(headX, s.y, tailX, s.y);
        if (s.isCyan) {
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.98, intensity)})`);
          grad.addColorStop(0.28, `rgba(13, 228, 238, ${Math.min(0.9, intensity * 0.88)})`);
          grad.addColorStop(1, "rgba(13, 228, 238, 0)");
        } else {
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, intensity)})`);
          grad.addColorStop(0.35, `rgba(255, 255, 255, ${Math.min(0.55, intensity * 0.55)})`);
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width * (0.85 + intensity * 0.35);
        ctx.beginPath();
        ctx.moveTo(headX, s.y);
        ctx.lineTo(tailX, s.y);
        ctx.stroke();
      }

      if (p < 1) {
        warpRafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        els.heroStage.classList.remove("is-hyperspace");
        track.classList.remove("is-dragging");
        warpRafId = null;
        if (onComplete) onComplete();
      }
    }

    warpRafId = requestAnimationFrame(frame);
  }

  function jumpTrackSilently(pos) {
    const track = els.heroSection.querySelector(".hero-track");
    if (!track) return;
    heroTrackPos = pos;
    track.classList.add("is-dragging");
    track.classList.remove("is-warping");
    track.style.transform = `translate3d(-${heroTrackPos * 100}%, 0, 0)`;
    void track.offsetWidth;
    track.classList.remove("is-dragging");
  }

  function normalizeLoopIfOnClone() {
    const total = FEATURED_RAW.length;
    if (total <= 1) return;
    if (heroTrackPos === 0) jumpTrackSilently(total);
    else if (heroTrackPos === total + 1) jumpTrackSilently(1);
  }

  function updateHeroPosition(useWarpEase = false, instant = false) {
    const track = els.heroSection.querySelector(".hero-track");
    if (!track) return;
    if (instant) {
      jumpTrackSilently(heroTrackPos);
    } else {
      track.classList.remove("is-dragging");
      track.classList.toggle("is-warping", useWarpEase);
      track.style.transform = `translate3d(-${heroTrackPos * 100}%, 0, 0)`;
    }
    els.heroSection.querySelectorAll(".hero-dot").forEach((dot, i) => {
      dot.classList.toggle("is-active", i === state.heroIdx);
    });
  }

  function updateHeroSaveButtons() {
    els.heroSection.querySelectorAll("[data-hero-save]").forEach((btn) => {
      const id = btn.dataset.heroSave;
      const saved = Store.isInWatchlist(id);
      btn.classList.toggle("is-active", saved);
      btn.textContent = saved ? t("inWatchlist") : t("addWatchlist");
    });
  }

  function stepHeroSlide(step, { hyperspace = false } = {}) {
    const total = FEATURED_RAW.length;
    if (total <= 1) return;
    normalizeLoopIfOnClone();

    const nextTrackPos = heroTrackPos + step;
    const nextLogical = ((state.heroIdx + step) % total + total) % total;

    if (!hyperspace) {
      clearWarpTimers();
      heroTrackPos = nextTrackPos;
      state.heroIdx = nextLogical;
      updateHeroPosition(false);
      loopSnapTimer = setTimeout(normalizeLoopIfOnClone, 600);
      return;
    }

    if (isHeroWarping) return;
    isHeroWarping = true;

    const fromPos = heroTrackPos;
    const direction = step > 0 ? -1 : 1;
    heroTrackPos = nextTrackPos;
    state.heroIdx = nextLogical;
    els.heroSection.querySelectorAll(".hero-dot").forEach((dot, i) => {
      dot.classList.toggle("is-active", i === state.heroIdx);
    });

    runHyperspaceTransition({
      durationMs: 1350,
      fromPos,
      toPos: nextTrackPos,
      direction,
      onComplete: () => {
        normalizeLoopIfOnClone();
        isHeroWarping = false;
      }
    });
  }

  function goToHeroDot(targetIdx) {
    const total = FEATURED_RAW.length;
    if (total <= 1) return;
    clearWarpTimers();
    normalizeLoopIfOnClone();
    const target = ((targetIdx % total) + total) % total;
    state.heroIdx = target;
    heroTrackPos = target + 1;
    updateHeroPosition(false);
  }

  function renderHeroSlideHTML(rawMovie) {
    const movie = I18n.localizeMovie(rawMovie);
    const saved = Store.isInWatchlist(movie.id);
    const { score } = getEffectiveRating(movie);
    return `
      <div class="hero-slide" data-slide-id="${escapeHtml(movie.id)}">
        <div class="hero-backdrop" style="background-image: url('${escapeHtml(movie.poster)}')"></div>
        <div class="hero-gradient"></div>
        <div class="hero-content">
          <div class="hero-info">
            <div class="hero-kicker">${escapeHtml(isSeries(movie) ? t("heroKickerSeries") : t("heroKicker"))}</div>
            <h2 class="hero-title">${escapeHtml(movie.title)}</h2>
            <p class="hero-tagline">${escapeHtml(movie.tagline)}</p>
            <div class="hero-meta">
              <span class="badge badge-rating">★ ${score}</span>
              <span class="badge badge-quality">${escapeHtml(movie.quality)}</span>
              <span class="badge badge-neutral">${movie.year}</span>
              <span class="badge badge-neutral">${escapeHtml(movie.duration)}</span>
              <span class="badge badge-neutral">${escapeHtml(movie.ageRating)}</span>
            </div>
            <p class="hero-desc">${escapeHtml(movie.description)}</p>
            <div class="hero-actions">
              <button type="button" class="primary-btn" data-hero-watch="${escapeHtml(movie.id)}">${escapeHtml(t("watchNow"))}</button>
              <button type="button" class="secondary-btn" data-hero-details="${escapeHtml(movie.id)}">${escapeHtml(t("details"))}</button>
              <button type="button" class="secondary-btn ${saved ? "is-active" : ""}" data-hero-save="${escapeHtml(movie.id)}">
                ${escapeHtml(saved ? t("inWatchlist") : t("addWatchlist"))}
              </button>
            </div>
          </div>
          <div class="hero-poster-wrap">
            <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" draggable="false">
          </div>
        </div>
      </div>
    `;
  }

  function buildHeroDOM() {
    const loopedSlides =
      FEATURED_RAW.length > 1
        ? [FEATURED_RAW[FEATURED_RAW.length - 1], ...FEATURED_RAW, FEATURED_RAW[0]]
        : FEATURED_RAW;

    els.heroSection.innerHTML = `
      <div class="hero-viewport" id="hero-viewport">
        <div class="hero-track">
          ${loopedSlides.map((movie) => renderHeroSlideHTML(movie)).join("")}
        </div>
      </div>
      <div class="hero-controls">
        <div class="hero-dots" role="tablist">
          ${FEATURED_RAW.map((raw, i) => {
            const m = I18n.localizeMovie(raw);
            return `
            <button
              type="button"
              class="hero-dot ${i === state.heroIdx ? "is-active" : ""}"
              data-hero-idx="${i}"
              aria-label="${escapeHtml(m.title)}"
            ></button>
          `;
          }).join("")}
        </div>
        <div class="hero-arrows">
          <button type="button" class="icon-circle-btn" id="hero-prev" aria-label="Previous">‹</button>
          <button type="button" class="icon-circle-btn" id="hero-next" aria-label="Next">›</button>
        </div>
      </div>
    `;

    els.heroSection.querySelectorAll("[data-hero-watch]").forEach((btn) => {
      btn.addEventListener("click", () => navigateToMovie(btn.dataset.heroWatch, true));
    });
    els.heroSection.querySelectorAll("[data-hero-details]").forEach((btn) => {
      btn.addEventListener("click", () => navigateToMovie(btn.dataset.heroDetails, false));
    });
    els.heroSection.querySelectorAll("[data-hero-save]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const movie = getMovieById(btn.dataset.heroSave);
        if (!movie) return;
        const { added } = Store.toggleWatchlist(movie.id);
        updateWatchlistBadge();
        updateHeroSaveButtons();
        renderCatalogGrid();
        showToast(t(added ? "toastAddedWatchlist" : "toastRemovedWatchlist", { t: movie.title }));
      });
    });

    const track = els.heroSection.querySelector(".hero-track");
    track.addEventListener("transitionend", (e) => {
      if (e.target !== track || e.propertyName !== "transform") return;
      clearTimeout(loopSnapTimer);
      normalizeLoopIfOnClone();
    });

    document.getElementById("hero-prev").addEventListener("click", () => {
      stepHeroSlide(-1, { hyperspace: false });
      restartHeroAutoplay();
    });
    document.getElementById("hero-next").addEventListener("click", () => {
      stepHeroSlide(1, { hyperspace: false });
      restartHeroAutoplay();
    });
    els.heroSection.querySelectorAll(".hero-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        goToHeroDot(Number(dot.dataset.heroIdx));
        restartHeroAutoplay();
      });
    });

    const viewport = document.getElementById("hero-viewport");
    let dragging = false;
    let startX = 0;
    let deltaX = 0;

    viewport.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, a")) return;
      clearWarpTimers();
      normalizeLoopIfOnClone();
      stopHeroAutoplay();
      dragging = true;
      startX = e.clientX;
      deltaX = 0;
      viewport.classList.add("is-dragging");
      track.classList.add("is-dragging");
      viewport.setPointerCapture(e.pointerId);
    });

    viewport.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      deltaX = e.clientX - startX;
      const w = viewport.clientWidth || 1;
      const pct = (deltaX / w) * 100;
      track.style.transform = `translate3d(${-heroTrackPos * 100 + pct}%, 0, 0)`;
    });

    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove("is-dragging");
      track.classList.remove("is-dragging");
      const threshold = Math.min(90, (viewport.clientWidth || 300) * 0.16);
      if (deltaX < -threshold) stepHeroSlide(1, { hyperspace: false });
      else if (deltaX > threshold) stepHeroSlide(-1, { hyperspace: false });
      else updateHeroPosition(false);
      restartHeroAutoplay();
    }

    viewport.addEventListener("pointerup", finishDrag);
    viewport.addEventListener("pointercancel", finishDrag);

    heroBuilt = true;
    heroTrackPos = FEATURED_RAW.length > 1 ? state.heroIdx + 1 : 0;
    updateHeroPosition(false, true);
  }

  function renderHero() {
    const showHero = state.tab === "catalog" && !hasActiveFilters() && FEATURED_RAW.length > 0;
    els.heroStage.hidden = !showHero;
    if (!showHero) {
      stopHeroAutoplay();
      clearWarpTimers();
      return;
    }

    if (!heroBuilt) {
      buildHeroDOM();
    } else {
      updateHeroSaveButtons();
      heroTrackPos = FEATURED_RAW.length > 1 ? state.heroIdx + 1 : 0;
      updateHeroPosition(false, true);
    }

    startHeroAutoplay();
  }

  function startHeroAutoplay() {
    if (heroTimer) return;
    heroTimer = setInterval(() => {
      if (state.view !== "catalog" || els.heroStage.hidden || isHeroWarping) return;
      stepHeroSlide(1, { hyperspace: true });
    }, 5500);
  }

  function stopHeroAutoplay() {
    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }
  }

  function restartHeroAutoplay() {
    stopHeroAutoplay();
    startHeroAutoplay();
  }

  // --- Themed Collections Strip ---
  function renderCollections() {
    const show = state.tab === "catalog" && !state.search.trim() && !state.personFilter;
    els.collectionsSection.hidden = !show;
    if (!show) return;

    els.collectionsSection.innerHTML = `
      <div class="collections-header">
        <h2>${escapeHtml(t("collectionsTitle"))}</h2>
        <div class="similar-arrows">
          <button type="button" class="icon-circle-btn" id="col-prev" aria-label="Prev">‹</button>
          <button type="button" class="icon-circle-btn" id="col-next" aria-label="Next">›</button>
        </div>
      </div>
      <div class="collections-strip" id="collections-strip">
        ${COLLECTIONS.map((rawCol) => {
          const col = I18n.localizeCollection(rawCol);
          const stackPosters = col.ids
            .slice(0, 3)
            .map((id) => getMovieById(id))
            .filter(Boolean);
          const isActive = state.collectionId === col.id;
          return `
            <button
              type="button"
              class="collection-card ${isActive ? "is-active" : ""}"
              data-collection-id="${escapeHtml(col.id)}"
              style="background: ${col.accent}, rgba(10, 15, 32, 0.72);"
            >
              <div class="collection-info">
                <span class="collection-count">${escapeHtml(t("titlesCount", { n: col.ids.length }))}</span>
                <div class="collection-title">${escapeHtml(col.title)}</div>
                <div class="collection-sub">${escapeHtml(col.subtitle)}</div>
              </div>
              <div class="collection-posters-stack" aria-hidden="true">
                ${stackPosters.map((m) => `<img src="${escapeHtml(m.poster)}" alt="" loading="lazy">`).join("")}
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `;

    const strip = document.getElementById("collections-strip");
    const dragCtl = attachDragScroll(strip);

    strip.querySelectorAll(".collection-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (dragCtl.wasDragged()) {
          e.preventDefault();
          return;
        }
        const cid = card.dataset.collectionId;
        state.collectionId = state.collectionId === cid ? null : cid;
        renderGreeting();
        renderHero();
        renderCollections();
        renderCatalogGrid();
      });
    });

    document.getElementById("col-prev").addEventListener("click", () => {
      dragCtl.stopMomentum();
      strip.scrollBy({ left: -320, behavior: "smooth" });
    });
    document.getElementById("col-next").addEventListener("click", () => {
      dragCtl.stopMomentum();
      strip.scrollBy({ left: 320, behavior: "smooth" });
    });
  }

  // --- Quick Trailer Preview Modal ---
  function openTrailerModal(movie) {
    if (!movie) return;
    const loc = I18n.localizeMovie(movie);
    trailerMovieId = loc.id;
    const src = (loc.sources && loc.sources[0]) || null;
    els.trailerModalTitle.textContent = `${loc.title} ${t("trailerModalSuffix")}`;
    els.trailerModalMeta.textContent = `${loc.year} • ★ ${loc.rating.toFixed(1)} • ${loc.genres
      .slice(0, 3)
      .map((g) => I18n.translateGenre(g))
      .join(", ")}`;
    els.trailerModalIframe.src = src ? `${src.url}?autoplay=1&rel=0` : "";
    els.trailerModal.hidden = false;
  }

  function closeTrailerModal() {
    els.trailerModal.hidden = true;
    els.trailerModalIframe.src = "";
    trailerMovieId = null;
  }

  // --- Random Movie Roulette Modal ---
  function renderRouletteCard(rawMovie, spinning = false) {
    const movie = I18n.localizeMovie(rawMovie);
    els.rouletteBody.innerHTML = `
      <div class="roulette-poster-frame ${spinning ? "is-spinning" : ""}">
        <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}">
      </div>
      <div class="roulette-result-title">${escapeHtml(movie.title)}</div>
      <div class="roulette-result-meta">
        <span class="badge badge-rating">★ ${movie.rating.toFixed(1)}</span>
        <span class="badge badge-quality">${escapeHtml(movie.quality)}</span>
        <span class="badge badge-neutral">${movie.year}</span>
        ${isSeries(movie) ? `<span class="badge badge-neutral">${escapeHtml(t("seriesTag"))}</span>` : ""}
      </div>
      ${
        !spinning
          ? `<p class="roulette-result-desc">${escapeHtml(movie.description)}</p>`
          : `<p class="roulette-result-desc">${escapeHtml(t("rouletteSpinning"))}</p>`
      }
    `;
  }

  function spinRoulette() {
    clearTimeout(rouletteTimer);
    let pool = getFilteredMovies();
    if (pool.length < 2) pool = MOVIES;

    els.rouletteModal.hidden = false;
    els.rouletteGoBtn.disabled = true;
    els.rouletteSpinAgain.disabled = true;
    els.rouletteSubtitle.textContent =
      state.genre !== "Усі"
        ? t("rouletteSpinningGenre", { g: I18n.translateGenre(state.genre) })
        : t("rouletteSpinningAll");

    const totalTicks = 14;
    let tick = 0;
    let lastPick = null;

    function step() {
      let pick = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && pick === lastPick) {
        pick = pool[(pool.indexOf(pick) + 1) % pool.length];
      }
      lastPick = pick;
      tick++;

      const done = tick >= totalTicks;
      renderRouletteCard(pick, !done);

      if (!done) {
        const delay = 55 + tick * 15;
        rouletteTimer = setTimeout(step, delay);
      } else {
        rouletteWinnerId = pick.id;
        els.rouletteGoBtn.disabled = false;
        els.rouletteSpinAgain.disabled = false;
        els.rouletteSubtitle.textContent = t("rouletteDone");
      }
    }

    step();
  }

  function closeRouletteModal() {
    clearTimeout(rouletteTimer);
    els.rouletteModal.hidden = true;
  }

  // --- Movie Card HTML ---
  function createMovieCard(rawMovie) {
    const movie = I18n.localizeMovie(rawMovie);
    const saved = Store.isInWatchlist(movie.id);
    const watched = Store.isWatched(movie.id);
    const { score } = getEffectiveRating(movie);
    const card = document.createElement("article");
    card.className = "movie-card";
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", movie.title);

    card.innerHTML = `
      <div class="movie-poster-box">
        <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy">
        <div class="poster-badges">
          <div class="poster-badges-left">
            <span class="poster-pill rating">★ ${score}</span>
            ${isSeries(movie) ? `<span class="poster-pill series-pill">${escapeHtml(t("seriesBadge"))}</span>` : ""}
            ${watched ? `<span class="poster-pill watched-pill">${escapeHtml(t("watchedBadge"))}</span>` : ""}
          </div>
          <span class="poster-pill quality">${escapeHtml(movie.quality.replace(" UHD", ""))}</span>
        </div>
        <div class="poster-overlay">
          <div class="play-circle" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z"/>
            </svg>
          </div>
          <button type="button" class="card-trailer-btn">${escapeHtml(t("trailerBtn"))}</button>
        </div>
        <button
          type="button"
          class="card-bookmark-btn ${saved ? "is-saved" : ""}"
          aria-label="${escapeHtml(saved ? t("inWatchlist") : t("addWatchlist"))}"
          title="${escapeHtml(saved ? t("inWatchlist") : t("addWatchlist"))}"
        >
          ${saved ? "★" : "☆"}
        </button>
      </div>
      <div class="movie-card-body">
        <h3 class="movie-card-title">${escapeHtml(movie.title)}</h3>
        <div class="movie-card-meta">
          <span>${movie.year}</span>
          <span>•</span>
          <span>${escapeHtml(movie.duration)}</span>
        </div>
        <div class="movie-card-genres">${escapeHtml(movie.genres.slice(0, 2).map((g) => I18n.translateGenre(g)).join(", "))}</div>
      </div>
    `;

    card.addEventListener("click", (e) => {
      if (e.target.closest(".card-bookmark-btn") || e.target.closest(".card-trailer-btn")) return;
      navigateToMovie(movie.id);
    });

    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (document.activeElement.closest(".card-bookmark-btn, .card-trailer-btn")) return;
        e.preventDefault();
        navigateToMovie(movie.id);
      }
    });

    card.querySelector(".card-trailer-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openTrailerModal(movie);
    });

    card.querySelector(".card-bookmark-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      const { added } = Store.toggleWatchlist(movie.id);
      updateWatchlistBadge();
      showToast(t(added ? "toastAddedWatchlist" : "toastRemovedWatchlist", { t: movie.title }));
      if (state.view === "detail" && state.activeMovieId) {
        renderDetailView(state.activeMovieId);
      } else if (state.view === "profile") {
        renderProfileView();
      } else {
        renderHero();
        renderCatalogGrid();
      }
    });

    return card;
  }

  // --- Catalog Filtering & Rendering ---
  function renderGenreChips() {
    const genres = getAllGenres();
    els.genreChips.innerHTML = genres
      .map(
        (g) => `
      <button type="button" class="chip ${state.genre === g ? "is-active" : ""}" data-genre="${escapeHtml(g)}">
        ${escapeHtml(I18n.translateGenre(g))}
      </button>
    `
      )
      .join("");

    els.genreChips.querySelectorAll(".chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.genre = btn.dataset.genre;
        renderGenreChips();
        renderGreeting();
        renderHero();
        renderCatalogGrid();
      });
    });
  }

  function renderActiveFilterBar() {
    const chips = [];
    if (state.collectionId) {
      const rawCol = COLLECTIONS.find((c) => c.id === state.collectionId);
      if (rawCol) {
        const col = I18n.localizeCollection(rawCol);
        chips.push(`<span class="active-filter-chip">${escapeHtml(t("chipCollection", { v: col.title }))} <button type="button" data-clear-filter="collection" aria-label="Clear">&times;</button></span>`);
      }
    }
    if (state.personFilter) {
      chips.push(`<span class="active-filter-chip">${escapeHtml(t("chipPerson", { v: state.personFilter }))} <button type="button" data-clear-filter="person" aria-label="Clear">&times;</button></span>`);
    }
    if (state.yearRange !== "all") {
      const labels = { "2020s": t("years2020s"), "2010s": t("years2010s"), classic: t("yearsClassic") };
      chips.push(`<span class="active-filter-chip">${escapeHtml(t("chipYear", { v: labels[state.yearRange] }))} <button type="button" data-clear-filter="year" aria-label="Clear">&times;</button></span>`);
    }
    if (state.minRating > 0) {
      chips.push(`<span class="active-filter-chip">${escapeHtml(t("chipRating", { v: state.minRating }))} <button type="button" data-clear-filter="rating" aria-label="Clear">&times;</button></span>`);
    }

    els.activeFilterBar.hidden = chips.length === 0;
    els.activeFilterBar.innerHTML = chips.join("");

    els.activeFilterBar.querySelectorAll("[data-clear-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const type = btn.dataset.clearFilter;
        if (type === "collection") state.collectionId = null;
        if (type === "person") state.personFilter = null;
        if (type === "year") {
          state.yearRange = "all";
          els.yearSelect.value = "all";
        }
        if (type === "rating") {
          state.minRating = 0;
          els.ratingSelect.value = "0";
        }
        renderGreeting();
        renderHero();
        renderCollections();
        renderCatalogGrid();
      });
    });
  }

  function getFilteredMovies() {
    let list = [...MOVIES];

    if (state.tab === "series") {
      list = list.filter((m) => isSeries(m));
    } else if (state.tab === "top") {
      list = list.filter((m) => m.rating >= 8.0);
    } else if (state.tab === "new") {
      list = list.filter((m) => m.isNew || m.year >= 2021);
    } else if (state.tab === "watchlist") {
      const savedIds = Store.getWatchlist();
      list = savedIds.map((id) => getRawMovieById(id)).filter(Boolean);
    } else if (state.tab === "history") {
      const historyItems = Store.getHistory();
      list = historyItems.map((h) => getRawMovieById(h.id)).filter(Boolean);
    }

    if (state.collectionId) {
      const col = COLLECTIONS.find((c) => c.id === state.collectionId);
      if (col) list = list.filter((m) => col.ids.includes(m.id));
    }

    if (state.personFilter) {
      const pLower = state.personFilter.toLowerCase();
      list = list.filter((m) => {
        const loc = I18n.localizeMovie(m);
        return (
          m.director.toLowerCase().includes(pLower) ||
          loc.director.toLowerCase().includes(pLower) ||
          m.cast.some((actor) => actor.toLowerCase().includes(pLower))
        );
      });
    }

    const q = state.search.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => I18n.getSearchHaystack(m).includes(q));
    }

    if (state.genre !== "Усі") {
      list = list.filter((m) => m.genres.includes(state.genre));
    }

    if (state.quality !== "all") {
      list = list.filter((m) => m.quality === state.quality);
    }

    if (state.yearRange === "2020s") {
      list = list.filter((m) => m.year >= 2020);
    } else if (state.yearRange === "2010s") {
      list = list.filter((m) => m.year >= 2010 && m.year <= 2019);
    } else if (state.yearRange === "classic") {
      list = list.filter((m) => m.year < 2010);
    }

    if (state.minRating > 0) {
      list = list.filter((m) => m.rating >= state.minRating);
    }

    if (state.tab !== "history") {
      const langLocale = I18n.getLang() === "ru" ? "ru" : I18n.getLang() === "en" ? "en" : "uk";
      if (state.sort === "rating" || (state.tab === "top" && state.sort === "popular")) {
        list.sort((a, b) => b.rating - a.rating);
      } else if (state.sort === "newest") {
        list.sort((a, b) => b.year - a.year || b.rating - a.rating);
      } else if (state.sort === "title") {
        list.sort((a, b) =>
          I18n.localizeMovie(a).title.localeCompare(I18n.localizeMovie(b).title, langLocale)
        );
      } else {
        list.sort((a, b) => b.votes - a.votes);
      }
    }

    return list;
  }

  function renderCatalogGrid() {
    const tabMeta = {
      catalog: { title: t("tabCatalogTitle"), subtitle: t("tabCatalogSub") },
      series: { title: t("tabSeriesTitle"), subtitle: t("tabSeriesSub") },
      top: { title: t("tabTopTitle"), subtitle: t("tabTopSub") },
      new: { title: t("tabNewTitle"), subtitle: t("tabNewSub") },
      watchlist: { title: t("tabWatchlistTitle"), subtitle: t("tabWatchlistSub") },
      history: { title: t("tabHistoryTitle"), subtitle: t("tabHistorySub") }
    };

    const meta = tabMeta[state.tab] || tabMeta.catalog;
    if (state.search.trim()) {
      els.catalogTitle.textContent = t("searchResultsTitle", { q: state.search.trim() });
    } else if (state.personFilter) {
      els.catalogTitle.textContent = t("filmographyTitle", { name: state.personFilter });
    } else if (state.collectionId) {
      const rawCol = COLLECTIONS.find((c) => c.id === state.collectionId);
      els.catalogTitle.textContent = rawCol ? I18n.localizeCollection(rawCol).title : meta.title;
    } else {
      els.catalogTitle.textContent = meta.title;
    }
    els.catalogSubtitle.textContent = meta.subtitle;

    renderActiveFilterBar();

    const movies = getFilteredMovies();
    els.resultsCount.textContent = t("foundCount", { n: movies.length });
    els.clearHistoryBtn.hidden = !(state.tab === "history" && Store.getHistory().length > 0);
    const hideFilters = state.tab === "history" && Store.getHistory().length === 0;
    els.filtersRow.hidden = hideFilters;
    els.advancedFiltersRow.hidden = hideFilters;

    els.moviesGrid.innerHTML = "";

    if (movies.length === 0) {
      els.emptyState.hidden = false;
      if (state.tab === "watchlist" && !hasActiveFilters()) {
        els.emptyTitle.textContent = t("emptyWatchlistTitle");
        els.emptyText.textContent = t("emptyWatchlistText");
      } else if (state.tab === "history" && !hasActiveFilters()) {
        els.emptyTitle.textContent = t("emptyHistoryTitle");
        els.emptyText.textContent = t("emptyHistoryText");
      } else {
        els.emptyTitle.textContent = t("emptyDefaultTitle");
        els.emptyText.textContent = t("emptyDefaultText");
      }
      return;
    }

    els.emptyState.hidden = true;
    const frag = document.createDocumentFragment();
    movies.forEach((m) => frag.appendChild(createMovieCard(m)));
    els.moviesGrid.appendChild(frag);
  }

  // --- Movie / Series Detail View ---
  function renderDetailView(movieId) {
    const movie = getMovieById(movieId);
    if (!movie) {
      navigateToTab("catalog");
      return;
    }

    const saved = Store.isInWatchlist(movie.id);
    const watched = Store.isWatched(movie.id);
    const userRating = Store.getUserRating(movie.id);
    const { score, votes } = getEffectiveRating(movie);
    const currentUser = Store.getCurrentUser();
    const comments = Store.getCommentsForMovie(movie);
    const likedMap = Store.getLikedComments();
    const seriesMode = isSeries(movie);

    let activePlayerUrl = (movie.sources[state.activeSourceIdx] || movie.sources[0]).url;
    let activePlayerTitle = `${movie.title} — ${(movie.sources[state.activeSourceIdx] || movie.sources[0]).label}`;
    let seriesProgress = null;
    let currentSeasonObj = null;

    if (seriesMode) {
      seriesProgress = Store.getSeriesProgress(movie.id);
      currentSeasonObj = movie.seasons.find((s) => s.number === state.activeSeason) || movie.seasons[0];
      const epObj =
        currentSeasonObj.episodes.find((ep) => ep.number === state.activeEpisode) || currentSeasonObj.episodes[0];
      state.activeSeason = currentSeasonObj.number;
      state.activeEpisode = epObj.number;
      activePlayerUrl = epObj.url;
      activePlayerTitle = `${movie.title} — ${t("seasonLabel", { n: currentSeasonObj.number })}, ${t("episodeLabel", { n: epObj.number })}: ${epObj.title}`;
    }

    const directors = movie.director.split(",").map((d) => d.trim()).filter(Boolean);

    const similarIds = new Set(movie.similar || []);
    const primarySimilar = (movie.similar || []).map((id) => getMovieById(id)).filter(Boolean);
    const extraSimilar = MOVIES.filter(
      (m) => m.id !== movie.id && !similarIds.has(m.id) && m.genres.some((g) => movie.genres.includes(g))
    ).map((m) => I18n.localizeMovie(m));
    const fallbackSimilar = MOVIES.filter(
      (m) => m.id !== movie.id && !similarIds.has(m.id) && !extraSimilar.some((ex) => ex.id === m.id)
    ).map((m) => I18n.localizeMovie(m));
    const similarMovies = [...primarySimilar, ...extraSimilar, ...fallbackSimilar].slice(0, 8);

    els.detailView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="detail-back-btn">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">
          ${escapeHtml(seriesMode ? t("navSeries") : t("navCatalog"))} / ${escapeHtml(I18n.translateGenre(movie.genres[0] || "Драма"))} / <strong>${escapeHtml(movie.title)}</strong>
        </div>
      </div>

      <div class="detail-hero">
        <div class="detail-poster-col">
          <div class="preview-poster">
            <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}">
          </div>

          <div class="rating-box">
            <div class="rating-box-top">
              <span class="rating-score">★ ${score} / 10</span>
              <span class="rating-votes">${escapeHtml(t("votesCount", { n: votes }))}</span>
            </div>
            <div class="star-row" id="star-row" role="radiogroup">
              ${Array.from({ length: 10 }, (_, idx) => {
                const val = idx + 1;
                return `<button type="button" class="star-btn ${val <= userRating ? "is-lit" : ""}" data-star="${val}" aria-label="${val}/10">★</button>`;
              }).join("")}
            </div>
            <div class="rating-hint" id="rating-hint">
              ${escapeHtml(userRating ? t("yourRating", { v: userRating }) : t("rateHint"))}
            </div>
          </div>
        </div>

        <div class="detail-info-col">
          <h1>${escapeHtml(movie.title)}</h1>
          <p class="detail-original-title">${escapeHtml(movie.originalTitle)} • ${movie.year}${seriesMode ? ` • ${escapeHtml(t("seriesTag"))}` : ""}</p>

          <div class="detail-badges">
            <span class="badge badge-quality">${escapeHtml(movie.quality)}</span>
            <span class="badge badge-neutral">${escapeHtml(movie.ageRating)}</span>
            <span class="badge badge-neutral">${escapeHtml(movie.duration)}</span>
            ${movie.genres
              .map(
                (g) =>
                  `<button type="button" class="badge badge-neutral clickable-badge" data-filter-genre="${escapeHtml(g)}">${escapeHtml(I18n.translateGenre(g))}</button>`
              )
              .join("")}
          </div>

          <div class="detail-actions">
            <button type="button" class="primary-btn" id="detail-watch-btn">${escapeHtml(seriesMode ? t("watchEpisodeBtn", { s: state.activeSeason, e: state.activeEpisode }) : t("watchOnline"))}</button>
            <button type="button" class="secondary-btn ${saved ? "is-active" : ""}" id="detail-save-btn">
              ${escapeHtml(saved ? t("inWatchlist") : t("addWatchlist"))}
            </button>
            <button type="button" class="secondary-btn ${watched ? "is-watched" : ""}" id="detail-watched-btn">
              ${escapeHtml(watched ? t("watchedBadge") : t("markWatched"))}
            </button>
            <button type="button" class="secondary-btn" id="detail-share-btn">${escapeHtml(t("shareBtn"))}</button>
          </div>

          <div class="detail-about">
            <div>
              <h2>${escapeHtml(t(seriesMode ? "aboutSeries" : "aboutFilm", { t: movie.title }))}</h2>
              <p>${escapeHtml(movie.description)}</p>
            </div>
            ${movie.tagline ? `<p class="detail-tagline-quote">«${escapeHtml(movie.tagline)}»</p>` : ""}
          </div>
        </div>
      </div>

      <div class="specs-grid">
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specQuality"))}</span>
          <span class="spec-value">${escapeHtml(movie.quality)}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specYear"))}</span>
          <span class="spec-value">${movie.year}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specCountry"))}</span>
          <span class="spec-value">${escapeHtml(movie.country)}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specDuration"))}</span>
          <span class="spec-value">${escapeHtml(movie.duration)}</span>
        </div>
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specDirector"))}</span>
          <div class="person-links">
            ${directors
              .map(
                (d) =>
                  `<button type="button" class="person-chip" data-filter-person="${escapeHtml(d)}">${escapeHtml(d)}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="spec-item">
          <span class="spec-label">${escapeHtml(t("specBudget"))}</span>
          <span class="spec-value">${escapeHtml(movie.budget)}</span>
        </div>
        <div class="spec-item full-span">
          <span class="spec-label">${escapeHtml(t("specCast"))}</span>
          <div class="person-links">
            ${movie.cast
              .map(
                (actor) =>
                  `<button type="button" class="person-chip" data-filter-person="${escapeHtml(actor)}">${escapeHtml(actor)}</button>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <!-- Player Section -->
      <section class="player-section ${state.cinemaMode ? "is-cinema" : ""}" id="player-section">
        ${
          seriesMode
            ? `
          <div class="series-selector">
            <div class="series-selector-top">
              <div class="season-tabs" role="tablist">
                ${movie.seasons
                  .map(
                    (s) => `
                  <button
                    type="button"
                    class="chip ${s.number === state.activeSeason ? "is-active" : ""}"
                    data-season-num="${s.number}"
                  >${escapeHtml(t("seasonLabel", { n: s.number }))}</button>
                `
                  )
                  .join("")}
              </div>
              <span class="series-progress-label">
                ${escapeHtml(t("currentlySelected", { s: state.activeSeason, e: state.activeEpisode }))}${seriesProgress && seriesProgress.watchedEps.length ? escapeHtml(t("watchedEpisodesCount", { n: seriesProgress.watchedEps.length })) : ""}
              </span>
            </div>
            <div class="episodes-grid">
              ${currentSeasonObj.episodes
                .map((ep) => {
                  const key = `S${currentSeasonObj.number}E${ep.number}`;
                  const isEpActive = ep.number === state.activeEpisode;
                  const isEpWatched = seriesProgress && seriesProgress.watchedEps.includes(key);
                  return `
                    <button
                      type="button"
                      class="episode-card ${isEpActive ? "is-active" : ""}"
                      data-episode-num="${ep.number}"
                    >
                      <div class="episode-card-top">
                        <span>${escapeHtml(t("episodeLabel", { n: ep.number }))} · ${escapeHtml(ep.duration)}</span>
                        ${isEpWatched ? `<span class="episode-watched-mark">✓</span>` : ""}
                      </div>
                      <span class="episode-card-title">${escapeHtml(ep.title)}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>
        `
            : ""
        }

        <div class="player-header">
          <div class="player-tabs" role="tablist">
            ${
              seriesMode
                ? `<span class="badge badge-quality">▶ ${escapeHtml(activePlayerTitle)}</span>`
                : movie.sources
                    .map(
                      (src, idx) => `
                  <button
                    type="button"
                    class="chip ${idx === state.activeSourceIdx ? "is-active" : ""}"
                    data-source-idx="${idx}"
                  >
                    ${escapeHtml(src.label)} · ${escapeHtml(src.voice)}
                  </button>
                `
                    )
                    .join("")
            }
          </div>
          <div class="player-controls-right">
            <select class="quality-select" id="player-quality">
              <option value="2160p" ${movie.quality.includes("4K") ? "selected" : ""}>4K (2160p)</option>
              <option value="1080p" ${!movie.quality.includes("4K") ? "selected" : ""}>Full HD (1080p)</option>
              <option value="720p">HD (720p)</option>
            </select>
            <button type="button" class="secondary-btn ${state.cinemaMode ? "is-active" : ""}" id="cinema-mode-btn">
              ${escapeHtml(state.cinemaMode ? t("cinemaOff") : t("cinemaOn"))}
            </button>
          </div>
        </div>
        <div class="film-frame">
          <iframe
            src="${escapeHtml(activePlayerUrl)}?rel=0"
            title="${escapeHtml(activePlayerTitle)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          ></iframe>
        </div>
      </section>

      <!-- Similar Movies Carousel -->
      ${
        similarMovies.length
          ? `
        <section class="similar-section">
          <div class="similar-header">
            <h2>${escapeHtml(t("similarMovies"))}</h2>
            <div class="similar-arrows">
              <button type="button" class="icon-circle-btn" id="similar-prev" aria-label="Prev">‹</button>
              <button type="button" class="icon-circle-btn" id="similar-next" aria-label="Next">›</button>
            </div>
          </div>
          <div class="similar-carousel" id="similar-carousel"></div>
        </section>
      `
          : ""
      }

      <!-- Comments Section -->
      <section class="comment-section">
        <div class="comments-header">
          <h2>${escapeHtml(t("commentsTitle"))} <span class="comments-count-pill">${comments.length}</span></h2>
        </div>

        <div class="comment-form-wrap">
          <div class="comment-avatar-badge" aria-hidden="true">
            ${renderAvatarInner(currentUser ? currentUser.username : "", Store.getAvatar(), currentUser ? null : "👤")}
          </div>
          <form class="comment-form" id="comment-form" novalidate>
            <div class="name-email">
              <div class="input-group">
                <input
                  type="text"
                  id="comment-username"
                  name="username"
                  required
                  placeholder=" "
                  value="${currentUser ? escapeHtml(currentUser.username) : ""}"
                >
                <label for="comment-username">${escapeHtml(t("yourName"))}</label>
              </div>
              <div class="input-group">
                <input
                  type="email"
                  id="comment-email"
                  name="email"
                  required
                  placeholder=" "
                  value="${currentUser ? escapeHtml(currentUser.email) : ""}"
                >
                <label for="comment-email">${escapeHtml(t("yourEmail"))}</label>
              </div>
            </div>
            <div class="input-group">
              <textarea id="comment-text" name="comment" rows="2" required placeholder=" "></textarea>
              <label for="comment-text">${escapeHtml(t("commentPlaceholder"))}</label>
            </div>
            <button type="submit" class="submit-btn">${escapeHtml(t("addCommentBtn"))}</button>
          </form>
        </div>

        <div class="comments-list" id="comments-list">
          ${
            comments.length === 0
              ? `<p class="comments-empty">${escapeHtml(t("commentsEmpty"))}</p>`
              : comments
                  .map((c) => {
                    const isLiked = !!likedMap[c.id];
                    const likesCount = Number(c.likes) || 0;
                    return `
              <article class="comment-item">
                <div class="comment-item-avatar" aria-hidden="true">${renderAvatarInner(c.author, c.avatar || "")}</div>
                <div class="comment-item-body">
                  <div class="comment-item-top">
                    <span class="comment-author">${escapeHtml(c.author)}</span>
                    <span class="comment-date">${escapeHtml(formatDate(c.date))}</span>
                  </div>
                  <p class="comment-text">${escapeHtml(c.text)}</p>
                  <div class="comment-actions">
                    <button type="button" class="comment-action-btn ${isLiked ? "is-liked" : ""}" data-like-id="${escapeHtml(c.id)}">
                      👍 ${likesCount}
                    </button>
                    ${
                      c.isOwn
                        ? `<button type="button" class="comment-action-btn delete-btn" data-delete-id="${escapeHtml(c.id)}">${escapeHtml(t("deleteBtn"))}</button>`
                        : ""
                    }
                  </div>
                </div>
              </article>
            `;
                  })
                  .join("")
          }
        </div>
      </section>
    `;

    // Detail events
    document.getElementById("detail-back-btn").addEventListener("click", () => navigateToTab(state.tab));

    document.getElementById("detail-watch-btn").addEventListener("click", () => {
      if (seriesMode) {
        Store.setSeriesEpisode(movie.id, state.activeSeason, state.activeEpisode);
      }
      document.getElementById("player-section").scrollIntoView({ behavior: "smooth", block: "center" });
    });

    document.getElementById("detail-save-btn").addEventListener("click", () => {
      const { added } = Store.toggleWatchlist(movie.id);
      updateWatchlistBadge();
      renderDetailView(movie.id);
      showToast(t(added ? "toastAddedWatchlist" : "toastRemovedWatchlist", { t: movie.title }));
    });

    document.getElementById("detail-watched-btn").addEventListener("click", () => {
      const { watched: isNowWatched } = Store.toggleWatched(movie.id);
      renderDetailView(movie.id);
      showToast(isNowWatched ? t("toastMarkedWatched", { t: movie.title }) : t("toastUnmarkedWatched"));
    });

    document.getElementById("detail-share-btn").addEventListener("click", async () => {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        showToast(t("toastCopied"));
      } catch {
        showToast(t("toastCopiedFallback"));
      }
    });

    els.detailView.querySelectorAll("[data-filter-genre]").forEach((btn) => {
      btn.addEventListener("click", () => filterByGenre(btn.dataset.filterGenre));
    });
    els.detailView.querySelectorAll("[data-filter-person]").forEach((btn) => {
      btn.addEventListener("click", () => filterByPerson(btn.dataset.filterPerson));
    });

    if (seriesMode) {
      els.detailView.querySelectorAll("[data-season-num]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.activeSeason = Number(btn.dataset.seasonNum);
          state.activeEpisode = 1;
          Store.setSeriesEpisode(movie.id, state.activeSeason, state.activeEpisode);
          renderDetailView(movie.id);
        });
      });

      els.detailView.querySelectorAll("[data-episode-num]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.activeEpisode = Number(btn.dataset.episodeNum);
          Store.setSeriesEpisode(movie.id, state.activeSeason, state.activeEpisode);
          renderDetailView(movie.id);
          showToast(`${t("seasonLabel", { n: state.activeSeason })}, ${t("episodeLabel", { n: state.activeEpisode })}`);
        });
      });
    }

    const starRow = document.getElementById("star-row");
    const ratingHint = document.getElementById("rating-hint");
    const starBtns = Array.from(starRow.querySelectorAll(".star-btn"));

    function paintStars(limit) {
      starBtns.forEach((btn) => btn.classList.toggle("is-lit", Number(btn.dataset.star) <= limit));
    }

    starBtns.forEach((btn) => {
      const val = Number(btn.dataset.star);
      btn.addEventListener("mouseenter", () => {
        paintStars(val);
        ratingHint.textContent = t("setRatingHint", { v: val });
      });
      btn.addEventListener("click", () => {
        Store.setUserRating(movie.id, val);
        renderDetailView(movie.id);
        showToast(t("toastRated", { t: movie.title, v: val }));
      });
    });

    starRow.addEventListener("mouseleave", () => {
      const cur = Store.getUserRating(movie.id);
      paintStars(cur);
      ratingHint.textContent = cur ? t("yourRating", { v: cur }) : t("rateHint");
    });

    els.detailView.querySelectorAll("[data-source-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeSourceIdx = Number(btn.dataset.sourceIdx);
        renderDetailView(movie.id);
      });
    });

    document.getElementById("player-quality").addEventListener("change", (e) => {
      showToast(t("toastQualityChanged", { q: e.target.value }));
    });

    document.getElementById("cinema-mode-btn").addEventListener("click", () => {
      state.cinemaMode = !state.cinemaMode;
      els.cinemaBackdrop.hidden = !state.cinemaMode;
      renderDetailView(movie.id);
    });

    const similarCarousel = document.getElementById("similar-carousel");
    if (similarCarousel) {
      const dragCtl = attachDragScroll(similarCarousel);

      similarMovies.forEach((m) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "similar-poster-card";
        card.setAttribute("aria-label", m.title);
        card.innerHTML = `
          <div class="similar-poster-img">
            <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy" draggable="false">
          </div>
          <span class="similar-poster-title">${escapeHtml(m.title)}</span>
        `;
        card.addEventListener("click", (e) => {
          if (dragCtl.wasDragged()) {
            e.preventDefault();
            return;
          }
          navigateToMovie(m.id);
        });
        similarCarousel.appendChild(card);
      });

      const prevBtn = document.getElementById("similar-prev");
      const nextBtn = document.getElementById("similar-next");
      if (prevBtn && nextBtn) {
        const getScrollStep = () => Math.max(240, similarCarousel.clientWidth * 0.65);
        prevBtn.addEventListener("click", () => {
          dragCtl.stopMomentum();
          similarCarousel.scrollBy({ left: -getScrollStep(), behavior: "smooth" });
        });
        nextBtn.addEventListener("click", () => {
          dragCtl.stopMomentum();
          similarCarousel.scrollBy({ left: getScrollStep(), behavior: "smooth" });
        });
      }
    }

    document.getElementById("comment-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const author = document.getElementById("comment-username").value.trim();
      const email = document.getElementById("comment-email").value.trim();
      const text = document.getElementById("comment-text").value.trim();

      if (!author || !email || !text) {
        showToast(t("toastFillComment"));
        return;
      }
      if (!email.includes("@")) {
        showToast(t("toastInvalidEmail"));
        return;
      }

      const submitBtn = e.target.querySelector(".submit-btn");
      if (submitBtn) submitBtn.disabled = true;
      await Store.addComment(movie.id, { author, email, text, avatar: Store.getAvatar() });
      renderDetailView(movie.id);
      showToast(t("toastCommentAdded"));
    });

    document.getElementById("comments-list").addEventListener("click", async (e) => {
      const likeBtn = e.target.closest("[data-like-id]");
      if (likeBtn) {
        await Store.toggleCommentLike(movie.id, likeBtn.dataset.likeId);
        renderDetailView(movie.id);
        return;
      }
      const delBtn = e.target.closest("[data-delete-id]");
      if (delBtn) {
        await Store.deleteComment(movie.id, delBtn.dataset.deleteId);
        renderDetailView(movie.id);
        showToast(t("toastCommentDeleted"));
      }
    });

    // Refresh shared comments from Supabase once per detail visit
    if (Store.fetchCommentsForMovie && renderDetailView._fetchedFor !== movie.id) {
      renderDetailView._fetchedFor = movie.id;
      Store.fetchCommentsForMovie(movie.id).then(() => {
        if (state.view === "detail" && state.activeMovieId === movie.id) {
          renderDetailView(movie.id);
        }
      });
    }
  }

  // --- Personal Profile View (#profile) ---
  function computeProfileStats() {
    const watchedIds = Store.getWatched();
    const watchlistIds = Store.getWatchlist();
    const ratingsMap = Store.getUserRatings();
    const seriesProgMap = Store.getAllSeriesProgress();

    let totalMinutes = 0;
    const genreCounts = {};

    function countGenres(movie, weight = 1) {
      if (!movie) return;
      movie.genres.forEach((g) => {
        genreCounts[g] = (genreCounts[g] || 0) + weight;
      });
    }

    watchedIds.forEach((id) => {
      const m = getRawMovieById(id);
      if (!m) return;
      totalMinutes += m.durationMin || 100;
      countGenres(m, 2);
    });

    Object.keys(seriesProgMap).forEach((seriesId) => {
      const m = getRawMovieById(seriesId);
      const eps = (seriesProgMap[seriesId] && seriesProgMap[seriesId].watchedEps) || [];
      if (m && eps.length && !watchedIds.includes(seriesId)) {
        totalMinutes += eps.length * (m.durationMin || 45);
        countGenres(m, 1);
      }
    });

    watchlistIds.forEach((id) => countGenres(getRawMovieById(id), 1));
    Object.keys(ratingsMap).forEach((id) => countGenres(getRawMovieById(id), 2));

    let favoriteGenre = t("favGenreEmpty");
    let bestCount = 0;
    Object.entries(genreCounts).forEach(([g, c]) => {
      if (c > bestCount) {
        bestCount = c;
        favoriteGenre = I18n.translateGenre(g);
      }
    });

    return {
      watchedCount: watchedIds.length,
      hoursWatched: (totalMinutes / 60).toFixed(1),
      watchlistCount: watchlistIds.length,
      ratingsCount: Object.keys(ratingsMap).length,
      favoriteGenre
    };
  }

  function renderProfileView() {
    const user = Store.getCurrentUser();
    const stats = computeProfileStats();
    const watchedMovies = Store.getWatched().map((id) => getRawMovieById(id)).filter(Boolean);
    const ratingsEntries = Object.entries(Store.getUserRatings())
      .map(([id, score]) => ({ movie: getMovieById(id), score }))
      .filter((item) => item.movie);
    const userComments = Store.getAllUserComments()
      .map((entry) => ({ ...entry, movie: getMovieById(entry.movieId) }))
      .filter((entry) => entry.movie);

    els.profileView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="profile-back-btn">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">Film Space / <strong>${escapeHtml(t("profileTitle"))}</strong></div>
      </div>

      <div class="profile-header-card">
        <div class="profile-identity">
          <button type="button" class="profile-avatar-lg" id="profile-avatar-btn">
            ${user ? renderAvatarInner(user.username, user.avatar || "") : "👤"}
          </button>
          <div>
            <div class="profile-name-row">
              <h1>${user ? escapeHtml(user.username) : escapeHtml(t("guestProfileName"))}</h1>
              <span class="badge badge-quality">${escapeHtml(t("favGenre", { g: stats.favoriteGenre }))}</span>
            </div>
            <p class="profile-email">${user ? escapeHtml(user.email) : escapeHtml(t("guestProfileHint"))}</p>
            ${
              user
                ? `
              <form class="profile-edit-form" id="profile-name-form">
                <input type="text" id="profile-name-input" value="${escapeHtml(user.username)}" required>
                <button type="submit" class="secondary-btn">${escapeHtml(t("saveName"))}</button>
                <button type="button" class="secondary-btn" id="profile-change-avatar-btn">${escapeHtml(t("changePhoto"))}</button>
              </form>
            `
                : `<div style="margin-top: 12px;"><a href="authorization.html" class="primary-btn" style="text-decoration:none;">${escapeHtml(t("loginRegisterBtn"))}</a></div>`
            }
          </div>
        </div>
      </div>

      <div class="profile-stats-grid">
        <div class="stat-card">
          <div class="stat-value">${stats.watchedCount}</div>
          <div class="stat-label">${escapeHtml(t("statWatched"))}</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${escapeHtml(t("hoursShort", { n: stats.hoursWatched }))}</div>
          <div class="stat-label">${escapeHtml(t("statHours"))}</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${stats.watchlistCount}</div>
          <div class="stat-label">${escapeHtml(t("statWatchlist"))}</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${stats.ratingsCount}</div>
          <div class="stat-label">${escapeHtml(t("statRatings"))}</div>
        </div>
      </div>

      <div class="profile-tabs" role="tablist">
        <button type="button" class="chip ${state.profileTab === "watched" ? "is-active" : ""}" data-profile-tab="watched">
          ${escapeHtml(t("profileTabWatched", { n: watchedMovies.length }))}
        </button>
        <button type="button" class="chip ${state.profileTab === "ratings" ? "is-active" : ""}" data-profile-tab="ratings">
          ${escapeHtml(t("profileTabRatings", { n: ratingsEntries.length }))}
        </button>
        <button type="button" class="chip ${state.profileTab === "comments" ? "is-active" : ""}" data-profile-tab="comments">
          ${escapeHtml(t("profileTabComments", { n: userComments.length }))}
        </button>
      </div>

      <div id="profile-tab-content"></div>
    `;

    document.getElementById("profile-back-btn").addEventListener("click", () => navigateToTab("catalog"));

    const avatarBtn = document.getElementById("profile-avatar-btn");
    if (user) {
      avatarBtn.addEventListener("click", triggerAvatarUpload);
      document.getElementById("profile-change-avatar-btn").addEventListener("click", triggerAvatarUpload);
      document.getElementById("profile-name-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const val = document.getElementById("profile-name-input").value;
        const res = await Store.updateUsername(val);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        renderUserActions();
        renderProfileView();
        showToast(t("toastNameUpdated"));
      });
    } else {
      avatarBtn.addEventListener("click", () => {
        window.location.href = "authorization.html";
      });
    }

    els.profileView.querySelectorAll("[data-profile-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.profileTab = btn.dataset.profileTab;
        renderProfileView();
      });
    });

    const content = document.getElementById("profile-tab-content");

    if (state.profileTab === "watched") {
      if (watchedMovies.length === 0) {
        content.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("profileWatchedEmpty"))}</h2><p>${escapeHtml(t("profileWatchedEmptySub"))}</p></div>`;
      } else {
        const grid = document.createElement("div");
        grid.className = "movies-grid";
        watchedMovies.forEach((m) => grid.appendChild(createMovieCard(m)));
        content.appendChild(grid);
      }
    } else if (state.profileTab === "ratings") {
      if (ratingsEntries.length === 0) {
        content.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("profileRatingsEmpty"))}</h2><p>${escapeHtml(t("profileRatingsEmptySub"))}</p></div>`;
      } else {
        content.innerHTML = `<div class="profile-list">
          ${ratingsEntries
            .map(
              ({ movie, score }) => `
            <div class="profile-row-card" data-open-movie="${escapeHtml(movie.id)}">
              <div class="profile-row-left">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}">
                <div>
                  <div class="profile-row-title">${escapeHtml(movie.title)}</div>
                  <div class="profile-row-sub">${movie.year} • ${escapeHtml(movie.genres.map((g) => I18n.translateGenre(g)).join(", "))}</div>
                </div>
              </div>
              <span class="badge badge-rating">${escapeHtml(t("yourScoreBadge", { v: score }))}</span>
            </div>
          `
            )
            .join("")}
        </div>`;
      }
    } else if (state.profileTab === "comments") {
      if (userComments.length === 0) {
        content.innerHTML = `<div class="empty-state"><h2>${escapeHtml(t("profileCommentsEmpty"))}</h2><p>${escapeHtml(t("profileCommentsEmptySub"))}</p></div>`;
      } else {
        content.innerHTML = `<div class="profile-list">
          ${userComments
            .map(
              ({ movie, comment }) => `
            <div class="profile-row-card" data-open-movie="${escapeHtml(movie.id)}">
              <div class="profile-row-left">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}">
                <div>
                  <div class="profile-row-title">${escapeHtml(movie.title)}</div>
                  <div class="profile-row-sub">«${escapeHtml(comment.text)}»</div>
                </div>
              </div>
              <span class="comment-date">${escapeHtml(formatDate(comment.date))}</span>
            </div>
          `
            )
            .join("")}
        </div>`;
      }
    }

    content.querySelectorAll("[data-open-movie]").forEach((row) => {
      row.addEventListener("click", () => navigateToMovie(row.dataset.openMovie));
    });
  }

  function exitCinemaMode() {
    state.cinemaMode = false;
    els.cinemaBackdrop.hidden = true;
  }

  // --- Instant Live Search Dropdown ---
  function renderSearchDropdown() {
    const raw = els.searchInput.value;
    const q = raw.trim().toLowerCase();
    els.searchClear.hidden = raw.length === 0;

    if (!q) {
      els.searchDropdown.hidden = true;
      return;
    }

    const matches = MOVIES.filter((m) => I18n.getSearchHaystack(m).includes(q)).slice(0, 6);

    if (matches.length === 0) {
      els.searchDropdown.innerHTML = `<div class="search-empty">${escapeHtml(t("searchEmpty", { q }))}</div>`;
    } else {
      els.searchDropdown.innerHTML = matches
        .map((rawM) => {
          const m = I18n.localizeMovie(rawM);
          return `
        <button type="button" class="search-item" data-movie-id="${escapeHtml(m.id)}">
          <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}">
          <div class="search-item-info">
            <div class="search-item-title">${escapeHtml(m.title)}${isSeries(m) ? ` (${escapeHtml(t("seriesTag"))})` : ""}</div>
            <div class="search-item-meta">${m.year} • ★ ${m.rating.toFixed(1)} • ${escapeHtml(m.genres.slice(0, 2).map((g) => I18n.translateGenre(g)).join(", "))}</div>
          </div>
        </button>
      `;
        })
        .join("");

      els.searchDropdown.querySelectorAll(".search-item").forEach((item) => {
        item.addEventListener("click", () => navigateToMovie(item.dataset.movieId));
      });
    }

    els.searchDropdown.hidden = false;
  }

  // --- Main Render Orchestrator ---
  function render() {
    applyStaticI18n();
    renderUserActions();
    renderGenreChips();

    els.navBtns.forEach((btn) => {
      btn.classList.toggle("is-active", state.view === "catalog" && btn.dataset.nav === state.tab);
    });
    updateWatchlistBadge();

    els.catalogView.hidden = state.view !== "catalog";
    els.detailView.hidden = state.view !== "detail";
    els.profileView.hidden = state.view !== "profile";

    if (state.view === "detail" && state.activeMovieId) {
      stopHeroAutoplay();
      renderDetailView(state.activeMovieId);
    } else if (state.view === "profile") {
      stopHeroAutoplay();
      renderProfileView();
    } else {
      renderGreeting();
      renderHero();
      renderCollections();
      renderCatalogGrid();
    }
  }

  // --- Auto Language Change Listener ---
  I18n.onChange(() => {
    heroBuilt = false;
    clearWarpTimers();
    render();
  });

  // --- Global Event Listeners ---
  els.brandLink.addEventListener("click", (e) => {
    e.preventDefault();
    resetAllFilters();
    els.searchDropdown.hidden = true;
    navigateToTab("catalog");
  });

  els.navBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.collectionId = null;
      state.personFilter = null;
      navigateToTab(btn.dataset.nav);
    });
  });

  els.qualityChips.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.quality = btn.dataset.quality;
      els.qualityChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c === btn));
      renderGreeting();
      renderHero();
      renderCatalogGrid();
    });
  });

  els.yearSelect.addEventListener("change", () => {
    state.yearRange = els.yearSelect.value;
    renderGreeting();
    renderHero();
    renderCatalogGrid();
  });

  els.ratingSelect.addEventListener("change", () => {
    state.minRating = Number(els.ratingSelect.value) || 0;
    renderGreeting();
    renderHero();
    renderCatalogGrid();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    renderCatalogGrid();
  });

  els.rouletteOpenBtn.addEventListener("click", spinRoulette);
  els.rouletteSpinAgain.addEventListener("click", spinRoulette);
  els.rouletteGoBtn.addEventListener("click", () => {
    const id = rouletteWinnerId;
    closeRouletteModal();
    if (id) navigateToMovie(id);
  });

  els.trailerOpenMovieBtn.addEventListener("click", () => {
    const id = trailerMovieId;
    closeTrailerModal();
    if (id) navigateToMovie(id);
  });

  document.querySelectorAll("[data-close-modal='trailer']").forEach((el) => {
    el.addEventListener("click", closeTrailerModal);
  });
  document.querySelectorAll("[data-close-modal='roulette']").forEach((el) => {
    el.addEventListener("click", closeRouletteModal);
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    Store.clearHistory();
    renderCatalogGrid();
    showToast(t("toastHistoryCleared"));
  });

  els.emptyResetBtn.addEventListener("click", () => {
    resetAllFilters();
    navigateToTab("catalog");
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderSearchDropdown();
    if (state.view === "catalog") {
      renderGreeting();
      renderHero();
      renderCollections();
      renderCatalogGrid();
    }
  });

  els.searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      els.searchDropdown.hidden = true;
      if (state.view !== "catalog") {
        state.view = "catalog";
        state.tab = "catalog";
        state.activeMovieId = null;
        window.location.hash = "#catalog";
        render();
      }
    } else if (e.key === "Escape") {
      els.searchDropdown.hidden = true;
    }
  });

  els.searchSubmit.addEventListener("click", () => {
    els.searchDropdown.hidden = true;
    if (state.view !== "catalog") {
      state.view = "catalog";
      state.tab = "catalog";
      state.activeMovieId = null;
      window.location.hash = "#catalog";
      render();
    } else {
      renderGreeting();
      renderHero();
      renderCollections();
      renderCatalogGrid();
    }
  });

  els.searchClear.addEventListener("click", () => {
    els.searchInput.value = "";
    state.search = "";
    els.searchClear.hidden = true;
    els.searchDropdown.hidden = true;
    if (state.view === "catalog") {
      renderGreeting();
      renderHero();
      renderCollections();
      renderCatalogGrid();
    }
    els.searchInput.focus();
  });

  els.cinemaBackdrop.addEventListener("click", () => {
    exitCinemaMode();
    if (state.view === "detail" && state.activeMovieId) renderDetailView(state.activeMovieId);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-box")) {
      els.searchDropdown.hidden = true;
    }
    const userMenu = document.getElementById("user-menu");
    if (userMenu && !e.target.closest(".user-actions")) {
      userMenu.hidden = true;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.trailerModal.hidden) closeTrailerModal();
      if (!els.rouletteModal.hidden) closeRouletteModal();
      if (state.cinemaMode) {
        exitCinemaMode();
        if (state.view === "detail" && state.activeMovieId) renderDetailView(state.activeMovieId);
      }
    }
  });

  els.avatarFileInput.addEventListener("change", async () => {
    const file = els.avatarFileInput.files && els.avatarFileInput.files[0];
    if (!file) return;
    try {
      const dataUrl = await Store.compressAvatarFile(file);
      await Store.setAvatar(dataUrl);
      renderUserActions();
      if (state.view === "detail" && state.activeMovieId) renderDetailView(state.activeMovieId);
      if (state.view === "profile") renderProfileView();
      showToast(t("toastAvatarUpdated"));
    } catch (err) {
      showToast(err.message || "Error");
    }
  });

  els.heroSection.addEventListener("mouseenter", stopHeroAutoplay);
  els.heroSection.addEventListener("mouseleave", startHeroAutoplay);

  window.addEventListener("hashchange", syncFromHash);

  // --- Cloud Sync & Boot ---
  if (Store.onSync) {
    Store.onSync(() => {
      heroBuilt = false;
      render();
    });
  }
  els.searchClear.hidden = els.searchInput.value.length === 0;
  syncFromHash();
  if (Store.initCloud) {
    Store.initCloud();
  }
})();
