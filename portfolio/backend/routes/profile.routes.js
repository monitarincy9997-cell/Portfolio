const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const v = require("../middleware/validate");
const c = require("../controllers/profile.controller");

router.get("/", requireAuth, c.getProfile);
router.put("/", requireAuth, v.profile, c.updateProfile);

module.exports = router;
