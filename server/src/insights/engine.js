import { supabase } from '../db.js';
import { detectRecurring } from './detectors/recurring.js';
import { detectPriceCreep } from './detectors/priceCreep.js';
import { detectSmallLeakage } from './detectors/leakage.js';
import { detectFees } from './detectors/fees.js';
import { detectCashLeakage } from './detectors/cashLeakage.js';
import { detectCoverage } from './detectors/coverage.js';

const DETECTORS = [detectRecurring, detectPriceCreep, detectSmallLeakage, detectFees, detectCashLeakage, detectCoverage];

// Deterministic detectors emit InsightCandidates { dedupe_key, type, title,
// body, estimated_annual_savings, evidence }. dedupe_key makes reruns idempotent.
export async function runInsightEngine(userId) {
  const candidates = [];
  for (const detector of DETECTORS) {
    try {
      // eslint-disable-next-line no-await-in-loop
      candidates.push(...(await detector(userId)));
    } catch (err) {
      console.error(`[insights] detector failed:`, err.message);
    }
  }

  if (!candidates.length) return { generated: 0 };

  const rows = candidates.map((c) => ({ ...c, user_id: userId, status: 'new' }));
  const { data, error } = await supabase
    .from('insights')
    .upsert(rows, { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true })
    .select('id');
  if (error) throw error;
  return { generated: data?.length ?? 0, candidates: candidates.length };
}
