// Tiny in-memory per-shop rate limiter for the paid voice endpoints (single Render instance).
export function rateLimit({ max, windowMs }) {
  const hits = new Map(); // shopId (or IP) → timestamps
  return (req, res, next) => {
    const key = req.shopId || req.ip || 'anon';
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000))));
      return res.status(429).json({ error: 'Bahut zyada requests. Thodi der baad try karein.', code: 'rate_limited' });
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 2000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    next();
  };
}
