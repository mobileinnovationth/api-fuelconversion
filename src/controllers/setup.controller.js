// First-run setup: while the users table is empty, anyone who can reach the
// API can create the SUPER_ADMIN account. As soon as one user exists these
// endpoints refuse (409), so set the system up right after the first deploy.
const db = require("../config/mysqlConfig");
const companyService = require("../services/company.service");
const userService = require("../services/user.service");
const { SUPER_ADMIN_USERNAME } = require("../utils/superAdmin");
const { signAccessToken } = require("../utils/token");

const countUsers = async () =>
  (await db.query("SELECT COUNT(*) AS count FROM users"))[0].count;

const alreadyDone = (res) =>
  res.status(409).json({
    success: false,
    code: "SETUP_ALREADY_DONE",
    message: "The system is already set up",
  });

// GET /setup/status -> { needsSetup }
exports.status = async (req, res) => {
  try {
    res.json({ success: true, data: { needsSetup: (await countUsers()) === 0 } });
  } catch (error) {
    console.error("Error checking setup status:", error);
    res.status(500).json({ success: false, message: "Cannot read the database" });
  }
};

// POST /setup { company_name, password } -> signs in as SUPER_ADMIN (same shape as /auth/login)
exports.setup = async (req, res) => {
  try {
    const companyName = String(req.body?.company_name || "").trim();
    const password = String(req.body?.password || "");

    if (!companyName || companyName.length > 255) {
      return res.status(400).json({ success: false, message: "Company name is required (max 255 characters)" });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters long" });
    }
    if ((await countUsers()) > 0) return alreadyDone(res);

    // Reuse the company if it is already there (e.g. a half-finished earlier setup)
    const companies = await companyService.getCompanies();
    let company = companies.find((c) => c.name.toLowerCase() === companyName.toLowerCase());
    if (!company) {
      const created = await companyService.createCompany({ name: companyName });
      company = { company_code: created.companyCode, name: created.name };
    }

    const created = await userService.createUser({
      username: SUPER_ADMIN_USERNAME,
      password,
      company_code: company.company_code,
    });

    const user = {
      id: created.id,
      username: SUPER_ADMIN_USERNAME,
      company_code: company.company_code,
      company_name: company.name,
    };
    const { token, expiresIn } = signAccessToken(user, false);

    console.log(`✅ First-run setup done: ${SUPER_ADMIN_USERNAME} created for ${company.name}`);
    res.status(201).json({
      success: true,
      message: "Setup complete",
      data: { isMatch: true, user, access_token: token, expires_in: expiresIn },
    });
  } catch (error) {
    // Two setups at the same moment: the second one hits the unique username
    if ((await countUsers().catch(() => 0)) > 0) return alreadyDone(res);
    console.error("Error during first-run setup:", error);
    res.status(500).json({ success: false, message: "Setup failed" });
  }
};
