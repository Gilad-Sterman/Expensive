// Heuristic column mapping for unknown statement layouts. Per-bank parsers
// (added once we have real samples) bypass this with exact column names.
const DATE_HEADER = /date|תאריך|עסקה/i;
const AMOUNT_HEADER = /amount|sum|total|charge|charged|סכום|חיוב|סכום חיוב/i;
const DEBIT_HEADER = /debit|charge|חיוב|הוצאה/i;
const CREDIT_HEADER = /credit|זיכוי|הכנסה/i;
const DESC_HEADER = /desc|merchant|details|name|business|שם בית העסק|פירוט|בית עסק|סוג עסקה/i;
const TYPE_HEADER = /type|kind|סוג/i;
const INSTALL_HEADER = /install|תשלום/i;
const CURRENCY_HEADER = /currency|מטבע/i;

const DATE_VALUE = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})$/;

function pickHeader(headers, regex) {
  return headers.find((h) => regex.test(h)) || null;
}

function guessColumnByValues(rows, test, headers) {
  const scores = headers.map((h) => {
    const hits = rows.slice(0, 30).filter((r) => test(r[h])).length;
    return { h, hits };
  });
  scores.sort((a, b) => b.hits - a.hits);
  return scores[0]?.hits > 0 ? scores[0].h : null;
}

function parseDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    const [, d, mo, y] = m;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  return null;
}

function parseAmount(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) && n !== 0 ? n : null;
}

// rows: array of {header: value}. Returns NormalizedTransactions.
export function mapRows(headers, rows) {
  let dateCol = pickHeader(headers, DATE_HEADER);
  let amtCol = pickHeader(headers, AMOUNT_HEADER);
  let descCol = pickHeader(headers, DESC_HEADER);
  const debitCol = pickHeader(headers, DEBIT_HEADER);
  const creditCol = pickHeader(headers, CREDIT_HEADER);
  const typeCol = pickHeader(headers, TYPE_HEADER);
  const installCol = pickHeader(headers, INSTALL_HEADER);
  const curCol = pickHeader(headers, CURRENCY_HEADER);

  if (!dateCol) dateCol = guessColumnByValues(rows, (v) => DATE_VALUE.test(String(v ?? '').trim()) || v instanceof Date, headers);
  if (!amtCol && !debitCol && !creditCol) amtCol = guessColumnByValues(rows, (v) => parseAmount(v) != null, headers);
  if (!descCol) descCol = guessColumnByValues(rows, (v) => typeof v === 'string' && v.length > 3 && !DATE_VALUE.test(v), headers);
  if (!dateCol || !descCol || !(amtCol || debitCol || creditCol)) {
    throw new Error(`Could not map statement columns (found: ${headers.join(', ')})`);
  }

  const out = [];
  for (const r of rows) {
    const date = parseDate(r[dateCol]);
    const description = String(r[descCol] ?? '').trim();
    if (!date || !description) continue;

    let amount; let kind = 'expense';
    if (debitCol || creditCol) {
      const debit = parseAmount(r[debitCol]);
      const credit = parseAmount(r[creditCol]);
      if (debit != null) { amount = Math.abs(debit); kind = 'expense'; }
      else if (credit != null) { amount = Math.abs(credit); kind = 'income'; }
      else continue;
    } else {
      const raw = parseAmount(r[amtCol]);
      if (raw == null) continue;
      const typeVal = String(r[typeCol] ?? '');
      // Negative amounts stay signed — they reduce spend (refund), not income.
      amount = raw;
      if (/הכנסה|deposit|salary/i.test(typeVal)) kind = 'income';
    }

    const inst = installCol && String(r[installCol] ?? '').match(/(\d+)\s*(?:\/|מתוך|of)\s*(\d+)/);
    out.push({
      date,
      description,
      amount_original: amount,
      amount_base: amount,
      currency: curCol ? String(r[curCol]).trim().toUpperCase() : undefined,
      kind,
      installment_current: inst ? Number(inst[1]) : null,
      installment_total: inst ? Number(inst[2]) : null,
    });
  }
  return out;
}
