import { Router } from 'express';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';
import { hashBase } from '../ingestion/dedupe.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { account_id, category_id, kind, from, to, q, page = 1, limit = 50 } = req.query;
    let query = supabase
      .from('transactions')
      .select('*, merchants(display_name, normalized_name), categories(name, color)', { count: 'exact' })
      .eq('user_id', req.user.id)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (account_id) query = query.eq('account_id', account_id);
    if (category_id) query = query.eq('category_id', category_id);
    if (kind) query = query.eq('kind', kind);
    if (from) query = query.gte('date', from);
    if (to) query = query.lte('date', to);
    if (q) query = query.ilike('merchant_raw', `%${q}%`);

    const { data, count, error } = await query;
    if (error) throw error;
    res.json({ data, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) {
    next(err);
  }
});

// Manual / cash quick-entry.
router.post('/', async (req, res, next) => {
  try {
    const {
      account_id, date, amount, currency = 'USD', kind = 'expense',
      merchant, category_id, notes, counterparty_account_id,
    } = req.body || {};
    if (!account_id || !date || amount == null || !merchant) {
      return badRequest(res, 'account_id, date, amount and merchant are required');
    }
    const { data: merchantRow } = await supabase
      .from('merchants')
      .upsert({ normalized_name: String(merchant).toUpperCase().trim(), display_name: merchant }, { onConflict: 'normalized_name' })
      .select()
      .single();

    const row = {
      user_id: req.user.id,
      account_id,
      date,
      amount_original: amount,
      currency,
      amount_base: amount,
      kind,
      merchant_raw: merchant,
      merchant_id: merchantRow?.id ?? null,
      category_id: category_id || null,
      counterparty_account_id: counterparty_account_id || null,
      source: 'manual',
      notes: notes || null,
      dedup_hash: `${hashBase(account_id, { date, amount_base: amount, description: merchant })}:manual:${Date.now()}`,
    };
    const { data, error } = await supabase.from('transactions').insert(row).select().single();
    if (error) throw error;
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

// Fixing a category teaches the rule engine for next time.
router.patch('/:id/category', async (req, res, next) => {
  try {
    const { category_id } = req.body || {};
    if (!category_id) return badRequest(res, 'category_id is required');

    const { data: txn, error: fetchErr } = await supabase
      .from('transactions')
      .select('id, merchant_id')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .single();
    if (fetchErr) throw fetchErr;

    const { error } = await supabase
      .from('transactions')
      .update({ category_id })
      .eq('id', txn.id);
    if (error) throw error;

    if (txn.merchant_id) {
      await supabase
        .from('user_category_rules')
        .upsert(
          { user_id: req.user.id, merchant_id: txn.merchant_id, category_id },
          { onConflict: 'user_id,merchant_id' },
        );
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
