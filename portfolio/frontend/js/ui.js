// Shared UI helpers: password show/hide, alerts, button loading state, scroll reveal.
(function () {
  function showAlert(box, type, message) {
    box.className = "alert " + type;
    box.textContent = message;
    box.hidden = false;
  }
  function hideAlert(box) { box.hidden = true; box.textContent = ""; }

  function setLoading(button, loading, text) {
    if (loading) { button.dataset.label = button.textContent; button.textContent = text || "Please wait…"; button.disabled = true; }
    else { button.textContent = button.dataset.label || button.textContent; button.disabled = false; }
  }

  function initPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePassword);
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.textContent = show ? "Hide" : "Show";
        btn.setAttribute("aria-pressed", String(show));
      });
    });
  }

  function initReveal() {
    const items = document.querySelectorAll(".reveal:not(.visible)");
    if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("visible")); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  }

  // Password rules checklist (matches the backend + Cognito policy)
  const RULES = {
    len: (p) => p.length >= 8 && p.length <= 64,
    lower: (p) => /[a-z]/.test(p),
    upper: (p) => /[A-Z]/.test(p),
    num: (p) => /\d/.test(p),
    sym: (p) => /[^\w\s]/.test(p),
  };
  function passwordProblem(p) {
    if (!RULES.len(p)) return "Password must be 8 to 64 characters.";
    if (!RULES.lower(p)) return "Password needs a lowercase letter.";
    if (!RULES.upper(p)) return "Password needs an uppercase letter.";
    if (!RULES.num(p)) return "Password needs a number.";
    if (!RULES.sym(p)) return "Password needs a symbol (e.g. ! @ # $).";
    return null;
  }
  function bindRules(input, list) {
    if (!input || !list) return;
    input.addEventListener("input", () => {
      list.querySelectorAll("li").forEach((li) => li.classList.toggle("ok", RULES[li.dataset.rule](input.value)));
    });
  }

  window.ui = { showAlert, hideAlert, setLoading, initPasswordToggles, initReveal, passwordProblem, bindRules };
  document.addEventListener("DOMContentLoaded", initPasswordToggles);
})();
