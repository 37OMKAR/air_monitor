// Security headers, API cache policy and a small per-IP rate limiter (protects the Gemini key from abuse).

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob: https://gibs.earthdata.nasa.gov",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function securityHeaders(_req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'geolocation=(self), camera=(self), accelerometer=(self), microphone=()',
    'Content-Security-Policy': CSP,
  });
  next();
}

/** API responses must never be served from a stale browser or proxy cache. */
export function noCache(_req, res, next) {
  res.set('Cache-Control', 'no-cache');
  next();
}

const MAX_TRACKED_CLIENTS = 5000;

/** Allows `max` requests per client IP and path within `windowMs`. In-memory, so it is per instance. */
export function rateLimit(max, windowMs = 60_000) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ error: 'Too many requests, try again in a minute.' });
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > MAX_TRACKED_CLIENTS) hits.clear();
    return next();
  };
}
