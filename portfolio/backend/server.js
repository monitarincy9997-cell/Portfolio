const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const env = require("./config/env");
const { csrfGuard } = require("./middleware/security");
const { notFound, errorHandler } = require("./middleware/errors");

const app = express();
app.set("trust proxy", 1); // we sit behind CloudFront / a load balancer in production

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        fontSrc: ["https://fonts.gstatic.com"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: env.isProd ? [] : null, // only force https in production
      },
    },
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// CORS is only needed if the website and API are on different origins. Exact origin only.
if (env.frontendOrigin) {
  app.use("/api", cors({ origin: env.frontendOrigin, credentials: true, methods: ["GET", "POST", "PUT"], allowedHeaders: ["Content-Type", "X-Requested-With"] }));
}

app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
app.use("/api", csrfGuard);

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/profile", require("./routes/profile.routes"));
app.use("/api/portfolio", require("./routes/portfolio.routes"));

// Local testing convenience: serve the website from this same server.
if (env.serveFrontend) {
  app.use(express.static(path.join(__dirname, "..", "frontend")));
}

app.use(notFound);
app.use(errorHandler);

app.listen(env.port, () => console.log(`API listening on port ${env.port}`));
