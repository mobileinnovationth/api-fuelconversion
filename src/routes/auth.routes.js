const express = require("express");
const router = express.Router();

const authController = require("../controllers/auth.controller");
const userController = require("../controllers/user.controller");
const { requireAuth } = require("../middlewares/auth.middleware");

router.post("/login", authController.verifyPassword);

// Signed-in user changes their own password: { currentPassword, newPassword }
router.post("/change-password", requireAuth, userController.updatePassword);

module.exports = router;
