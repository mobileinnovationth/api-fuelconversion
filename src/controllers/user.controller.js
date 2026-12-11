const userService = require("../services/user.service.js");

exports.createUser = async (req, res) => {
  try {
    const { username, password, company_code } = req.body;

    // basic validation
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "username, and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long",
      });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({
        success: false,
        message: "Username can only contain letters, numbers, and underscores",
      });
    }

    if (username.length < 3 || username.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Username must be between 3 and 30 characters long",
      });
    }

    if (await userService.isUsernameTaken(username)) {
      return res.status(409).json({
        success: false,
        message: `Username: ${username} is already taken`,
      });
    }

    const userId = await userService.createUser({
      username,
      password,
      company_code,
    });

    res.status(201).json({
      success: true,
      message: "User created successfully",
      data: { userId },
    });
  } catch (error) {
    console.error("Error creating user:", error);
    res.status(500).json({
      success: false,
      message:
        "Internal server error, Please check the server logs for more details",
      error: error.message,
    });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const data = await userService.getUserById(id);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.updatePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    await userService.updatePassword(userId, currentPassword, newPassword);

    res.status(200).json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    // 400, not 401: the session is fine, only the typed password is wrong
    if (error.code === "CURRENT_PASSWORD_INVALID") {
      return res.status(400).json({
        code: "CURRENT_PASSWORD_INVALID",
        success: false,
        message: "Current password is incorrect",
      });
    }

    if (error.code === "PASSWORD_SAME") {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password",
      });
    }

    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id",
      });
    }

    const { new_password, admin_password } = req.body || {};

    if (!new_password || new_password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    // There is no login token yet, so the SUPER_ADMIN password confirms the action.
    // 400 (not 401/403) so the web app does not treat it as an expired session.
    if (!(await userService.verifySuperAdminPassword(admin_password))) {
      return res.status(400).json({
        success: false,
        code: "ADMIN_PASSWORD_INVALID",
        message: "Superadmin password is incorrect",
      });
    }

    await userService.resetPassword(targetUserId, new_password);

    res.status(200).json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    console.error("Error resetting password:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// SUPER_ADMIN renames another user: { username }
exports.renameUser = async (req, res) => {
  try {
    const targetUserId = Number(req.params.id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }

    const username = String(req.body?.username || "").trim();
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return res.status(400).json({
        success: false,
        message:
          "Username must be 3-30 characters: letters, numbers and underscores only",
      });
    }

    // SUPER_ADMIN rights come from the username, so it can neither be renamed
    // nor given to someone else
    if (userService.isSuperAdmin({ username })) {
      return res.status(400).json({
        success: false,
        code: "SUPERADMIN_NAME_RESERVED",
        message: "This username is reserved",
      });
    }
    const target = await userService.getUserById(targetUserId);
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    if (userService.isSuperAdmin(target)) {
      return res.status(400).json({
        success: false,
        code: "SUPERADMIN_RENAME_DENIED",
        message: "The SUPER_ADMIN account cannot be renamed",
      });
    }

    await userService.changeUsername(targetUserId, username);

    res.status(200).json({
      success: true,
      message: "Username changed successfully",
      data: { id: targetUserId, username },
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
    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    console.error("Error renaming user:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

exports.deleteUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const targetUserId = Number(id);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id",
      });
    }

    // req.user is only set when an auth middleware runs on this route
    const currentUserId = Number(req.user?.id);
    if (targetUserId === currentUserId) {
      const error = new Error("Cannot delete yourself");
      error.code = "CANNOT_DELETE_SELF";
      throw error;
    }

    await userService.deleteUserById(targetUserId);
    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    if (error.code === "USER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (error.code === "CANNOT_DELETE_SELF") {
      return res.status(400).json({
        success: false,
        message: "Users cannot delete themselves",
      });
    }
    if (error.code === "SUPERADMIN_DELETE_DENIED") {
      return res.status(403).json({
        success: false,
        message: "Superadmin accounts cannot be deleted",
      });
    }
    console.error("Error deleting user:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    const users = await userService.getAllUsers();
    res.status(200).json({
      success: true,
      data: { count: users.length, users },
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.getUserByUsername = async (req, res) => {
  try {
    const { username } = req.params;
    const user = await userService.getUserByUsername(username);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.isUsernameTaken = async (req, res) => {
  try {
    const { username } = req.params;
    const isTaken = await userService.isUsernameTaken(username);
    res.status(200).json({
      success: true,
      data: { isTaken },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

exports.updateUserProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { username } = req.body;

    if (!username) {
      return res.status(400).json({
        success: false,
        message: "No data provided to update",
      });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return res.status(400).json({
        success: false,
        message: "Username can only contain letters, numbers, and underscores",
      });
    }

    if (username.length < 3 || username.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Username must be between 3 and 30 characters long",
      });
    }

    await userService.changeUsername(userId, username);

    res.status(200).json({
      success: true,
      message: "User profile updated successfully",
    });
  } catch (error) {
    if (error.code === "USERNAME_SAME") {
      return res.status(400).json({
        success: false,
        message: "New username must be different from current username",
      });
    }

    if (error.code === "USERNAME_EXISTS") {
      return res.status(409).json({
        success: false,
        message: "Username already exists",
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
