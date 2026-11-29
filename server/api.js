import { cachedSnapshot } from './snapshot.js';
import { describeSky, makePlan } from './ai/plan.js';
import { demoSnapshot } from './demo.js';
import { noCache, rateLimit } from './middleware.js';
import {
  MAX_IMAGE_CHARS,
  num,
  pickImageType,
  pickLanguage,
  sanitizeMembers,
} from './validation.js';

const fail = (res, error) => {
  console.error(error);
  res.status(502).json({ error: error.message });
};

/** Registers /healthz and the JSON API. */
export function registerApi(app) {
  app.use('/api', noCache);
  app.get('/healthz', (_req, res) => res.json({ ok: true }));

  app.get('/api/snapshot', rateLimit(30), async (req, res) => {
    const lat = num(req.query.lat, -90, 90);
    const lon = num(req.query.lon, -180, 180);
    if (lat == null || lon == null) return res.status(400).json({ error: 'lat/lon required' });
    if (req.query.demo === '1') {
      const hour = req.query.hour == null ? null : Number(req.query.hour);
      return res.json(demoSnapshot(lat, lon, hour));
    }
    try {
      return res.json(await cachedSnapshot(lat, lon));
    } catch (e) {
      return fail(res, e);
    }
  });

  app.post('/api/plan', rateLimit(10), async (req, res) => {
    const { lat, lon, lang, members: raw, demo } = req.body || {};
    const latitude = num(lat, -90, 90);
    const longitude = num(lon, -180, 180);
    const members = sanitizeMembers(raw);
    if (latitude == null || longitude == null || !members) {
      return res.status(400).json({ error: 'Invalid lat/lon/members' });
    }
    try {
      const snapshot = demo
        ? demoSnapshot(latitude, longitude)
        : await cachedSnapshot(latitude, longitude);
      return res.json(await makePlan({ snapshot, members, lang: pickLanguage(lang) }));
    } catch (e) {
      return fail(res, e);
    }
  });

  app.post('/api/sky', rateLimit(6), async (req, res) => {
    const { imageBase64, mime, lang, hazeScore, hazeLabel } = req.body || {};
    if (typeof imageBase64 !== 'string' || imageBase64.length > MAX_IMAGE_CHARS) {
      return res.status(400).json({ error: 'image missing or too large' });
    }
    try {
      return res.json(
        await describeSky({
          imageBase64,
          mime: pickImageType(mime),
          lang: pickLanguage(lang),
          hazeScore,
          hazeLabel: String(hazeLabel || 'unknown').slice(0, 20),
        }),
      );
    } catch (e) {
      return fail(res, e);
    }
  });
}
