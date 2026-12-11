import { PDFParse } from 'pdf-parse';

// Isracard (ישראכרט) statement PDFs. Text comes out flattened but regular:
//   DD/MM/YY[\t<type letter>]\tMERCHANT
//   CITY / store detail
//   amounts:  $ \t orig \t convdate \t rate \t [fee \t] charged
//          or orig \t ₪ \t charged
// Plus separate ATM-fee lines and daily סה"כ subtotals we skip.
export function looksLikeIsracard(text) {
  return /ישראכרט|isracard/i.test(text);
}

const DATE_LINE = /^(\d{2}\/\d{2}\/\d{2})\t/;
const TYPE_LETTER = /^[א-ת]$/;
const DAILY_TOTAL = /^סה"כ/;
const FEE_DETAIL = /^\*\*פ/;
const ATM_FEE = /עמלת\s+משיכת/;
const CCY = { $: 'USD', '€': 'EUR', '£': 'GBP', '₪': 'ILS' };

const num = (s) => Number(String(s).replace(/,/g, ''));

function dmy(s) {
  const m = String(s).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  return `20${y.length === 2 ? y : y.slice(2)}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

// Given the token list of an amounts line, return {orig, ccy, charged} or null.
function parseAmounts(tokens) {
  if (CCY[tokens[0]]) {
    // USD/EUR row: cur, orig, convdate, rate, [fee], charged
    if (tokens.length < 5) return null;
    return {
      amount_original: num(tokens[1]),
      currency: CCY[tokens[0]],
      amount_base: num(tokens[tokens.length - 1]),
    };
  }
  if (tokens[1] === '₪') {
    // shekel-denominated: orig ₪ charged
    return { amount_original: num(tokens[0]), currency: 'ILS', amount_base: num(tokens[2]) };
  }
  if (tokens[0] === '₪') {
    return { amount_original: num(tokens[1]), currency: 'ILS', amount_base: num(tokens[1]) };
  }
  return null;
}

export function parseIsracardText(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = [];
  const atmFees = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const dateM = line.match(DATE_LINE);

    if (dateM) {
      const parts = line.split('\t').map((s) => s.trim()).filter(Boolean);
      const merchant = TYPE_LETTER.test(parts[1] || '') ? parts[2] : parts[1];
      const date = dmy(parts[0]);
      if (!merchant || !date) continue;

      // Amounts line is within the next 3 lines (city/detail sits between).
      for (let j = i + 1; j <= Math.min(i + 3, lines.length - 1); j += 1) {
        const candidate = lines[j].split('\t').map((s) => s.trim()).filter(Boolean);
        const amounts = parseAmounts(candidate);
        if (amounts) {
          out.push({
            date,
            description: merchant,
            kind: 'expense',
            ...amounts,
            source_format: 'isracard_pdf',
          });
          break;
        }
      }
      continue;
    }

    if (ATM_FEE.test(line)) {
      // Visual order is reversed: "<fee> <fee> עמלת משיכת מט\"ח בחו\"ל- ATM <date>"
      const nums = line.match(/[\d,]+\.?\d*/g);
      const d = line.match(/(\d{2}\/\d{2}\/\d{2})\s*$/);
      if (nums && d) {
        atmFees.push({
          date: dmy(d[1]),
          description: 'Isracard — ATM withdrawal fee',
          amount_original: num(nums[0]),
          currency: 'ILS',
          amount_base: num(nums[0]),
          kind: 'expense',
          category_name: 'Fees & Charges',
        });
      }
      continue;
    }

    if (DAILY_TOTAL.test(line) || FEE_DETAIL.test(line)) continue;
  }

  return [...out, ...atmFees];
}

export async function parseIsracardPdf(buffer) {
  const parser = new PDFParse({ data: buffer });
  const { text } = await parser.getText();
  if (!looksLikeIsracard(text)) {
    throw new Error('PDF not recognized as an Isracard statement');
  }
  const rows = parseIsracardText(text);
  if (!rows.length) throw new Error('No transactions found in PDF');
  return rows;
}
