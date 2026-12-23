import { strToU8, zipSync } from "fflate";

export type CellStyle = "header" | "headerRight" | "date" | "time" | "money" | "bold" | "boldMoney" | "note";
export type Cell = { value: string | number; style?: CellStyle } | string | undefined;
export interface Sheet {
  name: string;
  /** Column widths in characters. */
  widths: number[];
  rows: Cell[][];
  /** Keeps the first row in view and lets people filter by column. */
  table?: boolean;
}

// The position is the style number in `cellXfs`; 0 is Excel's default.
const STYLES: CellStyle[] = ["header", "headerRight", "date", "time", "money", "bold", "boldMoney", "note"];

const escapeXml = (text: string) => text
  // Control characters are not valid in XML and Excel would refuse the whole file.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const columnName = (index: number): string =>
  (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") + String.fromCharCode(65 + (index % 26));

const cellXml = (cell: Cell, reference: string) => {
  if (cell === undefined) return "";
  const { value, style = undefined } = typeof cell === "string" ? { value: cell } : cell;
  const styleAttribute = style ? ` s="${STYLES.indexOf(style) + 1}"` : "";
  // Text always goes as text, so a note that starts with «=» never runs as a formula.
  return typeof value === "number"
    ? `<c r="${reference}"${styleAttribute}><v>${value}</v></c>`
    : `<c r="${reference}"${styleAttribute} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
};

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const CONTENT = "application/vnd.openxmlformats-officedocument.spreadsheetml";

const sheetXml = ({ rows, widths, table }: Sheet) => {
  const last = `${columnName(widths.length - 1)}${rows.length}`;
  return `${XML}<worksheet ${MAIN}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
    + `<sheetViews><sheetView workbookViewId="0">${table ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ""}</sheetView></sheetViews>`
    + `<cols>${widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("")}</cols>`
    + `<sheetData>${rows.map((cells, row) => `<row r="${row + 1}">${cells.map((cell, column) => cellXml(cell, `${columnName(column)}${row + 1}`)).join("")}</row>`).join("")}</sheetData>`
    + `${table ? `<autoFilter ref="A1:${last}"/>` : ""}`
    // Printed or saved as PDF, every column fits the width of the page.
    + `<pageSetup paperSize="1" orientation="${table ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
};

const stylesXml = (decimals: number) => {
  // Excel's own formats: they follow the person's region for dates and separators.
  const money = decimals ? 4 : 3;
  const xf = (format: number, font = 0, fill = 0, right = false) =>
    `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${right ? ' applyAlignment="1"><alignment horizontal="right"/></xf>' : "/>"}`;
  const font = (extra = "") => `<font>${extra}<sz val="11"/><name val="Calibri"/></font>`;
  return `${XML}<styleSheet ${MAIN}>`
    + `<fonts count="4">${font()}${font("<b/>")}<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5F6B66"/><name val="Calibri"/></font></fonts>`
    + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E3B2E"/></patternFill></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="${STYLES.length + 1}">${[
      xf(0), xf(0, 2, 2), xf(0, 2, 2, true), xf(14), xf(18), xf(money), xf(0, 1), xf(money, 1), xf(0, 3),
    ].join("")}</cellXfs></styleSheet>`;
};

/** A real Excel workbook, so dates and amounts open as such in any region. */
export const buildXlsx = (sheets: Sheet[], decimals: number): Uint8Array => {
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CONTENT}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${CONTENT}.styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="${CONTENT}.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook ${MAIN} xmlns:r="${RELATIONS}"><sheets>${sheets.map(({ name }, index) => `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": stylesXml(decimals),
  };
  sheets.forEach((sheet, index) => { files[`xl/worksheets/sheet${index + 1}.xml`] = sheetXml(sheet); });
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(xml)])));
};
