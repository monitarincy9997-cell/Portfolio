// Logic for index / login / register / verify / forgot pages. Chosen by <body data-page="...">.
(function () {
  const page = document.body.dataset.page;
  const $ = (id) => document.getElementById(id);
  const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  const NAME_OK = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,79}$/u;
  const params = new URLSearchParams(location.search);
  const message = (r) => (r.data && r.data.error && r.data.error.message) || "Something went wrong. Please try again.";
  const errCode = (r) => r.data && r.data.error && r.data.error.code;

  // Only the email is carried between pages (never the password).
  const rememberEmail = (e) => { try { sessionStorage.setItem("pf_email", e); } catch { /* ignore */ } };
  const recallEmail = () => { try { return sessionStorage.getItem("pf_email") || ""; } catch { return ""; } };

  // ---------- welcome ----------
  async function initWelcome() {
    const r = await window.api("/api/profile");
    if (r.ok) { // already logged in
      $("guestActions").hidden = true;
      $("memberActions").hidden = false;
    }
  }

  // ---------- login ----------
  function initLogin() {
    const form = $("loginForm"), alertBox = $("alert");
    if (params.get("verified")) ui.showAlert(alertBox, "success", "Email verified. You can log in now.");
    if (params.get("reset")) ui.showAlert(alertBox, "success", "Password updated. Please log in with your new password.");
    if (params.get("expired")) ui.showAlert(alertBox, "info", "Your session ended. Please log in again.");
    $("email").value = recallEmail();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.hideAlert(alertBox);
      const email = $("email").value.trim().toLowerCase(), password = $("password").value;
      if (!emailOk(email) || !password) return ui.showAlert(alertBox, "error", "Please enter your email and password.");
      const btn = $("submit");
      ui.setLoading(btn, true, "Logging in…");
      const r = await window.api("/api/auth/login", "POST", { email, password });
      if (r.ok) { location.href = "dashboard.html"; return; }
      ui.setLoading(btn, false);
      if (errCode(r) === "NOT_CONFIRMED") { rememberEmail(email); location.href = "verify.html?needs=1"; return; }
      ui.showAlert(alertBox, "error", message(r));
    });
  }

  // ---------- register ----------
  function initRegister() {
    const form = $("registerForm"), alertBox = $("alert");
    ui.bindRules($("password"), $("rules"));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.hideAlert(alertBox);
      const fullName = $("fullName").value.trim(), email = $("email").value.trim().toLowerCase(), password = $("password").value;
      if (!NAME_OK.test(fullName)) return ui.showAlert(alertBox, "error", "Please enter your full name (2 to 80 letters).");
      if (!emailOk(email)) return ui.showAlert(alertBox, "error", "Please enter a valid email address.");
      const pw = ui.passwordProblem(password);
      if (pw) return ui.showAlert(alertBox, "error", pw);
      if (password !== $("confirm").value) return ui.showAlert(alertBox, "error", "The two passwords don't match.");
      const btn = $("submit");
      ui.setLoading(btn, true, "Creating account…");
      const r = await window.api("/api/auth/register", "POST", { fullName, email, password });
      if (r.ok) { rememberEmail(email); location.href = "verify.html"; return; }
      ui.setLoading(btn, false);
      ui.showAlert(alertBox, "error", message(r));
    });
  }

  // ---------- verify email ----------
  function initVerify() {
    const form = $("verifyForm"), alertBox = $("alert"), email = recallEmail();
    if (!email) { location.href = "login.html"; return; }
    $("emailShown").textContent = email;
    if (params.get("needs")) ui.showAlert(alertBox, "info", "Your email isn't verified yet. Enter the code we sent, or request a new one.");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.hideAlert(alertBox);
      const code = $("code").value.trim();
      if (!/^\d{6}$/.test(code)) return ui.showAlert(alertBox, "error", "The code is 6 digits.");
      const btn = $("submit");
      ui.setLoading(btn, true, "Verifying…");
      const r = await window.api("/api/auth/verify", "POST", { email, code });
      if (r.ok) { location.href = "login.html?verified=1"; return; }
      ui.setLoading(btn, false);
      ui.showAlert(alertBox, "error", message(r));
    });

    let cooldown = false;
    $("resend").addEventListener("click", async () => {
      if (cooldown) return;
      cooldown = true;
      const r = await window.api("/api/auth/resend", "POST", { email });
      ui.showAlert(alertBox, r.ok ? "success" : "error", r.ok ? "A new code is on its way. Check your inbox (and spam)." : message(r));
      setTimeout(() => { cooldown = false; }, 30000);
    });
  }

  // ---------- forgot / reset ----------
  function initForgot() {
    const step1 = $("step1"), step2 = $("step2"), alertBox = $("alert");
    ui.bindRules($("newPassword"), $("rules"));
    let email = "";

    step1.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.hideAlert(alertBox);
      email = $("email").value.trim().toLowerCase();
      if (!emailOk(email)) return ui.showAlert(alertBox, "error", "Please enter a valid email address.");
      const btn = $("send");
      ui.setLoading(btn, true, "Sending…");
      const r = await window.api("/api/auth/forgot", "POST", { email });
      ui.setLoading(btn, false);
      if (!r.ok) return ui.showAlert(alertBox, "error", message(r));
      step1.hidden = true; step2.hidden = false;
      ui.showAlert(alertBox, "info", "If an account exists for " + email + ", a 6-digit code has been sent.");
    });

    step2.addEventListener("submit", async (e) => {
      e.preventDefault();
      ui.hideAlert(alertBox);
      const code = $("code").value.trim(), newPassword = $("newPassword").value;
      if (!/^\d{6}$/.test(code)) return ui.showAlert(alertBox, "error", "The code is 6 digits.");
      const pw = ui.passwordProblem(newPassword);
      if (pw) return ui.showAlert(alertBox, "error", pw);
      if (newPassword !== $("confirm").value) return ui.showAlert(alertBox, "error", "The two passwords don't match.");
      const btn = $("reset");
      ui.setLoading(btn, true, "Updating…");
      const r = await window.api("/api/auth/reset", "POST", { email, code, newPassword });
      if (r.ok) { location.href = "login.html?reset=1"; return; }
      ui.setLoading(btn, false);
      ui.showAlert(alertBox, "error", message(r));
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    ({ index: initWelcome, login: initLogin, register: initRegister, verify: initVerify, forgot: initForgot })[page]?.();
  });
})();
