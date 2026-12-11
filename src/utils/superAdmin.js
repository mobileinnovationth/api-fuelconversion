// There is no role column: the admin account is the user with this username
// (compared case-insensitively). It can't be renamed, deleted or taken by others.
const SUPER_ADMIN_USERNAME = "SUPER_ADMIN";

const isSuperAdminName = (username) =>
  String(username || "").toUpperCase() === SUPER_ADMIN_USERNAME;

module.exports = { SUPER_ADMIN_USERNAME, isSuperAdminName };
