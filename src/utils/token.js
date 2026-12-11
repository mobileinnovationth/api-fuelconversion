const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// The signing key is generated on first start and kept in .jwt-secret
// (project root, gitignored), so .env doesn't need a JWT_SECRET and
// restarts don't sign everyone out. Delete the file to sign everyone out.
const SECRET_FILE = path.resolve(__dirname, "../../.jwt-secret");

function loadSecret() {
  try {
    const existing = fs.readFileSync(SECRET_FILE, "utf8").trim();
    if (existing.length >= 32) return existing;
  } catch {
    /* not created yet */
  }
  const secret = crypto.randomBytes(48).toString("hex");
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  console.log("🔑 Created new token signing key in .jwt-secret");
  return secret;
}

const secret = loadSecret();

// "Remember me" gets a longer session
const EXPIRES_IN = { normal: "12h", remember: "30d" };

exports.signAccessToken = (user, remember = false) => {
  const expiresIn = remember ? EXPIRES_IN.remember : EXPIRES_IN.normal;
  const token = jwt.sign({ username: user.username }, secret, {
    subject: String(user.id),
    expiresIn,
  });
  return { token, expiresIn };
};

// New token for the same session after the username changes: keeps the
// original expiry (exp = seconds since epoch) so "remember me" is unchanged
exports.reissueAccessToken = (user, exp) =>
  jwt.sign({ username: user.username, exp }, secret, {
    subject: String(user.id),
  });

// Returns { id, username, exp } or throws (expired / invalid signature)
exports.verifyAccessToken = (token) => {
  const payload = jwt.verify(token, secret);
  return { id: Number(payload.sub), username: payload.username, exp: payload.exp };
};
