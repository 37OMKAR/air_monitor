import express from 'express';
import compression from 'compression';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerApi } from './api.js';
import { registerFrontend } from './frontend.js';
import { securityHeaders } from './middleware.js';
import { registerSeo } from './seo.js';

export { sanitizeMembers } from './validation.js';

const distDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist');

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // behind a TLS-terminating proxy: use the real client IP for rate limiting
app.use(compression());
app.use(securityHeaders);
app.use(express.json({ limit: '4mb' }));

registerApi(app);
registerSeo(app);
registerFrontend(app, distDir);

// Always listen, even when a host (Hostinger/Passenger, PM2, a wrapper script) imports this file instead of
// running it. Only the test runner imports `app` without wanting a listener.
if (!process.env.VITEST) {
  const port = process.env.PORT || 8080;
  const onListening = () => console.log(`Saans listening on ${port} (node ${process.version})`);
  if (/^\d+$/.test(String(port))) app.listen(Number(port), '0.0.0.0', onListening);
  else app.listen(port, onListening); // some hosts (Passenger) hand over a socket path instead
  process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));
}
