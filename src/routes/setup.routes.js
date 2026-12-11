const express = require("express");
const router = express.Router();

const setupController = require("../controllers/setup.controller");

// Public, but only works while there are no users (first run)
router.get("/status", setupController.status);
router.post("/", setupController.setup);

module.exports = router;
