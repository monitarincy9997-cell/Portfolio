const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const c = require("../controllers/portfolio.controller");

router.get("/", requireAuth, c.getPortfolio);

module.exports = router;
