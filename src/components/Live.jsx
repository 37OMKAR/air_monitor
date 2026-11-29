import React from 'react';
import { t } from '../i18n.js';

export function Live({ snap, geo, motion, lang }) {
  const c = snap.hours[snap.nowIndex].pm25c;
  const br = { rest: 0.5, light: 1.2, moderate: 2.4, heavy: 4.2 }[motion.activity];
  const cig = c != null && motion.on ? (c * br) / 352 : null;
  return (
    <div className="card space-y-2">
      <p>
        📍 {geo.mode} {geo.speed != null ? `(${(geo.speed * 3.6).toFixed(0)} km/h)` : ''}
      </p>
      {motion.on ? (
        <p>
          🚶 {motion.spm.toFixed(0)} steps/min → {motion.activity}
          {cig != null ? ` · ≈${cig.toFixed(2)} ${t(lang, 'cig')}/h outdoors (adult)` : ''}
        </p>
      ) : (
        <button className="btn-ghost" onClick={motion.start}>
          Enable step sensor
        </button>
      )}
      {(geo.error || motion.error) && (
        <p className="text-red-700 text-sm">{geo.error || motion.error}</p>
      )}
    </div>
  );
}
