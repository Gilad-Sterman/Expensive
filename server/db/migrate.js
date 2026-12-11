import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

const { DB_URL, DB_PASSWORD, SUPABASE_SECRET } = process.env;
if (!DB_URL || !DB_PASSWORD || !SUPABASE_SECRET) {
  console.error('migrate: need DB_URL, DB_PASSWORD and SUPABASE_SECRET in server/.env');
  process.exit(1);
}

const ref = new URL(DB_URL).hostname.split('.')[0];
const connectionString = `postgresql://postgres:${DB_PASSWORD}@db.${ref}.supabase.co:5432/postgres`;

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });

const CATEGORIES = [
  { name: 'Income', color: '#22c55e' },
  {
    name: 'Food & Dining', color: '#f59e0b',
    children: [
      { name: 'Groceries', color: '#fbbf24' },
      { name: 'Restaurants', color: '#f59e0b' },
      { name: 'Coffee & Cafes', color: '#d97706' },
    ],
  },
  {
    name: 'Transport', color: '#3b82f6',
    children: [
      { name: 'Fuel', color: '#60a5fa' },
      { name: 'Public Transit', color: '#38bdf8' },
      { name: 'Rideshare & Taxi', color: '#818cf8' },
      { name: 'Parking', color: '#93c5fd' },
    ],
  },
  {
    name: 'Housing', color: '#8b5cf6',
    children: [
      { name: 'Rent & Mortgage', color: '#a78bfa' },
      { name: 'Utilities', color: '#c4b5fd' },
      { name: 'Home Maintenance', color: '#7c3aed' },
    ],
  },
  { name: 'Subscriptions & Media', color: '#ec4899' },
  {
    name: 'Shopping', color: '#14b8a6',
    children: [
      { name: 'Clothing', color: '#2dd4bf' },
      { name: 'Electronics', color: '#0d9488' },
      { name: 'Home Goods', color: '#5eead4' },
    ],
  },
  {
    name: 'Health', color: '#ef4444',
    children: [
      { name: 'Pharmacy', color: '#f87171' },
      { name: 'Medical', color: '#dc2626' },
      { name: 'Fitness', color: '#fca5a5' },
    ],
  },
  { name: 'Entertainment', color: '#a855f7' },
  {
    name: 'Travel', color: '#06b6d4',
    children: [
      { name: 'Flights', color: '#22d3ee' },
      { name: 'Hotels', color: '#67e8f9' },
    ],
  },
  { name: 'Fees & Charges', color: '#f97316' },
  { name: 'Transfers', color: '#94a3b8' },
  { name: 'Cash — Untracked', color: '#64748b' },
  { name: 'Other', color: '#9ca3af' },
];

async function seedCategories() {
  const { rows } = await client.query('select count(*)::int as n from categories where user_id is null');
  if (rows[0].n > 0) {
    console.log('seed: categories already present, skipping');
    return;
  }
  for (const cat of CATEGORIES) {
    const { rows: [parent] } = await client.query(
      'insert into categories (name, color) values ($1, $2) returning id',
      [cat.name, cat.color],
    );
    for (const child of cat.children || []) {
      await client.query(
        'insert into categories (name, parent_id, color) values ($1, $2, $3)',
        [child.name, parent.id, child.color],
      );
    }
  }
  console.log(`seed: ${CATEGORIES.length} top-level categories (+children) created`);
}

async function ensureBuckets() {
  const sb = createClient(DB_URL, SUPABASE_SECRET, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: buckets, error } = await sb.storage.listBuckets();
  if (error) throw error;
  // Keep the bucket permissive — file-type validation lives in the API layer
  // (multer fileFilter), where failures produce readable errors.
  const opts = { public: false, fileSizeLimit: 10 * 1024 * 1024, allowedMimeTypes: null };
  if (!buckets.some((b) => b.name === 'receipts')) {
    const { error: cErr } = await sb.storage.createBucket('receipts', opts);
    if (cErr) throw cErr;
    console.log('bucket "receipts" created (private)');
  } else {
    const { error: uErr } = await sb.storage.updateBucket('receipts', opts);
    if (uErr) throw uErr;
    console.log('bucket "receipts" already exists (config synced)');
  }
}

async function main() {
  const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  await client.connect();
  try {
    await client.query(sql);
    console.log('schema applied');
    await seedCategories();
    const { rows } = await client.query(
      "select table_name from information_schema.tables where table_schema='public' order by 1",
    );
    console.log('tables:', rows.map((r) => r.table_name).join(', '));
  } finally {
    await client.end();
  }
  await ensureBuckets();
}

main().catch((err) => {
  console.error('migrate failed:', err.message);
  process.exit(1);
});
