const authService = require("../services/auth.service");
const { signAccessToken } = require("../utils/token");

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
