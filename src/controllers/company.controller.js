const bcrypt = require("bcrypt");
const companyService = require("../services/company.service.js");

// Map known service/DB errors to HTTP statuses (400, not 401/403, for rule violations)
function sendError(res, error, fallbackLog) {
  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({ message: "Company name already exists" });
  }
  if (error.code === "COMPANY_NOT_FOUND") {
    return res.status(404).json({ message: "Company not found" });
  }
  if (error.code === "NAME_UNCHANGED") {
    return res.status(422).json({ message: error.message });
  }
  if (error.code === "COMPANY_HAS_SUPERADMIN") {
    return res.status(400).json({
      message: "Cannot delete the company that contains the SUPER_ADMIN account",
    });
  }
  console.error(fallbackLog, error);
  return res.status(500).json({ message: error.message });
}

// Trimmed company name, or null when it is missing / too long
function cleanName(name) {
  const value = typeof name === "string" ? name.trim() : "";
  return value && value.length <= 255 ? value : null;
}

// POST
exports.createCompany = async (req, res) => {
  try {
    const name = cleanName(req.body?.name);
    if (!name) {
      return res.status(400).json({ message: "Company name is required (max 255 characters)" });
    }
    const company = await companyService.createCompany({ name });
    res.status(201).json(company);
  } catch (error) {
    sendError(res, error, "Error creating company:");
  }
};

// GET
exports.getCompanies = async (req, res) => {
  try {
    const companies = await companyService.getCompanies();
    res.status(200).json(companies);
  } catch (error) {
    console.error("Error fetching companies:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.getCompanyById = async (req, res) => {
  try {
    const { id } = req.params;
    const company = await companyService.getCompanyById(id);
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }
    res.status(200).json(company);
  } catch (error) {
    console.error("Error fetching company by ID:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.getCompanyByCode = async (req, res) => {
  try {
    const { companyCode } = req.params;
    const company = await companyService.getCompanyByCode(companyCode);
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }
    res.status(200).json(company);
  } catch (error) {
    console.error("Error fetching company by code:", error);
    res.status(500).json({ message: error.message });
  }
};

// DELETE
exports.deleteCompany = async (req, res) => {
  try {
    const { id } = req.params;
    await companyService.deleteCompany(id);
    res.status(204).send();
  } catch (error) {
    sendError(res, error, "Error deleting company:");
  }
};

// PUT
exports.updateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const name = cleanName(req.body?.name);
    if (!name) {
      return res.status(400).json({ message: "Company name is required (max 255 characters)" });
    }
    const updatedCompany = await companyService.updateCompany(id, { name });
    res.status(200).json(updatedCompany);
  } catch (error) {
    sendError(res, error, "Error updating company:");
  }
};
