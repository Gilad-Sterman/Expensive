import { supabase } from '../../db.js';

// ATM withdrawals minus tracked cash expenses = untracked cash.
export async function detectCashLeakage(userId) {
  const { data: accounts, error: aErr } = await supabase
    .from('accounts')
    .select('id')
    .eq('user_id', userId)
    .eq('type', 'cash');
  if (aErr) throw aErr;
  const cashIds = (accounts || []).map((a) => a.id);
  if (!cashIds.length) return [];

  const { data: txns, error } = await supabase
    .from('transactions')
    .select('amount_base, kind, account_id, counterparty_account_id')
    .eq('user_id', userId)
    .or(`account_id.in.(${cashIds.join(',')}),counterparty_account_id.in.(${cashIds.join(',')})`);
  if (error) throw error;

  let balance = 0;
  for (const t of txns || []) {
    const acctIsCash = cashIds.includes(t.account_id);
    const cpIsCash = cashIds.includes(t.counterparty_account_id);
    if (t.kind === 'transfer') {
      if (cpIsCash && !acctIsCash) balance += Number(t.amount_base);
      else if (acctIsCash && !cpIsCash) balance -= Number(t.amount_base);
    } else if (acctIsCash) {
      balance += t.kind === 'income' ? Number(t.amount_base) : -Number(t.amount_base);
    }
  }
  balance = Math.round(balance * 100) / 100;
  if (balance < 50) return [];

  const month = new Date().toISOString().slice(0, 7);
  return [{
    dedupe_key: `cash_leakage:${month}`,
    type: 'cash_leakage',
    title: `${balance} in cash is unaccounted for`,
    body: `Your ATM withdrawals exceed your logged cash spending. Log the missing expenses (or move small purchases to card) — untracked cash is where budgets quietly leak.`,
    estimated_annual_savings: Math.round(balance * 2),
    evidence: { untracked_balance: balance },
  }];
}
