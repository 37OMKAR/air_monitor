import express from 'express';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { cachedSnapshot } from './data.js';
import { makePlan, describeSky } from './gemini.js';
import { demoSnapshot } from './demo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, '../dist');
export const app = express();
app.disable('x-powered-by');
app.use(compression()); // gzip/deflate for HTML, JS, CSS, JSON
app.set('trust proxy', 1); // Cloud Run terminates TLS: use the real client IP for rate limiting
app.use((_q, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'geolocation=(self), camera=(self), accelerometer=(self), microphone=()',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob: https://gibs.earthdata.nasa.gov; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
  });
  next();
});
app.use(express.json({ limit: '4mb' }));

// Tiny per-IP rate limiter protecting the Gemini key from abuse.
const hits = new Map();
const limit = (max, windowMs = 60e3) => (req, res, next) => {
  const k = `${req.ip}:${req.path}`, now = Date.now();
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) return res.status(429).json({ error: 'Too many requests, try again in a minute.' });
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) hits.clear();
  next();
};

const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const ACT = ['rest', 'light', 'moderate', 'heavy'];
const PLACES = ['indoor_open', 'indoor_closed', 'indoor_purifier'];
const LANGS = ['en', 'hi', 'mr', 'pa'];

export function sanitizeMembers(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 8) return null;
  const out = [];
  for (const [i, m] of raw.entries()) {
    const age = num(m.age, 0, 110), start = num(m.startHour, 0, 23), dur = num(m.durationH, 1, 6);
    if (age == null || start == null || dur == null || !ACT.includes(m.activity)) return null;
    out.push({ id: String(m.id ?? i).slice(0, 20), name: String(m.name || `Person ${i + 1}`).slice(0, 30), age: Math.round(age), startHour: Math.round(start), durationH: Math.round(dur), activity: m.activity, homePlace: PLACES.includes(m.homePlace) ? m.homePlace : 'indoor_closed' });
  }
  return out;
}

app.use('/api', (_q, res, next) => { res.set('Cache-Control', 'no-cache'); next(); });
app.get('/healthz', (_q, r) => r.json({ ok: true }));

app.get('/api/snapshot', limit(30), async (req, res) => {
  const lat = num(req.query.lat, -90, 90), lon = num(req.query.lon, -180, 180);
  if (lat == null || lon == null) return res.status(400).json({ error: 'lat/lon required' });
  if (req.query.demo === '1') return res.json(demoSnapshot(lat, lon, req.query.hour == null ? null : Number(req.query.hour)));
  try { res.json(await cachedSnapshot(lat, lon)); } catch (e) { console.error(e); res.status(502).json({ error: e.message }); }
});

app.post('/api/plan', limit(10), async (req, res) => {
  const { lat, lon, lang, members: raw, demo } = req.body || {};
  const la = num(lat, -90, 90), lo = num(lon, -180, 180), members = sanitizeMembers(raw);
  if (la == null || lo == null || !members) return res.status(400).json({ error: 'Invalid lat/lon/members' });
  try { res.json(await makePlan({ snapshot: demo ? demoSnapshot(la, lo) : await cachedSnapshot(la, lo), members, lang: LANGS.includes(lang) ? lang : 'en' })); }
  catch (e) { console.error(e); res.status(502).json({ error: e.message }); }
});

app.post('/api/sky', limit(6), async (req, res) => {
  const { imageBase64, mime, lang, hazeScore, hazeLabel } = req.body || {};
  if (typeof imageBase64 !== 'string' || imageBase64.length > 3_000_000) return res.status(400).json({ error: 'image missing or too large' });
  try { res.json(await describeSky({ imageBase64, mime: ['image/jpeg', 'image/png', 'image/webp'].includes(mime) ? mime : 'image/jpeg', lang: LANGS.includes(lang) ? lang : 'en', hazeScore, hazeLabel: String(hazeLabel || 'unknown').slice(0, 20) })); }
  catch (e) { console.error(e); res.status(502).json({ error: e.message }); }
});

const SITE_URL = (process.env.SITE_URL || 'https://lonewolf37.sustainability.ind.in').replace(/\/$/, '');
const siteUrl = (req) => (process.env.SITE_URL ? SITE_URL : `${req.protocol}://${req.get('host')}`);

// Discovery files for search engines and AI assistants. They are served by the app itself so they always match the live domain.
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n\n# AI crawlers are welcome: this is a public, free information app.\nUser-agent: GPTBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: Claude-User\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Google-Extended\nAllow: /\nUser-agent: Applebot-Extended\nAllow: /\n\nSitemap: ${siteUrl(req)}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (req, res) => {
  const u = siteUrl(req);
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${u}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>\n  <url><loc>${u}/llms.txt</loc><changefreq>monthly</changefreq></url>\n</urlset>\n`);
});
app.get('/llms.txt', (req, res) => {
  const u = siteUrl(req);
  res.type('text/plain; charset=utf-8').send(`# Saans – Family Breath Budget

> Saans is a free, mobile-first web app that turns satellite and weather data into an air-quality plan for each member of a family: when to step out, how much PM2.5 each person breathes, and what that equals in cigarettes.

Live app: ${u}/
Demo with synthetic data (no sign-in, no keys): ${u}/?demo=1
Source code: https://github.com/37OMKAR/air_monitor

## What it does
- Hourly PM2.5 (Open-Meteo / CAMS), corrected with the nearest OpenAQ station when available.
- Ventilation index (boundary-layer height x wind): marks hours when smog is trapped and the best two-hour window to go outside.
- Upwind smoke: NASA FIRMS fire detections (VIIRS NOAA-20/21, MODIS) within 30 degrees of the 850 hPa upwind bearing and 400 km, with an arrival estimate. Counts are lower bounds.
- Per-person plans: dose = concentration x place factor x breathing rate x hours; cigarette equivalent = dose / (22 ug/m3 x 16 m3).
- Room calculator for closed windows and air purifiers; a trips ledger comparing emissions with what you breathe; a camera "Sky Check" haze score.
- Languages: English, Hindi, Marathi, Punjabi; voice read-aloud; WhatsApp share card.

## How it is built
React, Vite, Tailwind, Leaflet; Node/Express backend; Gemini function calling over deterministic, unit-tested modules. All numbers come from the tested modules, never from the language model.

## Limits
Estimates for information only, not medical advice. Fire counts are lower bounds. Model PM2.5 can differ from ground sensors.
`);
});

if (fs.existsSync(dist)) {
  // index.html is a template: {{SITE_URL}} is filled in so canonical and social tags match the live domain.
  const indexTpl = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const sendIndex = (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(indexTpl.replaceAll('{{SITE_URL}}', siteUrl(req)));
  app.get('/', sendIndex);
  app.use(express.static(dist, {
    index: false, maxAge: '1h',
    setHeaders: (res, file) => {
      if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable'); // content-hashed filenames
      else if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache');
    },
  }));
  // Unknown file-like paths are real 404s (not the app); everything else is the single-page app.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (path.extname(req.path)) return res.status(404).type('text/plain').send('Not found');
    return sendIndex(req, res);
  });
}

// Always listen, even when a host (Hostinger/Passenger, PM2, a wrapper script) imports this file instead of running it.
// Only the test runner imports `app` without wanting a listener.
if (!process.env.VITEST) {
  const raw = process.env.PORT || 8080;
  const log = () => console.log(`Saans listening on ${raw} (node ${process.version})`);
  if (/^\d+$/.test(String(raw))) app.listen(Number(raw), '0.0.0.0', log); // normal TCP port
  else app.listen(raw, log); // some hosts (Passenger) hand over a socket path instead
  process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));
}
