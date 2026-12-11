const { verifyAccessToken } = require("../utils/token");
const userService = require("../services/user.service");

const unauthorized = (res, message, code) =>
  res.status(401).json({ success: false, message, code });

// Requires "Authorization: Bearer <token>" from POST /auth/login.
// Sets req.user = { id, username }.
exports.requireAuth = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return unauthorized(res, "Please sign in", "AUTH_REQUIRED");
  }

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (error) {
    return error.name === "TokenExpiredError"
      ? unauthorized(res, "Session expired, please sign in again", "TOKEN_EXPIRED")
      : unauthorized(res, "Invalid token", "TOKEN_INVALID");
  }

  try {
    // The account may have been deleted since the token was issued
    const user = await userService.getUserById(claims.id);
    if (!user || user.username !== claims.username) {
      return unauthorized(res, "Account no longer exists", "USER_NOT_FOUND");
    }
    req.user = { id: user.id, username: user.username, company_code: user.company_code };
    req.tokenExp = claims.exp; // used when a token has to be re-issued
    next();
  } catch (error) {
    next(error);
  }
};

// Use after requireAuth
exports.requireSuperAdmin = (req, res, next) => {
  if (!userService.isSuperAdmin(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only the SUPER_ADMIN account can do this",
      code: "SUPERADMIN_ONLY",
    });
  }
  next();
};
