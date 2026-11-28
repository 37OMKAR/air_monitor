import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { t, ACTIVITIES, VOICE } from './i18n.js';
import { speak } from './hooks.js';
import { roomEstimate } from './logic/room.js';
import { hazeScore } from './logic/haze.js';
import { destination } from './logic/smoke.js';
import { postSky } from './api.js';
import { compareChoices, choiceIds } from './logic/ledger.js';
import { doseOf } from './logic/dose.js';

const COL = { red: '#B3261E', amber: '#C77700', green: '#1F7A63', unknown: '#94a3b8' };
const pad = (h) => String(h % 24).padStart(2, '0') + ':00';

export function Strip({ snap, lang }) {
  const hrs = snap.hours.slice(snap.nowIndex, snap.nowIndex + 24);
  const max = Math.max(50, ...hrs.map((h) => h.pm25c ?? 0));
  const b = snap.best;
  const cur = snap.hours[snap.nowIndex];
  const cigH = cur.pm25c == null ? null : doseOf([{ conc: cur.pm25c, place: 'outdoor', activity: 'light', hours: 1 }], 30).cigarettes;
  return (
    <>
    <section className="rounded-[28px] bg-ink text-paper p-5 space-y-2" aria-label="Air right now">
      <p className="text-xs tracking-widest uppercase text-[#E9C9B8]">{cur.trapped ? t(lang, 'trapped') : t(lang, 'now')}</p>
      <p className="flex items-baseline gap-2"><span className="font-display font-bold text-7xl leading-none">{Math.round(cur.pm25c ?? 0)}</span><span className="text-[#CFE0DA]">µg/m³ PM2.5</span></p>
      {cigH != null && <p className="text-lg leading-snug">{t(lang, 'hourEq')} <b className="text-[#F2B497]">{cigH.toFixed(1)} {t(lang, 'cig')}</b></p>}
      {b && <p className="rounded-2xl bg-[#2A3F39] p-3 font-semibold">{t(lang, 'best')}: {pad(b.startHour)}–{pad(b.endHour)}</p>}
    </section>
    <div className="card">
      <h2 className="text-xl font-bold">{t(lang, 'next24')}</h2>
      <div className="flex items-end gap-[2px] h-32 mt-3" role="img" aria-label="Hourly PM2.5, colour shows smog trapping">
        {hrs.map((h, i) => {
          const inBest = b && snap.nowIndex + i >= b.startIndex && snap.nowIndex + i < b.startIndex + 2;
          return <div key={h.time} className="flex-1 rounded-t" title={`${pad(Number(h.time.slice(11, 13)))} PM2.5 ${Math.round(h.pm25c ?? 0)}`}
            style={{ height: `${Math.max(6, ((h.pm25c ?? 0) / max) * 100)}%`, background: COL[h.level], outline: inBest ? '3px solid #0f172a' : 'none' }} />;
        })}
      </div>
      <div className="flex justify-between text-xs text-mute mt-1">{[0, 6, 12, 18, 23].map((i) => <span key={i}>{pad(Number(hrs[i]?.time.slice(11, 13)))}</span>)}</div>
      <div className="flex flex-wrap gap-3 text-sm mt-2"><span style={{ color: COL.red }}>■ {t(lang, 'trapped')}</span><span style={{ color: COL.amber }}>■ Mixed</span><span style={{ color: COL.green }}>■ Ventilated</span></div>

      <p className="text-xs text-mute mt-1">{snap.correction.ok ? `PM2.5 corrected ×${snap.correction.r.toFixed(2)} using ${snap.correction.station?.name} (${snap.correction.n} h)` : 'Model values (no station correction)'} · fires: {snap.meta.sources.firms}</p>
    </div>
    <div className="rounded-3xl bg-[#FFF1E8] border border-[#F0C9B2] p-4 flex gap-3 items-start" role="status">
      <span className="mt-2 h-3 w-3 rounded-full bg-clay shrink-0" aria-hidden="true" />
      <div><p className="font-bold">{snap.smoke.label}</p>{snap.smoke.etaHours != null && <p className="text-sm text-mute">{t(lang, 'eta')} {Math.round(snap.smoke.etaHours)} h</p>}</div>
    </div>
    </>
  );
}

export function MapView({ snap, here }) {
  const el = useRef(null);
  useEffect(() => {
    const { lat, lon } = snap.meta;
    const map = L.map(el.current).setView([lat, lon], 6);
    const d = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
    L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${d}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, { maxNativeZoom: 9, maxZoom: 11, attribution: 'NASA GIBS' }).addTo(map);
    const up = snap.hours[snap.nowIndex].d850;
    if (up != null) {
      const pts = [[lat, lon]]; for (let a = up - 30; a <= up + 30; a += 5) pts.push(destination(lat, lon, a, 400));
      L.polygon(pts, { color: '#f97316', weight: 1, fillOpacity: 0.12 }).addTo(map);
    }
    snap.fires.forEach((f) => L.circleMarker([f.lat, f.lon], { radius: 3, color: '#dc2626', weight: 1, fillOpacity: 0.8 }).addTo(map));
    L.circleMarker(here ? [here.lat, here.lon] : [lat, lon], { radius: 8, color: '#fff', fillColor: '#0d9488', fillOpacity: 1, weight: 3 }).addTo(map);
    return () => map.remove();
  }, [snap, here]);
  return <div className="card p-2"><div ref={el} className="h-72 rounded-2xl" /><p className="text-xs text-mute mt-1 px-2">NASA GIBS true colour (yesterday) · red dots = VIIRS fires (24 h) · orange wedge = upwind ±30°, 400 km</p></div>;
}

export function Live({ snap, geo, motion, lang }) {
  const c = snap.hours[snap.nowIndex].pm25c;
  const br = { rest: 0.5, light: 1.2, moderate: 2.4, heavy: 4.2 }[motion.activity];
  const cig = c != null && motion.on ? (c * br) / 352 : null;
  return (
    <div className="card space-y-2">
      <p>📍 {geo.mode} {geo.speed != null ? `(${(geo.speed * 3.6).toFixed(0)} km/h)` : ''}</p>
      {motion.on ? <p>🚶 {motion.spm.toFixed(0)} steps/min → {motion.activity}{cig != null ? ` · ≈${cig.toFixed(2)} ${t(lang, 'cig')}/h outdoors (adult)` : ''}</p>
        : <button className="btn-ghost" onClick={motion.start}>Enable step sensor</button>}
      {(geo.error || motion.error) && <p className="text-red-700 text-sm">{geo.error || motion.error}</p>}
    </div>
  );
}

export function Setup({ init, lang, onDone, onDemo }) {
  const [fam, setFam] = useState(init.family);
  const [loc, setLoc] = useState(init.loc);
  const upd = (i, k, v) => setFam(fam.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }), (e) => alert(e.message));
  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-bold">{t(lang, 'family')}</h2>
      {fam.map((m, i) => (
        <div key={m.id} className="card grid grid-cols-2 gap-2">
          <label className="col-span-2">{t(lang, 'name')}<input className="inp" value={m.name} onChange={(e) => upd(i, 'name', e.target.value)} /></label>
          <label>{t(lang, 'age')}<input className="inp" type="number" min="0" max="110" value={m.age} onChange={(e) => upd(i, 'age', +e.target.value)} /></label>
          <label>{t(lang, 'activity')}<select className="inp" value={m.activity} onChange={(e) => upd(i, 'activity', e.target.value)}>{ACTIVITIES.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>{t(lang, 'startHour')}<input className="inp" type="number" min="0" max="23" value={m.startHour} onChange={(e) => upd(i, 'startHour', +e.target.value)} /></label>
          <label>{t(lang, 'hours')}<input className="inp" type="number" min="1" max="6" value={m.durationH} onChange={(e) => upd(i, 'durationH', +e.target.value)} /></label>
          {fam.length > 1 && <button className="btn-ghost col-span-2" onClick={() => setFam(fam.filter((_, j) => j !== i))}>✕</button>}
        </div>
      ))}
      {fam.length < 8 && <button className="btn-ghost w-full" onClick={() => setFam([...fam, { id: 'm' + Date.now(), name: '', age: 30, activity: 'light', startHour: 7, durationH: 1 }])}>{t(lang, 'add')}</button>}
      <button className="btn-ghost w-full" onClick={locate}>{t(lang, 'locate')}</button>
      <p className="text-sm text-mute" role="status">{loc ? `${loc.lat}, ${loc.lon}` : '—'}</p>
      <button className="btn-ghost w-full" onClick={onDemo}>{t(lang, 'demo')}</button>
      <button className="btn w-full" disabled={!loc || fam.some((m) => !m.name)} onClick={() => onDone(fam, loc)}>{t(lang, 'start')}</button>
    </div>
  );
}

export function PlanCards({ plan, lang, onShare }) {
  const full = (c) => [c.name, c.headline, ...c.tips.map((x) => `${x.text} ${x.physics}`)].filter(Boolean).join('. ');
  return (
    <div className="space-y-3">
      {plan.note && <p className="card text-sm bg-amber-50">{plan.note}</p>}
      {plan.summary && <p className="card text-lg">{plan.summary}</p>}
      {plan.cards.map((c) => (
        <div key={c.member_id} className="card space-y-2">
          <div className="flex justify-between items-center"><h3 className="text-2xl font-bold">{c.name} <span className="text-base font-normal">({c.age})</span></h3>
            <span className="px-3 py-1 rounded-full text-white text-sm" style={{ background: { low: COL.green, moderate: COL.amber, high: COL.red }[c.risk] }}>{c.risk}</span></div>
          {c.headline && <p className="text-lg font-semibold">{c.headline}</p>}
          {c.numbers.recommended && <p>⏰ {pad(c.numbers.baseline?.startHour ?? 0)} → <b>{pad(c.numbers.recommended.startHour)}</b></p>}
          <ul className="space-y-2">{c.tips.map((x, i) => <li key={i}><p className="text-lg">{x.text}</p><p className="text-sm text-mute">⚛ {x.physics}</p></li>)}</ul>
          <p className="text-xl font-bold text-leaf">{t(lang, 'saved')}: {Math.round(c.numbers.doseSavedUg)} µg ≈ {c.numbers.cigarettesSaved.toFixed(1)} {t(lang, 'cig')}</p>
          <div className="flex gap-2"><button className="btn-ghost flex-1" onClick={() => speak(full(c), VOICE[lang])}>{t(lang, 'listen')}</button><button className="btn flex-1" onClick={() => onShare(c)}>{t(lang, 'share')}</button></div>
        </div>
      ))}
    </div>
  );
}

export function ShareModal({ card, lang, onClose }) {
  const ref = useRef(null);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const send = async () => {
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(ref.current, { scale: 2, backgroundColor: '#ffffff' });
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], 'saans.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: 'Saans – family breath budget' }); return; } catch { /* cancelled */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'saans.png'; a.click();
    window.open('https://wa.me/?text=' + encodeURIComponent('Saans – my family breath plan (image saved, attach it)'), '_blank');
  };
  const n = card.numbers;
  return (
    <div role="dialog" aria-modal="true" aria-label="Share card" className="fixed inset-0 bg-black/60 z-[1000] overflow-auto p-4" onClick={onClose}>
      <div className="max-w-sm mx-auto space-y-3" onClick={(e) => e.stopPropagation()}>
        <div ref={ref} className="bg-white rounded-3xl p-5 space-y-2">
          <p className="text-leaf font-bold">Saans · Family Breath Budget</p>
          <h3 className="text-3xl font-bold">{card.name}</h3>
          {n.recommended && <p className="text-xl">⏰ {pad(n.recommended.startHour)}–{pad(n.recommended.endHour)}</p>}
          {card.tips.slice(0, 2).map((x, i) => <p key={i} className="text-lg">• {x.text}</p>)}
          <p className="text-2xl font-bold text-leaf">{Math.round(n.doseSavedUg)} µg ≈ {n.cigarettesSaved.toFixed(1)} {t(lang, 'cig')}</p>
          <p className="text-xs text-mute">PM2.5 dose estimate, not medical advice.</p>
        </div>
        <button className="btn w-full" onClick={send}>{t(lang, 'share')}</button>
        <button className="btn-ghost w-full" onClick={onClose}>✕</button>
      </div>
    </div>
  );
}

export function RoomCalc({ snap, lang }) {
  const [v, setV] = useState({ volume: 30, ach: 0.5, cadr: 0 });
  const out = snap.hours[snap.nowIndex].pm25c;
  let r, r0; try { r = roomEstimate({ ...v, outdoorPm25: out }); r0 = roomEstimate({ ...v, cadr: 0, outdoorPm25: out }); } catch { r = null; }
  const f = (k, label, step) => <label>{label}<input className="inp" type="number" min="0" step={step} value={v[k]} onChange={(e) => setV({ ...v, [k]: +e.target.value })} /></label>;
  return (
    <div className="card space-y-3">
      <h2 className="text-xl font-bold">{t(lang, 'room')}</h2>
      {f('volume', 'Room volume (m³)', 1)}{f('ach', 'Air changes/hour (closed ≈0.3–0.5, windows open ≥2)', 0.1)}{f('cadr', 'Purifier CADR (m³/h, 0 = none)', 10)}
      {r && <div className="text-lg space-y-1">
        <p>Outdoor PM2.5 now: <b>{Math.round(out)}</b> µg/m³</p>
        <p>Indoor ≈ <b>{Math.round(r.indoorPm25)}</b> µg/m³ (I/O {r.io.toFixed(2)}){v.cadr > 0 && <> vs {Math.round(r0.indoorPm25)} without purifier</>}</p>
        <p>Time to clean: <b>{Math.round(r.timeToCleanMinutes)}</b> min</p></div>}
    </div>
  );
}

export function SkyCheck({ lang }) {
  const [res, setRes] = useState(null); const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files[0]; if (!file) return; setBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const w = 128, h = Math.max(1, Math.round((bmp.height / bmp.width) * w));
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      const hz = hazeScore(c.getContext('2d').getImageData(0, 0, w, h));
      const big = document.createElement('canvas'); const s = 768 / Math.max(bmp.width, bmp.height, 768); big.width = bmp.width * s; big.height = bmp.height * s; big.getContext('2d').drawImage(bmp, 0, 0, big.width, big.height);
      const imageBase64 = big.toDataURL('image/jpeg', 0.7).split(',')[1];
      setRes({ hz }); const d = await postSky({ imageBase64, mime: 'image/jpeg', lang, hazeScore: hz.score, hazeLabel: hz.label }).catch((er) => ({ text: null, err: er.message }));
      setRes({ hz, ...d });
    } finally { setBusy(false); }
  };
  return (
    <div className="card space-y-3">
      <h2 className="text-xl font-bold">{t(lang, 'sky')}</h2>
      <p className="text-sm text-mute">Point at the distant skyline or trees (not only blank sky). Works best in daylight.</p>
      <label className="btn flex items-center justify-center cursor-pointer">📷<input type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} /></label>
      {busy && <p>{t(lang, 'loading')}</p>}
      {res && <div className="text-lg space-y-1"><p>Haze score: <b>{res.hz.score.toFixed(0)}</b>/100 — {res.hz.label}</p>{res.text && <p>{res.text}</p>}{res.note && <p className="text-sm text-mute">{res.note}</p>}{res.err && <p className="text-sm text-red-700">{res.err}</p>}</div>}
    </div>
  );
}

export function Ledger({ snap, family, lang }) {
  const [km, setKm] = useState(5);
  const [who, setWho] = useState(0);
  const age = family[who]?.age ?? 30;
  const conc = snap.hours[snap.nowIndex].pm25c ?? 0;
  const rows = km > 0 ? compareChoices(choiceIds(), km, { conc, age }) : [];
  const maxD = Math.max(1, ...rows.map((r) => r.breathe.doseUg)), maxC = Math.max(1, ...rows.map((r) => r.emit.co2_g));
  return (
    <div className="card space-y-3">
      <h2 className="text-xl font-bold">{t(lang, 'ledger')}</h2>
      <p className="text-sm text-mute">{t(lang, 'ledgerHelp')}</p>
      <div className="grid grid-cols-2 gap-2">
        <label>km<input className="inp" type="number" min="0.5" step="0.5" value={km} onChange={(e) => setKm(+e.target.value)} /></label>
        <label>{t(lang, 'name')}<select className="inp" value={who} onChange={(e) => setWho(+e.target.value)}>{family.map((m, i) => <option key={m.id} value={i}>{m.name}</option>)}</select></label>
      </div>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.choice} className="border-t pt-2">
            <p className="font-semibold text-lg">{r.label} <span className="text-sm font-normal text-mute">{Math.round(r.minutes)} min{r.verified ? '' : ' · indicative factors'}</span></p>
            <p className="text-sm">{t(lang, 'emit')}: {Math.round(r.emit.co2_g)} g CO₂</p>
            <div className="h-2 rounded bg-slate-100" aria-hidden="true"><div className="h-2 rounded bg-slate-600" style={{ width: `${(r.emit.co2_g / maxC) * 100}%` }} /></div>
            <p className="text-sm mt-1">{t(lang, 'breathe')}: {Math.round(r.breathe.doseUg)} µg ≈ {r.breathe.cigarettes.toFixed(2)} {t(lang, 'cig')}</p>
            <div className="h-2 rounded bg-slate-100" aria-hidden="true"><div className="h-2 rounded bg-orange-600" style={{ width: `${(r.breathe.doseUg / maxD) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
