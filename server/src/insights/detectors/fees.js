import { supabase } from '../../db.js';

const FEE_RE = /fee|commission|עמלה|interest|ריבית|late|penalty|atm|foreign|מט.?ח/i;

export async function detectFees(userId) {
  const since = new Date();
  since.setDate(since.getDate() - 60);
  const { data: txns, error } = await supabase
    .from('transactions')
    .select('id, amount_base, merchant_raw')
    .eq('user_id', userId)
    .eq('kind', 'expense')
    .gte('date', since.toISOString().slice(0, 10));
  if (error) throw error;

  const fees = (txns || []).filter((t) => FEE_RE.test(t.merchant_raw || ''));
  if (!fees.length) return [];

  const total = fees.reduce((s, t) => s + Number(t.amount_base), 0);
  if (total < 5) return [];

  const month = new Date().toISOString().slice(0, 7);
  return [{
    dedupe_key: `fees:${month}`,
    type: 'fees',
    title: `${Math.round(total)} in fees over the last 60 days`,
    body: `Bank/card fees, interest and ATM charges are the easiest money to reclaim — call your issuer or switch fee-free products. Examples: ${[...new Set(fees.map((f) => f.merchant_raw))].slice(0, 3).join(', ')}.`,
    estimated_annual_savings: Math.round(total * 6),
    evidence: { transaction_ids: fees.map((t) => t.id) },
  }];
}
