import React, { useEffect, useState } from 'react';
import { t, LANGS } from './i18n.js';
import { getSnapshot, getPlan } from './api.js';
import { useGeo, useMotion } from './hooks.js';
import { Setup, Strip, MapView, Live, PlanCards, ShareModal, RoomCalc, SkyCheck } from './components.jsx';

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

export default function App() {
  const [lang, setLang] = useState(load('lang', 'en'));
  const [family, setFamily] = useState(load('family', [{ id: 'm0', name: '', age: 35, activity: 'light', startHour: 7, durationH: 1 }]));
  const [loc, setLoc] = useState(load('loc', null));
  const [setup, setSetup] = useState(!load('family', null) || !loc);
  const [tab, setTab] = useState('today');
  const [snap, setSnap] = useState(null); const [plan, setPlan] = useState(null);
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false); const [share, setShare] = useState(null);
  const geo = useGeo(!setup); const motion = useMotion();
  useEffect(() => save('lang', lang), [lang]);
  useEffect(() => { if (setup || !loc) return; setSnap(null); getSnapshot(loc.lat, loc.lon).then(setSnap).catch((e) => setErr(e.message)); }, [loc, setup]);
  const makePlan = async () => { setBusy(true); setErr(null); try { setPlan(await getPlan({ ...loc, lang, members: family })); } catch (e) { setErr(e.message); } finally { setBusy(false); } };

  return (
    <div className="max-w-md mx-auto p-4 pb-28 space-y-4">
      <header className="flex items-center justify-between"><h1 className="text-3xl font-extrabold text-teal-800">Saans <span className="text-sm font-normal">Family Breath Budget</span></h1>
        <select aria-label="Language" className="inp !w-auto" value={lang} onChange={(e) => setLang(e.target.value)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></header>
      {err && <p className="card bg-red-50 text-red-800">{err}</p>}
      {setup ? <Setup init={{ family, loc }} lang={lang} onDone={(f, l) => { setFamily(f); setLoc(l); save('family', f); save('loc', l); setPlan(null); setSetup(false); }} /> : !snap ? <p className="card">{t(lang, 'loading')}</p> : (<>
        {tab === 'today' && <><Strip snap={snap} lang={lang} /><MapView snap={snap} here={geo.pos} /><Live snap={snap} geo={geo} motion={motion} lang={lang} /></>}
        {tab === 'plans' && <>{!plan && <button className="btn w-full" disabled={busy} onClick={makePlan}>{busy ? t(lang, 'loading') : t(lang, 'getPlan')}</button>}{plan && <PlanCards plan={plan} lang={lang} onShare={setShare} />}</>}
        {tab === 'room' && <RoomCalc snap={snap} lang={lang} />}
        {tab === 'sky' && <SkyCheck lang={lang} />}
      </>)}
      {share && <ShareModal card={share} lang={lang} onClose={() => setShare(null)} />}
      {!setup && <nav className="fixed bottom-0 inset-x-0 bg-white border-t grid grid-cols-5 z-[999] pb-[env(safe-area-inset-bottom)]">
        {['today', 'plans', 'room', 'sky'].map((k) => <button key={k} onClick={() => setTab(k)} className={`py-4 text-sm font-semibold ${tab === k ? 'text-teal-700 border-t-4 border-teal-700' : 'text-slate-500'}`}>{t(lang, k)}</button>)}
        <button onClick={() => setSetup(true)} className="py-4 text-sm text-slate-500">⚙</button></nav>}
    </div>
  );
}
