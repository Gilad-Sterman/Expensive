import { Router } from 'express';
import multer from 'multer';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';
import { detectAndParse } from '../ingestion/adapters/registry.js';
import { ingestTransactions, relinkTransfers } from '../ingestion/pipeline.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('imports')
      .select('*, accounts(name, type)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    const { account_id, source_type = 'card_statement' } = req.body || {};
    if (!req.file) return badRequest(res, 'file is required');
    if (!account_id) return badRequest(res, 'account_id is required');

    const { data: account } = await supabase
      .from('accounts')
      .select('id, type, currency')
      .eq('id', account_id)
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (!account) return badRequest(res, 'unknown account');

    // Source derives from the account type — a bank account's file is a bank
    // statement regardless of what the client labeled it.
    const effectiveSource = account.type === 'bank' ? 'bank_statement' : source_type;

    const { data: importRow, error: impErr } = await supabase
      .from('imports')
      .insert({ user_id: req.user.id, account_id, source_type: effectiveSource, filename: req.file.originalname, status: 'processing' })
      .select()
      .single();
    if (impErr) throw impErr;

    console.log(`[imports] "${req.file.originalname}" → account ${account_id} (${account.type})`);
    try {
      const rows = await detectAndParse(req.file.originalname, req.file.buffer);
      console.log(`[imports] parsed ${rows.length} rows`);
      const result = await ingestTransactions({
        userId: req.user.id,
        accountId: account_id,
        accountCurrency: account.currency,
        rows,
        source: effectiveSource,
      });
      const relinked = await relinkTransfers(req.user.id);
      console.log(`[imports] done: ${result.inserted} inserted, ${result.skipped} dupes skipped, ${relinked} transfers linked`);
      await supabase
        .from('imports')
        .update({
          status: 'done',
          row_count: rows.length,
          inserted_count: result.inserted,
          skipped_dupes: result.skipped,
        })
        .eq('id', importRow.id);
      res.json({ data: { import_id: importRow.id, parsed: rows.length, ...result } });
    } catch (parseErr) {
      console.error(`[imports] failed for "${req.file.originalname}":`, parseErr.message);
      await supabase
        .from('imports')
        .update({ status: 'failed', error: { message: parseErr.message } })
        .eq('id', importRow.id);
      throw parseErr;
    }
  } catch (err) {
    next(err);
  }
});

export default router;
