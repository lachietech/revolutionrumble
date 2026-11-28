// Exact origins only: never reflect an arbitrary Origin with credentials enabled.
export function cors(origins) {
  const allowed = new Set(origins.map(value => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== value) {
      throw new Error('FRONTEND_ORIGINS must contain HTTP(S) origins without trailing slashes');
    }
    return value;
  }));
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (!origin) return next();
    if (!allowed.has(origin)) return res.status(403).json({ error: 'Origin not allowed' });
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
    });
    if (req.method === 'OPTIONS') {
      res.set({
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-CSRF-Token',
        'Access-Control-Max-Age': '600',
      });
      return res.sendStatus(204);
    }
    next();
  };
}
