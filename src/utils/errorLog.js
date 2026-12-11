// Captures errors (with stack, SQL details and request context) into
// logs/error-YYYY-MM-DD.log as JSON lines, for the /logs viewer page.
const fs = require("fs");
const path = require("path");
const util = require("util");
const crypto = require("crypto");
const { AsyncLocalStorage } = require("async_hooks");

const LOG_DIR = path.resolve(__dirname, "../../logs");
const KEEP_DAYS = 30;
const SENSITIVE_KEY = /pass|token|secret|authorization|cookie/i;

const als = new AsyncLocalStorage();
fs.mkdirSync(LOG_DIR, { recursive: true });

// ---------- helpers ----------
const today = (d = new Date()) => {
  // Bangkok date (UTC+7) so files roll over at local midnight
  const local = new Date(d.getTime() + 7 * 3600 * 1000);
  return local.toISOString().slice(0, 10);
};

const fileFor = (date) => path.join(LOG_DIR, `error-${date}.log`);

function redact(value, depth = 0) {
  if (value == null || typeof value !== "object" || depth > 5) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = SENSITIVE_KEY.test(k) ? "***" : redact(v, depth + 1);
  }
  return out;
}

function serializeError(err) {
  if (!(err instanceof Error)) return null;
  const extra = {};
  // mysql2 / system error fields
  for (const key of ["code", "errno", "sqlState", "sqlMessage", "sql", "syscall", "address", "port", "status"]) {
    if (err[key] !== undefined) extra[key] = err[key];
  }
  return {
    name: err.name,
    message: err.message,
    stack: err.stack,
    ...extra,
    cause: err.cause ? serializeError(err.cause) || String(err.cause) : undefined,
  };
}

function write(entry) {
  const line = JSON.stringify(entry) + "\n";
  fs.appendFile(fileFor(today()), line, (e) => {
    if (e) originalError("[errorLog] write failed:", e.message);
  });
}

function cleanupOldFiles() {
  const cutoff = Date.now() - KEEP_DAYS * 86400 * 1000;
  fs.readdir(LOG_DIR, (e, files) => {
    if (e) return;
    for (const f of files) {
      if (!/^error-\d{4}-\d{2}-\d{2}\.log$/.test(f)) continue;
      const full = path.join(LOG_DIR, f);
      fs.stat(full, (se, st) => {
        if (!se && st.mtimeMs < cutoff) fs.unlink(full, () => {});
      });
    }
  });
}

// ---------- capture ----------
function record({ source, args = [], error }) {
  const errors = [error, ...args].map(serializeError).filter(Boolean);
  const message = args.length
    ? util.format(...args.map((a) => (a instanceof Error ? a.message : a)))
    : error?.message || "";

  const store = als.getStore();
  const item = { time: new Date().toISOString(), source, message, errors };

  if (store) {
    store.errors.push(item); // flushed with request context on response finish
  } else {
    write({ id: crypto.randomUUID(), ...item });
  }
}

const originalError = console.error.bind(console);
let installed = false;

function install() {
  if (installed) return;
  installed = true;

  console.error = (...args) => {
    originalError(...args);
    try {
      record({ source: "console.error", args });
    } catch {
      /* never let logging break the app */
    }
  };

  process.on("unhandledRejection", (reason) => {
    originalError("Unhandled rejection:", reason);
    record({ source: "unhandledRejection", error: reason instanceof Error ? reason : new Error(String(reason)) });
  });

  process.on("uncaughtException", (err) => {
    originalError("Uncaught exception:", err);
    // write synchronously: the process is about to die
    const entry = { id: crypto.randomUUID(), time: new Date().toISOString(), source: "uncaughtException", message: err.message, errors: [serializeError(err)] };
    try {
      fs.appendFileSync(fileFor(today()), JSON.stringify(entry) + "\n");
    } catch {}
    process.exit(1);
  });

  cleanupOldFiles();
  setInterval(cleanupOldFiles, 24 * 3600 * 1000).unref();
}

// Express middleware: gives each request a context and writes one entry per
// failed request (status >= 500, or any console.error during the request).
function requestContext(req, res, next) {
  const store = { errors: [], start: Date.now() };
  let responseBody;

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.on("finish", () => {
    if (res.statusCode < 500 && store.errors.length === 0) return;
    write({
      id: crypto.randomUUID(),
      time: new Date().toISOString(),
      source: "request",
      message: store.errors[0]?.message || `HTTP ${res.statusCode}`,
      status: res.statusCode,
      durationMs: Date.now() - store.start,
      request: {
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userAgent: req.get("user-agent"),
        user: req.user ? { id: req.user.id, username: req.user.username } : undefined,
        params: req.params,
        query: redact(req.query),
        body: redact(req.body),
        files: req.files
          ? Object.values(req.files).flat().map((f) => ({ field: f.fieldname, name: f.originalname, size: f.size }))
          : undefined,
      },
      response: redact(responseBody),
      errors: store.errors.flatMap((e) => e.errors),
      logs: store.errors.map((e) => ({ time: e.time, source: e.source, message: e.message })),
    });
  });

  als.run(store, next);
}

// Error middleware hook: make sure errors passed to next(err) are recorded.
function captureError(err) {
  record({ source: "express", error: err instanceof Error ? err : new Error(String(err)) });
}

// ---------- read ----------
function listDates() {
  return fs
    .readdirSync(LOG_DIR)
    .map((f) => f.match(/^error-(\d{4}-\d{2}-\d{2})\.log$/)?.[1])
    .filter(Boolean)
    .sort()
    .reverse();
}

function readLogs({ date = today(), q = "", limit = 200 } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const file = fileFor(date);
  if (!fs.existsSync(file)) return [];
  const needle = q.toLowerCase();
  const out = [];
  const lines = fs.readFileSync(file, "utf8").split("\n");
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    if (!lines[i]) continue;
    if (needle && !lines[i].toLowerCase().includes(needle)) continue;
    try {
      out.push(JSON.parse(lines[i]));
    } catch {}
  }
  return out;
}

module.exports = { install, requestContext, captureError, readLogs, listDates, today };
