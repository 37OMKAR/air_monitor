const j = async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`); return d; };
export const getSnapshot = (lat, lon, demo) => fetch(`/api/snapshot?lat=${lat}&lon=${lon}${demo ? '&demo=1' : ''}${demo ? (new URLSearchParams(location.search).get('hour') ? `&hour=${new URLSearchParams(location.search).get('hour')}` : '') : ''}`).then(j);
export const getPlan = (body) => fetch('/api/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(j);
export const postSky = (body) => fetch('/api/sky', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(j);
