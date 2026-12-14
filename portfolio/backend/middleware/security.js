// Extra protection against cross-site request forgery (CSRF) for cookie-based sessions.
// Cookies are SameSite=Strict, and every state-changing request must carry a custom header,
// which a malicious website cannot add without our server's permission (CORS).
function csrfGuard(req, res, next) {
  const safe = ["GET", "HEAD", "OPTIONS"].includes(req.method);
  if (!safe && req.get("X-Requested-With") !== "portfolio") {
    return res.status(403).json({ error: { code: "FORBIDDEN", message: "Request blocked." } });
  }
  next();
}

module.exports = { csrfGuard };
