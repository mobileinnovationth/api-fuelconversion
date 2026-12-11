// Health check: GET /api/v1 and GET /api/v1/health (public).
// 200 when the API and the database work, 503 when the database is unreachable,
// so uptime monitors and load balancers can tell the difference.
const express = require("express");
const { execSync } = require("child_process");
const db = require("../config/mysqlConfig");
const { version } = require("../../package.json");

const router = express.Router();

const STARTED_AT = new Date();
const DB_TIMEOUT_MS = 3000;

// Git commit of the running code (empty when not a git checkout)
const COMMIT = (() => {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: __dirname,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
})();

async function checkDatabase() {
  const start = Date.now();
  let timer;
  try {
    await Promise.race([
      db.query("SELECT 1"),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "TIMEOUT" })), DB_TIMEOUT_MS);
      }),
    ]);
    return { status: "up", latencyMs: Date.now() - start };
  } catch (error) {
    // Only the error code: no host names or credentials in a public response
    return { status: "down", latencyMs: Date.now() - start, error: error.code || "UNKNOWN" };
  } finally {
    clearTimeout(timer);
  }
}

async function health(req, res) {
  const database = await checkDatabase();
  const ok = database.status === "up";

  res.set("Cache-Control", "no-store");
  res.status(ok ? 200 : 503).json({
    success: ok,
    message: "Fuel Conversion API v1",
    status: ok ? "OK" : "DEGRADED",
    version: version || "1.0.0",
    commit: COMMIT || undefined,
    startedAt: STARTED_AT.toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database,
    timestamp: new Date().toISOString(),
  });
}

router.get("/", health);
router.get("/health", health);

module.exports = router;
