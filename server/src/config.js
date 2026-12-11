import 'dotenv/config';

const missing = ['DB_URL', 'SUPABASE_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  throw new Error(`Missing required env vars: ${missing.join(', ')} (see .env.example)`);
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  supabaseUrl: process.env.DB_URL,
  supabaseSecret: process.env.SUPABASE_SECRET,
  openaiKey: process.env.OPENAI_API_KEY || null,
};
