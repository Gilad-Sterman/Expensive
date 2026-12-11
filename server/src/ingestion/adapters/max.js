// Max (מקס) card XLSX exports: multi-sheet workbook, Hebrew headers.
// Sheets look like "עסקאות במועד החיוב", "עסקאות חו\"ל ומט\"ח" — metadata rows
// first, real header row inside, then data, then a סך הכל footer.
const COL = {
  date: 'תאריך עסקה',
  merchant: 'שם בית העסק',
  category: 'קטגוריה',
  card4: '4 ספרות אחרונות של כרטיס האשראי',
  type: 'סוג עסקה',
  chargedAmt: 'סכום חיוב',
  chargedCur: 'מטבע חיוב',
  origAmt: 'סכום עסקה מקורי',
  origCur: 'מטבע עסקה מקורי',
  chargeDate: 'תאריך חיוב',
  notes: 'הערות',
};

const CCY = { '₪': 'ILS', $: 'USD', '€': 'EUR', '£': 'GBP' };

// Max's own categories → ours (leaf names). Unmapped falls to keyword rules.
const MAX_CAT_MAP = {
  'חשמל ומחשבים': 'Electronics',
  'שונות': 'Other',
  'עירייה וממשלה': 'Utilities',
  'רפואה ובתי מרקחת': 'Medical',
  'מוצרי m_a_x': 'Fees & Charges',
  'פנאי, בידור וספורט': 'Entertainment',
  'שירותי תקשורת': 'Utilities',
  'מזון וצריכה': 'Groceries',
  'אופנה': 'Clothing',
  'דלק': 'Fuel',
  'תחבורה': 'Transport',
};

export function isMaxHeaders(headers) {
  return headers.includes(COL.merchant) && headers.includes(COL.chargedAmt);
}

// Find the header row index in a sheet's raw grid.
export function findMaxHeaderRow(grid) {
  return grid.findIndex((row) => {
    const cells = row.map((v) => String(v ?? '').trim());
    return cells.includes(COL.merchant) && cells.includes(COL.chargedAmt);
  });
}

function parseDMY(s) {
  const m = String(s).trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const year = y.length === 2 ? `20${y}` : y;
  return `${year}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

// headers + row objects (built by registry after findMaxHeaderRow).
export function parseMaxRows(rows) {
  const out = [];
  for (const r of rows) {
    const merchant = String(r[COL.merchant] ?? '').trim();
    const date = parseDMY(r[COL.date]);
    if (!merchant || !date || merchant === 'סך הכל') continue;

    const notes = String(r[COL.notes] ?? '').trim();
    const inst = notes.match(/תשלום\s+(\d+)\s+מתוך\s+(\d+)/);
    const charged = Number(r[COL.chargedAmt]);
    if (!Number.isFinite(charged)) continue;

    out.push({
      date,
      description: merchant,
      amount_original: Number(r[COL.origAmt] ?? charged),
      currency: CCY[String(r[COL.origCur] ?? '').trim()]
        ?? CCY[String(r[COL.chargedCur] ?? '').trim()]
        ?? 'ILS',
      amount_base: charged, // charged amount = what actually hits the bill
      kind: 'expense', // refunds arrive as negative amounts — preserved
      category_name: MAX_CAT_MAP[String(r[COL.category] ?? '').trim()],
      card_last4: String(r[COL.card4] ?? '').trim() || undefined,
      installment_current: inst ? Number(inst[1]) : null,
      installment_total: inst ? Number(inst[2]) : null,
      recurring_hint: /הוראת קבע/.test(notes),
      notes: notes || undefined,
    });
  }
  return out;
}
