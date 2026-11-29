import { t } from '../i18n.js';
import { COL, TXT } from './ui.js';
import { inBestWindow, upcomingHours } from './air.js';

const MIN_BAR_PERCENT = 6;
const MIN_SCALE = 50; // µg/m³: the chart never zooms in on a clean day

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function correctionNote(correction) {
  if (!correction.ok) return 'Model values (no station correction)';
  return `PM2.5 corrected ×${correction.r.toFixed(2)} using ${correction.station?.name} (${correction.n} h)`;
}

function freshnessNote(snap) {
  const fetched = formatTime(snap.freshness?.fetchedAt ?? snap.meta.fetchedAt);
  const newest = snap.freshness?.newestFire;
  const fire = newest
    ? ` · newest fire detection ${newest.replace('T', ' ').replace('Z', ' UTC')}`
    : '';
  return `Updated ${fetched}${fire} · refreshes every 30 min`;
}

/** Hour-by-hour bars (colour = ventilation) with a legend and data-source notes. */
export function AirTrend({ snap, lang }) {
  const hours = upcomingHours(snap);
  const scale = Math.max(MIN_SCALE, ...hours.map((h) => h.pm25c ?? 0));
  return (
    <div className="card">
      <div
        className="flex items-end gap-[2px] h-24"
        role="img"
        aria-label="Hourly PM2.5, colour shows smog trapping"
      >
        {hours.map((hour, i) => (
          <div
            key={hour.time}
            className="flex-1 rounded-t-md"
            style={{
              height: `${Math.max(MIN_BAR_PERCENT, ((hour.pm25c ?? 0) / scale) * 100)}%`,
              background: COL[hour.level],
              outline: inBestWindow(snap, i) ? '3px solid #1B2559' : 'none',
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-sm mt-2">
        <span style={{ color: TXT.red }}>■ {t(lang, 'trapped')}</span>
        <span style={{ color: TXT.amber }}>■ Mixed</span>
        <span style={{ color: TXT.green }}>■ Ventilated</span>
      </div>
      <p className="text-xs text-mute mt-2">
        {correctionNote(snap.correction)} · fires: {snap.meta.sources.firms}
      </p>
      <p className="text-xs text-mute mt-1">{freshnessNote(snap)}</p>
    </div>
  );
}
