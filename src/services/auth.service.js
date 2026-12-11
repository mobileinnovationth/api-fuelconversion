const bcrypt = require("bcrypt");
const userService = require("./user.service");
const companyService = require("./company.service");

exports.verifyPassword = async (username, password) => {
  const user = await userService.getUserByUsername(username);
  // Unknown username: same answer as a wrong password, so usernames cannot be probed
  if (!user) {
    return { isMatch: false, user: null };
  }

  const company = await companyService.getCompanyByCode(user.company_code);

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return { isMatch: false, user: null };
  }

  const userData = {
    id: user.id,
    username: user.username,
    company_code: user.company_code,
    company_name: company ? company.name : null,
  };

  return { isMatch, user: userData };
};
