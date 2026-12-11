const authService = require("../services/auth.service");
const userService = require("../services/user.service");
const { signAccessToken, reissueAccessToken } = require("../utils/token");

exports.verifyPassword = async (req, res) => {
  try {
    const { username, password, remember } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "username and password are required",
      });
    }
    const { isMatch, user } = await authService.verifyPassword(
      username,
      password,
    );
    if (!isMatch || !user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    const { token, expiresIn } = signAccessToken(user, remember === true);

    res.status(200).json({
      success: true,
      data: { isMatch, user, access_token: token, expires_in: expiresIn },
    });
  } catch (error) {
    console.error("Error verifying password:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// Signed-in user renames themselves: { username, currentPassword }.
// The old token holds the old username, so a new one is returned
// (same expiry) and the user stays signed in.
exports.changeUsername = async (req, res) => {
  try {
    const username = String(req.body?.username || "").trim();
    const { currentPassword } = req.body || {};

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return res.status(400).json({
        success: false,
        message:
          "Username must be 3-30 characters: letters, numbers and underscores only",
      });
    }
    if (!currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password is required",
      });
    }
    // SUPER_ADMIN rights come from the username
    if (userService.isSuperAdmin(req.user)) {
      return res.status(400).json({
        success: false,
        code: "SUPERADMIN_RENAME_DENIED",
        message: "The SUPER_ADMIN account cannot be renamed",
      });
    }
    if (userService.isSuperAdmin({ username })) {
      return res.status(400).json({
        success: false,
        code: "SUPERADMIN_NAME_RESERVED",
        message: "This username is reserved",
      });
    }

    // 400, not 401: the session is fine, only the typed password is wrong
    const { isMatch, user } = await authService.verifyPassword(
      req.user.username,
      currentPassword,
    );
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        code: "CURRENT_PASSWORD_INVALID",
        message: "Current password is incorrect",
      });
    }

    await userService.changeUsername(req.user.id, username);

    const updatedUser = { ...user, username };
    res.status(200).json({
      success: true,
      message: "Username changed successfully",
      data: {
        user: updatedUser,
        access_token: reissueAccessToken(updatedUser, req.tokenExp),
      },
    });
  } catch (error) {
    if (error.code === "USERNAME_SAME") {
      return res.status(400).json({
        success: false,
        code: "USERNAME_SAME",
        message: "New username must be different from current username",
      });
    }
    if (error.code === "USERNAME_EXISTS" || error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        code: "USERNAME_EXISTS",
        message: "Username already exists",
      });
    }
    console.error("Error changing username:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
