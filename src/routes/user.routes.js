const express = require("express");
const router = express.Router();

const userController = require("../controllers/user.controller");

router.get("/", userController.getAllUsers);
router.get("/:id", userController.getUserById);

router.post("/", userController.createUser);

router.put("/:id/password", userController.resetPassword);
router.put("/:id/username", userController.renameUser);

router.delete("/:id", userController.deleteUserById);

module.exports = router;
