// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  if (status >= 500) console.error(`[error] ${req.method} ${req.path}:`, err);
  res.status(status).json({ error: err.message || 'Internal server error' });
}

export function badRequest(res, message) {
  return res.status(400).json({ error: message });
}
