// Small wrapper around fetch(). Sessions live in httpOnly cookies, so JavaScript never touches tokens.
(function () {
  const base = (window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.API_BASE) || "";

  async function raw(path, method, body) {
    const res = await fetch(base + path, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-Requested-With": "portfolio" },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch { /* empty body */ }
    return { ok: res.ok, status: res.status, data };
  }

  async function api(path, method = "GET", body) {
    let r;
    try {
      r = await raw(path, method, body);
      // Access token expired? Quietly try to renew once, then retry.
      if (r.status === 401 && !path.startsWith("/api/auth/")) {
        const renewed = await raw("/api/auth/refresh", "POST");
        if (renewed.ok) r = await raw(path, method, body);
      }
    } catch {
      return { ok: false, status: 0, data: { error: { code: "NETWORK", message: "Can't reach the server. Check your connection and try again." } } };
    }
    return r;
  }

  window.api = api;
})();
