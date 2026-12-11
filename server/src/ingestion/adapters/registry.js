import Papa from 'papaparse';
import readXlsxFile from 'read-excel-file/node';
import { mapRows } from './columnMap.js';

// Format detection → parser dispatch. Per-bank parsers register here once we
// build them from real samples; the generic column-mapper is the fallback.
export async function detectAndParse(filename, buffer) {
  const ext = (filename.split('.').pop() || '').toLowerCase();

  if (ext === 'csv' || ext === 'ofx' || ext === 'txt') {
    const { data } = Papa.parse(buffer.toString('utf8'), { header: true, skipEmptyLines: true });
    const headers = data.length ? Object.keys(data[0]) : [];
    return mapRows(headers, data);
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const grid = await readXlsxFile(buffer); // array of row arrays

    // Find the header row: among the first 15 rows, the one with the most
    // keyword-matching cells wins (exports often have title/metadata rows first).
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

  throw new Error(`Unsupported file type: ${ext || filename} (csv/xlsx supported now, pdf soon)`);
}
