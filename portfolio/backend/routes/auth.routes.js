const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const v = require("../middleware/validate");
const c = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/auth");

// Stricter limit on auth endpoints to slow down password guessing.
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false }));

router.post("/register", v.register, c.register);
router.post("/verify", v.verify, c.verifyEmail);
router.post("/resend", v.emailOnly, c.resendCode);
router.post("/login", v.login, c.login);
router.post("/refresh", c.refresh);
router.post("/logout", c.logout);
router.post("/forgot", v.emailOnly, c.forgotPassword);
router.post("/reset", v.reset, c.resetPassword);

module.exports = router;
