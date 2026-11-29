import { app as defaultApp } from '../index.js';

/** Starts the app on a random port for one request and returns { status, headers, text, json }. */
export async function call(path, { json, app = defaultApp, ...options } = {}) {
  const server = app.listen(0);
  try {
    const init = json
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(json),
          ...options,
        }
      : options;
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, init);
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, headers: res.headers, text, json: parsed };
  } finally {
    server.close();
  }
}
