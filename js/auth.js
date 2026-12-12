(function () {
  const Store = window.FilmSpaceStore;
  const I18n = window.FilmSpaceI18n;

  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const msgBox = document.getElementById("auth-message");
  const birthDay = document.getElementById("birth-day");
  const birthYear = document.getElementById("birth-year");
  const regAvatarInput = document.getElementById("reg-avatar");
  const regAvatarPreview = document.getElementById("reg-avatar-preview");
  const regAvatarPlaceholder = document.getElementById("reg-avatar-placeholder");
  let selectedAvatarData = "";

  function applyAuthI18n() {
    if (!I18n) return;
    document.title = I18n.t("authPageTitle");
    const back = document.getElementById("auth-back-home");
    if (back) back.textContent = I18n.t("authBackHome");
    tabLogin.textContent = I18n.t("authTabLogin");
    tabRegister.textContent = I18n.t("authTabRegister");

    const lH1 = loginForm.querySelector("h1");
    if (lH1) lH1.textContent = I18n.t("authWelcomeBack");
    const lSub = loginForm.querySelector(".auth-subtitle");
    if (lSub) lSub.textContent = I18n.t("authLoginSub");
    const lEmailLbl = loginForm.querySelector('label[for="login-email"]');
    if (lEmailLbl) lEmailLbl.textContent = I18n.t("authEmail");
    const lPassLbl = loginForm.querySelector('label[for="login-password"]');
    if (lPassLbl) lPassLbl.textContent = I18n.t("authPassword");
    const lBtn = loginForm.querySelector(".submit-btn");
    if (lBtn) lBtn.textContent = I18n.t("authTabLogin");
    const lHint = loginForm.querySelector(".switch-hint");
    if (lHint) {
      lHint.innerHTML = `${I18n.t("authNoAccount")} <button type="button" class="link-btn" id="go-register">${I18n.t("authRegisterLink")}</button>`;
      document.getElementById("go-register").addEventListener("click", () => setMode("register"));
    }

    const rH1 = registerForm.querySelector("h1");
    if (rH1) rH1.textContent = I18n.t("authCreateAccount");
    const rSub = registerForm.querySelector(".auth-subtitle");
    if (rSub) rSub.textContent = I18n.t("authRegisterSub");
    if (regAvatarPlaceholder) regAvatarPlaceholder.textContent = I18n.t("authPhotoBtn");
    const avInfoStrong = registerForm.querySelector(".avatar-picker-info strong");
    if (avInfoStrong) avInfoStrong.textContent = I18n.t("authAvatarTitle");
    const avInfoSpan = registerForm.querySelector(".avatar-picker-info span");
    if (avInfoSpan) avInfoSpan.textContent = I18n.t("authAvatarSub");
    const rUserLbl = registerForm.querySelector('label[for="reg-username"]');
    if (rUserLbl) rUserLbl.textContent = I18n.t("authUsername");
    const rEmailLbl = registerForm.querySelector('label[for="reg-email"]');
    if (rEmailLbl) rEmailLbl.textContent = I18n.t("authEmail");
    const rPassLbl = registerForm.querySelector('label[for="reg-password"]');
    if (rPassLbl) rPassLbl.textContent = I18n.t("authPasswordMin");
    const rConfLbl = registerForm.querySelector('label[for="reg-confirm"]');
    if (rConfLbl) rConfLbl.textContent = I18n.t("authConfirmPass");
    const ageTitle = registerForm.querySelector(".age-title");
    if (ageTitle) ageTitle.textContent = I18n.t("authBirthDate");
    const dLbl = registerForm.querySelector('label[for="birth-day"]');
    if (dLbl) dLbl.textContent = I18n.t("authDay");
    const mLbl = registerForm.querySelector('label[for="birth-month"]');
    if (mLbl) mLbl.textContent = I18n.t("authMonth");
    const yLbl = registerForm.querySelector('label[for="birth-year"]');
    if (yLbl) yLbl.textContent = I18n.t("authYear");
    const rBtn = registerForm.querySelector(".submit-btn");
    if (rBtn) rBtn.textContent = I18n.t("authRegisterLink");
    const rHint = registerForm.querySelector(".switch-hint");
    if (rHint) {
      rHint.innerHTML = `${I18n.t("authHaveAccount")} <button type="button" class="link-btn" id="go-login">${I18n.t("authLoginLink")}</button>`;
      document.getElementById("go-login").addEventListener("click", () => setMode("login"));
    }
  }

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
        showMessage(err.message || "Не вдалося завантажити фото.", "error");
      }
    });
  }

  // Populate day & year selects
  for (let d = 1; d <= 31; d++) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = String(d);
    birthDay.appendChild(opt);
  }
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= 1950; y--) {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    if (y === 2005) opt.selected = true;
    birthYear.appendChild(opt);
  }

  function showMessage(text, type) {
    msgBox.textContent = text;
    msgBox.className = `auth-message is-${type}`;
    msgBox.hidden = false;
  }

  function clearMessage() {
    msgBox.hidden = true;
  }

  function setMode(mode) {
    clearMessage();
    const isLogin = mode === "login";
    tabLogin.classList.toggle("is-active", isLogin);
    tabRegister.classList.toggle("is-active", !isLogin);
    tabLogin.setAttribute("aria-selected", String(isLogin));
    tabRegister.setAttribute("aria-selected", String(!isLogin));
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
  }

  tabLogin.addEventListener("click", () => setMode("login"));
  tabRegister.addEventListener("click", () => setMode("register"));
  document.getElementById("go-register").addEventListener("click", () => setMode("register"));
  document.getElementById("go-login").addEventListener("click", () => setMode("login"));

  // Toggle password visibility
  document.querySelectorAll(".toggle-pass").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
    });
  });

  document.getElementById("terms-link").addEventListener("click", (e) => {
    e.preventDefault();
    showMessage("Умови використання Film Space: поважайте інших глядачів у коментарях та насолоджуйтесь кіно!", "success");
  });

  // Login submit
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!email || !password) {
      showMessage("Заповніть електронну пошту та пароль.", "error");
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

    showMessage(`Вітаємо, ${res.user.username}! Перенаправлення до каталогу...`, "success");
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
      showMessage("Будь ласка, заповніть усі обов'язкові поля.", "error");
      return;
    }
    if (!email.includes("@")) {
      showMessage("Введіть коректну електронну пошту.", "error");
      return;
    }
    if (password.length < 6) {
      showMessage("Пароль має містити щонайменше 6 символів.", "error");
      return;
    }
    if (password !== confirm) {
      showMessage("Паролі не співпадають.", "error");
      return;
    }
    if (!terms) {
      showMessage("Необхідно погодитись з Умовами використання.", "error");
      return;
    }

    const submitBtn = registerForm.querySelector(".submit-btn");
    const origText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "...";

    const birthDate = `${birthYear.value}-${String(document.getElementById("birth-month").value).padStart(2, "0")}-${String(birthDay.value).padStart(2, "0")}`;
    const res = await Store.registerUser({ username, email, password, birthDate, avatar: selectedAvatarData });
    submitBtn.disabled = false;
    submitBtn.textContent = origText;

    if (!res.ok) {
      showMessage(res.error, "error");
      return;
    }

    if (res.needsEmailConfirm) {
      showMessage(`Акаунт «${res.user.username}» створено! Перевірте вашу пошту для підтвердження, а потім увійдіть.`, "success");
      setMode("login");
      document.getElementById("login-email").value = email;
      return;
    }

    showMessage(`Акаунт «${res.user.username}» створено! Переходимо на Film Space...`, "success");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 650);
  });
})();
