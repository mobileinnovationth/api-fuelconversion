// Error log viewer: GET /logs (page) and GET /logs/data (JSON).
// Open to anyone who can reach the API — no password, and it works even when
// the database is down. Passwords/tokens are redacted before logging.
const express = require("express");
const path = require("path");
const { readLogs, listDates, today } = require("../utils/errorLog");

const router = express.Router();

router.get("/data", (req, res) => {
  const date = String(req.query.date || today());
  const q = String(req.query.q || "");
  const limit = Math.min(Number(req.query.limit) || 200, 1000);
  res.set("Cache-Control", "no-store");
  res.json({ date, dates: listDates(), entries: readLogs({ date, q, limit }) });
});

router.get("/", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(__dirname, "../views/logs.html"));
});

module.exports = router;
