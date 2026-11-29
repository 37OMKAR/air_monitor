import { t } from '../i18n.js';
import { breathingRate, cigarettesFromDose } from '../logic/dose.js';

const REFERENCE_AGE = 30; // the "adult" the live estimate is for

/** Cigarette equivalent of one hour outdoors at this PM2.5 and activity level (same tables as the plans). */
const cigarettesPerHour = (pm25, activity) =>
  cigarettesFromDose(pm25 * breathingRate(activity, REFERENCE_AGE));

/** Live sensor readout: travel mode from GPS speed, and activity from step cadence. */
export function Live({ snap, geo, motion, lang }) {
  const pm25 = snap.hours[snap.nowIndex].pm25c;
  const cigarettes = pm25 != null && motion.on ? cigarettesPerHour(pm25, motion.activity) : null;
  const error = geo.error || motion.error;
  return (
    <div className="card space-y-2">
      <p>
        <span aria-hidden="true">📍 </span>
        {geo.mode} {geo.speed != null ? `(${(geo.speed * 3.6).toFixed(0)} km/h)` : ''}
      </p>
      {motion.on ? (
        <p>
          <span aria-hidden="true">🚶 </span>
          {motion.spm.toFixed(0)} steps/min → {motion.activity}
          {cigarettes != null
            ? ` · ≈${cigarettes.toFixed(2)} ${t(lang, 'cig')}/h outdoors (adult)`
            : ''}
        </p>
      ) : (
        <button className="btn-ghost" onClick={motion.start}>
          Enable step sensor
        </button>
      )}
      {error && <p className="text-red-700 text-sm">{error}</p>}
    </div>
  );
}
