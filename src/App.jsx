import React, { Suspense, lazy, useEffect, useState } from 'react';
import { t, LANGS } from './i18n.js';
import { getSnapshot, getPlan } from './api.js';
import { useGeo, useMotion } from './hooks.js';
import { Setup, Strip, Live, PlanCards, ShareModal, RoomCalc, SkyCheck, Ledger } from './components.jsx';

const MapView = lazy(() => import('./components/MapView.jsx').then((m) => ({ default: m.MapView }))); // Leaflet loads only when the map is shown
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

const DEMO_FAMILY = [
  { id: 'a', name: 'Aarav', age: 8, activity: 'moderate', startHour: 7, durationH: 2 },
  { id: 'b', name: 'Dadi', age: 72, activity: 'light', startHour: 6, durationH: 1 },
  { id: 'c', name: 'Meera', age: 34, activity: 'heavy', startHour: 6, durationH: 1 },
];
const DEMO_LOC = { lat: 28.61, lon: 77.21 };
const BLANK_FAMILY = [{ id: 'm0', name: '', age: 35, activity: 'light', startHour: 7, durationH: 1 }];
const urlDemo = () => new URLSearchParams(location.search).has('demo');

export default function App() {
  const [lang, setLang] = useState(() => load('lang', 'en'));
  const [family, setFamily] = useState(() => load('family', null) ?? (urlDemo() ? DEMO_FAMILY : BLANK_FAMILY));
  const [loc, setLoc] = useState(() => load('loc', null) ?? (urlDemo() ? DEMO_LOC : null));
  const [setup, setSetup] = useState(() => !(load('loc', null) || urlDemo()));
  const [tab, setTab] = useState('today');
  const [fetched, setFetched] = useState(null); const [plan, setPlan] = useState(null);
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false); const [share, setShare] = useState(null);
  const [demo, setDemo] = useState(() => urlDemo() || load('demo', false));
  const [tick, setTick] = useState(0); // bumps every 30 min (and when the tab regains focus) so the data keeps itself fresh
  const reqKey = loc ? `${loc.lat},${loc.lon},${demo}` : null;
  const snap = fetched && fetched.key === reqKey ? fetched.data : null; // stale responses are ignored, so no reset effect is needed
  useEffect(() => { document.documentElement.lang = lang; save('lang', lang); }, [lang]);
  useEffect(() => {
    if (setup || !reqKey) return undefined;
    let live = true;
    getSnapshot(loc.lat, loc.lon, demo).then((data) => live && setFetched({ key: reqKey, data })).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [reqKey, setup, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    const iv = setInterval(bump, 30 * 60 * 1000);
    const vis = () => { if (document.visibilityState === 'visible') bump(); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const geo = useGeo(!setup); const motion = useMotion();
  const makePlan = async () => { setBusy(true); setErr(null); try { setPlan(await getPlan({ ...loc, lang, members: family, demo })); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  return (
    <div className="max-w-md mx-auto p-4 pb-28 space-y-4">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute bg-white p-2">Skip to content</a>
      <header className="flex items-center justify-between"><h1 className="text-3xl font-semibold text-ink leading-tight font-display tracking-tight">Saans<span className="block text-sm font-medium">Family Breath Budget</span></h1>
        <select aria-label="Language" className="pill" value={lang} onChange={(e) => setLang(e.target.value)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></header>
      {demo && !setup && <p className="card bg-amber-50 text-sm" role="status">Demo data – synthetic scenario, not real air quality.</p>}
      {err && <p className="card bg-red-50 text-red-800" role="alert">{err}</p>}
      <main id="main" className="space-y-4">{setup ? <Setup init={{ family, loc }} lang={lang} onDemo={() => { setFamily(DEMO_FAMILY); setLoc(DEMO_LOC); setDemo(true); setPlan(null); setSetup(false); }} onDone={(f, l) => { setDemo(false); setFamily(f); setLoc(l); save('family', f); save('loc', l); setPlan(null); setSetup(false); }} /> : !snap ? <p className="card">{t(lang, 'loading')}</p> : (<>
        {tab === 'today' && <><Strip snap={snap} lang={lang} place={snap.meta.demo ? 'Delhi (demo)' : `${snap.meta.lat.toFixed(2)}, ${snap.meta.lon.toFixed(2)}`} /><Suspense fallback={<p className="card" role="status">{t(lang, 'loading')}</p>}><MapView snap={snap} here={geo.pos} /></Suspense><Live snap={snap} geo={geo} motion={motion} lang={lang} /></>}
        {tab === 'plans' && <>{!plan && <button className="btn w-full" disabled={busy} onClick={makePlan}>{busy ? t(lang, 'loading') : t(lang, 'getPlan')}</button>}{plan && <PlanCards plan={plan} lang={lang} onShare={setShare} />}</>}
        {tab === 'ledger' && <Ledger snap={snap} family={family} lang={lang} />}
        {tab === 'room' && <RoomCalc snap={snap} lang={lang} />}
        {tab === 'sky' && <SkyCheck lang={lang} />}
      </>)}</main>
      {share && <ShareModal card={share} lang={lang} onClose={() => setShare(null)} />}
      {!setup && <nav aria-label="Sections" className="fixed bottom-0 inset-x-0 bg-white/90 backdrop-blur border-t border-line grid grid-cols-6 z-[999] pb-[env(safe-area-inset-bottom)]">
        {['today', 'plans', 'room', 'ledger', 'sky'].map((k) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)} className={`py-4 text-xs font-semibold ${tab === k ? 'text-ink border-t-4 border-clay' : 'text-mute'}`}>{t(lang, k)}</button>)}
        <button aria-label="Family settings" onClick={() => setSetup(true)} className="py-4 text-sm text-mute">⚙</button></nav>}
    </div>
  );
}
