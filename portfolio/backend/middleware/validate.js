// Server-side input validation (never trust the browser).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,79}$/u;
const CODE = /^\d{6}$/;

const passwordProblem = (p) => {
  if (typeof p !== "string" || p.length < 8 || p.length > 64) return "Password must be 8 to 64 characters.";
  if (!/[a-z]/.test(p)) return "Password needs a lowercase letter.";
  if (!/[A-Z]/.test(p)) return "Password needs an uppercase letter.";
  if (!/\d/.test(p)) return "Password needs a number.";
  if (!/[^\w\s]/.test(p)) return "Password needs a symbol (e.g. ! @ # $).";
  return null;
};

const clean = (v) => (typeof v === "string" ? v.trim() : "");
const emailOk = (e) => typeof e === "string" && e.length <= 254 && EMAIL.test(e);

function fail(res, message) {
  return res.status(400).json({ error: { code: "VALIDATION", message } });
}

const validators = {
  register(req, res, next) {
    const fullName = clean(req.body.fullName);
    const email = clean(req.body.email).toLowerCase();
    if (!NAME.test(fullName)) return fail(res, "Please enter your full name (2 to 80 letters).");
    if (!emailOk(email)) return fail(res, "Please enter a valid email address.");
    const pw = passwordProblem(req.body.password);
    if (pw) return fail(res, pw);
    req.valid = { fullName, email, password: req.body.password };
    next();
  },
  login(req, res, next) {
    const email = clean(req.body.email).toLowerCase();
    if (!emailOk(email) || typeof req.body.password !== "string" || !req.body.password || req.body.password.length > 64)
      return fail(res, "Please enter your email and password.");
    req.valid = { email, password: req.body.password };
    next();
  },
  emailOnly(req, res, next) {
    const email = clean(req.body.email).toLowerCase();
    if (!emailOk(email)) return fail(res, "Please enter a valid email address.");
    req.valid = { email };
    next();
  },
  verify(req, res, next) {
    const email = clean(req.body.email).toLowerCase();
    const code = clean(req.body.code);
    if (!emailOk(email)) return fail(res, "Please enter a valid email address.");
    if (!CODE.test(code)) return fail(res, "The code is 6 digits.");
    req.valid = { email, code };
    next();
  },
  reset(req, res, next) {
    const email = clean(req.body.email).toLowerCase();
    const code = clean(req.body.code);
    if (!emailOk(email)) return fail(res, "Please enter a valid email address.");
    if (!CODE.test(code)) return fail(res, "The code is 6 digits.");
    const pw = passwordProblem(req.body.newPassword);
    if (pw) return fail(res, pw);
    req.valid = { email, code, newPassword: req.body.newPassword };
    next();
  },
  profile(req, res, next) {
    const fullName = clean(req.body.fullName);
    if (!NAME.test(fullName)) return fail(res, "Please enter your full name (2 to 80 letters).");
    req.valid = { fullName };
    next();
  },
};

module.exports = validators;
