// Where is the backend API?
//  - ""  (empty)  = same website address. Use this for local testing (backend serves the site)
//                   and in production when CloudFront forwards /api/* to your backend (recommended).
//  - "https://api.example.com" = a different domain (then also set FRONTEND_ORIGIN in backend/.env).
window.PORTFOLIO_CONFIG = {
  API_BASE: "",
};
