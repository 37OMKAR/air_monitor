const j = async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`); return d; };
export const getSnapshot = (lat, lon) => fetch(`/api/snapshot?lat=${lat}&lon=${lon}`).then(j);
export const getPlan = (body) => fetch('/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(j);
export const postSky = (body) => fetch('/api/sky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(j);
