// Authentication logic. Cognito handles passwords, verification codes and tokens.
// RDS only stores profile data (never passwords).
const {
  SignUpCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
  InitiateAuthCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  GlobalSignOutCommand,
} = require("@aws-sdk/client-cognito-identity-provider");
const { cognito, idVerifier } = require("../config/cognito");
const db = require("../config/db");
const env = require("../config/env");

// ---------- cookies ----------
const base = () => ({ httpOnly: true, secure: env.isProd, sameSite: "strict" });

function setSessionCookies(res, tokens) {
  const accessAge = (tokens.ExpiresIn || 3600) * 1000;
  res.cookie("access_token", tokens.AccessToken, { ...base(), path: "/", maxAge: accessAge });
  res.cookie("id_token", tokens.IdToken, { ...base(), path: "/", maxAge: accessAge });
  if (tokens.RefreshToken) {
    // The refresh token is only ever sent to /api/auth/*
    res.cookie("refresh_token", tokens.RefreshToken, { ...base(), path: "/api/auth", maxAge: 30 * 24 * 3600 * 1000 });
  }
}

function clearSessionCookies(res) {
  res.clearCookie("access_token", { ...base(), path: "/" });
  res.clearCookie("id_token", { ...base(), path: "/" });
  res.clearCookie("refresh_token", { ...base(), path: "/api/auth" });
}

// ---------- friendly errors ----------
function sendCognitoError(res, err) {
  const map = {
    UsernameExistsException: [409, "ACCOUNT_EXISTS", "An account with this email already exists. Try logging in instead."],
    InvalidPasswordException: [400, "WEAK_PASSWORD", "That password doesn't meet the requirements."],
    CodeMismatchException: [400, "BAD_CODE", "That code isn't correct. Please check and try again."],
    ExpiredCodeException: [400, "EXPIRED_CODE", "That code has expired. Please request a new one."],
    NotAuthorizedException: [401, "BAD_CREDENTIALS", "Incorrect email or password."],
    UserNotFoundException: [401, "BAD_CREDENTIALS", "Incorrect email or password."],
    UserNotConfirmedException: [403, "NOT_CONFIRMED", "Please verify your email first."],
    LimitExceededException: [429, "TOO_MANY", "Too many attempts. Please wait a few minutes and try again."],
    TooManyRequestsException: [429, "TOO_MANY", "Too many attempts. Please wait a few minutes and try again."],
    TooManyFailedAttemptsException: [429, "TOO_MANY", "Too many failed attempts. Please wait and try again."],
    InvalidParameterException: [400, "INVALID", "Something in your request wasn't valid."],
  };
  const hit = map[err.name];
  if (!hit) {
    console.error("Cognito error:", err.name, err.message);
    return res.status(500).json({ error: { code: "SERVER_ERROR", message: "Something went wrong. Please try again." } });
  }
  return res.status(hit[0]).json({ error: { code: hit[1], message: hit[2] } });
}

// ---------- controllers ----------
async function register(req, res) {
  const { fullName, email, password } = req.valid;
  try {
    const out = await cognito.send(
      new SignUpCommand({
        ClientId: env.clientId,
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: "email", Value: email },
          { Name: "name", Value: fullName },
        ],
      })
    );
    // Save a "pending" profile row linked to the Cognito user id (sub). No password here.
    try {
      await db.query(
        `INSERT INTO users (cognito_sub, email, full_name, status)
         VALUES (?, ?, ?, 'pending') AS new
         ON DUPLICATE KEY UPDATE full_name = new.full_name`,
        [out.UserSub, email, fullName]
      );
    } catch (dbErr) {
      console.error("Profile insert failed (will be repaired at first login):", dbErr.message);
    }
    res.status(201).json({ ok: true, needsVerification: true });
  } catch (err) {
    sendCognitoError(res, err);
  }
}

async function verifyEmail(req, res) {
  const { email, code } = req.valid;
  try {
    await cognito.send(new ConfirmSignUpCommand({ ClientId: env.clientId, Username: email, ConfirmationCode: code }));
    await db.query("UPDATE users SET status = 'active' WHERE email = ? AND status = 'pending'", [email]).catch((e) =>
      console.error("Status update failed:", e.message)
    );
    res.json({ ok: true });
  } catch (err) {
    sendCognitoError(res, err);
  }
}

async function resendCode(req, res) {
  try {
    await cognito.send(new ResendConfirmationCodeCommand({ ClientId: env.clientId, Username: req.valid.email }));
  } catch (err) {
    if (["LimitExceededException", "TooManyRequestsException"].includes(err.name)) return sendCognitoError(res, err);
    console.error("Resend error:", err.name); // don't reveal whether the email exists
  }
  res.json({ ok: true });
}

async function login(req, res) {
  const { email, password } = req.valid;
  try {
    const out = await cognito.send(
      new InitiateAuthCommand({
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: env.clientId,
        AuthParameters: { USERNAME: email, PASSWORD: password },
      })
    );
    const tokens = out.AuthenticationResult;
    if (!tokens) {
      return res.status(400).json({ error: { code: "UNSUPPORTED_CHALLENGE", message: "This sign-in needs an extra step that isn't supported." } });
    }
    const claims = await idVerifier.verify(tokens.IdToken);

    // Create the profile if missing, and record the last login time.
    await db.query(
      `INSERT INTO users (cognito_sub, email, full_name, status, last_login_at)
       VALUES (?, ?, ?, 'active', NOW()) AS new
       ON DUPLICATE KEY UPDATE
         email = new.email,
         status = IF(users.status = 'disabled', 'disabled', 'active'),
         last_login_at = NOW()`,
      [claims.sub, claims.email, claims.name || claims.email]
    );
    const rows = await db.query("SELECT status FROM users WHERE cognito_sub = ?", [claims.sub]);
    if (rows[0] && rows[0].status === "disabled") {
      return res.status(403).json({ error: { code: "DISABLED", message: "This account has been disabled." } });
    }

    setSessionCookies(res, tokens);
    res.json({ ok: true });
  } catch (err) {
    sendCognitoError(res, err);
  }
}

async function refresh(req, res) {
  const token = req.cookies && req.cookies.refresh_token;
  if (!token) return res.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Please log in." } });
  try {
    const out = await cognito.send(
      new InitiateAuthCommand({
        AuthFlow: "REFRESH_TOKEN_AUTH",
        ClientId: env.clientId,
        AuthParameters: { REFRESH_TOKEN: token },
      })
    );
    setSessionCookies(res, out.AuthenticationResult);
    res.json({ ok: true });
  } catch {
    clearSessionCookies(res);
    res.status(401).json({ error: { code: "SESSION_EXPIRED", message: "Please log in again." } });
  }
}

async function logout(req, res) {
  const token = req.cookies && req.cookies.access_token;
  if (token) {
    try {
      await cognito.send(new GlobalSignOutCommand({ AccessToken: token })); // revokes the refresh token too
    } catch (err) {
      console.error("GlobalSignOut:", err.name);
    }
  }
  clearSessionCookies(res);
  res.json({ ok: true });
}

async function forgotPassword(req, res) {
  try {
    await cognito.send(new ForgotPasswordCommand({ ClientId: env.clientId, Username: req.valid.email }));
  } catch (err) {
    if (["LimitExceededException", "TooManyRequestsException"].includes(err.name)) return sendCognitoError(res, err);
    console.error("Forgot password:", err.name); // same reply either way: don't reveal if the email exists
  }
  res.json({ ok: true });
}

async function resetPassword(req, res) {
  const { email, code, newPassword } = req.valid;
  try {
    await cognito.send(
      new ConfirmForgotPasswordCommand({ ClientId: env.clientId, Username: email, ConfirmationCode: code, Password: newPassword })
    );
    res.json({ ok: true });
  } catch (err) {
    sendCognitoError(res, err);
  }
}

module.exports = { register, verifyEmail, resendCode, login, refresh, logout, forgotPassword, resetPassword };
