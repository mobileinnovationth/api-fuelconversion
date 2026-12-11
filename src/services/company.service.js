const db = require("../config/mysqlConfig.js");
const { SUPER_ADMIN_USERNAME } = require("../utils/superAdmin");

// FUNCTION:
function companyIdGenerator(insertId, name) {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
  const companyId = `CMP-${ymd}-${name.slice(0, 1).toUpperCase()}${String(insertId).padStart(2, "0")}`;
  return companyId;
}

async function checkNameIsSameOldname(id, newName) {
  const company = await exports.getCompanyById(id);

  if (!company) {
    const error = new Error("Company not found");
    error.code = "COMPANY_NOT_FOUND";
    throw error;
  }

  return company.name === newName;
}

// SERVICE: POST
exports.createCompany = async ({ name }) => {
  try {
    const now = new Date();

    const sql = `
    INSERT INTO companies (
      name,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?)
  `;
    const result = await db.query(sql, [name, now, now]);
    const companyCode = companyIdGenerator(result.insertId, name);

    await db.query("UPDATE companies SET company_code=? WHERE id=?", [
      companyCode,
      result.insertId,
    ]);

    return {
      id: result.insertId,
      companyCode: companyCode,
      name,
      created_at: now,
      updated_at: now,
    };
  } catch (error) {
    throw error;
  }
};

// SERVICE: GET
exports.getCompanies = async () => {
  try {
    const sql = "SELECT * FROM companies";
    const rows = await db.query(sql);
    return rows;
  } catch (error) {
    throw error;
  }
};

exports.getCompanyById = async (id) => {
  try {
    const sql = "SELECT * FROM companies WHERE id = ?";
    const rows = await db.query(sql, [id]);
    return rows[0];
  } catch (error) {
    throw error;
  }
};

exports.getCompanyByCode = async (companyCode) => {
  try {
    const sql = "SELECT * FROM companies WHERE company_code = ?";
    const rows = await db.query(sql, [companyCode]);
    return rows[0];
  } catch (error) {
    throw error;
  }
};

// SERVICE: DELETE (the users of the company are deleted too — FK cascade)
exports.deleteCompany = async (id) => {
  try {
    const company = await exports.getCompanyById(id);
    if (!company) {
      const error = new Error("Company not found");
      error.code = "COMPANY_NOT_FOUND";
      throw error;
    }

    // Deleting this company would also delete the SUPER_ADMIN account
    const admins = await db.query(
      "SELECT id FROM users WHERE company_code = ? AND UPPER(username) = ?",
      [company.company_code, SUPER_ADMIN_USERNAME],
    );
    if (admins.length > 0) {
      const error = new Error("This company contains the SUPER_ADMIN account");
      error.code = "COMPANY_HAS_SUPERADMIN";
      throw error;
    }

    const sql = "DELETE FROM companies WHERE id = ?";
    await db.query(sql, [id]);
  } catch (error) {
    throw error;
  }
};

// SERVICE: PUT / UPDATE
exports.updateCompany = async (id, { name }) => {
  try {
    const now = new Date();
    const sql = `
      UPDATE companies
      SET name = ?, updated_at = ?
      WHERE id = ?
    `;

    const isSame = await checkNameIsSameOldname(id, name);
    if (isSame) {
      const error = new Error(
        "The new company name must be different from the current name.",
      );

      error.statusCode = 422;
      error.code = "NAME_UNCHANGED";

      throw error;
    }

    const result = await db.query(sql, [name, now, id]);
    if (result.affectedRows === 0) {
      const error = new Error("Company not found");
      error.code = "COMPANY_NOT_FOUND";
      throw error;
    }
    return { id, name, updated_at: now };
  } catch (error) {
    throw error;
  }
};
