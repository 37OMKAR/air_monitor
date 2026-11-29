// Thin client for the Saans backend. Every call resolves to parsed JSON or throws an Error with a readable message.
async function request(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const postJson = (path, body) =>
  request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/** In demo mode the page URL may pin the time of day (?hour=15), which is forwarded to the server. */
export function getSnapshot(lat, lon, demo) {
  const params = new URLSearchParams({ lat, lon });
  if (demo) {
    params.set('demo', '1');
    const hour = new URLSearchParams(location.search).get('hour');
    if (hour) params.set('hour', hour);
  }
  return request(`/api/snapshot?${params}`);
}

export const getPlan = (body) => postJson('/api/plan', body);
export const postSky = (body) => postJson('/api/sky', body);
