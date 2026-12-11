import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { errorHandler } from './middleware/error.js';
import { requestLogger } from './middleware/logger.js';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/accounts.js';
import categoryRoutes from './routes/categories.js';
import transactionRoutes from './routes/transactions.js';
import importRoutes from './routes/imports.js';
import receiptRoutes from './routes/receipts.js';
import insightRoutes from './routes/insights.js';
import recurringRoutes from './routes/recurring.js';
import budgetRoutes from './routes/budgets.js';
import dashboardRoutes from './routes/dashboard.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(requestLogger);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/auth', authRoutes);
app.use('/api/accounts', requireAuth, accountRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);
app.use('/api/imports', requireAuth, importRoutes);
app.use('/api/receipts', requireAuth, receiptRoutes);
app.use('/api/insights', requireAuth, insightRoutes);
app.use('/api/recurring', requireAuth, recurringRoutes);
app.use('/api/budgets', requireAuth, budgetRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);

// Serve built client in production (client builds into server/public)
const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, '..', 'public');
app.use(express.static(publicDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
  const indexHtml = path.join(publicDir, 'index.html');
  if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
  return res.status(200).json({ ok: true, hint: 'client not built — run npm run build:deploy' });
});

app.use(errorHandler);

export default app;
