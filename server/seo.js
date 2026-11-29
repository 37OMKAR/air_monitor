// Discovery files for search engines and AI assistants. The app serves them itself, so they always match the live domain.

const DEFAULT_SITE_URL = 'https://lonewolf37.sustainability.ind.in';

const AI_CRAWLERS = [
  'GPTBot',
  'ChatGPT-User',
  'OAI-SearchBot',
  'ClaudeBot',
  'Claude-User',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
];

/** Public base URL: the SITE_URL setting when present, otherwise whatever host the request came in on. */
export function siteUrl(req) {
  const configured = process.env.SITE_URL;
  if (configured) return configured.replace(/\/$/, '');
  return req.get('host') ? `${req.protocol}://${req.get('host')}` : DEFAULT_SITE_URL;
}

export function robotsTxt(base) {
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /api/', ''];
  lines.push('# AI crawlers are welcome: this is a public, free information app.');
  for (const bot of AI_CRAWLERS) lines.push(`User-agent: ${bot}`, 'Allow: /');
  lines.push('', `Sitemap: ${base}/sitemap.xml`, '');
  return lines.join('\n');
}

export function sitemapXml(base) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${base}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    `  <url><loc>${base}/llms.txt</loc><changefreq>monthly</changefreq></url>`,
    '</urlset>',
    '',
  ].join('\n');
}

export const llmsTxt = (base) => `# Saans – Family Breath Budget

> Saans is a free, mobile-first web app that turns satellite and weather data into an air-quality plan for each member of a family: when to step out, how much PM2.5 each person breathes, and what that equals in cigarettes.

Live app: ${base}/
Demo with synthetic data (no sign-in, no keys): ${base}/?demo=1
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
`;

export function registerSeo(app) {
  app.get('/robots.txt', (req, res) => res.type('text/plain').send(robotsTxt(siteUrl(req))));
  app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(sitemapXml(siteUrl(req))));
  app.get('/llms.txt', (req, res) =>
    res.type('text/plain; charset=utf-8').send(llmsTxt(siteUrl(req))),
  );
}
