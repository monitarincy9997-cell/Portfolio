// Protects private routes: the access token (httpOnly cookie) must be a valid Cognito token.
const { accessVerifier } = require("../config/cognito");

async function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies.access_token;
  if (!token) {
    return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Please log in." } });
  }
  try {
    const claims = await accessVerifier.verify(token);
    req.user = { sub: claims.sub };
    next();
  } catch {
    return res.status(401).json({ error: { code: "SESSION_EXPIRED", message: "Your session has expired." } });
  }
}

module.exports = { requireAuth };
