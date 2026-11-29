import React from 'react';
import { t } from '../i18n.js';
import { doseOf } from '../logic/dose.js';
import { COL, TXT, hr12 } from './ui.js';
import { Scene, SKY } from './Scene.jsx';

function Icon({ level }) {
  if (level === 'red')
    return (
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <path d="M8 17a5 5 0 0 1 1-9.9 6 6 0 0 1 11.5 1.6A4.2 4.2 0 0 1 21 17Z" fill="#B7BED6" />
        <path d="M7 21h16M10 25h12" stroke="#E5484D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  if (level === 'amber')
    return (
      <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <circle cx="11" cy="11" r="5.5" fill="#FFC53D" />
        <path d="M10 24a5 5 0 0 1 .5-9.9A6 6 0 0 1 22 16a4 4 0 0 1-1 8Z" fill="#CBD3EA" />
      </svg>
    );
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="6" fill="#FFC53D" />
      <g stroke="#FFC53D" strokeWidth="2" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="15" y1="4" x2="15" y2="6.5" transform={`rotate(${a} 15 15)`} />
        ))}
      </g>
    </svg>
  );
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
  const cigH =
    cur.pm25c == null
      ? null
      : doseOf([{ conc: cur.pm25c, place: 'outdoor', activity: 'light', hours: 1 }], 30).cigarettes;
  return (
    <>
      <section
        aria-label="Air right now"
        className="relative overflow-hidden rounded-[36px] text-white min-h-[35rem] shadow-[0_20px_50px_rgba(63,81,181,0.25)]"
        style={{
          background: `linear-gradient(180deg, ${grad[0]} 0%, ${grad[1]} 55%, ${grad[2]} 100%)`,
        }}
      >
        <Scene mode={mode} />
        <div className="relative p-5 flex justify-between">
          <div>
            <p className="flex items-center gap-1 text-sm font-medium opacity-95">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.500a2.5 2.5 0 0 1 0 5Z" />
              </svg>
              {place}
            </p>
            <p className="mt-2 font-display font-extralight leading-[0.9] text-[8.5rem] drop-shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
              {Math.round(pm)}
            </p>
            <p className="text-sm opacity-90 -mt-1">µg/m³ PM2.5</p>
            {cigH != null && (
              <p className="mt-3 max-w-[11rem] text-base leading-snug">
                {t(lang, 'hourEq')}{' '}
                <b>
                  {cigH.toFixed(1)} {t(lang, 'cig')}
                </b>
              </p>
            )}
          </div>
          <p className="[writing-mode:vertical-rl] rotate-180 self-start mt-14 text-lg font-medium tracking-wide">
            {cur.trapped ? t(lang, 'trapped') : t(lang, 'now')}
          </p>
        </div>
        <dl className="absolute inset-x-4 bottom-20 grid grid-cols-3 rounded-2xl border border-white/50 bg-white/20 backdrop-blur-md py-3 text-center">
          {[
            [t(lang, 'humidity'), cur.rh != null ? `${Math.round(cur.rh)}%` : '–'],
            [t(lang, 'wind'), cur.wind != null ? `${Math.round(cur.wind)} km/h` : '–'],
            [t(lang, 'vent'), cur.vi != null ? Math.round(cur.vi) : '–'],
          ].map(([k, v]) => (
            <div key={k}>
              <dd className="font-display text-xl font-medium">{v}</dd>
              <dt className="text-[11px] uppercase tracking-wider opacity-90">{k}</dt>
            </div>
          ))}
        </dl>
      </section>
      <section
        aria-label={t(lang, 'next24')}
        className="relative !-mt-14 mx-1 rounded-[32px] bg-white px-4 pt-3 pb-5 shadow-[0_-8px_40px_rgba(63,81,181,0.12)]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <h2 className="text-center font-display font-semibold">{t(lang, 'next24')}</h2>
        {b && (
          <p className="mt-1 text-center text-sm text-mute">
            {t(lang, 'best')}:{' '}
            <b className="text-leaf">
              {hr12(b.startHour)} – {hr12(b.endHour % 24)}
            </b>
          </p>
        )}
        <ul
          tabIndex={0}
          aria-label={t(lang, 'next24')}
          className="mt-4 flex gap-1 overflow-x-auto snap-x pb-2 -mx-1 px-1"
          role="list"
        >
          {hrs.map((h, i) => {
            const best =
              b && snap.nowIndex + i >= b.startIndex && snap.nowIndex + i < b.startIndex + 2;
            return (
              <li
                key={h.time}
                className={`snap-start shrink-0 w-16 rounded-2xl py-2 flex flex-col items-center gap-1 ${best ? 'bg-[#E6F7F2] ring-2 ring-leaf' : ''}`}
              >
                <Icon level={h.level} />
                <span className="text-[11px] text-mute">{hr12(Number(h.time.slice(11, 13)))}</span>
                <span className="font-display text-xl font-medium" style={{ color: TXT[h.level] }}>
                  {Math.round(h.pm25c ?? 0)}
                </span>
                <span className="sr-only">
                  {h.trapped ? t(lang, 'trapped') : ''}
                  {best ? ` ${t(lang, 'best')}` : ''}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="card">
        <div
          className="flex items-end gap-[2px] h-24"
          role="img"
          aria-label="Hourly PM2.5, colour shows smog trapping"
        >
          {hrs.map((h, i) => {
            const inBest =
              b && snap.nowIndex + i >= b.startIndex && snap.nowIndex + i < b.startIndex + 2;
            return (
              <div
                key={h.time}
                className="flex-1 rounded-t-md"
                style={{
                  height: `${Math.max(6, ((h.pm25c ?? 0) / max) * 100)}%`,
                  background: COL[h.level],
                  outline: inBest ? '3px solid #1B2559' : 'none',
                }}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3 text-sm mt-2">
          <span style={{ color: TXT.red }}>■ {t(lang, 'trapped')}</span>
          <span style={{ color: TXT.amber }}>■ Mixed</span>
          <span style={{ color: TXT.green }}>■ Ventilated</span>
        </div>
        <p className="text-xs text-mute mt-2">
          {snap.correction.ok
            ? `PM2.5 corrected ×${snap.correction.r.toFixed(2)} using ${snap.correction.station?.name} (${snap.correction.n} h)`
            : 'Model values (no station correction)'}{' '}
          · fires: {snap.meta.sources.firms}
        </p>
        <p className="text-xs text-mute mt-1">
          Updated{' '}
          {new Date(snap.freshness?.fetchedAt ?? snap.meta.fetchedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
          {snap.freshness?.newestFire
            ? ` · newest fire detection ${snap.freshness.newestFire.replace('T', ' ').replace('Z', ' UTC')}`
            : ''}{' '}
          · refreshes every 30 min
        </p>
      </div>
      <div
        className="rounded-3xl bg-[#FFF3EA] border border-[#FFD9C0] p-4 flex gap-3 items-start"
        role="status"
      >
        <span className="mt-2 h-3 w-3 rounded-full bg-clay shrink-0" aria-hidden="true" />
        <div>
          <p className="font-bold">{snap.smoke.label}</p>
          {snap.smoke.etaHours != null && (
            <p className="text-sm text-mute">
              {t(lang, 'eta')} {Math.round(snap.smoke.etaHours)} h
            </p>
          )}
        </div>
      </div>
    </>
  );
}
