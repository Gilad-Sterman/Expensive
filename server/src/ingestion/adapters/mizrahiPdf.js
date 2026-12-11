// Mizrahi (and similar Israeli banks) "תנועות בחשבון" PDF exports.
// Flattened rows:  DD/MM/YY \t <movement type> \t <amount> \t [<balance>] \t <ref>
// Balance column appears only on some rows; reference is the trailing integer.
export function looksLikeBankMovements(text) {
  return /תנועות בחשבון|עובר ושב|זכות\/חובה/.test(text);
}

const DATE_LINE = /^(\d{2}\/\d{2}\/\d{2})\t/;
const CARD_ISSUERS = [
  { re: /ישראכרט|isracard/i, hint: 'isracard' },
  { re: /מקס|max|ויזה/i, hint: 'max' },
  { re: /כאל|cal\b|כ\.א\.ל/i, hint: 'cal' },
  { re: /אמריקן|amex/i, hint: 'amex' },
];

const num = (s) => Number(String(s).replace(/,/g, ''));

function dmy(s) {
  const m = String(s).trim().match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  return `20${y}-${mo}-${d}`;
}

// Normalize reversed channel markers: ")י(" → "(י)".
function cleanDesc(s) {
  return String(s).replace(/\)([א-ת])\(/g, '($1)').replace(/\s+/g, ' ').trim();
}

export function parseBankMovementsText(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];

  for (const line of lines) {
    if (!DATE_LINE.test(line)) continue;
    const parts = line.split('\t').map((s) => s.trim()).filter(Boolean);
    if (parts.length < 3) continue;

    const date = dmy(parts[0]);
    const description = cleanDesc(parts[1]);
    const amount = num(parts[2]);
    if (!date || !description || !Number.isFinite(amount)) continue;

    const issuer = CARD_ISSUERS.find((i) => i.re.test(description));
    const row = {
      date,
      description,
      amount_original: amount,
      amount_base: amount,
      currency: 'ILS',
      reference: parts[parts.length - 1],
    };

    if (issuer) {
      // Card payment: money moving bank → card. A transfer, never an expense —
      // the card's own transactions hold the real spend. Normalized positive:
      // direction is implied (source account → counterparty).
      row.amount_original = Math.abs(amount);
      row.amount_base = Math.abs(amount);
      row.kind = 'transfer';
      row.counterparty_hint = issuer.hint;
    } else {
      row.kind = amount > 0 ? 'income' : 'expense';
      if (/עמלה|עמלת/.test(description)) row.category_name = 'Fees & Charges';
      else if (/ריבית/.test(description)) row.category_name = amount > 0 ? 'Income' : 'Fees & Charges';
      else if (/העברה|הפקדה/.test(description) && amount > 0) row.category_name = 'Income';
    }
    out.push(row);
  }
  return out;
}
