import { supabase } from '../db.js';
import { hashBase, filterNew } from './dedupe.js';
import { normalizeMerchant } from './normalize.js';
import { categorize } from './categorize.js';

// Source-agnostic ingestion: rows are NormalizedTransactions
// { date: 'YYYY-MM-DD', description, amount (>0), currency, kind?, installment_current?, installment_total? }
export async function ingestTransactions({ userId, accountId, accountCurrency, rows, source }) {
  const hashed = rows
    .filter((r) => r.date && Number.isFinite(Number(r.amount)) && Number(r.amount) !== 0)
    .map((r) => ({ ...r, amount: Math.abs(Number(r.amount)), _baseHash: hashBase(accountId, r) }));

  const fresh = await filterNew(accountId, hashed);

  const prepared = [];
  for (const r of fresh) {
    // eslint-disable-next-line no-await-in-loop
    const merchant = await normalizeMerchant(r.description);
    // eslint-disable-next-line no-await-in-loop
    const category_id = await categorize({ userId, merchantId: merchant?.id, description: r.description });
    prepared.push({
      user_id: userId,
      account_id: accountId,
      date: r.date,
      amount_original: r.amount,
      currency: r.currency || accountCurrency || 'USD',
      amount_base: r.amount, // TODO: FX-convert via exchange_rates when currency != base
      kind: r.kind || 'expense',
      merchant_raw: r.description,
      merchant_id: merchant?.id ?? null,
      category_id,
      source,
      installment_current: r.installment_current ?? null,
      installment_total: r.installment_total ?? null,
      dedup_hash: r.dedup_hash,
    });
  }

  if (!prepared.length) return { inserted: 0, skipped: hashed.length };

  const { data, error } = await supabase.from('transactions').insert(prepared).select('id');
  if (error) throw error;
  return { inserted: data.length, skipped: hashed.length - fresh.length };
}
