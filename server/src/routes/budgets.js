import { Router } from 'express';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('budgets')
      .select('*, categories(name, color, parent_id)')
      .eq('user_id', req.user.id);
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const { category_id, monthly_limit } = req.body || {};
    if (!category_id || monthly_limit == null) {
      return badRequest(res, 'category_id and monthly_limit are required');
    }
    const { data, error } = await supabase
      .from('budgets')
      .upsert(
        { user_id: req.user.id, category_id, monthly_limit },
        { onConflict: 'user_id,category_id' },
      )
      .select()
      .single();
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
