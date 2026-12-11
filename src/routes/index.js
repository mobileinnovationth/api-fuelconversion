const express = require("express");
const router = express.Router();

const {
  requireAuth,
  requireSuperAdmin,
} = require("../middlewares/auth.middleware");
const printRouter = require("../utils/routeLogger");

const authRoutes = require("./auth.routes");
const companyRoutes = require("./company.routes");
const userRoutes = require("./user.routes");
const converterRoutes = require("./converter.routes");
const logsRoutes = require("./logs.routes");
const setupRoutes = require("./setup.routes");

// Public
router.use("/auth", authRoutes);
// First-run setup (only works while there are no users)
router.use("/setup", setupRoutes);
// Browser page: signs in with the SUPER_ADMIN username/password (Basic Auth)
router.use("/logs", logsRoutes);

// Routes below need "Authorization: Bearer <token>" from POST /auth/login
router.use(requireAuth);
router.use("/converter", converterRoutes);

// SUPER_ADMIN only
router.use("/companies", requireSuperAdmin, companyRoutes);
router.use("/users", requireSuperAdmin, userRoutes);

console.log("\n📌 Registered API Routes");
printRouter("/api/v1/auth", authRoutes);
printRouter("/api/v1/setup", setupRoutes);
printRouter("/api/v1/companies", companyRoutes);
printRouter("/api/v1/users", userRoutes);
printRouter("/api/v1/converter", converterRoutes);
printRouter("/api/v1/logs", logsRoutes);
console.log();

module.exports = router;
