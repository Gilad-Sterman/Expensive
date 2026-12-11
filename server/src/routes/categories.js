import { Router } from 'express';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';

const router = Router();

// Global categories (user_id null) + the user's own.
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .or(`user_id.is.null,user_id.eq.${req.user.id}`)
      .order('name');
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, parentId, color } = req.body || {};
    if (!name) return badRequest(res, 'name is required');
    const { data, error } = await supabase
      .from('categories')
      .insert({ user_id: req.user.id, name, parent_id: parentId || null, color })
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
