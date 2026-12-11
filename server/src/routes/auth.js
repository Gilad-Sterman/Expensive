import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { badRequest } from '../middleware/error.js';

const router = Router();

// signInWithPassword mutates the client's auth header — never run it on the
// shared service client or all later queries downgrade to the user's JWT.
const signIn = (email, password) =>
  createClient(config.supabaseUrl, config.supabaseSecret, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.signInWithPassword({ email, password });

// Signup/login are proxied through the server so the client never needs the
// anon key — it only ever holds the user's own session token.
router.post('/signup', async (req, res, next) => {
  try {
    const { email, password, fullName, baseCurrency } = req.body || {};
    if (!email || !password) return badRequest(res, 'email and password are required');

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName || null },
    });
    if (error) return badRequest(res, error.message);

    await supabase.from('profiles').insert({
      id: data.user.id,
      full_name: fullName || null,
      base_currency: baseCurrency || 'USD',
    });
    await supabase.from('accounts').insert({
      user_id: data.user.id,
      name: 'Cash',
      type: 'cash',
      currency: baseCurrency || 'USD',
    });

    const { data: session, error: loginErr } = await signIn(email, password);
    if (loginErr) return badRequest(res, loginErr.message);
    res.status(201).json({ user: data.user, token: session.session?.access_token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return badRequest(res, 'email and password are required');

    const { data, error } = await signIn(email, password);
    if (error) return badRequest(res, 'Invalid email or password');
    res.json({ user: data.user, token: data.session?.access_token });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();
    res.json({ user: req.user, profile });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await supabase.auth.admin.signOut(req.headers.authorization.slice(7));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
