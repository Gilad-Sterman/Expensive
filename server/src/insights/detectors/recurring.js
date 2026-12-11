import { supabase } from '../../db.js';

// Group same-merchant expenses, test periodicity, upsert recurring_items.
// Emits one insight summarizing monthly commitments.
const CADENCES = [
  { name: 'weekly', minDays: 5, maxDays: 9, perYear: 52 },
  { name: 'monthly', minDays: 25, maxDays: 35, perYear: 12 },
  { name: 'quarterly', minDays: 80, maxDays: 100, perYear: 4 },
  { name: 'annual', minDays: 350, maxDays: 380, perYear: 1 },
];

function cadenceFor(dates) {
  if (dates.length < 3) return null;
  const gaps = [];
  for (let i = 1; i < dates.length; i += 1) {
    gaps.push((new Date(dates[i]) - new Date(dates[i - 1])) / 86400000);
  }
  const median = gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  return CADENCES.find((c) => median >= c.minDays && median <= c.maxDays) || null;
}

export async function detectRecurring(userId) {
  const { data: txns, error } = await supabase
    .from('transactions')
    .select('date, amount_base, merchant_id, merchants(display_name, normalized_name)')
    .eq('user_id', userId)
    .eq('kind', 'expense')
    .not('merchant_id', 'is', null)
    .order('date');
  if (error) throw error;
  if (!txns?.length) return [];

  const byMerchant = {};
  for (const t of txns) (byMerchant[t.merchant_id] ||= []).push(t);

  let monthlyTotal = 0;
  const found = [];
  for (const [merchantId, list] of Object.entries(byMerchant)) {
    const dates = list.map((t) => t.date);
    const cadence = cadenceFor(dates);
    if (!cadence) continue;

    const amounts = list.map((t) => Math.abs(Number(t.amount_base)));
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const variance = amounts.reduce((s, a) => s + Math.abs(a - avg), 0) / amounts.length;
    if (avg === 0 || variance / avg > 0.2) continue; // too irregular to be a subscription

    const name = list[0].merchants?.display_name || 'Unknown';
    const nextExpected = new Date(dates[dates.length - 1]);
    nextExpected.setDate(nextExpected.getDate() + (365 / cadence.perYear));

    // eslint-disable-next-line no-await-in-loop
    await supabase.from('recurring_items').upsert({
      user_id: userId,
      merchant_id: merchantId,
      expected_amount: Math.round(avg * 100) / 100,
      cadence: cadence.name,
      next_expected_date: nextExpected.toISOString().slice(0, 10),
      status: 'active',
    }, { onConflict: 'user_id,merchant_id' });

    monthlyTotal += avg * (cadence.perYear / 12);
    found.push(name);
  }

  if (!found.length) return [];
  const month = new Date().toISOString().slice(0, 7);
  return [{
    dedupe_key: `recurring_total:${month}`,
    type: 'recurring_total',
    title: `${found.length} recurring charges detected`,
    body: `${found.slice(0, 5).join(', ')}${found.length > 5 ? ` and ${found.length - 5} more` : ''} — about ${Math.round(monthlyTotal)}/mo in commitments. Review the Subscriptions tab and cancel what you don't use.`,
    estimated_annual_savings: null,
    evidence: { merchants: found },
  }];
}
