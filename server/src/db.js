import { createClient } from '@supabase/supabase-js';
import { config } from './config.js';

// Service-role client — bypasses RLS. Access control is enforced in route
// handlers by always scoping queries to req.user.id.
export const supabase = createClient(config.supabaseUrl, config.supabaseSecret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
