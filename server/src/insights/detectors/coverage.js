import { supabase } from '../../db.js';

// Reconciliation: bank→card payment transfers should roughly equal the card's
// tracked charges for the same window. A big gap = missing statement data.
export async function detectCoverage(userId) {
  const { data: cards, error } = await supabase
    .from('accounts')
    .select('id, name')
    .eq('user_id', userId)
    .eq('type', 'credit_card');
  if (error) throw error;
  if (!cards?.length) return [];

  const since = new Date();
  since.setDate(since.getDate() - 75); // ~two billing cycles

  const candidates = [];
  for (const card of cards) {
    // eslint-disable-next-line no-await-in-loop
    const [{ data: transfers }, { data: charges }] = await Promise.all([
      supabase
        .from('transactions')
        .select('amount_base')
        .eq('user_id', userId)
        .eq('kind', 'transfer')
        .eq('counterparty_account_id', card.id)
        .gte('date', since.toISOString().slice(0, 10)),
      supabase
        .from('transactions')
        .select('id, amount_base')
        .eq('user_id', userId)
        .eq('account_id', card.id)
        .eq('kind', 'expense')
        .gte('date', since.toISOString().slice(0, 10)),
    ]);

    const paid = (transfers || []).reduce((s, t) => s + Number(t.amount_base), 0);
    const tracked = (charges || []).reduce((s, t) => s + Number(t.amount_base), 0);
    if (paid < 200) continue; // not enough bank data to judge

    const coverage = tracked / paid;
    if (coverage >= 0.85 && coverage <= 1.15) continue;

    const month = new Date().toISOString().slice(0, 7);
    candidates.push({
      dedupe_key: `coverage:${card.id}:${month}`,
      type: 'coverage',
      title: coverage < 0.85
        ? `Only ${Math.round(coverage * 100)}% of ${card.name} spending is tracked`
        : `More tracked on ${card.name} than the bank paid`,
      body: `Your bank sent ${Math.round(paid)} to this card recently, but only ${Math.round(tracked)} in card transactions is imported. ${coverage < 0.85 ? 'You\'re likely missing a statement — insights on partial data can mislead.' : 'Check for overlapping imports.'}`,
      estimated_annual_savings: null,
      evidence: { paid: Math.round(paid), tracked: Math.round(tracked), coverage: Math.round(coverage * 100) / 100 },
    });
  }
  return candidates;
}
