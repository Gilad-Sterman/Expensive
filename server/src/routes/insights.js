import { Router } from 'express';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';
import { runInsightEngine } from '../insights/engine.js';

const router = Router();
const STATUSES = ['new', 'seen', 'acted', 'dismissed', 'remind'];

router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = supabase
      .from('insights')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) return badRequest(res, `status must be one of ${STATUSES.join(', ')}`);
    const { data, error } = await supabase
      .from('insights')
      .update({ status })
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

// Manually (re)run the deterministic detectors.
router.post('/run', async (req, res, next) => {
  try {
    const result = await runInsightEngine(req.user.id);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
