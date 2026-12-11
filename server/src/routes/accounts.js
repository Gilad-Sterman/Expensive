import { Router } from 'express';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';
import { relinkTransfers } from '../ingestion/pipeline.js';

const router = Router();
const ACCOUNT_TYPES = ['credit_card', 'bank', 'cash', 'payment_app'];

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at');
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, type, currency, institution, last4 } = req.body || {};
    if (!name || !ACCOUNT_TYPES.includes(type)) {
      return badRequest(res, `name and type (${ACCOUNT_TYPES.join('|')}) are required`);
    }
    const { data, error } = await supabase
      .from('accounts')
      .insert({ user_id: req.user.id, name, type, currency: currency || 'USD', institution, last4 })
      .select()
      .single();
    if (error) throw error;
    // New card may resolve transfers that arrived before it existed.
    relinkTransfers(req.user.id).catch((e) => console.error('[relink]', e.message));
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { name, institution, last4, currency } = req.body || {};
    const { data, error } = await supabase
      .from('accounts')
      .update({ name, institution, last4, currency })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
