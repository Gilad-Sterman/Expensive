import { Router } from 'express';
import { supabase } from '../db.js';

const router = Router();

// GET /api/dashboard/summary?month=YYYY-MM
router.get('/summary', async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const from = `${month}-01`;
    const to = `${month}-31`;

    const [{ data: txns, error: tErr }, { data: accounts, error: aErr }, { data: insights, error: iErr }] =
      await Promise.all([
        supabase
          .from('transactions')
          .select('id, date, amount_base, kind, category_id, account_id, merchant_raw, categories(name, color)')
          .eq('user_id', req.user.id)
          .gte('date', from)
          .lte('date', to),
        supabase.from('accounts').select('id, name, type, currency').eq('user_id', req.user.id),
        supabase
          .from('insights')
          .select('id, type, title, estimated_annual_savings, status')
          .eq('user_id', req.user.id)
          .eq('status', 'new')
          .order('estimated_annual_savings', { ascending: false })
          .limit(5),
      ]);
    if (tErr) throw tErr;
    if (aErr) throw aErr;
    if (iErr) throw iErr;

    const expenses = txns.filter((t) => t.kind === 'expense');
    const income = txns.filter((t) => t.kind === 'income');

    const byCategory = {};
    for (const t of expenses) {
      const name = t.categories?.name || 'Uncategorized';
      byCategory[name] = (byCategory[name] || 0) + Number(t.amount_base);
    }
    const topCategories = Object.entries(byCategory)
      .map(([name, total]) => ({ name, total: Math.round(total * 100) / 100 }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);

    // Cash wallet balance = all-time transfers into cash accounts − cash expenses.
    const cashIds = accounts.filter((a) => a.type === 'cash').map((a) => a.id);
    let untrackedCash = 0;
    if (cashIds.length) {
      const { data: cashTxns } = await supabase
        .from('transactions')
        .select('amount_base, kind, account_id, counterparty_account_id')
        .eq('user_id', req.user.id)
        .or(`account_id.in.(${cashIds.join(',')}),counterparty_account_id.in.(${cashIds.join(',')})`);
      // Transfers are recorded once, on the SOURCE account (counterparty = destination).
      for (const t of cashTxns || []) {
        const acctIsCash = cashIds.includes(t.account_id);
        const cpIsCash = cashIds.includes(t.counterparty_account_id);
        if (t.kind === 'transfer') {
          if (cpIsCash && !acctIsCash) untrackedCash += Number(t.amount_base);
          else if (acctIsCash && !cpIsCash) untrackedCash -= Number(t.amount_base);
        } else if (acctIsCash) {
          untrackedCash += t.kind === 'income' ? Number(t.amount_base) : -Number(t.amount_base);
        }
      }
      untrackedCash = Math.max(0, Math.round(untrackedCash * 100) / 100);
    }

    res.json({
      data: {
        month,
        spend_total: round2(expenses.reduce((s, t) => s + Number(t.amount_base), 0)),
        income_total: round2(income.reduce((s, t) => s + Number(t.amount_base), 0)),
        transaction_count: txns.length,
        top_categories: topCategories,
        untracked_cash: untrackedCash,
        new_insights: insights || [],
        accounts: accounts || [],
      },
    });
  } catch (err) {
    next(err);
  }
});

function round2(n) {
  return Math.round(n * 100) / 100;
}

export default router;
