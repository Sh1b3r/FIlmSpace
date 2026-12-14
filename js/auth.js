(function () {
  const Store = window.FilmSpaceStore;
  const I18n = window.FilmSpaceI18n;
  const t = (key, vars) => (I18n ? I18n.t(key, vars) : key);

  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const msgBox = document.getElementById("auth-message");
  const birthDay = document.getElementById("birth-day");
  const birthMonth = document.getElementById("birth-month");
  const birthYear = document.getElementById("birth-year");
  const regAvatarInput = document.getElementById("reg-avatar");
  const regAvatarPreview = document.getElementById("reg-avatar-preview");
  const regAvatarPlaceholder = document.getElementById("reg-avatar-placeholder");
  let selectedAvatarData = "";

  // Apply saved Neon Accent & Starfield preferences so theme is seamless with index.html
  function applyAtmospherePrefs() {
    if (!Store || !Store.getPreferences) return;
    const prefs = Store.getPreferences();
    if (prefs.accent && prefs.accent !== "cyan") {
      document.body.dataset.accent = prefs.accent;
    } else {
      delete document.body.dataset.accent;
    }
    document.body.classList.toggle("no-stars", prefs.stars === false);
  }

  function showMessage(text, type) {
    msgBox.textContent = text;
    msgBox.className = `auth-message is-${type}`;
    msgBox.hidden = false;
  }

  function clearMessage() {
    msgBox.hidden = true;
  }

  function setMode(mode, { keepMessage = false } = {}) {
    if (!keepMessage) clearMessage();
    const isLogin = mode === "login";
    tabLogin.classList.toggle("is-active", isLogin);
    tabRegister.classList.toggle("is-active", !isLogin);
    tabLogin.setAttribute("aria-selected", String(isLogin));
    tabRegister.setAttribute("aria-selected", String(!isLogin));
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
  }

  function syncDaysInMonth() {
    const year = Number(birthYear.value) || 2005;
    const month = Number(birthMonth.value) || 1;
    const prevDay = Number(birthDay.value) || 1;
    const maxDay = new Date(year, month, 0).getDate();

    birthDay.innerHTML = "";
    for (let d = 1; d <= maxDay; d++) {
      const opt = document.createElement("option");
      opt.value = String(d);
      opt.textContent = String(d);
      if (d === Math.min(prevDay, maxDay)) opt.selected = true;
      birthDay.appendChild(opt);
    }
  }

  function applyAuthI18n() {
    if (!I18n) return;
    document.title = t("authPageTitle");
    const back = document.getElementById("auth-back-home");
    if (back) back.textContent = t("authBackHome");
    tabLogin.textContent = t("authTabLogin");
    tabRegister.textContent = t("authTabRegister");

    const lH1 = loginForm.querySelector("h1");
    if (lH1) lH1.textContent = t("authWelcomeBack");
    const lSub = loginForm.querySelector(".auth-subtitle");
    if (lSub) lSub.textContent = t("authLoginSub");
    const lEmailLbl = loginForm.querySelector('label[for="login-email"]');
    if (lEmailLbl) lEmailLbl.textContent = t("authEmail");
    const lPassLbl = loginForm.querySelector('label[for="login-password"]');
    if (lPassLbl) lPassLbl.textContent = t("authPassword");
    const lBtn = loginForm.querySelector(".submit-btn");
    if (lBtn) lBtn.textContent = t("authTabLogin");
    const lHint = loginForm.querySelector(".switch-hint");
    if (lHint) {
      lHint.innerHTML = `${I18n.escapeHtml(t("authNoAccount"))} <button type="button" class="link-btn" id="go-register">${I18n.escapeHtml(t("authRegisterLink"))}</button>`;
      document.getElementById("go-register").addEventListener("click", () => setMode("register"));
    }

    const rH1 = registerForm.querySelector("h1");
    if (rH1) rH1.textContent = t("authCreateAccount");
    const rSub = registerForm.querySelector(".auth-subtitle");
    if (rSub) rSub.textContent = t("authRegisterSub");
    if (regAvatarPlaceholder) regAvatarPlaceholder.textContent = t("authPhotoBtn");
    const avInfoStrong = registerForm.querySelector(".avatar-picker-info strong");
    if (avInfoStrong) avInfoStrong.textContent = t("authAvatarTitle");
    const avInfoSpan = registerForm.querySelector(".avatar-picker-info span");
    if (avInfoSpan) avInfoSpan.textContent = t("authAvatarSub");
    const rUserLbl = registerForm.querySelector('label[for="reg-username"]');
    if (rUserLbl) rUserLbl.textContent = t("authUsername");
    const rEmailLbl = registerForm.querySelector('label[for="reg-email"]');
    if (rEmailLbl) rEmailLbl.textContent = t("authEmail");
    const rPassLbl = registerForm.querySelector('label[for="reg-password"]');
    if (rPassLbl) rPassLbl.textContent = t("authPasswordMin");
    const rConfLbl = registerForm.querySelector('label[for="reg-confirm"]');
    if (rConfLbl) rConfLbl.textContent = t("authConfirmPass");
    const ageTitle = registerForm.querySelector(".age-title");
    if (ageTitle) ageTitle.textContent = t("authBirthDate");
    const dLbl = registerForm.querySelector('label[for="birth-day"]');
    if (dLbl) dLbl.textContent = t("authDay");
    const mLbl = registerForm.querySelector('label[for="birth-month"]');
    if (mLbl) mLbl.textContent = t("authMonth");
    const yLbl = registerForm.querySelector('label[for="birth-year"]');
    if (yLbl) yLbl.textContent = t("authYear");

    const months = t("authMonths");
    if (Array.isArray(months) && birthMonth) {
      Array.from(birthMonth.options).forEach((opt, idx) => {
        if (months[idx]) opt.textContent = months[idx];
      });
    }

    const termsSpan = registerForm.querySelector(".checkbox-group span");
    if (termsSpan) {
      termsSpan.innerHTML = `${I18n.escapeHtml(t("authTermsPrefix"))} <a href="#terms" id="terms-link">${I18n.escapeHtml(t("authTermsLink"))}</a>`;
      const tLink = document.getElementById("terms-link");
      if (tLink) {
        tLink.addEventListener("click", (e) => {
          e.preventDefault();
          showMessage(t("authTermsNotice"), "success");
        });
      }
    }

    const rBtn = registerForm.querySelector(".submit-btn");
    if (rBtn) rBtn.textContent = t("authRegisterLink");
    const rHint = registerForm.querySelector(".switch-hint");
    if (rHint) {
      rHint.innerHTML = `${I18n.escapeHtml(t("authHaveAccount"))} <button type="button" class="link-btn" id="go-login">${I18n.escapeHtml(t("authLoginLink"))}</button>`;
      document.getElementById("go-login").addEventListener("click", () => setMode("login"));
    }

    document.querySelectorAll(".toggle-pass").forEach((btn) => {
      const input = document.getElementById(btn.dataset.target);
      const shown = input && input.type === "text";
      btn.setAttribute("aria-pressed", String(Boolean(shown)));
      btn.setAttribute("aria-label", shown ? t("authHidePass") : t("authShowPass"));
    });
  }

  // Populate years & valid calendar days
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= 1950; y--) {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    if (y === 2005) opt.selected = true;
    birthYear.appendChild(opt);
  }
  syncDaysInMonth();
  birthMonth.addEventListener("change", syncDaysInMonth);
  birthYear.addEventListener("change", syncDaysInMonth);

  applyAtmospherePrefs();
  if (I18n) {
    I18n.onChange(applyAuthI18n);
    applyAuthI18n();
  }

  if (regAvatarInput) {
    regAvatarInput.addEventListener("change", async () => {
      const file = regAvatarInput.files && regAvatarInput.files[0];
      if (!file) return;
      try {
        selectedAvatarData = await Store.compressAvatarFile(file);
        regAvatarPreview.src = selectedAvatarData;
        regAvatarPreview.hidden = false;
        regAvatarPlaceholder.hidden = true;
      } catch (err) {
        showMessage(err.message || t("authErrPhoto"), "error");
      }
    });
  }

  tabLogin.addEventListener("click", () => setMode("login"));
  tabRegister.addEventListener("click", () => setMode("register"));

  // Toggle password visibility with proper ARIA state
  document.querySelectorAll(".toggle-pass").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const willShow = input.type === "password";
      input.type = willShow ? "text" : "password";
      btn.setAttribute("aria-pressed", String(willShow));
      btn.setAttribute("aria-label", willShow ? t("authHidePass") : t("authShowPass"));
      btn.classList.toggle("is-revealed", willShow);
    });
  });

  // Login submit
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!email || !password) {
      showMessage(t("authErrFillLogin"), "error");
      return;
    }

    const submitBtn = loginForm.querySelector(".submit-btn");
    const origText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "...";

    const res = await Store.loginUser({ email, password });
    submitBtn.disabled = false;
    submitBtn.textContent = origText;

    if (!res.ok) {
      showMessage(res.error, "error");
      return;
    }

    showMessage(t("authWelcomeRedirect", { name: res.user.username }), "success");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 650);
  });

  // Register submit
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage();
    const username = document.getElementById("reg-username").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;
    const terms = document.getElementById("terms").checked;

    if (!username || !email || !password || !confirm) {
      showMessage(t("authErrFillAll"), "error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage(t("authErrEmail"), "error");
      return;
    }
    if (password.length < 6) {
      showMessage(t("authErrPassLen"), "error");
      return;
    }
    if (password !== confirm) {
      showMessage(t("authErrPassMatch"), "error");
      return;
    }
    if (!terms) {
      showMessage(t("authErrTerms"), "error");
      return;
    }

    const submitBtn = registerForm.querySelector(".submit-btn");
    const origText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "...";

    const birthDate = `${birthYear.value}-${String(birthMonth.value).padStart(2, "0")}-${String(birthDay.value).padStart(2, "0")}`;
    const res = await Store.registerUser({ username, email, password, birthDate, avatar: selectedAvatarData });
    submitBtn.disabled = false;
    submitBtn.textContent = origText;

    if (!res.ok) {
      showMessage(res.error, "error");
      return;
    }

    if (res.needsEmailConfirm) {
      setMode("login", { keepMessage: true });
      document.getElementById("login-email").value = email;
      showMessage(t("authCreatedConfirm", { name: res.user.username }), "success");
      return;
    }

    showMessage(t("authCreatedRedirect", { name: res.user.username }), "success");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 650);
  });
})();
