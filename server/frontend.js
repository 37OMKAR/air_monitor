import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { siteUrl } from './seo.js';

const ONE_YEAR = 'public, max-age=31536000, immutable';

/**
 * Serves the built single-page app: a templated index.html (canonical and social tags get the live domain),
 * long-cached hashed assets, real 404s for missing files, and the app shell for every other route.
 */
export function registerFrontend(app, distDir) {
  if (!fs.existsSync(distDir)) {
    console.warn(
      '[saans] dist/ not found: serving the API only. Run `npm run build` to build the front end.',
    );
    return;
  }
  const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const sendIndex = (req, res) =>
    res
      .set('Cache-Control', 'no-cache')
      .type('html')
      .send(template.replaceAll('{{SITE_URL}}', siteUrl(req)));

  app.get('/', sendIndex);
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '1h',
      setHeaders: (res, file) => {
        const hashedAsset = file.includes(`${path.sep}assets${path.sep}`);
        if (hashedAsset) res.set('Cache-Control', ONE_YEAR);
        else if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache');
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (path.extname(req.path)) return res.status(404).type('text/plain').send('Not found');
    return sendIndex(req, res);
  });
}
