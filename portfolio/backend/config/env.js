// Reads settings from environment variables (.env file locally, real env vars / Secrets Manager on EC2).
require("dotenv").config();

const required = ["AWS_REGION", "COGNITO_USER_POOL_ID", "COGNITO_CLIENT_ID", "DB_HOST", "DB_NAME"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error("Missing required environment variables: " + missing.join(", "));
  console.error("Copy .env.example to .env and fill it in.");
  process.exit(1);
}

module.exports = {
  isProd: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT || 3000),
  region: process.env.AWS_REGION,
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  frontendOrigin: process.env.FRONTEND_ORIGIN || "",
  serveFrontend: process.env.SERVE_FRONTEND === "true",
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    secretArn: process.env.DB_SECRET_ARN || "",
    ssl: process.env.DB_SSL === "true",
    sslCa: process.env.DB_SSL_CA || "",
  },
};
