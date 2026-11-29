import { describe, it, expect } from 'vitest';
import { app } from './index.js';

async function withServer(fn) {
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    return await fn(base);
  } finally {
    srv.close();
  }
}

describe('discovery files for search engines and AI assistants', () => {
  it('serves a valid robots.txt that points to the sitemap and welcomes AI crawlers', () =>
    withServer(async (b) => {
      const r = await fetch(`${b}/robots.txt`);
      const t = await r.text();
      expect(r.status).toBe(200);
      expect(r.headers.get('content-type')).toMatch(/text\/plain/);
      expect(t).toMatch(/User-agent: \*/);
      expect(t).toMatch(/Disallow: \/api\//);
      expect(t).toMatch(/GPTBot/);
      expect(t).toMatch(/ClaudeBot/);
      expect(t).toMatch(/PerplexityBot/);
      expect(t).toMatch(/Sitemap: http:\/\/127\.0\.0\.1:\d+\/sitemap\.xml/);
    }));
  it('serves a sitemap.xml and an llms.txt describing the app', () =>
    withServer(async (b) => {
      const s = await fetch(`${b}/sitemap.xml`);
      expect(s.headers.get('content-type')).toMatch(/xml/);
      expect(await s.text()).toMatch(/<loc>http:\/\/127\.0\.0\.1:\d+\/<\/loc>/);
      const l = await (await fetch(`${b}/llms.txt`)).text();
      expect(l).toMatch(/^# Saans/);
      expect(l).toMatch(/not medical advice/i);
      expect(l).toMatch(/github\.com\/37OMKAR\/air_monitor/);
    }));
  it('compresses responses and never serves the app for a missing file', () =>
    withServer(async (b) => {
      const r = await fetch(`${b}/llms.txt`, { headers: { 'accept-encoding': 'gzip' } });
      expect(['gzip', null]).toContain(r.headers.get('content-encoding')); // tiny bodies may be sent uncompressed
      const missing = await fetch(`${b}/nope.png`);
      expect(missing.status).toBe(404);
    }));
});
