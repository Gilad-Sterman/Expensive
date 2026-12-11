import { supabase } from '../../db.js';

// Same recurring merchant charging more over time.
export async function detectPriceCreep(userId) {
  const { data: items, error } = await supabase
    .from('recurring_items')
    .select('merchant_id, cadence, expected_amount, merchants(display_name)')
    .eq('user_id', userId)
    .eq('status', 'active');
  if (error) throw error;
  if (!items?.length) return [];

  const candidates = [];
  const month = new Date().toISOString().slice(0, 7);
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop
    const { data: txns } = await supabase
      .from('transactions')
      .select('id, date, amount_base')
      .eq('user_id', userId)
      .eq('merchant_id', item.merchant_id)
      .eq('kind', 'expense')
      .order('date');
    if (!txns || txns.length < 3) continue;

    const first = Number(txns[0].amount_base);
    const last = Number(txns[txns.length - 1].amount_base);
    const rise = last - first;
    if (first <= 0 || rise / first < 0.08) continue; // <8% — noise

    const perYear = { weekly: 52, monthly: 12, quarterly: 4, annual: 1 }[item.cadence] || 12;
    candidates.push({
      dedupe_key: `price_creep:${item.merchant_id}:${month}`,
      type: 'price_creep',
      title: `${item.merchants?.display_name || 'A subscription'} got more expensive`,
      body: `Went from ${first.toFixed(2)} to ${last.toFixed(2)} per charge — that's +${Math.round(rise * perYear)}/yr. Worth a downgrade, cancellation, or a retention-discount call.`,
      estimated_annual_savings: Math.round(rise * perYear),
      evidence: { transaction_ids: txns.map((t) => t.id) },
    });
  }
  return candidates;
}
