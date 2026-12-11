import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { supabase } from '../db.js';
import { badRequest } from '../middleware/error.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return badRequest(res, 'file is required');

    const ext = (req.file.originalname.split('.').pop() || 'jpg').toLowerCase();
    const storagePath = `${req.user.id}/${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from('receipts')
      .upload(storagePath, req.file.buffer, { contentType: req.file.mimetype });
    if (upErr) throw upErr;

    const { data, error } = await supabase
      .from('receipts')
      .insert({ user_id: req.user.id, storage_path: storagePath, ocr_status: 'pending' })
      .select()
      .single();
    if (error) throw error;

    // TODO: trigger vision-OCR job → parsed JSON → suggested transaction.
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
});

export default router;
