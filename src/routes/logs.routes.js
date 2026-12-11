// Error log viewer: GET /logs (page) and GET /logs/data (JSON).
// Opened directly in a browser, so it uses Basic Auth (the browser's login
// prompt) with the SUPER_ADMIN username/password from the users table.
const express = require("express");
const path = require("path");
const { readLogs, listDates, today } = require("../utils/errorLog");
const authService = require("../services/auth.service");
const userService = require("../services/user.service");

const router = express.Router();

const askForLogin = (res) => {
  res.set("WWW-Authenticate", 'Basic realm="Error logs", charset="UTF-8"');
  res.status(401).send("Sign in with the SUPER_ADMIN account");
};

router.use(async (req, res, next) => {
  const [scheme, encoded] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Basic" || !encoded) return askForLogin(res);

  const decoded = Buffer.from(encoded, "base64").toString("utf8");
  const i = decoded.indexOf(":");
  if (i <= 0) return askForLogin(res);
  const username = decoded.slice(0, i);
  const password = decoded.slice(i + 1);

  try {
    const { isMatch, user } = await authService.verifyPassword(username, password);
    if (!isMatch || !userService.isSuperAdmin(user)) return askForLogin(res);
    next();
  } catch (error) {
    // DB down: logs can still be read on the server in logs/error-*.log
    res
      .status(503)
      .send(`Cannot check login (database error: ${error.message}). Read logs/error-*.log on the server instead.`);
  }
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
