const ExcelJS = require("@ayocore/exceljs");
const fs = require("fs");
const path = require("path");

const dayjs = require("dayjs");
const customParseFormat = require("dayjs/plugin/customParseFormat");

dayjs.extend(customParseFormat);

const FLEET_COLUMNS = {
  DATE: 5, // F
  TIME: 6, // G
  VEHICLE_NUMBER: 7, // H
  CARD_NUMBER: 8, // I
  AMOUNT: 26, // AA
};

class ConverterService {
  /**
   * Main Function
   */
  async convert({
    masterFile,
    fleetFile,
    outputFile,
    vehicleField = "vehicleNumber",
  }) {
    const master = await this.readMaster(masterFile);
    const fleet = await this.readFleet(fleetFile);

    const masterMap = this.buildMasterMap(master);

    const { rows, missingCards } = this.convertRows({
      fleet,
      masterMap,
      vehicleField,
    });

    this.exportCsv(rows, outputFile);

    return {
      totalRows: fleet.length - 1,
      convertedRows: rows.length,
      missingRows: missingCards.length,
      missingCards,
      outputFile,
      fileName: path.basename(outputFile),
    };
  }

  /**
   * Read Master Excel (.xlsx)
   *
   * Return:
   * [
   *   {
   *     CardNumber: "...",
   *     VehicleNumber: "...",
   *     VehicleCode: "..."
   *   }
   * ]
   */
  async readMaster(filePath) {
    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(filePath);

    const sheet = workbook.worksheets[0];

    if (!sheet) {
      throw new Error("Excel file does not contain any worksheet");
    }

    const rows = [];

    // First row = Header
    const headerRow = sheet.getRow(1);

    const headers = headerRow.values
      .slice(1)
      .map((value) => String(value ?? "").trim());

    for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
      const row = sheet.getRow(rowNumber);

      const data = {};

      headers.forEach((header, index) => {
        if (!header) return;

        const cell = row.getCell(index + 1);

        data[header] = this.getCellValue(cell);
      });

      rows.push(data);
    }

    return rows;
  }

  /**
   * Read Fleet Excel (.xlsx)
   *
   * Return:
   * [
   *   [header1, header2, ...],
   *   [value1, value2, ...],
   * ]
   */
  async readFleet(filePath) {
    const workbook = new ExcelJS.Workbook();

    await workbook.xlsx.readFile(filePath);

    const sheet = workbook.worksheets[0];

    if (!sheet) {
      throw new Error("Excel file does not contain any worksheet");
    }

    const rows = [];

    sheet.eachRow({ includeEmpty: true }, (row) => {
      // ExcelJS row.values starts at index 1
      // Convert to zero-based array to match the old XLSX behavior
      rows.push(row.values.slice(1).map((value) => this.getCellValue(value)));
    });

    return rows;
  }

  /**
   * Get ExcelJS Cell Value
   */
  getCellValue(cell) {
    if (cell === null || cell === undefined) {
      return "";
    }

    // ExcelJS Cell object
    if (cell.value !== undefined) {
      return this.normalizeCellValue(cell.value);
    }

    return this.normalizeCellValue(cell);
  }

  /**
   * Normalize Excel cell value
   */
  normalizeCellValue(value) {
    if (value === null || value === undefined) {
      return "";
    }

    // Date
    if (value instanceof Date) {
      return value;
    }

    // Formula
    if (typeof value === "object" && value.result !== undefined) {
      return this.normalizeCellValue(value.result);
    }

    // Rich text
    if (typeof value === "object" && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join("");
    }

    // Hyperlink
    if (typeof value === "object" && value.text !== undefined) {
      return value.text;
    }

    return value;
  }

  /**
   * Build Master Lookup
   *
   * Key = CardNumber
   * Value = VehicleNumber + VehicleCode
   */
  buildMasterMap(master) {
    const map = new Map();

    for (const row of master) {
      const cardNumber = String(row.CardNumber || "").trim();

      if (!cardNumber) continue;

      if (map.has(cardNumber)) {
        throw new Error(`Duplicate CardNumber: ${cardNumber}`);
      }

      map.set(cardNumber, {
        vehicleNumber: String(row.VehicleNumber || "").trim(),
        vehicleCode: String(row.VehicleCode || "").trim(),
      });
    }

    return map;
  }

  /**
   * Convert Fleet -> CSV
   */
  convertRows({ fleet, masterMap, vehicleField }) {
    const rows = [];
    const missingCards = [];

    // Skip Header
    for (let i = 1; i < fleet.length; i++) {
      const row = fleet[i];

      if (!row || row.length === 0) continue;

      const rawDate = String(row[FLEET_COLUMNS.DATE] || "").trim();
      const rawTime = String(row[FLEET_COLUMNS.TIME] || "").trim();

      const date = rawDate
        ? dayjs(rawDate, "DD/MM/YYYY", true).format("YYYY-MM-DD")
        : "";

      const time = rawTime
        ? dayjs(rawTime, "HH:mm:ss", true).format("HH:mm:ss")
        : "";

      const cardNumber = String(row[FLEET_COLUMNS.CARD_NUMBER] || "").trim();

      const amountValue = Number(row[FLEET_COLUMNS.AMOUNT] || 0);

      const amount = String(Math.floor(amountValue * 100)).padStart(9, "0");

      // Skip invalid row
      if (!date || !time || !cardNumber) continue;

      const master = masterMap.get(cardNumber);

      if (!master) {
        missingCards.push({
          row: i + 1,
          cardNumber,
        });

        continue;
      }

      rows.push([
        `${date} ${time}`,
        vehicleField === "vehicleCode"
          ? master.vehicleCode
          : master.vehicleNumber,
        1,
        11,
        amount,
      ]);
    }

    return {
      rows,
      missingCards,
    };
  }

  /**
   * Export CSV
   */
  exportCsv(rows, outputFile) {
    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\r\n");

    fs.mkdirSync(path.dirname(outputFile), {
      recursive: true,
    });

    fs.writeFileSync(outputFile, csv, "utf8");
  }
}

module.exports = new ConverterService();
