const db = require("../config/db");

async function getProfile(req, res, next) {
  try {
    const rows = await db.query(
      "SELECT full_name, email, status, registered_at, last_login_at FROM users WHERE cognito_sub = ?",
      [req.user.sub]
    );
    if (!rows.length) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Profile not found." } });
    const p = rows[0];
    res.json({
      profile: {
        fullName: p.full_name,
        email: p.email,
        status: p.status,
        registeredAt: p.registered_at,
        lastLoginAt: p.last_login_at,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    await db.query("UPDATE users SET full_name = ? WHERE cognito_sub = ?", [req.valid.fullName, req.user.sub]);
    res.json({ ok: true, fullName: req.valid.fullName });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile };
