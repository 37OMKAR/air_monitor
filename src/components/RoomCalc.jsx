import { useState } from 'react';
import { t } from '../i18n.js';
import { roomEstimate } from '../logic/room.js';
import { NumberField } from './Field.jsx';
import { PageHero } from './PageHero.jsx';

const DEFAULT_ROOM = { volume: 30, ach: 0.5, cadr: 0 };

function Tile({ label, value, unit }) {
  return (
    <div className="rounded-2xl bg-paper p-3 text-center">
      <p className="font-display text-3xl font-medium leading-none text-ink">{value}</p>
      {unit && <p className="text-[11px] text-mute">{unit}</p>}
      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-mute">{label}</p>
    </div>
  );
}

/** Estimates for the room with and without the purifier; null while the inputs are invalid. */
function estimates(room, outdoorPm25) {
  try {
    return {
      withPurifier: roomEstimate({ ...room, outdoorPm25 }),
      without: roomEstimate({ ...room, cadr: 0, outdoorPm25 }),
    };
  } catch {
    return null; // e.g. a room volume of 0: show no result until the inputs make sense
  }
}

function Results({ result, outdoor, hasPurifier }) {
  const { withPurifier: r, without } = result;
  return (
    <div className="card space-y-3" role="status">
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Outdoor" value={Math.round(outdoor)} unit="µg/m³" />
        <Tile label="I/O ratio" value={r.io.toFixed(2)} />
        <Tile label="Time to clean" value={Math.round(r.timeToCleanMinutes)} unit="min" />
      </div>
      {hasPurifier && (
        <p className="text-sm text-mute">
          With the purifier: <b className="text-leaf">{Math.round(r.indoorPm25)} µg/m³</b> instead
          of <b>{Math.round(without.indoorPm25)} µg/m³</b> without it.
        </p>
      )}
    </div>
  );
}

/** What closed windows and an air purifier do for a room, at today's outdoor PM2.5. */
export function RoomCalc({ snap, lang }) {
  const [room, setRoom] = useState(DEFAULT_ROOM);
  const outdoor = snap.hours[snap.nowIndex].pm25c;
  const result = estimates(room, outdoor);
  const set = (field) => (value) => setRoom({ ...room, [field]: value });
  return (
    <div className="space-y-4">
      <PageHero
        title={t(lang, 'room')}
        subtitle={t(lang, 'roomSub')}
        big={result ? Math.round(result.withPurifier.indoorPm25) : '–'}
        unit="µg/m³ PM2.5 indoors"
      />
      <div className="card space-y-3">
        <NumberField
          label="Room volume (m³)"
          min="0"
          step={1}
          value={room.volume}
          onChange={set('volume')}
        />
        <NumberField
          label="Air changes per hour (closed 0.3–0.5, windows open ≥ 2)"
          min="0"
          step={0.1}
          value={room.ach}
          onChange={set('ach')}
        />
        <NumberField
          label="Purifier CADR (m³/h, 0 = none)"
          min="0"
          step={10}
          value={room.cadr}
          onChange={set('cadr')}
        />
      </div>
      {result && <Results result={result} outdoor={outdoor} hasPurifier={room.cadr > 0} />}
    </div>
  );
}
