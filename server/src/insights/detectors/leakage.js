import { supabase } from '../../db.js';

// Death by a thousand cuts: many small transactions summing to real money.
export async function detectSmallLeakage(userId) {
  const since = new Date();
  since.setDate(since.getDate() - 60);
  const { data: txns, error } = await supabase
    .from('transactions')
    .select('id, amount_base')
    .eq('user_id', userId)
    .eq('kind', 'expense')
    .gte('date', since.toISOString().slice(0, 10));
  if (error) throw error;

  const small = (txns || []).filter((t) => Number(t.amount_base) > 0 && Number(t.amount_base) <= 10);
  if (small.length < 15) return [];

  const total = small.reduce((s, t) => s + Number(t.amount_base), 0);
  const month = new Date().toISOString().slice(0, 7);
  return [{
    dedupe_key: `small_leakage:${month}`,
    type: 'small_leakage',
    title: `${small.length} small purchases added up to ${Math.round(total)}`,
    body: `Transactions under 10 each, in the last 60 days — ${Math.round(total / 2)}/mo run-rate ≈ ${Math.round(total * 6)}/yr. Even halving these is real savings.`,
    estimated_annual_savings: Math.round(total * 3),
    evidence: { transaction_ids: small.map((t) => t.id) },
  }];
}
