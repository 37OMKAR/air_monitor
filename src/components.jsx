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

const COL = { red: '#E5484D', amber: '#F5A524', green: '#13A58A', unknown: '#94a3b8' };
const pad = (h) => String(h % 24).padStart(2, '0') + ':00';

const hr12 = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

const SKY = {
  clean: ['#8F8DF2', '#D3A9F0', '#FFD6C4'], hazy: ['#7F8FD0', '#C3B4D8', '#F2CBB0'], smog: ['#5F6786', '#B2A29F', '#E9B07A'], night: ['#1B2A78', '#3F5BD0', '#8DB4F5'],
};
const PAL = {
  clean: { far: '#8C84D6', near: '#6D63BE', snow: '#F4E9FF', mist: 0.35, forest: ['#2F7A5A', '#1F5E4A'], field: ['#E8C14A', '#C99A2E'], trunk: '#5B3A2B', sun: '#FFC9A8' },
  hazy: { far: '#9A98B8', near: '#8483A6', snow: '#E8E2EE', mist: 0.55, forest: ['#5F8372', '#4B6B5E'], field: ['#D2B96F', '#B79B52'], trunk: '#5B4A40', sun: '#F0B68C' },
  smog: { far: '#A09AA6', near: '#8C8493', snow: '#DDD3CE', mist: 0.7, forest: ['#66796F', '#55675F'], field: ['#C9B27A', '#A99359'], trunk: '#54463E', sun: '#EBA66B' },
  night: { far: '#4C63BC', near: '#35479A', snow: '#DCE8FF', mist: 0.3, forest: ['#1D3A7A', '#142A5E'], field: ['#C9DAFF', '#9FB8F0'], trunk: '#2A2F5E', sun: '#F5F3FF' },
};

function Pine({ x, y, s = 1, f1, f2, trunk, snow }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="0" width="5" height="26" fill={trunk} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H-32 L-11-14 H-28 L-9-48 H-22Z" fill={f1} />
      <path d="M0-92 L22-48 H9 L28-14 H11 L32 22 H0Z" fill={f2} opacity=".55" />
      {snow && <path d="M0-92 L9-70 L-9-70Z M-9-48 L-22-48 L-14-60Z" fill="#fff" opacity=".85" />}
    </g>
  );
}

export function Scene({ mode }) {
  const c = PAL[mode], night = mode === 'night';
  const trees = [[150, 238, 0.28], [175, 244, 0.34], [128, 246, 0.3], [212, 240, 0.26], [236, 246, 0.32], [260, 242, 0.27], [284, 248, 0.34], [320, 243, 0.3], [350, 249, 0.36]];
  return (
    <svg viewBox="0 0 390 345" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 w-full h-[80%]" aria-hidden="true">
      <defs>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity={c.mist} /></linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.far} /><stop offset="1" stopColor={c.far} stopOpacity=".45" /></linearGradient>
        <linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.near} /><stop offset="1" stopColor={c.near} stopOpacity=".5" /></linearGradient>
        <radialGradient id="glow" cx="0.65" cy="0.45" r="0.42"><stop offset="0" stopColor="#fff" stopOpacity={night ? 0.18 : 0.45} /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <linearGradient id="fld" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.field[0]} /><stop offset="1" stopColor={c.field[1]} /></linearGradient>
      </defs>
      {night
        ? <g fill="#fff">{[[30, 20], [90, 50], [170, 15], [260, 40], [340, 22], [140, 70], [300, 80], [60, 95]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.1 : 1.8} opacity=".85" />)}<circle cx="250" cy="122" r="20" fill={c.sun} /><circle cx="250" cy="122" r="32" fill="#fff" opacity=".12" /></g>
        : <g><circle cx="250" cy="132" r="42" fill="#fff" opacity=".16" /><circle cx="250" cy="132" r="24" fill={c.sun} opacity=".95" /></g>}
      <rect x="0" y="0" width="390" height="345" fill="url(#glow)" />
      <g fill="#fff" opacity={night ? 0.14 : 0.4}><ellipse cx="90" cy="70" rx="60" ry="5" /><ellipse cx="120" cy="82" rx="42" ry="3.5" /><ellipse cx="320" cy="60" rx="55" ry="4.5" /><ellipse cx="290" cy="74" rx="34" ry="3" /></g>
      <path d="M-10 175 L40 118 L70 142 L120 82 L175 150 L215 112 L270 160 L320 100 L400 170 V345 H-10Z" fill="url(#far)" />
      <path d="M120 82 L175 150 L140 150 L128 112Z M320 100 L400 170 L350 170 L328 128Z M40 118 L70 142 L52 146Z M215 112 L270 160 L236 160Z" fill="#fff" opacity={night ? 0.1 : 0.22} />
      <path d="M120 82 L70 142 L100 150 L112 112Z M320 100 L270 160 L300 164 L312 126Z M215 112 L175 150 L200 152Z" fill="#1B2559" opacity=".14" />
      <path d="M120 82 L100 108 L112 104 L122 116 L132 102 L142 108Z M320 100 L304 122 L314 118 L322 128 L332 116 L342 124Z M40 118 L28 134 L38 130 L46 138Z" fill={c.snow} opacity=".9" />
      <path d="M-10 205 L60 160 L110 190 L170 150 L230 195 L300 155 L400 200 V345 H-10Z" fill="url(#near)" />
      <path d="M170 150 L230 195 L200 195 L182 168Z M300 155 L400 200 L340 200 L312 172Z" fill="#fff" opacity=".16" />
      <path d="M170 150 L110 190 L140 192 L158 168Z M60 160 L-10 205 L40 205Z" fill="#1B2559" opacity=".16" />
      <rect x="0" y="150" width="390" height="90" fill="url(#mist)" />
      <path d="M-10 222 Q80 205 160 220 T400 214 V345 H-10Z" fill={c.forest[1]} />
      {trees.map(([x, y, sc], i) => <Pine key={i} x={x} y={y} s={sc} f1={c.forest[0]} f2={c.forest[1]} trunk={c.trunk} snow={night} />)}
      <path d="M-10 250 Q60 232 140 246 T290 250 T400 244 V345 H-10Z" fill="url(#fld)" />
      <Pine x={72} y={262} s={0.9} f1={c.forest[1]} f2="#0d2a22" trunk={c.trunk} snow={night} />
      <Pine x={104} y={270} s={0.62} f1={c.forest[0]} f2={c.forest[1]} trunk={c.trunk} snow={night} />
      <Pine x={38} y={272} s={0.5} f1={c.forest[0]} f2={c.forest[1]} trunk={c.trunk} snow={night} />
      <rect x="0" y="120" width="390" height="130" fill="url(#mist)" opacity=".5" />
    </svg>
  );
}

function Icon({ level }) {
  if (level === 'red') return <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M8 17a5 5 0 0 1 1-9.9 6 6 0 0 1 11.5 1.6A4.2 4.2 0 0 1 21 17Z" fill="#B7BED6" /><path d="M7 21h16M10 25h12" stroke="#E5484D" strokeWidth="2.2" strokeLinecap="round" /></svg>;
  if (level === 'amber') return <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="11" cy="11" r="5.5" fill="#FFC53D" /><path d="M10 24a5 5 0 0 1 .5-9.9A6 6 0 0 1 22 16a4 4 0 0 1-1 8Z" fill="#CBD3EA" /></svg>;
  return <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="6" fill="#FFC53D" /><g stroke="#FFC53D" strokeWidth="2" strokeLinecap="round">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="15" y1="4" x2="15" y2="6.5" transform={`rotate(${a} 15 15)`} />)}</g></svg>;
}

export function Strip({ snap, lang, place }) {
  const hrs = snap.hours.slice(snap.nowIndex, snap.nowIndex + 24);
  const max = Math.max(50, ...hrs.map((h) => h.pm25c ?? 0));
  const b = snap.best;
  const cur = snap.hours[snap.nowIndex];
  const hod = Number(cur.time.slice(11, 13));
  const night = hod < 6 || hod >= 19;
  const pm = cur.pm25c ?? 0;
  const heavy = pm >= 120 || cur.trapped;
  const mode = night ? 'night' : heavy ? 'smog' : pm >= 60 ? 'hazy' : 'clean';
  const grad = SKY[mode];
  const cigH = cur.pm25c == null ? null : doseOf([{ conc: cur.pm25c, place: 'outdoor', activity: 'light', hours: 1 }], 30).cigarettes;
  return (
    <>
    <section aria-label="Air right now" className="relative overflow-hidden rounded-[36px] text-white min-h-[35rem] shadow-[0_20px_50px_rgba(63,81,181,0.25)]" style={{ background: `linear-gradient(180deg, ${grad[0]} 0%, ${grad[1]} 55%, ${grad[2]} 100%)` }}>
      <Scene mode={mode} />
      <div className="relative p-5 flex justify-between">
        <div>
          <p className="flex items-center gap-1 text-sm font-medium opacity-95"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.5 2.5 0 0 1 0 5Z" /></svg>{place}</p>
          <p className="mt-2 font-display font-extralight leading-[0.9] text-[8.5rem] drop-shadow-[0_2px_12px_rgba(0,0,0,0.12)]">{Math.round(pm)}</p>
          <p className="text-sm opacity-90 -mt-1">µg/m³ PM2.5</p>
          {cigH != null && <p className="mt-3 max-w-[11rem] text-base leading-snug">{t(lang, 'hourEq')} <b>{cigH.toFixed(1)} {t(lang, 'cig')}</b></p>}
        </div>
        <p className="[writing-mode:vertical-rl] rotate-180 self-start mt-14 text-lg font-medium tracking-wide">{cur.trapped ? t(lang, 'trapped') : t(lang, 'now')}</p>
      </div>
      <dl className="absolute inset-x-4 bottom-20 grid grid-cols-3 rounded-2xl border border-white/50 bg-white/20 backdrop-blur-md py-3 text-center">
        {[[t(lang, 'humidity'), cur.rh != null ? `${Math.round(cur.rh)}%` : '–'], [t(lang, 'wind'), cur.wind != null ? `${Math.round(cur.wind)} km/h` : '–'], [t(lang, 'vent'), cur.vi != null ? Math.round(cur.vi) : '–']].map(([k, v]) => (
          <div key={k}><dd className="font-display text-xl font-medium">{v}</dd><dt className="text-[11px] uppercase tracking-wider opacity-90">{k}</dt></div>
        ))}
      </dl>
    </section>
    <section aria-label={t(lang, 'next24')} className="relative !-mt-14 mx-1 rounded-[32px] bg-white px-4 pt-3 pb-5 shadow-[0_-8px_40px_rgba(63,81,181,0.12)]">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
      <h2 className="text-center font-display font-semibold">{t(lang, 'next24')}</h2>
      {b && <p className="mt-1 text-center text-sm text-mute">{t(lang, 'best')}: <b className="text-leaf">{hr12(b.startHour)} – {hr12(b.endHour % 24)}</b></p>}
      <ul className="mt-4 flex gap-1 overflow-x-auto snap-x pb-2 -mx-1 px-1" role="list">
        {hrs.map((h, i) => {
          const best = b && snap.nowIndex + i >= b.startIndex && snap.nowIndex + i < b.startIndex + 2;
          return (
            <li key={h.time} className={`snap-start shrink-0 w-16 rounded-2xl py-2 flex flex-col items-center gap-1 ${best ? 'bg-[#E6F7F2] ring-2 ring-leaf' : ''}`}>
              <Icon level={h.level} />
              <span className="text-[11px] text-mute">{hr12(Number(h.time.slice(11, 13)))}</span>
              <span className="font-display text-xl font-medium" style={{ color: COL[h.level] }}>{Math.round(h.pm25c ?? 0)}</span>
              <span className="sr-only">{h.trapped ? t(lang, 'trapped') : ''}{best ? ` ${t(lang, 'best')}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </section>
    <div className="card">
      <div className="flex items-end gap-[2px] h-24" role="img" aria-label="Hourly PM2.5, colour shows smog trapping">
        {hrs.map((h, i) => {
          const inBest = b && snap.nowIndex + i >= b.startIndex && snap.nowIndex + i < b.startIndex + 2;
          return <div key={h.time} className="flex-1 rounded-t-md" style={{ height: `${Math.max(6, ((h.pm25c ?? 0) / max) * 100)}%`, background: COL[h.level], outline: inBest ? '3px solid #1B2559' : 'none' }} />;
        })}
      </div>
      <div className="flex flex-wrap gap-3 text-sm mt-2"><span style={{ color: COL.red }}>■ {t(lang, 'trapped')}</span><span style={{ color: COL.amber }}>■ Mixed</span><span style={{ color: COL.green }}>■ Ventilated</span></div>
      <p className="text-xs text-mute mt-2">{snap.correction.ok ? `PM2.5 corrected ×${snap.correction.r.toFixed(2)} using ${snap.correction.station?.name} (${snap.correction.n} h)` : 'Model values (no station correction)'} · fires: {snap.meta.sources.firms}</p>
    </div>
    <div className="rounded-3xl bg-[#FFF3EA] border border-[#FFD9C0] p-4 flex gap-3 items-start" role="status">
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
    L.circleMarker(here ? [here.lat, here.lon] : [lat, lon], { radius: 8, color: '#fff', fillColor: '#4F8DF5', fillOpacity: 1, weight: 3 }).addTo(map);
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
