// Runs on `npm install` (prepare script): points git at the repo's .githooks folder
// so the version-bump pre-commit hook is active for everyone. Never fails the install.
const { execSync } = require("node:child_process");

try {
  execSync("git rev-parse --is-inside-work-tree", { stdio: "ignore" });
  execSync("git config core.hooksPath .githooks", { stdio: "ignore" });
  console.log("[setup-git-hooks] git hooks enabled (.githooks)");
} catch {
  // not a git checkout (e.g. a downloaded zip) — nothing to set up
}
