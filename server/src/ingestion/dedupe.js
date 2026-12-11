import crypto from 'node:crypto';
import { supabase } from '../db.js';

function normDesc(s) {
  return String(s || '').toUpperCase().replace(/\s+/g, ' ').trim();
}

// Base hash identifies "the same charge" — identical repeats (same coffee twice
// in one day) share it; disambiguation happens via the :ordinal suffix.
// card_last4 separates identical charges on different physical cards.
export function hashBase(accountId, row) {
  const key = [
    accountId,
    row.date,
    Number(row.amount_base ?? row.amount).toFixed(2),
    normDesc(row.description),
    row.card_last4 || '',
  ].join('|');
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 32);
}

// Multiset dedupe: if the DB already holds N copies of baseHash, the first N
// matching rows in this batch are skipped; the rest survive with ordinals
// continuing past the existing ones.
export async function filterNew(accountId, rows) {
  if (!rows.length) return [];
  const dates = rows.map((r) => r.date).sort();
  const { data: existing, error } = await supabase
    .from('transactions')
    .select('dedup_hash')
    .eq('account_id', accountId)
    .gte('date', dates[0])
    .lte('date', dates[dates.length - 1]);
  if (error) throw error;

  const counts = {};
  for (const { dedup_hash } of existing || []) {
    const base = dedup_hash.split(':')[0];
    counts[base] = (counts[base] || 0) + 1;
  }

  const seen = {};
  const fresh = [];
  for (const row of rows) {
    const k = seen[row._baseHash] || 0;
    seen[row._baseHash] = k + 1;
    if (k < (counts[row._baseHash] || 0)) continue; // already in DB
    fresh.push({ ...row, dedup_hash: `${row._baseHash}:${k}` });
  }
  return fresh;
}
