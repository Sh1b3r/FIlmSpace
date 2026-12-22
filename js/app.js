(function () {
  const MOVIES = window.FILMSPACE_MOVIES || [];
  const COLLECTIONS = window.FILMSPACE_COLLECTIONS || [];
  const Store = window.FilmSpaceStore;
  const I18n = window.FilmSpaceI18n;
  const CatalogAPI = window.FilmSpaceCatalogAPI;
  const SearchEngine = window.FilmSpaceSearch;
  const t = (key, vars) => I18n.t(key, vars);

  const globalState = {
    feedKey: "",
    feedItems: [],
    feedSkip: 0,
    feedHasMore: true,
    feedLoading: false,
    feedSeq: 0,
    searchQuery: "",
    searchItems: [],
    searchCorrected: null,
    searchCorrectionReason: null,
    searchLoading: false,
    searchDebounceTimer: null,
    searchSeq: 0,
    searchActiveIdx: -1,
    personQuery: "",
    personItems: [],
    detailSeq: 0
  };

  const state = {
    view: "catalog", // catalog | detail | profile | admin
    tab: "catalog", // catalog | series | top | new | watchlist | history
    profileTab: "watched", // watched | ratings | comments
    adminTab: "manual", // manual | tmdb
    commentSort: "newest", // newest | popular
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
  let deferredInstallPrompt = null;
  let lastHandledHash = null;
  let activeModalEl = null;
  let modalReturnFocusEl = null;
  let gridDebounceTimer = null;
  let localDupIndex = null;
  let localDupCount = -1;
  const hydratingMissingIds = new Set();
  const greetingPhraseIdx = Math.floor(Math.random() * 4);

  // DOM refs
  const els = {
    catalogView: document.getElementById("catalog-view"),
    siteHeader: document.querySelector(".site-header"),
    detailView: document.getElementById("detail-view"),
    profileView: document.getElementById("profile-view"),
    adminView: document.getElementById("admin-view"),
    pwaInstallBtn: document.getElementById("pwa-install-btn"),
    footerAdminBtn: document.getElementById("footer-admin-btn"),
    greetingBanner: document.getElementById("greeting-banner"),
    heroStage: document.getElementById("hero-stage"),
    heroSection: document.getElementById("hero-section"),
    hyperspaceCanvas: document.getElementById("hyperspace-canvas"),
    continueSection: document.getElementById("continue-section"),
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
    catalogLoadMore: document.getElementById("catalog-load-more"),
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
    posterLightbox: document.getElementById("poster-lightbox"),
    lightboxTitle: document.getElementById("lightbox-title"),
    lightboxSub: document.getElementById("lightbox-sub"),
    lightboxImg: document.getElementById("lightbox-img"),
    toastContainer: document.getElementById("toast-container")
  };

  function applyAtmospherePrefs() {
    if (!Store.getPreferences) return;
    const prefs = Store.getPreferences();
    if (prefs.accent && prefs.accent !== "cyan") {
      document.body.dataset.accent = prefs.accent;
    } else {
      delete document.body.dataset.accent;
    }
    document.body.classList.toggle("no-stars", prefs.stars === false);
  }

  function getFocusableIn(container) {
    if (!container) return [];
    return Array.from(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hidden && el.offsetParent !== null);
  }

  function openModal(modalEl) {
    if (!modalEl) return;
    if (!activeModalEl) {
      modalReturnFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    activeModalEl = modalEl;
    modalEl.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => {
      const focusable = getFocusableIn(modalEl);
      if (focusable[0]) focusable[0].focus();
    });
  }

  function closeModal(modalEl) {
    if (!modalEl || modalEl.hidden) return;
    modalEl.hidden = true;
    const stillOpen = [els.trailerModal, els.rouletteModal, els.posterLightbox].find((m) => m && !m.hidden);
    activeModalEl = stillOpen || null;
    if (!activeModalEl) {
      document.body.classList.remove("modal-open");
      if (modalReturnFocusEl && modalReturnFocusEl.isConnected) {
        modalReturnFocusEl.focus();
      }
      modalReturnFocusEl = null;
    }
  }

  function openPosterLightbox(movie) {
    if (!movie || !els.posterLightbox) return;
    els.lightboxTitle.textContent = movie.title;
    els.lightboxSub.textContent = `${movie.originalTitle} • ${movie.year} • ${movie.quality}`;
    els.lightboxImg.dataset.poster = "1";
    els.lightboxImg.dataset.fallbackPoster = movie.poster || "";
    els.lightboxImg.src = movie.posterHd || movie.poster;
    els.lightboxImg.alt = movie.title;
    openModal(els.posterLightbox);
  }

  function closePosterLightbox() {
    closeModal(els.posterLightbox);
  }

  // Centralized capturing fallback for ALL poster images (no inline onerror attributes!)
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.dataset.poster) return;
      if (img.dataset.fallbackPoster && img.src !== img.dataset.fallbackPoster) {
        const next = img.dataset.fallbackPoster;
        img.dataset.fallbackPoster = "";
        img.src = next;
        return;
      }
      if (CatalogAPI && img.src !== CatalogAPI.FALLBACK_POSTER) {
        img.src = CatalogAPI.FALLBACK_POSTER;
      }
    },
    true
  );

  // --- Utilities ---
  function escapeHtml(str) {
    return I18n && I18n.escapeHtml
      ? I18n.escapeHtml(str)
      : String(str ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
  }

  function appendQueryParams(url, params) {
    if (!url) return "";
    return `${url}${url.includes("?") ? "&" : "?"}${params}`;
  }

  function sanitizeHttpUrl(rawUrl) {
    const u = String(rawUrl || "").trim();
    if (!u) return "";
    try {
      const parsed = new URL(u);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
    } catch {
      return "";
    }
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

  function getLocalMovies() {
    const custom = Store.getCustomMovies ? Store.getCustomMovies() : [];
    return [...custom, ...MOVIES];
  }

  function normalizeTitleKey(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9а-яёіїєґ]+/gi, "")
      .trim();
  }

  function ensureLocalDupIndex() {
    const local = getLocalMovies();
    if (localDupIndex && localDupCount === local.length) return localDupIndex;
    const byImdb = new Map();
    const byTitle = new Map();
    local.forEach((m) => {
      if (m.imdbId) byImdb.set(m.imdbId, m);
      const key = normalizeTitleKey(m.originalTitle || m.title);
      if (key) {
        if (!byTitle.has(key)) byTitle.set(key, []);
        byTitle.get(key).push(m);
      }
    });
    localDupIndex = { byImdb, byTitle };
    localDupCount = local.length;
    return localDupIndex;
  }

  function findLocalDuplicate(globalItem) {
    if (!globalItem) return null;
    const idx = ensureLocalDupIndex();
    if (idx.byImdb.has(globalItem.id)) return idx.byImdb.get(globalItem.id);
    const gOrig = normalizeTitleKey(globalItem.originalTitle || globalItem.title);
    const candidates = idx.byTitle.get(gOrig);
    if (!candidates) return null;
    return candidates.find((m) => Math.abs((m.year || 0) - (globalItem.year || 0)) <= 1) || null;
  }

  // Lazily hydrate any saved global tt... IDs missing from cache (e.g., cross-device Supabase sync)
  function hydrateMissingGlobalIds(ids) {
    if (!CatalogAPI || !Array.isArray(ids)) return;
    const missing = ids.filter(
      (id) => CatalogAPI.isGlobalId(id) && !getRawMovieById(id) && !hydratingMissingIds.has(id)
    );
    if (!missing.length) return;
    missing.slice(0, 12).forEach((id) => hydratingMissingIds.add(id));
    Promise.allSettled(missing.slice(0, 12).map((id) => CatalogAPI.fetchFullMeta(id))).then((results) => {
      let loadedAny = false;
      results.forEach((r, idx) => {
        hydratingMissingIds.delete(missing[idx]);
        if (r.status === "fulfilled" && r.value) {
          CatalogAPI.rememberItem(r.value);
          loadedAny = true;
        }
      });
      if (!loadedAny) return;
      if (state.view === "profile") renderProfileView();
      else if (state.view === "catalog") {
        renderContinueWatching();
        if (state.tab === "watchlist" || state.tab === "history") renderCatalogGrid(true);
      }
    });
  }

  function getAllMovies() {
    const local = getLocalMovies();
    const cachedGlobal = CatalogAPI ? CatalogAPI.getAllCached() : [];
    const merged = [...local];
    const seenIds = new Set(local.map((m) => m.id));
    cachedGlobal.forEach((g) => {
      if (!seenIds.has(g.id) && !findLocalDuplicate(g)) {
        seenIds.add(g.id);
        merged.push(g);
      }
    });
    return merged;
  }

  const GLOBAL_EXTRA_GENRES = ["Жахи", "Детектив", "Мелодрама", "Історія", "Військовий", "Документальний"];

  function getAllGenres() {
    const set = new Set(["Усі"]);
    getLocalMovies().forEach((m) => m.genres.forEach((g) => set.add(g)));
    GLOBAL_EXTRA_GENRES.forEach((g) => set.add(g));
    return Array.from(set);
  }

  function getRawMovieById(id) {
    const local = getLocalMovies().find((m) => m.id === id);
    if (local) return local;
    if (CatalogAPI) return CatalogAPI.getCachedById(id);
    return null;
  }

  function getMovieById(id) {
    const raw = getRawMovieById(id);
    return raw ? I18n.localizeMovie(raw) : null;
  }

  function isSeriesType(movie) {
    return Boolean(movie && movie.type === "series");
  }

  function isSeries(movie) {
    return Boolean(movie && movie.type === "series" && Array.isArray(movie.seasons) && movie.seasons.length > 0);
  }

  function posterFallbackAttr() {
    return ' data-poster="1"';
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
    if (els.pwaInstallBtn) els.pwaInstallBtn.textContent = t("footerInstallApp");
    if (els.footerAdminBtn) els.footerAdminBtn.textContent = t("footerAdminPanel");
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
        <button type="button" role="menuitem" data-user-action="admin">${escapeHtml(t("menuAdmin"))}</button>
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
      } else if (action === "admin") {
        navigateToAdmin();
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

  // --- Navigation & Routing (single-pass, zero duplicate hashchange re-renders) ---
  function setAppHash(hashStr) {
    const normalized = hashStr.startsWith("#") ? hashStr : `#${hashStr}`;
    lastHandledHash = normalized;
    if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    }
  }

  function refreshCatalogSections({ skipGlobalTrigger = false, includeCollections = false } = {}) {
    renderGreeting();
    renderHero();
    renderContinueWatching();
    if (includeCollections) renderCollections();
    renderCatalogGrid(skipGlobalTrigger);
  }

  function navigateToCatalog(tab = "catalog") {
    state.view = "catalog";
    state.tab = tab;
    state.activeMovieId = null;
    renderDetailView._fetchedFor = null;
    exitCinemaMode();
    setAppHash(`#${tab}`);
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToTab(tab) {
    navigateToCatalog(tab);
  }

  function navigateToProfile() {
    state.view = "profile";
    state.activeMovieId = null;
    renderDetailView._fetchedFor = null;
    exitCinemaMode();
    setAppHash("#profile");
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigateToAdmin() {
    state.view = "admin";
    state.activeMovieId = null;
    renderDetailView._fetchedFor = null;
    exitCinemaMode();
    setAppHash("#admin");
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function hydrateGlobalMovie(movieId, preferredType) {
    if (!CatalogAPI || !CatalogAPI.isGlobalId(movieId)) return;
    const seq = ++globalState.detailSeq;
    try {
      const full = await CatalogAPI.fetchFullMeta(movieId, preferredType);
      if (!full || state.view !== "detail" || state.activeMovieId !== movieId || seq !== globalState.detailSeq) return;
      if (isSeries(full)) {
        const prog = Store.getSeriesProgress(full.id);
        state.activeSeason = prog.season || 1;
        state.activeEpisode = prog.episode || 1;
      }
      renderDetailView(movieId);

      // Translate title, overview, country & awards in background if UA or RU
      const lang = I18n.getLang();
      if (lang !== "en") {
        await CatalogAPI.translateMovie(full, lang);
        if (state.view === "detail" && state.activeMovieId === movieId && seq === globalState.detailSeq) {
          renderDetailView(movieId);
        }
      }
    } catch {
      // keep whatever summary we already rendered
    }
  }

  function renderDetailLoadingSkeleton(movieId) {
    els.detailView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="detail-loading-back">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">FilmSpace / <strong>${escapeHtml(movieId)}</strong></div>
      </div>
      <div class="detail-loading-card">
        <div class="detail-loading-spinner" aria-hidden="true"></div>
        <h2>${escapeHtml(t("loadingMovieTitle"))}</h2>
        <p>${escapeHtml(t("loadingMovieSub"))}</p>
      </div>
    `;
    const backBtn = document.getElementById("detail-loading-back");
    if (backBtn) backBtn.addEventListener("click", () => navigateToTab(state.tab));
  }

  function navigateToMovie(movieId, scrollToPlayer = false, preferredType = null) {
    // If clicking a global item that duplicates a curated local title, open the curated one
    const cachedGlobal = CatalogAPI && CatalogAPI.isGlobalId(movieId) ? CatalogAPI.getCachedById(movieId) : null;
    if (cachedGlobal) {
      const localDup = findLocalDuplicate(cachedGlobal);
      if (localDup) movieId = localDup.id;
    }

    const movie = getMovieById(movieId);
    const isGlobalId = CatalogAPI && CatalogAPI.isGlobalId(movieId);
    if (!movie && !isGlobalId) return;

    if (movie && movie.isGlobal && CatalogAPI) {
      CatalogAPI.rememberItem(movie);
    }

    state.view = "detail";
    state.activeMovieId = movieId;
    state.activeSourceIdx = 0;

    if (movie && isSeries(movie)) {
      const prog = Store.getSeriesProgress(movie.id);
      state.activeSeason = prog.season || 1;
      state.activeEpisode = prog.episode || 1;
    } else {
      state.activeSeason = 1;
      state.activeEpisode = 1;
    }

    exitCinemaMode();
    renderDetailView._fetchedFor = null;
    Store.addToHistory(movieId);
    els.searchDropdown.hidden = true;
    els.searchInput.setAttribute("aria-expanded", "false");
    setAppHash(`#movie/${movieId}`);
    render();

    if (isGlobalId) {
      hydrateGlobalMovie(movieId, preferredType || (movie && movie.type));
    }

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
    navigateToCatalog("catalog");
    showToast(t("toastPersonFilter", { name: personName }));
  }

  function filterByGenre(genreName) {
    resetAllFilters();
    state.genre = genreName;
    renderGenreChips();
    navigateToCatalog("catalog");
  }

  function syncFromHash(isHashChangeEvent = false) {
    const rawHash = window.location.hash || "#catalog";
    if (isHashChangeEvent && rawHash === lastHandledHash) return;
    lastHandledHash = rawHash;

    const hash = rawHash.replace(/^#/, "");
    exitCinemaMode();
    renderDetailView._fetchedFor = null;

    if (hash === "profile") {
      state.view = "profile";
      state.activeMovieId = null;
      render();
      return;
    }
    if (hash === "admin") {
      state.view = "admin";
      state.activeMovieId = null;
      render();
      return;
    }
    if (hash.startsWith("movie/")) {
      let id = hash.slice("movie/".length);
      const cachedGlobal = CatalogAPI && CatalogAPI.isGlobalId(id) ? CatalogAPI.getCachedById(id) : null;
      if (cachedGlobal) {
        const localDup = findLocalDuplicate(cachedGlobal);
        if (localDup) id = localDup.id;
      }
      const movie = getMovieById(id);
      const isGlobalId = CatalogAPI && CatalogAPI.isGlobalId(id);
      if (movie || isGlobalId) {
        state.view = "detail";
        state.activeMovieId = id;
        state.activeSourceIdx = 0;
        if (movie && isSeries(movie)) {
          const prog = Store.getSeriesProgress(movie.id);
          state.activeSeason = prog.season || 1;
          state.activeEpisode = prog.episode || 1;
        }
        Store.addToHistory(id);
        render();
        if (isGlobalId) {
          hydrateGlobalMovie(id, movie && movie.type);
        }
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
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        const maxScroll = container.scrollWidth - container.clientWidth;
        if (maxScroll <= 2) return; // Don't hijack vertical page scroll when strip doesn't overflow
        const atStart = container.scrollLeft <= 1 && e.deltaY < 0;
        const atEnd = container.scrollLeft >= maxScroll - 1 && e.deltaY > 0;
        if (atStart || atEnd) return; // Allow page scroll seamlessly at horizontal edges
        e.preventDefault();
        stopMomentum();
        container.scrollBy({ left: e.deltaY * 1.15, behavior: "smooth" });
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
    const reducedMotion =
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      document.body.classList.contains("no-stars");

    if (!canvas || !track || reducedMotion) {
      if (track) track.style.transform = `translate3d(-${toPos * 100}%, 0, 0)`;
      if (onComplete) onComplete();
      return;
    }

    const accentRgb = (getComputedStyle(document.body).getPropertyValue("--accent-rgb") || "13, 228, 238").trim();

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
          grad.addColorStop(0.28, `rgba(${accentRgb}, ${Math.min(0.9, intensity * 0.88)})`);
          grad.addColorStop(1, `rgba(${accentRgb}, 0)`);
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
    if (heroTimer || document.hidden) return;
    heroTimer = setInterval(() => {
      if (document.hidden || state.view !== "catalog" || els.heroStage.hidden || isHeroWarping) return;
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

  // --- Continue Watching Strip ---
  function renderContinueWatching() {
    if (!els.continueSection) return;
    const show = state.tab === "catalog" && !hasActiveFilters();
    if (!show) {
      els.continueSection.hidden = true;
      return;
    }

    const progMap = Store.getAllSeriesProgress ? Store.getAllSeriesProgress() : {};
    const history = Store.getHistory ? Store.getHistory() : [];
    const watchedIds = new Set(Store.getWatched ? Store.getWatched() : []);
    const items = [];
    const seen = new Set();

    // 1) Series with episode progress first (supports both local and global tt... series)
    const missingIds = [];
    Object.entries(progMap).forEach(([id, prog]) => {
      const raw = getRawMovieById(id);
      if (!raw) {
        missingIds.push(id);
        return;
      }
      if (!isSeriesType(raw)) return;
      const totalEps =
        Array.isArray(raw.seasons) && raw.seasons.length
          ? raw.seasons.reduce((acc, s) => acc + (s.episodes ? s.episodes.length : 0), 0) || 1
          : Math.max(10, (raw.seasonsCount || 1) * 10);
      const doneEps = Math.max(1, (prog.watchedEps && prog.watchedEps.length) || 1);
      const pct = Math.min(100, Math.round((doneEps / totalEps) * 100));
      seen.add(id);
      items.push({
        movie: I18n.localizeMovie(raw),
        meta: t("continueEpisodeMeta", { s: prog.season || 1, e: prog.episode || 1, p: pct }),
        pct
      });
    });

    // 2) Recently opened unwatched movies
    history.forEach((h) => {
      if (seen.has(h.id) || watchedIds.has(h.id)) return;
      const raw = getRawMovieById(h.id);
      if (!raw) {
        missingIds.push(h.id);
        return;
      }
      seen.add(h.id);
      items.push({
        movie: I18n.localizeMovie(raw),
        meta: t("continueMovieMeta"),
        pct: 28
      });
    });

    if (missingIds.length) hydrateMissingGlobalIds(missingIds);

    if (items.length === 0) {
      els.continueSection.hidden = true;
      return;
    }

    els.continueSection.hidden = false;
    els.continueSection.innerHTML = `
      <div class="collections-header">
        <h2>▶ ${escapeHtml(t("continueWatchingTitle"))}</h2>
      </div>
      <div class="continue-strip" id="continue-strip">
        ${items
          .slice(0, 8)
          .map(
            ({ movie, meta, pct }) => `
          <button type="button" class="continue-card" data-continue-id="${escapeHtml(movie.id)}">
            <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" decoding="async" data-poster="1">
            <div class="continue-card-info">
              <div class="continue-card-title">${escapeHtml(movie.title)}</div>
              <div class="continue-card-meta">${escapeHtml(meta)}</div>
              <div class="continue-progress-bar">
                <div class="continue-progress-fill" style="width: ${pct}%"></div>
              </div>
            </div>
          </button>
        `
          )
          .join("")}
      </div>
    `;

    const strip = document.getElementById("continue-strip");
    const dragCtl = attachDragScroll(strip);
    strip.querySelectorAll(".continue-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (dragCtl.wasDragged()) {
          e.preventDefault();
          return;
        }
        navigateToMovie(card.dataset.continueId, true);
      });
    });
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
        refreshCatalogSections({ includeCollections: true });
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
  function setTrailerModalFrame(htmlOrUrl, isEmbed = true) {
    const frame = els.trailerModal.querySelector(".trailer-modal-frame");
    if (!frame) return;
    const overlay = frame.querySelector(".trailer-modal-state");
    if (isEmbed) {
      if (overlay) overlay.remove();
      els.trailerModalIframe.hidden = false;
      els.trailerModalIframe.src = htmlOrUrl;
    } else {
      els.trailerModalIframe.src = "";
      els.trailerModalIframe.hidden = true;
      if (overlay) overlay.remove();
      const box = document.createElement("div");
      box.className = "trailer-modal-state";
      box.innerHTML = htmlOrUrl;
      frame.appendChild(box);
    }
  }

  async function openTrailerModal(movie) {
    if (!movie) return;
    let loc = I18n.localizeMovie(movie);
    trailerMovieId = loc.id;
    let src = (loc.sources && loc.sources[0]) || null;

    els.trailerModalTitle.textContent = `${loc.title} ${t("trailerModalSuffix")}`;
    els.trailerModalMeta.textContent = `${loc.year} • ★ ${loc.rating.toFixed(1)} • ${loc.genres
      .slice(0, 3)
      .map((g) => I18n.translateGenre(g))
      .join(", ")}`;

    openModal(els.trailerModal);

    // If global item hasn't fetched its YouTube trailer yet, show crisp in-modal spinner while fetching
    if (loc.isGlobal && CatalogAPI && (!src || !src.url)) {
      setTrailerModalFrame(
        `<div class="detail-loading-spinner" aria-hidden="true"></div><p>${escapeHtml(t("trailerLoading"))}</p>`,
        false
      );
      try {
        const full = await CatalogAPI.fetchFullMeta(loc.id, loc.type);
        if (full && trailerMovieId === loc.id) {
          loc = I18n.localizeMovie(full);
          src = (loc.sources && loc.sources[0]) || null;
        }
      } catch {
        // ignore
      }
    }

    if (trailerMovieId !== loc.id) return;
    if (src && src.url) {
      setTrailerModalFrame(appendQueryParams(src.url, "autoplay=1&rel=0"), true);
    } else {
      const q = encodeURIComponent(`${loc.originalTitle || loc.title} ${loc.year} official trailer`);
      const ytUrl = `https://www.youtube.com/results?search_query=${q}`;
      setTrailerModalFrame(
        `<div class="player-fallback-icon" aria-hidden="true">🎬</div>
         <p>${escapeHtml(t("trailerFallbackHint"))}</p>
         <a href="${escapeHtml(ytUrl)}" target="_blank" rel="noopener" class="primary-btn" style="text-decoration:none;">${escapeHtml(t("openYoutubeTrailerBtn"))}</a>`,
        false
      );
    }
  }

  function closeTrailerModal() {
    closeModal(els.trailerModal);
    els.trailerModalIframe.src = "";
    const overlay = els.trailerModal.querySelector(".trailer-modal-state");
    if (overlay) overlay.remove();
    els.trailerModalIframe.hidden = false;
    trailerMovieId = null;
  }

  // --- Random Movie Roulette Modal ---
  function renderRouletteCard(rawMovie, spinning = false) {
    const movie = I18n.localizeMovie(rawMovie);
    els.rouletteBody.innerHTML = `
      <div class="roulette-poster-frame ${spinning ? "is-spinning" : ""}">
        <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" data-poster="1">
      </div>
      <div class="roulette-result-title">${escapeHtml(movie.title)}</div>
      <div class="roulette-result-meta">
        <span class="badge badge-rating">★ ${movie.rating.toFixed(1)}</span>
        <span class="badge badge-quality">${escapeHtml(movie.quality)}</span>
        <span class="badge badge-neutral">${movie.year}</span>
        ${isSeriesType(movie) ? `<span class="badge badge-neutral">${escapeHtml(t("seriesTag"))}</span>` : ""}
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
    if (pool.length < 2) pool = getAllMovies();
    if (pool.length === 0) return;

    openModal(els.rouletteModal);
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
    closeModal(els.rouletteModal);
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
        <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" decoding="async"${posterFallbackAttr()}>
        <div class="poster-badges">
          <div class="poster-badges-left">
            <span class="poster-pill rating">★ ${score}</span>
            ${isSeriesType(movie) ? `<span class="poster-pill series-pill">${escapeHtml(t("seriesBadge"))}</span>` : ""}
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
      if (rawMovie.isGlobal && CatalogAPI) {
        CatalogAPI.rememberItem(rawMovie);
      }
      const { added } = Store.toggleWatchlist(movie.id);
      updateWatchlistBadge();
      showToast(t(added ? "toastAddedWatchlist" : "toastRemovedWatchlist", { t: movie.title }));
      const bmBtn = e.currentTarget;
      bmBtn.classList.toggle("is-saved", added);
      bmBtn.textContent = added ? "★" : "☆";
      bmBtn.setAttribute("aria-label", added ? t("inWatchlist") : t("addWatchlist"));
      bmBtn.title = added ? t("inWatchlist") : t("addWatchlist");
      updateHeroSaveButtons();

      if (state.view === "catalog" && state.tab === "watchlist" && !added) {
        card.remove();
        const remaining = els.moviesGrid.querySelectorAll(".movie-card").length;
        els.resultsCount.textContent = t("foundCount", { n: remaining });
        if (remaining === 0) renderCatalogGrid(true);
      } else if (state.view === "profile") {
        renderProfileView();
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
        refreshCatalogSections();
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

    if (state.search.trim() && globalState.searchQuery === state.search.trim().toLowerCase() && globalState.searchCorrected) {
      const reasonKey = globalState.searchCorrectionReason === "layout" ? "searchAutoFixedLayout" : "searchAutoFixedTypo";
      chips.push(
        `<span class="active-filter-chip is-correction">${escapeHtml(t(reasonKey))} <strong>«${escapeHtml(globalState.searchCorrected)}»</strong></span>`
      );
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
        refreshCatalogSections({ includeCollections: true });
      });
    });
  }

  async function ensureGlobalFeed(loadMore = false) {
    if (!CatalogAPI) return;
    if (!["catalog", "series", "top", "new"].includes(state.tab)) return;
    if (state.collectionId || state.search.trim() || state.personFilter) return;

    const key = `${state.tab}|${state.genre}|${state.yearRange}`;
    if (globalState.feedKey !== key) {
      globalState.feedKey = key;
      globalState.feedItems = [];
      globalState.feedSkip = 0;
      globalState.feedHasMore = true;
      globalState.feedLoading = false;
    }

    if (!loadMore && globalState.feedItems.length > 0) return;
    if (globalState.feedLoading || !globalState.feedHasMore) return;

    const seq = ++globalState.feedSeq;
    globalState.feedLoading = true;
    renderLoadMoreButton();

    try {
      const res = await CatalogAPI.fetchFeed({
        tab: state.tab,
        genreUk: state.genre,
        yearRange: state.yearRange,
        skip: globalState.feedSkip
      });
      if (seq !== globalState.feedSeq || globalState.feedKey !== key) return;

      const existingIds = new Set(globalState.feedItems.map((m) => m.id));
      const fresh = (res.items || []).filter((item) => !existingIds.has(item.id) && !findLocalDuplicate(item));
      globalState.feedItems = [...globalState.feedItems, ...fresh];
      globalState.feedSkip += 50;
      globalState.feedHasMore = Boolean(res.hasMore && fresh.length > 0);
    } catch {
      globalState.feedHasMore = false;
    } finally {
      if (seq === globalState.feedSeq) {
        globalState.feedLoading = false;
        if (state.view === "catalog") {
          renderCatalogGrid(true);
        }
      }
    }
  }

  function scheduleGlobalSearch(rawQuery, immediate = false) {
    if (!CatalogAPI) return;
    const q = String(rawQuery || "").trim();
    clearTimeout(globalState.searchDebounceTimer);

    if (q.length < 2) {
      globalState.searchQuery = "";
      globalState.searchItems = [];
      globalState.searchCorrected = null;
      globalState.searchCorrectionReason = null;
      globalState.searchLoading = false;
      return;
    }

    if (globalState.searchQuery === q.toLowerCase() && (globalState.searchItems.length > 0 || globalState.searchCorrected)) {
      return;
    }

    const run = async () => {
      const seq = ++globalState.searchSeq;
      globalState.searchQuery = q.toLowerCase();
      globalState.searchCorrected = null;
      globalState.searchCorrectionReason = null;
      globalState.searchLoading = true;
      if (!els.searchDropdown.hidden) renderSearchDropdown();
      if (state.view === "catalog") renderLoadMoreButton();

      try {
        if (SearchEngine && SearchEngine.smartGlobalSearch) {
          const res = await SearchEngine.smartGlobalSearch(q);
          if (seq !== globalState.searchSeq) return;
          globalState.searchItems = (res.items || []).filter((item) => !findLocalDuplicate(item));
          globalState.searchCorrected = res.correctedQuery || null;
          globalState.searchCorrectionReason = res.correctionReason || null;
        } else {
          const items = await CatalogAPI.searchGlobal(q);
          if (seq !== globalState.searchSeq) return;
          globalState.searchItems = items.filter((item) => !findLocalDuplicate(item));
        }
      } catch {
        if (seq === globalState.searchSeq) globalState.searchItems = [];
      } finally {
        if (seq === globalState.searchSeq) {
          globalState.searchLoading = false;
          if (!els.searchDropdown.hidden && els.searchInput.value.trim().toLowerCase() === q.toLowerCase()) {
            renderSearchDropdown();
          }
          if (state.view === "catalog" && state.search.trim().toLowerCase() === q.toLowerCase()) {
            renderCatalogGrid(true);
          }
        }
      }
    };

    if (immediate) {
      run();
    } else {
      globalState.searchDebounceTimer = setTimeout(run, 230);
    }
  }

  async function ensureGlobalPersonSearch(personName) {
    if (!CatalogAPI || !personName) return;
    const key = personName.trim().toLowerCase();
    if (globalState.personQuery === key) return;
    globalState.personQuery = key;
    globalState.personItems = [];
    try {
      const items = await CatalogAPI.searchGlobal(personName);
      if (globalState.personQuery !== key) return;
      globalState.personItems = items.filter((item) => !findLocalDuplicate(item));
      if (state.view === "catalog" && state.personFilter === personName) {
        renderCatalogGrid(true);
      }
    } catch {
      // ignore
    }
  }

  function getFilteredMovies() {
    const q = state.search.trim().toLowerCase();
    let list;

    if (state.tab === "watchlist") {
      const savedIds = Store.getWatchlist();
      hydrateMissingGlobalIds(savedIds);
      list = savedIds.map((id) => getRawMovieById(id)).filter(Boolean);
    } else if (state.tab === "history") {
      const historyItems = Store.getHistory();
      hydrateMissingGlobalIds(historyItems.map((h) => h.id));
      list = historyItems.map((h) => getRawMovieById(h.id)).filter(Boolean);
    } else if (q) {
      // Combine instant fuzzy local matches (handles typos & wrong keyboard layout!) + live smart global IMDb search
      const extraFixed = globalState.searchQuery === q ? globalState.searchCorrected || "" : "";
      const localMatches = SearchEngine
        ? SearchEngine.searchLocalFuzzy(getLocalMovies(), state.search.trim(), extraFixed)
        : getLocalMovies().filter((m) => I18n.getSearchHaystack(m).includes(q));
      const seen = new Set(localMatches.map((m) => m.id));
      const globalMatches =
        globalState.searchQuery === q
          ? globalState.searchItems.filter((g) => !seen.has(g.id))
          : [];
      list = [...localMatches, ...globalMatches];
    } else if (state.personFilter) {
      const pLower = state.personFilter.toLowerCase();
      const localMatches = getLocalMovies().filter((m) => {
        const loc = I18n.localizeMovie(m);
        return (
          m.director.toLowerCase().includes(pLower) ||
          loc.director.toLowerCase().includes(pLower) ||
          m.cast.some((actor) => actor.toLowerCase().includes(pLower))
        );
      });
      const seen = new Set(localMatches.map((m) => m.id));
      const globalMatches =
        globalState.personQuery === pLower
          ? globalState.personItems.filter((g) => !seen.has(g.id))
          : [];
      list = [...localMatches, ...globalMatches];
    } else {
      // Merge curated local titles + live global feed for current tab/genre
      const local = getLocalMovies();
      const seen = new Set(local.map((m) => m.id));
      const globalFeed = state.collectionId
        ? []
        : globalState.feedItems.filter((g) => !seen.has(g.id));
      list = [...local, ...globalFeed];
    }

    if (state.tab === "series") {
      list = list.filter((m) => isSeriesType(m));
    } else if (state.tab === "top") {
      list = list.filter((m) => m.rating >= 7.5);
    } else if (state.tab === "new") {
      list = list.filter((m) => m.isNew || m.year >= 2021);
    }

    if (state.collectionId) {
      const col = COLLECTIONS.find((c) => c.id === state.collectionId);
      if (col) list = list.filter((m) => col.ids.includes(m.id));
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

    if (state.tab !== "history" && !q) {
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
        // Keep curated highlights near top when browsing default popular feed, followed by global hits
        list.sort((a, b) => {
          if (Boolean(a.isGlobal) !== Boolean(b.isGlobal)) {
            return a.isGlobal ? 1 : -1;
          }
          return b.votes - a.votes;
        });
      }
    }

    return list;
  }

  function renderLoadMoreButton() {
    if (!els.catalogLoadMore) return;
    const isGlobalBrowsable =
      CatalogAPI &&
      ["catalog", "series", "top", "new"].includes(state.tab) &&
      !state.collectionId &&
      !state.personFilter &&
      !state.search.trim();

    if (state.search.trim() && globalState.searchLoading) {
      els.catalogLoadMore.hidden = false;
      els.catalogLoadMore.innerHTML = `<div class="global-loading-pill"><span class="mini-spinner"></span> ${escapeHtml(t("globalSearching"))}</div>`;
      return;
    }

    if (!isGlobalBrowsable) {
      els.catalogLoadMore.hidden = true;
      els.catalogLoadMore.innerHTML = "";
      return;
    }

    if (globalState.feedLoading) {
      els.catalogLoadMore.hidden = false;
      els.catalogLoadMore.innerHTML = `<button type="button" class="load-more-btn" disabled><span class="mini-spinner"></span> ${escapeHtml(t("loadingMoreBtn"))}</button>`;
      return;
    }

    if (!globalState.feedHasMore) {
      els.catalogLoadMore.hidden = true;
      els.catalogLoadMore.innerHTML = "";
      return;
    }

    els.catalogLoadMore.hidden = false;
    els.catalogLoadMore.innerHTML = `<button type="button" class="load-more-btn" id="catalog-load-more-btn">${escapeHtml(t("loadMoreBtn"))}</button>`;
    const btn = document.getElementById("catalog-load-more-btn");
    if (btn) {
      btn.addEventListener("click", () => ensureGlobalFeed(true));
    }
  }

  function renderCatalogGrid(skipGlobalTrigger = false) {
    if (!skipGlobalTrigger) {
      if (state.personFilter) {
        ensureGlobalPersonSearch(state.personFilter);
      } else if (!state.search.trim()) {
        ensureGlobalFeed(false);
      }
    }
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
      if (globalState.searchLoading || globalState.feedLoading) {
        els.emptyState.hidden = true;
        els.moviesGrid.innerHTML = Array.from({ length: 8 }, () =>
          `<div class="skeleton-card" aria-hidden="true"><div class="skeleton-poster"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>`
        ).join("");
        renderLoadMoreButton();
        return;
      }
      els.emptyState.hidden = false;
      renderLoadMoreButton();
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
    renderLoadMoreButton();
  }

  // --- Movie / Series Detail View ---
  function renderDetailView(movieId) {
    const movie = getMovieById(movieId);
    if (!movie) {
      if (CatalogAPI && CatalogAPI.isGlobalId(movieId)) {
        renderDetailLoadingSkeleton(movieId);
        return;
      }
      navigateToTab("catalog");
      return;
    }

    document.title = `${movie.title} — FilmSpace`;

    const saved = Store.isInWatchlist(movie.id);
    const watched = Store.isWatched(movie.id);
    const userRating = Store.getUserRating(movie.id);
    const { score, votes } = getEffectiveRating(movie);
    const currentUser = Store.getCurrentUser();
    const rawComments = Store.getCommentsForMovie(movie);
    const comments = [...rawComments].sort((a, b) => {
      if (state.commentSort === "popular") {
        return (Number(b.likes) || 0) - (Number(a.likes) || 0) || new Date(b.date) - new Date(a.date);
      }
      return new Date(b.date) - new Date(a.date);
    });
    const baseTriviaFacts = window.FilmSpaceTrivia ? window.FilmSpaceTrivia.getForMovie(movie.id, I18n.getLang()) : [];
    const triviaFacts = movie.awards
      ? [`${t("awardsFactPrefix")}${movie.awards}`, ...baseTriviaFacts]
      : baseTriviaFacts;
    const likedMap = Store.getLikedComments();
    const seriesMode = isSeries(movie);
    const seriesKind = isSeriesType(movie);

    const activeSrcObj = (movie.sources && (movie.sources[state.activeSourceIdx] || movie.sources[0])) || null;
    let activePlayerUrl = activeSrcObj ? activeSrcObj.url : "";
    let activePlayerTitle = `${movie.title} — ${activeSrcObj ? activeSrcObj.label : t("trailerBtn")}`;
    let seriesProgress = null;
    let currentSeasonObj = null;

    if (seriesMode) {
      seriesProgress = Store.getSeriesProgress(movie.id);
      currentSeasonObj = movie.seasons.find((s) => s.number === state.activeSeason) || movie.seasons[0];
      const episodes = (currentSeasonObj && Array.isArray(currentSeasonObj.episodes)) ? currentSeasonObj.episodes : [];
      const epObj = episodes.find((ep) => ep.number === state.activeEpisode) || episodes[0] || null;
      if (currentSeasonObj) state.activeSeason = currentSeasonObj.number;
      if (epObj) {
        state.activeEpisode = epObj.number;
        activePlayerUrl = epObj.url || activePlayerUrl;
        activePlayerTitle = `${movie.title} — ${t("seasonLabel", { n: currentSeasonObj.number })}, ${t("episodeLabel", { n: epObj.number })}: ${epObj.title}`;
      }
    }

    const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${movie.originalTitle || movie.title} ${movie.year} official trailer`
    )}`;
    const detailPosterSrc = movie.posterHd || movie.poster;

    const directors = movie.director.split(",").map((d) => d.trim()).filter(Boolean);

    const similarIds = new Set(movie.similar || []);
    const primarySimilar = (movie.similar || []).map((id) => getMovieById(id)).filter(Boolean);
    const allM = getAllMovies();
    const extraSimilar = allM
      .filter((m) => m.id !== movie.id && !similarIds.has(m.id) && m.genres.some((g) => movie.genres.includes(g)))
      .map((m) => I18n.localizeMovie(m));
    const fallbackSimilar = allM
      .filter((m) => m.id !== movie.id && !similarIds.has(m.id) && !extraSimilar.some((ex) => ex.id === m.id))
      .map((m) => I18n.localizeMovie(m));
    const similarMovies = [...primarySimilar, ...extraSimilar, ...fallbackSimilar].slice(0, 8);

    els.detailView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="detail-back-btn">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">
          ${escapeHtml(seriesKind ? t("navSeries") : t("navCatalog"))} / ${escapeHtml(I18n.translateGenre(movie.genres[0] || "Драма"))} / <strong>${escapeHtml(movie.title)}</strong>
        </div>
      </div>

      <div class="detail-hero">
        <div class="detail-poster-col">
          <div class="preview-poster is-zoomable" id="detail-poster-zoom" role="button" tabindex="0" aria-label="${escapeHtml(t("zoomPosterHint"))}">
            <img src="${escapeHtml(detailPosterSrc)}" alt="${escapeHtml(movie.title)}" data-poster="1" data-fallback-poster="${escapeHtml(movie.poster)}">
            <span class="poster-zoom-badge">${escapeHtml(t("zoomPosterHint"))}</span>
          </div>

          <div class="rating-box">
            <div class="rating-box-top">
              <span class="rating-score" id="detail-rating-score">★ ${score} / 10</span>
              <span class="rating-votes" id="detail-rating-votes">${escapeHtml(t("votesCount", { n: votes }))}</span>
            </div>
            <div class="star-row" id="star-row" role="radiogroup" aria-label="${escapeHtml(t("ratingLabel"))}">
              ${Array.from({ length: 10 }, (_, idx) => {
                const val = idx + 1;
                return `<button type="button" role="radio" aria-checked="${val === userRating}" class="star-btn ${val <= userRating ? "is-lit" : ""}" data-star="${val}" aria-label="${val}/10">★</button>`;
              }).join("")}
            </div>
            <div class="rating-hint" id="rating-hint">
              ${escapeHtml(userRating ? t("yourRating", { v: userRating }) : t("rateHint"))}
            </div>
          </div>
        </div>

        <div class="detail-info-col">
          <h1>${escapeHtml(movie.title)}</h1>
          <p class="detail-original-title">${escapeHtml(movie.originalTitle)} • ${escapeHtml(movie.releaseInfo || movie.year)}${seriesKind ? ` • ${escapeHtml(t("seriesTag"))}` : ""}${movie.isGlobal ? ` • IMDb ${escapeHtml(movie.id)}` : ""}</p>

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
              <h2>${escapeHtml(t(seriesKind ? "aboutSeries" : "aboutFilm", { t: movie.title }))}</h2>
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

      <!-- Behind-the-Scenes Trivia -->
      ${
        triviaFacts.length
          ? `
        <section class="trivia-section" aria-label="${escapeHtml(t("triviaTitle"))}">
          <h2>${escapeHtml(t("triviaTitle"))}</h2>
          <ul class="trivia-list">
            ${triviaFacts.map((fact) => `<li class="trivia-item">${escapeHtml(fact)}</li>`).join("")}
          </ul>
        </section>
      `
          : ""
      }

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
                    role="tab"
                    aria-selected="${s.number === state.activeSeason}"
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
                    role="tab"
                    aria-selected="${idx === state.activeSourceIdx}"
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
            <select class="quality-select" id="player-quality" aria-label="${escapeHtml(t("specQuality"))}">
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
          ${
            activePlayerUrl
              ? `<iframe
            src="${escapeHtml(appendQueryParams(activePlayerUrl, "rel=0"))}"
            title="${escapeHtml(activePlayerTitle)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          ></iframe>`
              : `<div class="player-fallback-box">
            <div class="player-fallback-icon" aria-hidden="true">🎬</div>
            <p>${escapeHtml(t("trailerFallbackHint"))}</p>
            <a href="${escapeHtml(ytSearchUrl)}" target="_blank" rel="noopener" class="primary-btn" style="text-decoration:none;">
              ${escapeHtml(t("openYoutubeTrailerBtn"))}
            </a>
          </div>`
          }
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
          <h2>${escapeHtml(t("commentsTitle"))} <span class="comments-count-pill" id="detail-comments-count">${comments.length}</span></h2>
          <div class="comments-sort-tabs" role="tablist">
            <button type="button" role="tab" aria-selected="${state.commentSort === "newest"}" class="chip ${state.commentSort === "newest" ? "is-active" : ""}" data-comment-sort="newest">${escapeHtml(t("commentSortNewest"))}</button>
            <button type="button" role="tab" aria-selected="${state.commentSort === "popular"}" class="chip ${state.commentSort === "popular" ? "is-active" : ""}" data-comment-sort="popular">${escapeHtml(t("commentSortPopular"))}</button>
          </div>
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
            <label class="spoiler-check-row">
              <input type="checkbox" id="comment-spoiler">
              <span>${escapeHtml(t("spoilerCheckbox"))}</span>
            </label>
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
                    const textBlock = c.isSpoiler
                      ? `<div class="comment-spoiler-wrap is-hidden" data-spoiler-toggle role="button" tabindex="0">
                           <p class="comment-text">${escapeHtml(c.text)}</p>
                           <div class="comment-spoiler-mask">${escapeHtml(t("spoilerWarning"))}</div>
                         </div>`
                      : `<p class="comment-text">${escapeHtml(c.text)}</p>`;
                    return `
              <article class="comment-item">
                <div class="comment-item-avatar" aria-hidden="true">${renderAvatarInner(c.author, c.avatar || "")}</div>
                <div class="comment-item-body">
                  <div class="comment-item-top">
                    <span class="comment-author">${escapeHtml(c.author)}</span>
                    <span class="comment-date">${escapeHtml(formatDate(c.date))}</span>
                  </div>
                  ${textBlock}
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

    // Targeted partial updaters (preserve active video iframe & unsaved comment drafts!)
    function renderCommentsMarkup() {
      const freshComments = [...Store.getCommentsForMovie(movie)].sort((a, b) => {
        if (state.commentSort === "popular") {
          return (Number(b.likes) || 0) - (Number(a.likes) || 0) || new Date(b.date) - new Date(a.date);
        }
        return new Date(b.date) - new Date(a.date);
      });
      const freshLiked = Store.getLikedComments();
      const countEl = document.getElementById("detail-comments-count");
      if (countEl) countEl.textContent = String(freshComments.length);
      els.detailView.querySelectorAll("[data-comment-sort]").forEach((b) => {
        const active = b.dataset.commentSort === state.commentSort;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      const listEl = document.getElementById("comments-list");
      if (!listEl) return;
      listEl.innerHTML =
        freshComments.length === 0
          ? `<p class="comments-empty">${escapeHtml(t("commentsEmpty"))}</p>`
          : freshComments
              .map((c) => {
                const isLiked = !!freshLiked[c.id];
                const likesCount = Number(c.likes) || 0;
                const textBlock = c.isSpoiler
                  ? `<div class="comment-spoiler-wrap is-hidden" data-spoiler-toggle role="button" tabindex="0">
                       <p class="comment-text">${escapeHtml(c.text)}</p>
                       <div class="comment-spoiler-mask">${escapeHtml(t("spoilerWarning"))}</div>
                     </div>`
                  : `<p class="comment-text">${escapeHtml(c.text)}</p>`;
                return `
          <article class="comment-item">
            <div class="comment-item-avatar" aria-hidden="true">${renderAvatarInner(c.author, c.avatar || "")}</div>
            <div class="comment-item-body">
              <div class="comment-item-top">
                <span class="comment-author">${escapeHtml(c.author)}</span>
                <span class="comment-date">${escapeHtml(formatDate(c.date))}</span>
              </div>
              ${textBlock}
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
              .join("");
    }

    function updateDetailRatingUI() {
      const cur = Store.getUserRating(movie.id);
      const eff = getEffectiveRating(movie);
      const scoreEl = document.getElementById("detail-rating-score");
      const votesEl = document.getElementById("detail-rating-votes");
      if (scoreEl) scoreEl.textContent = `★ ${eff.score} / 10`;
      if (votesEl) votesEl.textContent = t("votesCount", { n: eff.votes });
      starBtns.forEach((b) => {
        const v = Number(b.dataset.star);
        b.classList.toggle("is-lit", v <= cur);
        b.setAttribute("aria-checked", String(v === cur));
      });
      ratingHint.textContent = cur ? t("yourRating", { v: cur }) : t("rateHint");
    }

    function syncCinemaModeUI() {
      const playerSec = document.getElementById("player-section");
      const btn = document.getElementById("cinema-mode-btn");
      document.body.classList.toggle("is-cinema-active", state.cinemaMode);
      els.cinemaBackdrop.hidden = !state.cinemaMode;
      if (playerSec) playerSec.classList.toggle("is-cinema", state.cinemaMode);
      if (btn) {
        btn.classList.toggle("is-active", state.cinemaMode);
        btn.textContent = state.cinemaMode ? t("cinemaOff") : t("cinemaOn");
      }
    }

    // Detail events
    document.getElementById("detail-back-btn").addEventListener("click", () => navigateToTab(state.tab));

    const posterZoomEl = document.getElementById("detail-poster-zoom");
    if (posterZoomEl) {
      posterZoomEl.addEventListener("click", () => openPosterLightbox(movie));
      posterZoomEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPosterLightbox(movie);
        }
      });
    }

    els.detailView.querySelectorAll("[data-comment-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.commentSort = btn.dataset.commentSort;
        renderCommentsMarkup();
      });
    });

    document.getElementById("detail-watch-btn").addEventListener("click", () => {
      if (seriesMode) {
        Store.setSeriesEpisode(movie.id, state.activeSeason, state.activeEpisode);
      }
      document.getElementById("player-section").scrollIntoView({ behavior: "smooth", block: "center" });
    });

    document.getElementById("detail-save-btn").addEventListener("click", (e) => {
      const { added } = Store.toggleWatchlist(movie.id);
      updateWatchlistBadge();
      const btn = e.currentTarget;
      btn.classList.toggle("is-active", added);
      btn.textContent = added ? t("inWatchlist") : t("addWatchlist");
      updateHeroSaveButtons();
      showToast(t(added ? "toastAddedWatchlist" : "toastRemovedWatchlist", { t: movie.title }));
    });

    document.getElementById("detail-watched-btn").addEventListener("click", (e) => {
      const { watched: isNowWatched } = Store.toggleWatched(movie.id);
      const btn = e.currentTarget;
      btn.classList.toggle("is-watched", isNowWatched);
      btn.textContent = isNowWatched ? t("watchedBadge") : t("markWatched");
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
      const preview = () => {
        paintStars(val);
        ratingHint.textContent = t("setRatingHint", { v: val });
      };
      btn.addEventListener("mouseenter", preview);
      btn.addEventListener("focus", preview);
      btn.addEventListener("click", () => {
        Store.setUserRating(movie.id, val);
        updateDetailRatingUI();
        showToast(t("toastRated", { t: movie.title, v: val }));
      });
    });

    const resetStarPreview = () => {
      const cur = Store.getUserRating(movie.id);
      paintStars(cur);
      ratingHint.textContent = cur ? t("yourRating", { v: cur }) : t("rateHint");
    };
    starRow.addEventListener("mouseleave", resetStarPreview);
    starRow.addEventListener("focusout", (e) => {
      if (!starRow.contains(e.relatedTarget)) resetStarPreview();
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
      syncCinemaModeUI();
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
            <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy" decoding="async" draggable="false" data-poster="1">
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
      const authorEl = document.getElementById("comment-username");
      const emailEl = document.getElementById("comment-email");
      const textEl = document.getElementById("comment-text");
      const spoilerEl = document.getElementById("comment-spoiler");
      const author = authorEl.value.trim();
      const email = emailEl.value.trim();
      const text = textEl.value.trim();

      if (!author || !email || !text) {
        showToast(t("toastFillComment"));
        return;
      }
      if (!email.includes("@")) {
        showToast(t("toastInvalidEmail"));
        return;
      }

      const isSpoiler = Boolean(spoilerEl && spoilerEl.checked);
      const submitBtn = e.target.querySelector(".submit-btn");
      if (submitBtn) submitBtn.disabled = true;
      await Store.addComment(movie.id, { author, email, text, avatar: Store.getAvatar(), isSpoiler });
      if (submitBtn) submitBtn.disabled = false;
      textEl.value = "";
      if (spoilerEl) spoilerEl.checked = false;
      renderCommentsMarkup();
      showToast(t("toastCommentAdded"));
    });

    const commentsListEl = document.getElementById("comments-list");
    commentsListEl.addEventListener("click", async (e) => {
      const spoilerEl = e.target.closest("[data-spoiler-toggle]");
      if (spoilerEl) {
        spoilerEl.classList.toggle("is-hidden");
        return;
      }
      const likeBtn = e.target.closest("[data-like-id]");
      if (likeBtn) {
        await Store.toggleCommentLike(movie.id, likeBtn.dataset.likeId);
        renderCommentsMarkup();
        return;
      }
      const delBtn = e.target.closest("[data-delete-id]");
      if (delBtn) {
        await Store.deleteComment(movie.id, delBtn.dataset.deleteId);
        renderCommentsMarkup();
        showToast(t("toastCommentDeleted"));
      }
    });

    commentsListEl.addEventListener("keydown", (e) => {
      const spoilerEl = e.target.closest("[data-spoiler-toggle]");
      if (spoilerEl && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        spoilerEl.classList.toggle("is-hidden");
      }
    });

    // Refresh shared comments from Supabase once per detail visit (without tearing down player!)
    if (Store.fetchCommentsForMovie && renderDetailView._fetchedFor !== movie.id) {
      renderDetailView._fetchedFor = movie.id;
      Store.fetchCommentsForMovie(movie.id).then(() => {
        if (state.view === "detail" && state.activeMovieId === movie.id) {
          renderCommentsMarkup();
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

  function computeAchievements() {
    const watchedIds = Store.getWatched();
    const watchlistIds = Store.getWatchlist();
    const ratingsCount = Object.keys(Store.getUserRatings()).length;
    const commentsCount = Store.getAllUserComments().length;
    const seriesProgMap = Store.getAllSeriesProgress();

    let sciFiWatched = 0;
    watchedIds.forEach((id) => {
      const m = getRawMovieById(id);
      if (m && m.genres.includes("Фантастика")) sciFiWatched++;
    });

    let totalEpisodesWatched = 0;
    Object.values(seriesProgMap).forEach((p) => {
      if (p && Array.isArray(p.watchedEps)) totalEpisodesWatched += p.watchedEps.length;
    });

    return [
      { icon: "🎬", title: t("achFirstWatchTitle"), desc: t("achFirstWatchDesc"), cur: watchedIds.length, target: 1 },
      { icon: "🚀", title: t("achSciFiTitle"), desc: t("achSciFiDesc"), cur: sciFiWatched, target: 3 },
      { icon: "⭐", title: t("achCriticTitle"), desc: t("achCriticDesc"), cur: ratingsCount, target: 5 },
      { icon: "📺", title: t("achBingeTitle"), desc: t("achBingeDesc"), cur: totalEpisodesWatched, target: 5 },
      { icon: "💬", title: t("achVoiceTitle"), desc: t("achVoiceDesc"), cur: commentsCount, target: 1 },
      { icon: "🌌", title: t("achCollectorTitle"), desc: t("achCollectorDesc"), cur: watchlistIds.length, target: 5 }
    ];
  }

  function renderProfileView() {
    const user = Store.getCurrentUser();
    const stats = computeProfileStats();
    const achievements = computeAchievements();
    const prefs = Store.getPreferences ? Store.getPreferences() : { accent: "cyan", stars: true };
    const watchedIds = Store.getWatched();
    const ratingsMap = Store.getUserRatings();
    const allUserComments = Store.getAllUserComments();
    hydrateMissingGlobalIds([...watchedIds, ...Object.keys(ratingsMap), ...allUserComments.map((c) => c.movieId)]);

    const watchedMovies = watchedIds.map((id) => getRawMovieById(id)).filter(Boolean);
    const ratingsEntries = Object.entries(ratingsMap)
      .map(([id, score]) => ({ movie: getMovieById(id), score }))
      .filter((item) => item.movie);
    const userComments = allUserComments
      .map((entry) => ({ ...entry, movie: getMovieById(entry.movieId) }))
      .filter((entry) => entry.movie);

    document.title = `${t("profileTitle")} — FilmSpace`;
    els.profileView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="profile-back-btn">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">FilmSpace / <strong>${escapeHtml(t("profileTitle"))}</strong></div>
      </div>

      <div class="profile-header-card">
        <div class="profile-identity">
          <button type="button" class="profile-avatar-lg" id="profile-avatar-btn" aria-label="${escapeHtml(t("changePhoto"))}">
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
                <input type="text" id="profile-name-input" value="${escapeHtml(user.username)}" aria-label="${escapeHtml(t("yourName"))}" required>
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

      <!-- Cinema Achievements -->
      <section class="profile-section-card">
        <h2>${escapeHtml(t("achievementsTitle"))}</h2>
        <div class="achievements-grid">
          ${achievements
            .map((a) => {
              const unlocked = a.cur >= a.target;
              const shownCur = Math.min(a.cur, a.target);
              return `
                <div class="achievement-card ${unlocked ? "is-unlocked" : ""}">
                  <span class="achievement-icon" aria-hidden="true">${a.icon}</span>
                  <div>
                    <div class="achievement-title">${escapeHtml(a.title)}</div>
                    <div class="achievement-desc">${escapeHtml(a.desc)}</div>
                    <div class="achievement-prog">${unlocked ? escapeHtml(t("achUnlocked")) : `${shownCur} / ${a.target}`}</div>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </section>

      <!-- Atmosphere & Neon Accent Settings -->
      <section class="profile-section-card">
        <h2>${escapeHtml(t("atmosphereTitle"))}</h2>
        <div class="atmosphere-controls">
          <div class="accent-swatches" role="group" aria-label="${escapeHtml(t("accentLabel"))}">
            ${[
              { id: "cyan", name: t("accentCyan"), color: "#0de4ee" },
              { id: "gold", name: t("accentGold"), color: "#ffd166" },
              { id: "rose", name: t("accentRose"), color: "#ff63b6" },
              { id: "emerald", name: t("accentEmerald"), color: "#2ce59b" }
            ]
              .map(
                (sw) => `
              <button type="button" class="accent-swatch ${prefs.accent === sw.id ? "is-active" : ""}" data-accent-pick="${sw.id}" aria-pressed="${prefs.accent === sw.id}">
                <span class="swatch-dot" style="background: ${sw.color}"></span>
                <span>${escapeHtml(sw.name)}</span>
              </button>
            `
              )
              .join("")}
          </div>
          <label class="switch-row">
            <input type="checkbox" id="stars-toggle" ${prefs.stars !== false ? "checked" : ""}>
            <span>${escapeHtml(t("starsToggleLabel"))}</span>
          </label>
        </div>
      </section>

      <div class="profile-tabs" role="tablist">
        <button type="button" role="tab" aria-selected="${state.profileTab === "watched"}" class="chip ${state.profileTab === "watched" ? "is-active" : ""}" data-profile-tab="watched">
          ${escapeHtml(t("profileTabWatched", { n: watchedMovies.length }))}
        </button>
        <button type="button" role="tab" aria-selected="${state.profileTab === "ratings"}" class="chip ${state.profileTab === "ratings" ? "is-active" : ""}" data-profile-tab="ratings">
          ${escapeHtml(t("profileTabRatings", { n: ratingsEntries.length }))}
        </button>
        <button type="button" role="tab" aria-selected="${state.profileTab === "comments"}" class="chip ${state.profileTab === "comments" ? "is-active" : ""}" data-profile-tab="comments">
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

    els.profileView.querySelectorAll("[data-accent-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        Store.setPreferences({ accent: btn.dataset.accentPick });
        applyAtmospherePrefs();
        renderProfileView();
      });
    });

    const starsToggle = document.getElementById("stars-toggle");
    if (starsToggle) {
      starsToggle.addEventListener("change", () => {
        Store.setPreferences({ stars: starsToggle.checked });
        applyAtmospherePrefs();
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
            <button type="button" class="profile-row-card" data-open-movie="${escapeHtml(movie.id)}">
              <div class="profile-row-left">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" decoding="async" data-poster="1">
                <div>
                  <div class="profile-row-title">${escapeHtml(movie.title)}</div>
                  <div class="profile-row-sub">${movie.year} • ${escapeHtml(movie.genres.map((g) => I18n.translateGenre(g)).join(", "))}</div>
                </div>
              </div>
              <span class="badge badge-rating">${escapeHtml(t("yourScoreBadge", { v: score }))}</span>
            </button>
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
            <button type="button" class="profile-row-card" data-open-movie="${escapeHtml(movie.id)}">
              <div class="profile-row-left">
                <img src="${escapeHtml(movie.poster)}" alt="${escapeHtml(movie.title)}" loading="lazy" decoding="async" data-poster="1">
                <div>
                  <div class="profile-row-title">${escapeHtml(movie.title)}</div>
                  <div class="profile-row-sub">«${escapeHtml(comment.text)}»</div>
                </div>
              </div>
              <span class="comment-date">${escapeHtml(formatDate(comment.date))}</span>
            </button>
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
    document.body.classList.remove("is-cinema-active");
    els.cinemaBackdrop.hidden = true;
  }

  // --- Instant Live Search Dropdown (with Recent Searches & Trending Pills) ---
  function renderSearchDropdown(forceOpenWhenEmpty = false) {
    const raw = els.searchInput.value;
    const q = raw.trim().toLowerCase();
    els.searchClear.hidden = raw.length === 0;

    if (!q) {
      if (!forceOpenWhenEmpty) {
        els.searchDropdown.hidden = true;
        els.searchInput.setAttribute("aria-expanded", "false");
        els.searchInput.removeAttribute("aria-activedescendant");
        return;
      }
      const recents = Store.getRecentSearches ? Store.getRecentSearches() : [];
      const popular = t("popularSearchPills");
      const pills = Array.isArray(popular) ? popular : ["Interstellar", "Breaking Bad", "Lego", "Dexter", "Christopher Nolan"];
      els.searchDropdown.innerHTML = `
        ${
          recents.length
            ? `
          <div class="search-panel-section">
            <div class="search-panel-head">
              <span>${escapeHtml(t("recentSearchesTitle"))}</span>
              <button type="button" class="search-clear-hist" id="clear-recent-searches">${escapeHtml(t("clearBtn"))}</button>
            </div>
            <div class="search-pills">
              ${recents.map((item) => `<button type="button" class="search-pill" data-quick-search="${escapeHtml(item)}">⏱ ${escapeHtml(item)}</button>`).join("")}
            </div>
          </div>
        `
            : ""
        }
        <div class="search-panel-section">
          <div class="search-panel-head">
            <span>${escapeHtml(t("popularSearchesTitle"))}</span>
            <span>Ctrl + K</span>
          </div>
          <div class="search-pills">
            ${pills.map((item) => `<button type="button" class="search-pill" data-quick-search="${escapeHtml(item)}">🔥 ${escapeHtml(item)}</button>`).join("")}
          </div>
        </div>
      `;

      const clearBtn = document.getElementById("clear-recent-searches");
      if (clearBtn) {
        clearBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          Store.clearRecentSearches();
          renderSearchDropdown(true);
        });
      }

      els.searchDropdown.querySelectorAll("[data-quick-search]").forEach((pill) => {
        pill.addEventListener("click", () => {
          const val = pill.dataset.quickSearch;
          els.searchInput.value = val;
          state.search = val;
          Store.addRecentSearch(val);
          scheduleGlobalSearch(val, true);
          renderSearchDropdown(false);
          if (state.view !== "catalog") {
            navigateToCatalog("catalog");
          } else {
            refreshCatalogSections({ includeCollections: true });
          }
        });
      });

      els.searchDropdown.hidden = false;
      els.searchInput.setAttribute("aria-expanded", "true");
      return;
    }

    const extraFixed = globalState.searchQuery === q ? globalState.searchCorrected || "" : "";
    const localMatches = (
      SearchEngine
        ? SearchEngine.searchLocalFuzzy(getLocalMovies(), raw.trim(), extraFixed)
        : getLocalMovies().filter((m) => I18n.getSearchHaystack(m).includes(q))
    ).slice(0, 5);
    const localIds = new Set(localMatches.map((m) => m.id));
    const globalMatches =
      globalState.searchQuery === q
        ? globalState.searchItems.filter((g) => !localIds.has(g.id)).slice(0, 8)
        : [];
    const corrected = globalState.searchQuery === q ? globalState.searchCorrected : null;
    const correctionReason = globalState.searchQuery === q ? globalState.searchCorrectionReason : null;

    globalState.searchActiveIdx = -1;
    els.searchInput.removeAttribute("aria-activedescendant");

    let optionSeq = 0;
    function renderDropdownItems(list) {
      return list
        .map((rawM) => {
          const m = I18n.localizeMovie(rawM);
          const optId = `search-opt-${optionSeq++}`;
          const highlightedTitle = SearchEngine
            ? SearchEngine.highlightMatch(m.title, raw.trim(), corrected || "")
            : escapeHtml(m.title);
          return `
        <button type="button" id="${optId}" role="option" aria-selected="false" class="search-item" data-movie-id="${escapeHtml(m.id)}">
          <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" decoding="async"${posterFallbackAttr()}>
          <div class="search-item-info">
            <div class="search-item-title">${highlightedTitle}${isSeriesType(m) ? ` (${escapeHtml(t("seriesTag"))})` : ""}</div>
            <div class="search-item-meta">${m.year} • ★ ${m.rating.toFixed(1)} • ${escapeHtml(m.genres.slice(0, 2).map((g) => I18n.translateGenre(g)).join(", "))}</div>
          </div>
        </button>
      `;
        })
        .join("");
    }

    if (localMatches.length === 0 && globalMatches.length === 0 && !globalState.searchLoading) {
      els.searchDropdown.innerHTML = `<div class="search-empty">${escapeHtml(t("searchEmpty", { q }))}</div>`;
    } else {
      const parts = [];
      if (corrected) {
        const label = correctionReason === "layout" ? t("searchAutoFixedLayout") : t("searchAutoFixedTypo");
        parts.push(`
          <div class="search-correction-banner">
            <span>${escapeHtml(label)}</span>
            <button type="button" class="search-correction-btn" data-apply-correction="${escapeHtml(corrected)}">${escapeHtml(corrected)}</button>
          </div>
        `);
      }
      if (localMatches.length > 0) {
        parts.push(renderDropdownItems(localMatches));
      }
      if (globalState.searchLoading) {
        parts.push(`<div class="search-section-label"><span class="mini-spinner"></span> ${escapeHtml(t("globalSearching"))}</div>`);
      } else if (globalMatches.length > 0) {
        parts.push(`<div class="search-section-label">${escapeHtml(t("globalSearchHeading"))}</div>`);
        parts.push(renderDropdownItems(globalMatches));
      }
      els.searchDropdown.innerHTML = parts.join("");

      const applyCorrectionBtn = els.searchDropdown.querySelector("[data-apply-correction]");
      if (applyCorrectionBtn) {
        applyCorrectionBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const fixed = applyCorrectionBtn.dataset.applyCorrection;
          els.searchInput.value = fixed;
          state.search = fixed;
          scheduleGlobalSearch(fixed, true);
          renderSearchDropdown();
          if (state.view === "catalog") renderCatalogGrid(true);
        });
      }

      els.searchDropdown.querySelectorAll(".search-item").forEach((item) => {
        item.addEventListener("click", () => {
          if (Store.addRecentSearch) Store.addRecentSearch(els.searchInput.value);
          navigateToMovie(item.dataset.movieId);
        });
      });
    }

    els.searchDropdown.hidden = false;
    els.searchInput.setAttribute("aria-expanded", "true");
  }

  // --- Admin Panel View (#admin) + TMDB 1-Click Importer ---
  function toYouTubeEmbed(rawUrl) {
    const u = String(rawUrl || "").trim();
    if (!u) return "https://www.youtube.com/embed/zSWdZVtXT7E";
    const match = u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    if (match) return `https://www.youtube.com/embed/${match[1]}`;
    const safe = sanitizeHttpUrl(u);
    return safe || "https://www.youtube.com/embed/zSWdZVtXT7E";
  }

  function parseManualDurationMin(str) {
    const s = String(str || "");
    const h = s.match(/(\d+)\s*(?:год|ч|h)/i);
    const m = s.match(/(\d+)\s*(?:хв|мин|m)/i);
    if (h) return Number(h[1]) * 60 + (m ? Number(m[1]) : 0);
    if (m) return Number(m[1]);
    const bare = s.match(/(\d+)/);
    return bare ? Math.max(15, Number(bare[1])) : 110;
  }

  function renderAdminView() {
    const user = Store.getCurrentUser();
    const customList = Store.getCustomMovies ? Store.getCustomMovies() : [];
    const savedTmdbKey = Store.getTmdbApiKey ? Store.getTmdbApiKey() : "";

    document.title = `${t("adminBreadcrumb")} — FilmSpace`;
    els.adminView.innerHTML = `
      <div class="detail-topbar">
        <button type="button" class="back-btn" id="admin-back-btn">${escapeHtml(t("backToCatalog"))}</button>
        <div class="breadcrumbs">FilmSpace / <strong>${escapeHtml(t("adminBreadcrumb"))}</strong></div>
      </div>

      <div class="admin-card">
        <div class="admin-header">
          <div>
            <h1>${escapeHtml(t("adminTitle"))}</h1>
            <p class="section-subtitle">${escapeHtml(t("adminSubtitle"))}</p>
          </div>
          <div class="profile-tabs" role="tablist" style="margin:0;">
            <button type="button" role="tab" aria-selected="${state.adminTab === "manual"}" class="chip ${state.adminTab === "manual" ? "is-active" : ""}" data-admin-tab="manual">${escapeHtml(t("adminTabManual"))}</button>
            <button type="button" role="tab" aria-selected="${state.adminTab === "tmdb"}" class="chip ${state.adminTab === "tmdb" ? "is-active" : ""}" data-admin-tab="tmdb">${escapeHtml(t("adminTabTmdb"))}</button>
          </div>
        </div>

        ${
          !user
            ? `<div class="empty-state"><h2>${escapeHtml(t("adminAuthTitle"))}</h2><p>${escapeHtml(t("adminAuthText"))}</p><a href="authorization.html" class="primary-btn" style="text-decoration:none;">${escapeHtml(t("loginRegisterBtn"))}</a></div>`
            : state.adminTab === "manual"
            ? `
          <form id="admin-add-form">
            <div class="admin-form-grid">
              <div class="admin-field">
                <label for="adm-title">${escapeHtml(t("adminFieldTitle"))}</label>
                <input type="text" id="adm-title" required placeholder="The Matrix">
              </div>
              <div class="admin-field">
                <label for="adm-orig">${escapeHtml(t("adminFieldOrigTitle"))}</label>
                <input type="text" id="adm-orig" placeholder="The Matrix">
              </div>
              <div class="admin-field">
                <label for="adm-type">${escapeHtml(t("adminFieldType"))}</label>
                <select id="adm-type">
                  <option value="movie">${escapeHtml(t("adminTypeMovie"))}</option>
                  <option value="series">${escapeHtml(t("adminTypeSeries"))}</option>
                </select>
              </div>
              <div class="admin-field">
                <label for="adm-year">${escapeHtml(t("adminFieldYear"))}</label>
                <input type="number" id="adm-year" value="2024" min="1900" max="2035" required>
              </div>
              <div class="admin-field">
                <label for="adm-rating">${escapeHtml(t("adminFieldRating"))}</label>
                <input type="number" id="adm-rating" value="8.5" step="0.1" min="1" max="10">
              </div>
              <div class="admin-field">
                <label for="adm-quality">${escapeHtml(t("adminFieldQuality"))}</label>
                <select id="adm-quality">
                  <option value="4K UHD">4K UHD</option>
                  <option value="Full HD">Full HD</option>
                </select>
              </div>
              <div class="admin-field full-span">
                <label for="adm-poster">${escapeHtml(t("adminFieldPoster"))}</label>
                <input type="url" id="adm-poster" required placeholder="https://image.tmdb.org/t/p/w500/...">
                <div class="admin-poster-preview" id="adm-poster-preview" hidden>
                  <img id="adm-poster-img" alt="Preview" data-poster="1">
                  <span class="section-subtitle">Preview</span>
                </div>
              </div>
              <div class="admin-field full-span">
                <label for="adm-trailer">${escapeHtml(t("adminFieldTrailer"))}</label>
                <input type="url" id="adm-trailer" placeholder="https://www.youtube.com/watch?v=...">
              </div>
              <div class="admin-field">
                <label for="adm-genres">${escapeHtml(t("adminFieldGenres"))}</label>
                <input type="text" id="adm-genres" value="Фантастика, Бойовик">
              </div>
              <div class="admin-field">
                <label for="adm-duration">${escapeHtml(t("adminFieldDuration"))}</label>
                <input type="text" id="adm-duration" value="2 год 15 хв">
              </div>
              <div class="admin-field">
                <label for="adm-director">${escapeHtml(t("adminFieldDirector"))}</label>
                <input type="text" id="adm-director" placeholder="Lana Wachowski">
              </div>
              <div class="admin-field">
                <label for="adm-cast">${escapeHtml(t("adminFieldCast"))}</label>
                <input type="text" id="adm-cast" placeholder="Keanu Reeves, Laurence Fishburne">
              </div>
              <div class="admin-field full-span">
                <label for="adm-desc">${escapeHtml(t("adminFieldDesc"))}</label>
                <textarea id="adm-desc" rows="3"></textarea>
              </div>
            </div>
            <div style="margin-top: 20px; display: flex; justify-content: flex-end;">
              <button type="submit" class="primary-btn" id="adm-submit-btn">${escapeHtml(t("adminSubmitBtn"))}</button>
            </div>
          </form>
        `
            : `
          <div>
            <p class="section-subtitle" style="margin-bottom: 14px;">${escapeHtml(t("adminTmdbHint"))}</p>
            <div class="tmdb-bar">
              <input type="password" id="tmdb-key-input" value="${escapeHtml(savedTmdbKey)}" placeholder="TMDB API Key (v3)">
              <button type="button" class="secondary-btn" id="tmdb-save-key">OK</button>
            </div>
            <div class="tmdb-bar">
              <input type="search" id="tmdb-search-input" placeholder="Matrix, Avatar, Witcher...">
              <button type="button" class="primary-btn" id="tmdb-search-btn">${escapeHtml(t("adminTmdbSearchBtn"))}</button>
            </div>
            <div id="tmdb-results" class="tmdb-results-grid"></div>
          </div>
        `
        }
      </div>

      <div class="admin-card">
        <div class="admin-header" style="margin-bottom: 14px;">
          <h2>${escapeHtml(t("adminListTitle", { n: customList.length }))}</h2>
        </div>
        ${
          customList.length === 0
            ? `<p class="comments-empty">${escapeHtml(t("adminListEmpty"))}</p>`
            : `<div class="profile-list">
                ${customList
                  .map(
                    (m) => `
                  <div class="profile-row-card">
                    <button type="button" class="profile-row-left profile-row-btn" data-open-movie="${escapeHtml(m.id)}">
                      <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy" decoding="async" data-poster="1">
                      <div>
                        <div class="profile-row-title">${escapeHtml(m.title)}</div>
                        <div class="profile-row-sub">${m.year} • ★ ${m.rating.toFixed(1)} • ${escapeHtml(m.genres.map((g) => I18n.translateGenre(g)).join(", "))}</div>
                      </div>
                    </button>
                    <div style="display:flex; gap:8px;">
                      <button type="button" class="secondary-btn" data-open-movie="${escapeHtml(m.id)}">${escapeHtml(t("details"))}</button>
                      ${
                        user && m.createdBy === user.id
                          ? `<button type="button" class="ghost-btn" data-del-custom="${escapeHtml(m.id)}">${escapeHtml(t("adminDeleteBtn"))}</button>`
                          : ""
                      }
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      </div>
    `;

    document.getElementById("admin-back-btn").addEventListener("click", () => navigateToTab("catalog"));
    els.adminView.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminTab = btn.dataset.adminTab;
        renderAdminView();
      });
    });

    els.adminView.querySelectorAll("[data-open-movie]").forEach((el) => {
      el.addEventListener("click", () => navigateToMovie(el.dataset.openMovie));
    });

    els.adminView.querySelectorAll("[data-del-custom]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = await Store.deleteCustomMovie(btn.dataset.delCustom);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        renderAdminView();
        showToast(t("adminDeletedToast"));
      });
    });

    // Manual add handlers
    const form = document.getElementById("admin-add-form");
    if (form) {
      const posterInput = document.getElementById("adm-poster");
      const previewWrap = document.getElementById("adm-poster-preview");
      const previewImg = document.getElementById("adm-poster-img");
      posterInput.addEventListener("input", () => {
        const safeUrl = sanitizeHttpUrl(posterInput.value);
        if (safeUrl) {
          previewImg.src = safeUrl;
          previewWrap.hidden = false;
        } else {
          previewWrap.hidden = true;
        }
      });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const safePoster = sanitizeHttpUrl(posterInput.value);
        if (!safePoster) {
          showToast("URL: https://...");
          return;
        }
        const btn = document.getElementById("adm-submit-btn");
        btn.disabled = true;
        btn.textContent = t("adminSaving");
        const rawGenres = document
          .getElementById("adm-genres")
          .value.split(",")
          .map((g) => g.trim())
          .filter(Boolean);
        const durationStr = document.getElementById("adm-duration").value.trim();
        const payload = {
          title: document.getElementById("adm-title").value.trim(),
          originalTitle: document.getElementById("adm-orig").value.trim(),
          type: document.getElementById("adm-type").value,
          year: Number(document.getElementById("adm-year").value),
          rating: Number(document.getElementById("adm-rating").value),
          quality: document.getElementById("adm-quality").value,
          poster: safePoster,
          trailerUrl: toYouTubeEmbed(document.getElementById("adm-trailer").value),
          genres: CatalogAPI && CatalogAPI.mapGenres ? CatalogAPI.mapGenres(rawGenres) : rawGenres,
          duration: durationStr,
          durationMin: parseManualDurationMin(durationStr),
          director: document.getElementById("adm-director").value.trim(),
          cast: document
            .getElementById("adm-cast")
            .value.split(",")
            .map((a) => a.trim())
            .filter(Boolean),
          description: document.getElementById("adm-desc").value.trim()
        };

        const res = await Store.addCustomMovie(payload);
        btn.disabled = false;
        btn.textContent = t("adminSubmitBtn");
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        showToast(t("adminAddedToast", { t: res.movie.title }));
        renderAdminView();
      });
    }

    // TMDB Importer handlers
    const tmdbSearchBtn = document.getElementById("tmdb-search-btn");
    if (tmdbSearchBtn) {
      const keyInput = document.getElementById("tmdb-key-input");
      const queryInput = document.getElementById("tmdb-search-input");
      const resultsBox = document.getElementById("tmdb-results");

      document.getElementById("tmdb-save-key").addEventListener("click", () => {
        Store.setTmdbApiKey(keyInput.value);
        showToast("TMDB API Key saved");
      });

      async function searchTmdb() {
        const apiKey = keyInput.value.trim();
        const query = queryInput.value.trim();
        if (!apiKey) {
          showToast("TMDB API Key required");
          return;
        }
        if (!query) return;
        Store.setTmdbApiKey(apiKey);
        resultsBox.innerHTML = `<p class="section-subtitle">${escapeHtml(t("adminTmdbSearching"))}</p>`;

        try {
          const langCode = I18n.getLang() === "ru" ? "ru-RU" : I18n.getLang() === "en" ? "en-US" : "uk-UA";
          const url = `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(apiKey)}&language=${langCode}&query=${encodeURIComponent(query)}`;
          const res = await fetch(url);
          const data = await res.json();
          if (!res.ok) throw new Error(data.status_message || "TMDB API Error");

          const items = (data.results || [])
            .filter((item) => (item.media_type === "movie" || item.media_type === "tv") && item.poster_path)
            .slice(0, 8);

          if (items.length === 0) {
            resultsBox.innerHTML = `<p class="comments-empty">${escapeHtml(t("adminTmdbEmpty"))}</p>`;
            return;
          }

          resultsBox.innerHTML = items
            .map((item) => {
              const title = item.title || item.name;
              const year = (item.release_date || item.first_air_date || "").slice(0, 4) || "2024";
              const poster = `https://image.tmdb.org/t/p/w500${item.poster_path}`;
              return `
                <div class="tmdb-result-card">
                  <img src="${escapeHtml(poster)}" alt="${escapeHtml(title)}" loading="lazy" decoding="async" data-poster="1">
                  <div class="tmdb-result-body">
                    <div class="tmdb-result-title">${escapeHtml(title)}</div>
                    <div class="tmdb-result-meta">${year} • ★ ${(item.vote_average || 7.5).toFixed(1)} • ${escapeHtml(item.media_type === "tv" ? t("adminTypeSeries") : t("adminTypeMovie"))}</div>
                    <button type="button" class="primary-btn" style="padding:8px 10px; font-size:0.8rem;" data-tmdb-import="${item.id}" data-tmdb-type="${item.media_type}">
                      ${escapeHtml(t("adminTmdbImportBtn"))}
                    </button>
                  </div>
                </div>
              `;
            })
            .join("");

          resultsBox.querySelectorAll("[data-tmdb-import]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const id = btn.dataset.tmdbImport;
              const mediaType = btn.dataset.tmdbType;
              btn.disabled = true;
              btn.textContent = "...";
              try {
                const detailRes = await fetch(
                  `https://api.themoviedb.org/3/${mediaType}/${id}?api_key=${encodeURIComponent(apiKey)}&language=${langCode}&append_to_response=videos,credits`
                );
                const d = await detailRes.json();
                if (!detailRes.ok) throw new Error((d && d.status_message) || "TMDB Error");
                const ytVid = ((d.videos && d.videos.results) || []).find(
                  (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
                );
                const directorObj = ((d.credits && d.credits.crew) || []).find((c) => c.job === "Director");
                const castNames = ((d.credits && d.credits.cast) || []).slice(0, 6).map((c) => c.name);
                const runtime = d.runtime || (d.episode_run_time && d.episode_run_time[0]) || 110;
                const rawGenres = (d.genres || []).slice(0, 3).map((g) => g.name);
                const posterUrl = d.poster_path
                  ? `https://image.tmdb.org/t/p/w500${d.poster_path}`
                  : CatalogAPI
                  ? CatalogAPI.FALLBACK_POSTER
                  : "";

                const added = await Store.addCustomMovie({
                  title: d.title || d.name,
                  originalTitle: d.original_title || d.original_name || d.title || d.name,
                  tagline: d.tagline || "",
                  type: mediaType === "tv" ? "series" : "movie",
                  year: Number((d.release_date || d.first_air_date || "2024").slice(0, 4)),
                  rating: Number((d.vote_average || 8.0).toFixed(1)),
                  quality: "4K UHD",
                  poster: posterUrl,
                  trailerUrl: ytVid ? `https://www.youtube.com/embed/${ytVid.key}` : "",
                  genres: CatalogAPI && CatalogAPI.mapGenres ? CatalogAPI.mapGenres(rawGenres) : rawGenres,
                  durationMin: runtime,
                  duration: CatalogAPI
                    ? CatalogAPI.formatDuration(runtime, mediaType === "tv", d.number_of_seasons || 1)
                    : `${runtime}m`,
                  director: directorObj ? directorObj.name : d.created_by && d.created_by[0] ? d.created_by[0].name : "—",
                  cast: castNames,
                  description: d.overview || ""
                });

                if (added.ok) {
                  showToast(t("adminTmdbImported", { t: added.movie.title }));
                  renderAdminView();
                } else {
                  showToast(added.error);
                  btn.disabled = false;
                  btn.textContent = t("adminTmdbImportBtn");
                }
              } catch (err) {
                showToast(err.message || "TMDB import error");
                btn.disabled = false;
                btn.textContent = t("adminTmdbImportBtn");
              }
            });
          });
        } catch (err) {
          resultsBox.innerHTML = `<p class="comments-empty">${escapeHtml(err.message)}</p>`;
        }
      }

      tmdbSearchBtn.addEventListener("click", searchTmdb);
      queryInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          searchTmdb();
        }
      });
    }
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
    if (els.adminView) els.adminView.hidden = state.view !== "admin";

    if (state.view === "detail" && state.activeMovieId) {
      stopHeroAutoplay();
      renderDetailView(state.activeMovieId);
    } else if (state.view === "profile") {
      stopHeroAutoplay();
      renderProfileView();
    } else if (state.view === "admin") {
      stopHeroAutoplay();
      renderAdminView();
    } else {
      renderGreeting();
      renderHero();
      renderContinueWatching();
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
      refreshCatalogSections();
    });
  });

  els.yearSelect.addEventListener("change", () => {
    state.yearRange = els.yearSelect.value;
    refreshCatalogSections();
  });

  els.ratingSelect.addEventListener("change", () => {
    state.minRating = Number(els.ratingSelect.value) || 0;
    refreshCatalogSections();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    renderCatalogGrid(true);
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
  document.querySelectorAll("[data-close-modal='lightbox']").forEach((el) => {
    el.addEventListener("click", closePosterLightbox);
  });

  els.searchInput.addEventListener("focus", () => {
    renderSearchDropdown(true);
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    Store.clearHistory();
    renderContinueWatching();
    renderCatalogGrid(true);
    showToast(t("toastHistoryCleared"));
  });

  els.emptyResetBtn.addEventListener("click", () => {
    resetAllFilters();
    scheduleGlobalSearch("");
    navigateToTab("catalog");
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    scheduleGlobalSearch(state.search, false);
    renderSearchDropdown();
    if (state.view === "catalog") {
      clearTimeout(gridDebounceTimer);
      gridDebounceTimer = setTimeout(() => {
        if (state.view === "catalog") {
          refreshCatalogSections({ skipGlobalTrigger: true, includeCollections: true });
        }
      }, 110);
    }
  });

  function updateSelectedSearchOption(items) {
    items.forEach((it, idx) => {
      const active = idx === globalState.searchActiveIdx;
      it.classList.toggle("is-selected", active);
      it.setAttribute("aria-selected", String(active));
    });
    const activeEl = items[globalState.searchActiveIdx];
    if (activeEl) {
      els.searchInput.setAttribute("aria-activedescendant", activeEl.id);
      activeEl.scrollIntoView({ block: "nearest" });
    } else {
      els.searchInput.removeAttribute("aria-activedescendant");
    }
  }

  els.searchInput.addEventListener("keydown", (e) => {
    const items = !els.searchDropdown.hidden ? Array.from(els.searchDropdown.querySelectorAll(".search-item")) : [];
    if (e.key === "ArrowDown" && items.length > 0) {
      e.preventDefault();
      globalState.searchActiveIdx = (globalState.searchActiveIdx + 1) % items.length;
      updateSelectedSearchOption(items);
      return;
    }
    if (e.key === "ArrowUp" && items.length > 0) {
      e.preventDefault();
      globalState.searchActiveIdx = globalState.searchActiveIdx <= 0 ? items.length - 1 : globalState.searchActiveIdx - 1;
      updateSelectedSearchOption(items);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (globalState.searchActiveIdx >= 0 && items[globalState.searchActiveIdx]) {
        if (Store.addRecentSearch) Store.addRecentSearch(els.searchInput.value);
        navigateToMovie(items[globalState.searchActiveIdx].dataset.movieId);
        return;
      }
      if (Store.addRecentSearch) Store.addRecentSearch(els.searchInput.value);
      scheduleGlobalSearch(els.searchInput.value, true);
      els.searchDropdown.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
      if (state.view !== "catalog") {
        navigateToCatalog("catalog");
      } else {
        refreshCatalogSections({ skipGlobalTrigger: true, includeCollections: true });
      }
    } else if (e.key === "Escape") {
      els.searchDropdown.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
      els.searchInput.removeAttribute("aria-activedescendant");
      globalState.searchActiveIdx = -1;
    }
  });

  els.searchSubmit.addEventListener("click", () => {
    scheduleGlobalSearch(els.searchInput.value, true);
    els.searchDropdown.hidden = true;
    els.searchInput.setAttribute("aria-expanded", "false");
    if (state.view !== "catalog") {
      navigateToCatalog("catalog");
    } else {
      refreshCatalogSections({ skipGlobalTrigger: true, includeCollections: true });
    }
  });

  els.searchClear.addEventListener("click", () => {
    clearTimeout(gridDebounceTimer);
    els.searchInput.value = "";
    state.search = "";
    scheduleGlobalSearch("");
    els.searchClear.hidden = true;
    els.searchDropdown.hidden = true;
    els.searchInput.setAttribute("aria-expanded", "false");
    els.searchInput.removeAttribute("aria-activedescendant");
    if (state.view === "catalog") {
      refreshCatalogSections({ includeCollections: true });
    }
    els.searchInput.focus();
  });

  function closeCinemaWithoutTeardown() {
    exitCinemaMode();
    const playerSec = document.getElementById("player-section");
    const btn = document.getElementById("cinema-mode-btn");
    if (playerSec) playerSec.classList.remove("is-cinema");
    if (btn) {
      btn.classList.remove("is-active");
      btn.textContent = t("cinemaOn");
    }
  }

  els.cinemaBackdrop.addEventListener("click", closeCinemaWithoutTeardown);

  function closeUserMenu() {
    const userMenu = document.getElementById("user-menu");
    const pillBtn = document.getElementById("user-pill-btn");
    if (userMenu && !userMenu.hidden) {
      userMenu.hidden = true;
      if (pillBtn) pillBtn.setAttribute("aria-expanded", "false");
    }
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-box")) {
      els.searchDropdown.hidden = true;
      els.searchInput.setAttribute("aria-expanded", "false");
    }
    if (!e.target.closest(".user-actions")) {
      closeUserMenu();
    }
  });

  document.addEventListener("keydown", (e) => {
    // Modal keyboard focus trap (Tab / Shift+Tab)
    if (e.key === "Tab" && activeModalEl && !activeModalEl.hidden) {
      const focusable = getFocusableIn(activeModalEl);
      if (focusable.length > 0) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
          return;
        }
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
          return;
        }
      }
    }

    const isTyping =
      document.activeElement &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      els.searchInput.focus();
      renderSearchDropdown(true);
      return;
    }
    if (e.key === "/" && !isTyping) {
      e.preventDefault();
      els.searchInput.focus();
      renderSearchDropdown(true);
      return;
    }
    if (e.key === "Escape") {
      closeUserMenu();
      if (!els.trailerModal.hidden) closeTrailerModal();
      if (!els.rouletteModal.hidden) closeRouletteModal();
      if (els.posterLightbox && !els.posterLightbox.hidden) closePosterLightbox();
      if (state.cinemaMode) closeCinemaWithoutTeardown();
    }
  });

  els.avatarFileInput.addEventListener("change", async () => {
    const file = els.avatarFileInput.files && els.avatarFileInput.files[0];
    if (!file) return;
    try {
      const dataUrl = await Store.compressAvatarFile(file);
      await Store.setAvatar(dataUrl);
      renderUserActions();
      if (state.view === "profile") renderProfileView();
      showToast(t("toastAvatarUpdated"));
    } catch (err) {
      showToast(err.message || "Error");
    }
  });

  els.heroSection.addEventListener("mouseenter", stopHeroAutoplay);
  els.heroSection.addEventListener("mouseleave", startHeroAutoplay);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopHeroAutoplay();
      clearWarpTimers();
    } else if (state.view === "catalog" && !els.heroStage.hidden) {
      startHeroAutoplay();
    }
  });

  window.addEventListener("hashchange", () => syncFromHash(true));

  // --- PWA Install & Service Worker ---
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (els.pwaInstallBtn) els.pwaInstallBtn.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (els.pwaInstallBtn) els.pwaInstallBtn.hidden = true;
    showToast(t("pwaInstalledToast"));
  });

  if (els.pwaInstallBtn) {
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
      els.pwaInstallBtn.hidden = true;
    }
    els.pwaInstallBtn.addEventListener("click", async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        return;
      }
      const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      showToast(isIos ? t("pwaHintIos") : t("pwaHintDesktop"));
    });
  }

  if (els.footerAdminBtn) {
    els.footerAdminBtn.addEventListener("click", navigateToAdmin);
  }

  // --- Sticky Header Scroll-Snap (RAF-throttled with hysteresis to eliminate boundary jitter) ---
  let headerScrollTicking = false;
  let headerIsScrolled = false;
  function syncHeaderScrollState() {
    headerScrollTicking = false;
    if (!els.siteHeader) return;
    const y = window.scrollY;
    const next = headerIsScrolled ? y > 6 : y > 20;
    if (next !== headerIsScrolled) {
      headerIsScrolled = next;
      els.siteHeader.classList.toggle("is-scrolled", next);
    }
  }
  window.addEventListener(
    "scroll",
    () => {
      if (!headerScrollTicking) {
        headerScrollTicking = true;
        requestAnimationFrame(syncHeaderScrollState);
      }
    },
    { passive: true }
  );
  syncHeaderScrollState();

  // --- Cloud Sync & Boot (surgical updates — never destroys active player or unsaved forms!) ---
  applyAtmospherePrefs();
  if (Store.onSync) {
    Store.onSync(() => {
      localDupIndex = null;
      renderUserActions();
      updateWatchlistBadge();
      if (state.view === "catalog") {
        refreshCatalogSections({ skipGlobalTrigger: true, includeCollections: true });
      } else if (state.view === "profile") {
        renderProfileView();
      } else if (state.view === "detail" && state.activeMovieId) {
        // Keep active video iframe & comment draft intact; only sync rating & save/watched states
        const m = getMovieById(state.activeMovieId);
        if (m) {
          const saveBtn = document.getElementById("detail-save-btn");
          const saved = Store.isInWatchlist(m.id);
          if (saveBtn) {
            saveBtn.classList.toggle("is-active", saved);
            saveBtn.textContent = saved ? t("inWatchlist") : t("addWatchlist");
          }
          const watchedBtn = document.getElementById("detail-watched-btn");
          const watched = Store.isWatched(m.id);
          if (watchedBtn) {
            watchedBtn.classList.toggle("is-watched", watched);
            watchedBtn.textContent = watched ? t("watchedBadge") : t("markWatched");
          }
          const scoreEl = document.getElementById("detail-rating-score");
          const votesEl = document.getElementById("detail-rating-votes");
          const eff = getEffectiveRating(m);
          if (scoreEl) scoreEl.textContent = `★ ${eff.score} / 10`;
          if (votesEl) votesEl.textContent = t("votesCount", { n: eff.votes });
        }
      }
    });
  }
  els.searchClear.hidden = els.searchInput.value.length === 0;
  syncFromHash(false);
  if (Store.initCloud) {
    Store.initCloud();
  }
})();
