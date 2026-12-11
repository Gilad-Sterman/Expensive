import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';

const router = Router();

const ACCEPTED = /^image\/|application\/pdf/;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ACCEPTED.test(file.mimetype)) return cb(null, true);
    cb(new Error(`Unsupported file type "${file.mimetype}" — photos and PDFs only`));
  },
});

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('receipts')
      .select('id, ocr_status, parsed, created_at')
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
    if (!req.file) return badRequest(res, 'file is required');

    const { originalname, mimetype, size } = req.file;
    console.log(`[receipts] upload "${originalname}" (${mimetype}, ${(size / 1024).toFixed(0)}KB)`);

    const ext = (originalname.split('.').pop() || 'jpg').toLowerCase();
    const storagePath = `${req.user.id}/${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from('receipts')
      .upload(storagePath, req.file.buffer, { contentType: mimetype });
    if (upErr) {
      console.error(`[receipts] storage upload failed: ${upErr.message}`);
      throw upErr;
    }

    const { data, error } = await supabase
      .from('receipts')
      .insert({ user_id: req.user.id, storage_path: storagePath, ocr_status: 'pending' })
      .select()
      .single();
    if (error) throw error;

    console.log(`[receipts] stored → ${storagePath} (receipt ${data.id})`);
    // TODO: trigger vision-OCR job → parsed JSON → suggested transaction.
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
