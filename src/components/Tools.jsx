import React, { useState } from 'react';
import { t } from '../i18n.js';
import { roomEstimate } from '../logic/room.js';
import { hazeScore } from '../logic/haze.js';
import { compareChoices, choiceIds } from '../logic/ledger.js';
import { postSky } from '../api.js';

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
