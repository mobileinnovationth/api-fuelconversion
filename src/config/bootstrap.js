// Prepares an empty MySQL server on startup, so a first run needs no SQL:
//   1. creates the database (DB_DATABASE) if it does not exist
//   2. creates the companies / users tables if they do not exist
// Existing databases, tables and data are never changed.
// The first SUPER_ADMIN account is then created from the web app (POST /api/v1/setup).
const mysql = require("mysql2/promise");
const { databaseConfig, query } = require("./mysqlConfig");

// Same structure as create_new_db.md (order matters: users references companies)
const TABLES = [
  ["companies", `CREATE TABLE IF NOT EXISTS \`companies\` (
    \`id\` int NOT NULL AUTO_INCREMENT,
    \`company_code\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
    \`name\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    \`created_at\` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` timestamp NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`) USING BTREE,
    UNIQUE KEY \`name\` (\`name\`),
    UNIQUE KEY \`company_code\` (\`company_code\`)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`],

  ["users", `CREATE TABLE IF NOT EXISTS \`users\` (
    \`id\` int unsigned NOT NULL AUTO_INCREMENT,
    \`company_code\` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
    \`username\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    \`password_hash\` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    \`created_at\` timestamp NOT NULL DEFAULT (now()),
    \`updated_at\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`username\` (\`username\`),
    KEY \`user_companycode\` (\`company_code\`),
    CONSTRAINT \`user_companycode\` FOREIGN KEY (\`company_code\`) REFERENCES \`companies\` (\`company_code\`) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`],
];

async function ensureDatabase() {
  const { database, ...server } = databaseConfig;
  const conn = await mysql.createConnection(server);
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(database)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } catch (error) {
    // No CREATE permission is fine when the database already exists
    if (error.code !== "ER_DBACCESS_DENIED_ERROR") throw error;
    console.warn(`⚠️ Cannot create database ${database} (no permission) — assuming it exists`);
  } finally {
    await conn.end();
  }
}

// MySQL checks the CREATE privilege even for "CREATE TABLE IF NOT EXISTS",
// so only run it for tables that are actually missing. An app user with just
// SELECT/INSERT/UPDATE/DELETE then works fine once the tables exist.
async function existingTables() {
  const rows = await query(
    "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()",
  );
  return new Set(rows.map((r) => r.name.toLowerCase()));
}

exports.prepareDatabase = async () => {
  await ensureDatabase();

  const existing = await existingTables();
  const missing = TABLES.filter(([name]) => !existing.has(name));

  for (const [name, sql] of missing) {
    try {
      await query(sql);
      console.log(`🗄️ Created table ${name}`);
    } catch (error) {
      if (error.code !== "ER_TABLEACCESS_DENIED_ERROR") throw error;
      const { user, database } = databaseConfig;
      throw new Error(
        `Table '${name}' does not exist and MySQL user '${user}' cannot create it. ` +
          `Create the tables once with an admin account (see create_new_db.md), ` +
          `or grant: GRANT CREATE, REFERENCES ON \`${database}\`.* TO '${user}'@'<host>';`,
        { cause: error },
      );
    }
  }

  console.log(`🗄️ Database ${databaseConfig.database} ready (tables checked)`);
};
