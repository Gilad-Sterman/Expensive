import Papa from 'papaparse';
import readXlsxFile from 'read-excel-file/node';
import { PDFParse } from 'pdf-parse';
import { mapRows } from './columnMap.js';
import { isMaxHeaders, findMaxHeaderRow, parseMaxRows } from './max.js';
import { looksLikeIsracard, parseIsracardPdfText } from './isracardPdf.js';
import { looksLikeBankMovements, parseBankMovementsText } from './mizrahiPdf.js';

// Format detection → parser dispatch. Known issuers get dedicated parsers;
// anything else falls to the generic column-mapper, then (later) AI.

async function parseWorkbook(buffer) {
  const sheets = await readXlsxFile(buffer);
  // Multi-sheet files return [{sheet, data}]; single-sheet returns row arrays.
  const list = sheets.length && Array.isArray(sheets[0]?.data)
    ? sheets
    : [{ sheet: 'default', data: sheets }];

  const allRows = [];
  let sawMax = false;

  for (const { data } of list) {
    if (!data?.length) continue;
    const headerIdx = findMaxHeaderRow(data);
    if (headerIdx >= 0) {
      sawMax = true;
      const headers = data[headerIdx].map((v) => String(v ?? '').trim());
      const records = data.slice(headerIdx + 1).map((cells) => {
        const rec = {};
        headers.forEach((h, i) => { if (h) rec[h] = cells[i]; });
        return rec;
      });
      allRows.push(...parseMaxRows(records));
      continue;
    }
    allRows.push(...genericSheetRows(data));
  }

  if (!allRows.length) {
    throw new Error(`No transactions found${sawMax ? '' : ' — unrecognized spreadsheet layout'}`);
  }
  return allRows;
}

// Generic workbook sheet: locate header row by keywords, map columns heuristically.
function genericSheetRows(grid) {
  const HEADER_RE = /date|amount|desc|merchant|details|charge|תאריך|סכום|חיוב|פירוט|בית עסק/i;
  let headerIdx = 0;
  let best = 0;
  grid.slice(0, 15).forEach((row, idx) => {
    const hits = row.filter((v) => v != null && HEADER_RE.test(String(v))).length;
    if (hits > best) { best = hits; headerIdx = idx; }
  });
  const headers = grid[headerIdx].map((v) => String(v ?? '').trim());
  const rows = grid.slice(headerIdx + 1).map((cells) => {
    const rec = {};
    headers.forEach((h, i) => { if (h) rec[h] = cells[i]; });
    return rec;
  });
  return mapRows(headers.filter(Boolean), rows);
}

export async function detectAndParse(filename, buffer) {
  const ext = (filename.split('.').pop() || '').toLowerCase();

  if (ext === 'csv' || ext === 'ofx' || ext === 'txt') {
    const { data } = Papa.parse(buffer.toString('utf8'), { header: true, skipEmptyLines: true });
    const headers = data.length ? Object.keys(data[0]) : [];
    const rows = mapRows(headers, data);
    if (!rows.length) throw new Error('No transactions found in file');
    return rows;
  }

  if (ext === 'xls') {
    throw new Error('Old .xls format isn\'t supported — export as .xlsx or .csv instead');
  }

  if (ext === 'xlsx') {
    return parseWorkbook(buffer);
  }

  if (ext === 'pdf') {
    const { text } = await new PDFParse({ data: buffer }).getText();
    if (looksLikeBankMovements(text)) return parseBankMovementsText(text);
    if (looksLikeIsracard(text)) return parseIsracardPdfText(text);
    throw new Error('Unrecognized PDF format (supported: Isracard card statements, bank movements)');
  }

  throw new Error(`Unsupported file type: ${ext || filename}`);
}
