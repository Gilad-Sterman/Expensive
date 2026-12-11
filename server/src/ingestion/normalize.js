import { supabase } from '../db.js';

// Strip card-network noise: terminal IDs, *references, country codes, long digit runs.
export function cleanMerchantName(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[\*#]\S*/g, ' ')
    .replace(/\b(IL|USA?|GB|INT'?L)\b/g, ' ')
    .replace(/\d{3,}/g, ' ')
    .replace(/[^\p{L}\p{N} '&.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleCase(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())
    .trim();
}

// Find-or-create the canonical merchant row. Fuzzy/pgvector matching + LLM
// cleanup can slot in here later — the cache table makes it pay-once-per-merchant.
export async function normalizeMerchant(raw) {
  const normalized = cleanMerchantName(raw);
  if (!normalized) return null;

  const { data: existing } = await supabase
    .from('merchants')
    .select('*')
    .eq('normalized_name', normalized)
    .maybeSingle();
  if (existing) return existing;

  const { data: created, error } = await supabase
    .from('merchants')
    .insert({ normalized_name: normalized, display_name: titleCase(normalized) })
    .select()
    .single();
  if (error) {
    // Lost an insert race — just fetch it.
    const { data } = await supabase.from('merchants').select('*').eq('normalized_name', normalized).single();
    return data;
  }
  return created;
}
