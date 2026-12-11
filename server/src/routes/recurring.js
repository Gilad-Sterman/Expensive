import { Router } from 'express';
import { supabase } from '../db.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('recurring_items')
      .select('*, merchants(display_name, normalized_name)')
      .eq('user_id', req.user.id)
      .order('next_expected_date', { ascending: true, nullsFirst: false });
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
