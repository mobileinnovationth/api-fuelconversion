// Error log viewer: GET /logs (page) and GET /logs/data (JSON).
// Protected with its own Basic Auth (LOGS_USER / LOGS_PASSWORD in .env) so it
// still works when the database is down.
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const { readLogs, listDates, today } = require("../utils/errorLog");

const router = express.Router();

const safeEqual = (a, b) => {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};

router.use((req, res, next) => {
  const { LOGS_USER = "admin", LOGS_PASSWORD } = process.env;
  if (!LOGS_PASSWORD) {
    return res
      .status(503)
      .send("Log viewer disabled: set LOGS_PASSWORD in .env and restart.");
  }
  const [scheme, encoded] = (req.headers.authorization || "").split(" ");
  if (scheme === "Basic" && encoded) {
    const decoded = Buffer.from(encoded, "base64").toString("utf8");
    const i = decoded.indexOf(":");
    const user = decoded.slice(0, i);
    const pass = decoded.slice(i + 1);
    if (i > 0 && safeEqual(user, LOGS_USER) && safeEqual(pass, LOGS_PASSWORD)) {
      return next();
    }
  }
  res.set("WWW-Authenticate", 'Basic realm="Error logs", charset="UTF-8"');
  res.status(401).send("Authentication required");
});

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
