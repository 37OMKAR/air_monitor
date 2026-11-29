import React, { useState } from 'react';
import { t } from '../i18n.js';
import { roomEstimate } from '../logic/room.js';
import { hazeScore } from '../logic/haze.js';
import { compareChoices, choiceIds } from '../logic/ledger.js';
import { postSky } from '../api.js';
import { PageHero } from './PageHero.jsx';
import { TXT } from './ui.js';

const Tile = ({ label, value, unit }) => (
  <div className="rounded-2xl bg-paper p-3 text-center">
    <p className="font-display text-3xl font-medium leading-none text-ink">{value}</p>
    {unit && <p className="text-[11px] text-mute">{unit}</p>}
    <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
  </div>
);

export function RoomCalc({ snap, lang }) {
  const [v, setV] = useState({ volume: 30, ach: 0.5, cadr: 0 });
  const out = snap.hours[snap.nowIndex].pm25c;
  let r = null,
    r0 = null;
  try {
    r = roomEstimate({ ...v, outdoorPm25: out });
    r0 = roomEstimate({ ...v, cadr: 0, outdoorPm25: out });
  } catch {
    /* invalid input: show no result */
  }
  const f = (k, label, step) => (
    <label className="block">
      <span className="lbl">{label}</span>
      <input
        className="inp"
        type="number"
        inputMode="decimal"
        min="0"
        step={step}
        value={v[k]}
        onChange={(e) => setV({ ...v, [k]: +e.target.value })}
      />
    </label>
  );
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'room')}
        subtitle={t(lang, 'roomSub')}
        big={r ? Math.round(r.indoorPm25) : '–'}
        unit="µg/m³ PM2.5 indoors"
      />
      <div className="card space-y-3">
        {f('volume', 'Room volume (m³)', 1)}
        {f('ach', 'Air changes per hour (closed 0.3–0.5, windows open ≥ 2)', 0.1)}
        {f('cadr', 'Purifier CADR (m³/h, 0 = none)', 10)}
      </div>
      {r && (
        <div className="card space-y-3" role="status">
          <div className="grid grid-cols-3 gap-2">
            <Tile label="Outdoor" value={Math.round(out)} unit="µg/m³" />
            <Tile label="I/O ratio" value={r.io.toFixed(2)} />
            <Tile label="Time to clean" value={Math.round(r.timeToCleanMinutes)} unit="min" />
          </div>
          {v.cadr > 0 && (
            <p className="text-sm text-mute">
              With the purifier: <b className="text-leaf">{Math.round(r.indoorPm25)} µg/m³</b>{' '}
              instead of <b>{Math.round(r0.indoorPm25)} µg/m³</b> without it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function SkyCheck({ lang }) {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBusy(true);
    try {
      const bmp = await createImageBitmap(file);
      const w = 128,
        h = Math.max(1, Math.round((bmp.height / bmp.width) * w));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      const hz = hazeScore(c.getContext('2d').getImageData(0, 0, w, h));
      const big = document.createElement('canvas');
      const s = 768 / Math.max(bmp.width, bmp.height, 768);
      big.width = bmp.width * s;
      big.height = bmp.height * s;
      big.getContext('2d').drawImage(bmp, 0, 0, big.width, big.height);
      const imageBase64 = big.toDataURL('image/jpeg', 0.7).split(',')[1];
      setRes({ hz });
      const d = await postSky({
        imageBase64,
        mime: 'image/jpeg',
        lang,
        hazeScore: hz.score,
        hazeLabel: hz.label,
      }).catch((er) => ({ text: null, err: er.message }));
      setRes({ hz, ...d });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'sky')}
        subtitle={t(lang, 'skySub')}
        big={res ? Math.round(res.hz.score) : null}
        unit={res ? `/100 · ${res.hz.label}` : null}
      />
      <div className="card space-y-3">
        <p className="text-sm text-mute">
          Point at the distant skyline or trees, not only blank sky. Works best in daylight.
        </p>
        <label className="btn flex cursor-pointer items-center justify-center gap-2 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-ink">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          <span>Take a photo</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={onFile}
          />
        </label>
        {busy && <p role="status">{t(lang, 'loading')}</p>}
        {res && (
          <div className="space-y-1" role="status">
            {res.text && <p className="text-lg leading-snug">{res.text}</p>}
            {res.note && <p className="text-sm text-mute">{res.note}</p>}
            {res.err && <p className="text-sm text-smog">{res.err}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export function Ledger({ snap, family, lang }) {
  const [km, setKm] = useState(5);
  const [who, setWho] = useState(0);
  const age = family[who]?.age ?? 30;
  const conc = snap.hours[snap.nowIndex].pm25c ?? 0;
  const rows = km > 0 ? compareChoices(choiceIds(), km, { conc, age }) : [];
  const maxD = Math.max(1, ...rows.map((r) => r.breathe.doseUg)),
    maxC = Math.max(1, ...rows.map((r) => r.emit.co2_g));
  const best = rows.length
    ? rows.reduce((a, b) => (b.breathe.doseUg < a.breathe.doseUg ? b : a))
    : null;
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'ledger')}
        subtitle={t(lang, 'ledgerHelp')}
        big={best ? best.breathe.cigarettes.toFixed(2) : null}
        unit={best ? `${t(lang, 'cig')} · ${best.label}` : null}
      />
      <div className="card grid grid-cols-2 gap-3">
        <label className="block">
          <span className="lbl">km</span>
          <input
            className="inp"
            type="number"
            inputMode="decimal"
            min="0.5"
            step="0.5"
            value={km}
            onChange={(e) => setKm(+e.target.value)}
          />
        </label>
        <label className="block">
          <span className="lbl">{t(lang, 'name')}</span>
          <select className="inp" value={who} onChange={(e) => setWho(+e.target.value)}>
            {family.map((m, i) => (
              <option key={m.id} value={i}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.choice} className="card">
            <div className="flex items-baseline justify-between">
              <p className="font-display text-xl font-semibold">{r.label}</p>
              <p className="text-sm text-mute">{Math.round(r.minutes)} min</p>
            </div>
            <p className="mt-2 text-sm">
              {t(lang, 'emit')}: <b>{Math.round(r.emit.co2_g)} g CO₂</b>
            </p>
            <div className="mt-1 h-2.5 rounded-full bg-paper" aria-hidden="true">
              <div
                className="h-2.5 rounded-full bg-sky"
                style={{ width: `${(r.emit.co2_g / maxC) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-sm">
              {t(lang, 'breathe')}:{' '}
              <b style={{ color: TXT.red }}>
                {Math.round(r.breathe.doseUg)} µg ≈ {r.breathe.cigarettes.toFixed(2)}{' '}
                {t(lang, 'cig')}
              </b>
            </p>
            <div className="mt-1 h-2.5 rounded-full bg-paper" aria-hidden="true">
              <div
                className="h-2.5 rounded-full bg-clay"
                style={{ width: `${(r.breathe.doseUg / maxD) * 100}%` }}
              />
            </div>
            {!r.verified && <p className="mt-2 text-xs text-mute">Indicative emission factors</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
