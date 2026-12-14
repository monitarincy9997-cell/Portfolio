# Monita Rincy — Portfolio with AWS Login

A soft, minimal portfolio that sits behind a **real** login. Visitors register, verify their email, log in, and only then does the portfolio load.

## How everything fits together

```
Browser ──HTTPS──▶ CloudFront ─┬─▶ S3 bucket            (the /frontend pages)
                               └─▶ EC2 (Node/Express)   (anything under /api/*)
                                       ├─▶ Amazon Cognito   passwords, email codes, tokens
                                       └─▶ RDS MySQL (private)  name, email, status, dates
```

| Piece | Job |
|---|---|
| **Cognito** | Creates accounts, stores passwords, sends verification and reset codes, issues tokens. |
| **Express API (EC2)** | Talks to Cognito for you, checks tokens on private routes, reads/writes RDS. |
| **RDS MySQL** | Stores profile info only (id, name, email, status, dates). **No passwords.** |
| **S3 + CloudFront** | Hosts the static pages over HTTPS and forwards `/api/*` to the backend. |

Why one CloudFront address for both? Then the login cookie and the API share an origin, so tokens can live in **httpOnly cookies** that JavaScript can't read. That is safer than keeping tokens in localStorage.

The portfolio text is served by `GET /api/portfolio` (a protected route), so it is not sitting in a public HTML file. Without a valid session, the API returns 401 and `dashboard.html` sends you to the login page.

## Project structure

```
portfolio/
├── frontend/   index.html (welcome) · login.html · register.html · verify.html · forgot.html · dashboard.html
│   ├── css/style.css
│   └── js/  config.js · api.js · ui.js · auth.js · dashboard.js
├── backend/    server.js · routes/ · controllers/ · middleware/ · config/ · content/portfolio.json
│   ├── package.json
│   └── .env.example
├── database/schema.sql
└── README.md
```

## What you must create in AWS (nothing exists yet)

Do these in order. Use one region throughout (the examples use `ap-south-1`, Mumbai).

### Step 1 — Cognito User Pool
1. AWS Console → **Cognito** → **Create user pool**.
2. Application type: **Single-page application (SPA)** is fine, but you do **not** need the hosted UI. Sign-in identifier: **Email**. Required attribute: **name**.
3. Password policy: keep the defaults (8+ chars, upper, lower, number, symbol). This matches the website's rules.
4. Email verification: **Send email with Cognito** (fine to start). MFA: off.
5. Create an **App client**: **no client secret**. Under authentication flows, tick **ALLOW_USER_PASSWORD_AUTH** and **ALLOW_REFRESH_TOKEN_AUTH**.
6. Under *Security / Prevent user existence errors*, leave it **Enabled**.
7. Note the **User Pool ID** (looks like `ap-south-1_AbC123`) and **App client ID**.

### Step 2 — Networking and RDS
1. Use the **default VPC** to begin with (or your own VPC with 2 subnets in different zones).
2. Create two security groups:
   - `sg-backend` for EC2: inbound **TCP 3000 from the CloudFront managed prefix list** (`com.amazonaws.global.cloudfront.origin-facing`), and **SSH 22 from My IP only**.
   - `sg-database` for RDS: inbound **MySQL 3306 from `sg-backend` only**.
3. **RDS → Create database** → MySQL 8.x, Free tier template for practice. Set **Public access = No**, attach `sg-database`. Set a master username/password and note the **endpoint**.

### Step 3 — Backend on EC2
1. Launch an **Amazon Linux 2023** `t3.micro`/`t2.micro` in the same VPC, public subnet, with `sg-backend`.
2. IAM role for the instance (**EC2 → Actions → Security → Modify IAM role**) with permission `cognito-idp:*` limited to your user pool ARN, and `secretsmanager:GetSecretValue` on your DB secret if you use Secrets Manager. No access keys in code.
3. SSH in, then:
   ```bash
   sudo dnf install -y nodejs git mariadb105
   node -v                      # should be 18 or higher
   ```
4. Copy the `backend` folder to the server (scp, or git clone your private repo), then:
   ```bash
   cd backend
   npm install --omit=dev
   cp .env.example .env && nano .env
   ```
   Set `NODE_ENV=production`, `AWS_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `DB_HOST` (RDS endpoint), `DB_NAME`, and either `DB_USER`/`DB_PASSWORD` or `DB_SECRET_ARN`. Set `SERVE_FRONTEND=false`.
5. Create the tables (from the EC2 box, which is allowed through the security group):
   ```bash
   mysql -h YOUR_RDS_ENDPOINT -u admin -p < ../database/schema.sql
   ```
   Then create the app user using the commented lines at the bottom of `schema.sql`.
6. Keep it running with PM2:
   ```bash
   sudo npm install -g pm2
   pm2 start server.js --name portfolio-api
   pm2 save && pm2 startup       # run the command it prints
   curl http://localhost:3000/health
   ```

### Step 4 — Frontend on S3 and CloudFront
1. **S3 → Create bucket** (keep **Block all public access ON**). Upload everything inside `frontend/`.
2. **CloudFront → Create distribution**:
   - Origin 1: the S3 bucket, with **Origin access control (OAC)**. Let CloudFront update the bucket policy. Default root object: `index.html`.
   - Origin 2: your EC2 **public DNS name**, protocol **HTTP only**, port **3000**.
   - Add a behaviour for path pattern `/api/*` → Origin 2, caching **Disabled**, origin request policy **AllViewerExceptHostHeader**, allowed methods **GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE**. Make sure cookies are forwarded.
   - Viewer protocol policy: **Redirect HTTP to HTTPS**.
3. Optional: add your own domain with an ACM certificate (must be requested in `us-east-1`).
4. Leave `frontend/js/config.js` as `API_BASE: ""`.

> Note: this uses plain HTTP between CloudFront and EC2. The EC2 firewall only accepts CloudFront, which keeps it reasonable for a personal site. For stricter setups, put an Application Load Balancer with an ACM certificate in front of EC2 and use HTTPS to the origin.

## Run it on your laptop first

You can test the website and Cognito login locally. Only the database needs a MySQL server: install MySQL locally (or Docker), run `database/schema.sql`, and point `DB_HOST=localhost` in `.env`. RDS is private on purpose, so your laptop can't reach it.

```bash
cd backend
npm install
cp .env.example .env     # fill in Cognito IDs + local DB details, keep SERVE_FRONTEND=true
npm run dev
```
Open **http://localhost:3000**. Your laptop needs AWS credentials for the Cognito calls (`aws configure`) with access to your user pool.

## Test checklist

1. **Register** with a real email, using a strong password. You land on the verify page.
2. **Verify** with the 6-digit code from your inbox (check spam).
3. Try registering the same email again → "An account with this email already exists".
4. **Log in** → the portfolio opens and your name shows in the header.
5. Open `dashboard.html` in a private window → you're sent to login.
6. **Forgot password** → code → new password → log in with it.
7. **Log out** → back on the welcome page, and the dashboard no longer opens.
8. Check the database: `SELECT full_name,email,status,last_login_at FROM users;`

## Common problems

| Symptom | Likely fix |
|---|---|
| `USER_PASSWORD_AUTH flow not enabled` / login always fails | Enable **ALLOW_USER_PASSWORD_AUTH** on the app client. |
| App client "has a secret" errors | Create a new app client **without** a secret. |
| No verification email | Check spam. Cognito's default sender has a daily limit; switch to Amazon SES for more. |
| `ECONNREFUSED`/timeout to the database | `sg-database` must allow 3306 from `sg-backend`; check `DB_HOST`. |
| Login works but you bounce back to login | Cookies not forwarded: check the `/api/*` behaviour, and that you use HTTPS (cookies are `Secure` in production). |
| 502 from CloudFront on `/api` | EC2 not running, or `sg-backend` doesn't allow the CloudFront prefix list on port 3000. |
| `Missing required environment variables` | `.env` is incomplete. Compare with `.env.example`. |

## Security summary

- Passwords live only in Cognito; they never reach MySQL, logs, or browser storage.
- Tokens are httpOnly, SameSite=Strict cookies; the refresh token is only sent to `/api/auth`.
- All inputs are validated on the server; SQL uses prepared statements.
- CSRF guard (custom header + SameSite), rate limiting, Helmet security headers and a strict Content-Security-Policy.
- Errors shown to visitors are generic; details stay in server logs.
- RDS is private; only the backend security group can reach it. Secrets belong in `.env` (never committed) or AWS Secrets Manager.

## Before you publish

- **Contact email:** it is set to `monitarincy9997@gamil.com` exactly as you supplied. That looks like a typo for `gmail.com`. Fix it in `backend/content/portfolio.json` (the `contact.email` field) if so.
- Delete test accounts in Cognito and RDS, and rotate any password you shared while testing.
