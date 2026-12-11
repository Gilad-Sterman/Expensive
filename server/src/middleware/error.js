// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const msg = err.message || 'Internal server error';
  if (status >= 500) console.error(`[error] ${req.method} ${req.path}:`, err);
  else console.log(`[warn] ${req.method} ${req.path} → ${status}: ${msg}`);
  res.status(status).json({ error: msg });
}

export function badRequest(res, message) {
  return res.status(400).json({ error: message });
}
