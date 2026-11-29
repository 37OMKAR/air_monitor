import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { registerFrontend } from './frontend.js';
import { call } from './testing/http.js';

let dist;
let app;

beforeAll(() => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'saans-dist-'));
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.writeFileSync(
    path.join(dist, 'index.html'),
    '<link rel="canonical" href="{{SITE_URL}}/"><div id="root"></div>',
  );
  fs.writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  app = express();
  registerFrontend(app, dist);
});
afterAll(() => fs.rmSync(dist, { recursive: true, force: true }));

describe('registerFrontend', () => {
  it('serves index.html with the live address filled into the template, never cached', async () => {
    const res = await call('/', { app });
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/href="http:\/\/127\.0\.0\.1:\d+\/"/);
    expect(res.text).not.toContain('{{SITE_URL}}');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(res.headers.get('content-type')).toMatch(/html/);
  });

  it('caches content-hashed assets for a year', async () => {
    const res = await call('/assets/app-abc123.js', { app });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });

  it('serves other static files with a short cache', async () => {
    const res = await call('/favicon.svg', { app });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toMatch(/max-age=3600/);
  });

  it('answers 404 for a missing file instead of the app', async () => {
    const res = await call('/missing.png', { app });
    expect(res.status).toBe(404);
    expect(res.text).toBe('Not found');
  });

  it('serves the app for client-side routes', async () => {
    const res = await call('/some/route', { app });
    expect(res.status).toBe(200);
    expect(res.text).toContain('id="root"');
  });

  it('leaves unknown API paths to the API (not the app)', async () => {
    const res = await call('/api/nothing', { app });
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('id="root"');
  });

  it('only answers GET for the app shell', async () => {
    const res = await call('/some/route', { app, method: 'POST' });
    expect(res.status).toBe(404);
  });

  it('warns, and serves nothing, when there is no build output', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bare = express();
    registerFrontend(bare, path.join(dist, 'does-not-exist'));
    expect((await call('/', { app: bare })).status).toBe(404);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('npm run build'));
  });
});
