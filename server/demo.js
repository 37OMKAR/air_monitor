import { snapshotFrom } from './snapshot.js';
import { destination } from '../src/logic/smoke.js';

/** Deterministic synthetic winter-in-the-plains scenario so the app runs with no keys or network. */
export function demoSnapshot(lat = 28.61, lon = 77.21, hour = null) {
  const offset = 19800;
  const startLocal = new Date(Date.now() + offset * 1000);
  startLocal.setUTCHours(0, 0, 0, 0);
  startLocal.setUTCDate(startLocal.getUTCDate() - 2);
  const time = [];
  for (let i = 0; i < 24 * 7; i++)
    time.push(new Date(startLocal.getTime() + i * 3600e3).toISOString().slice(0, 16));
  const hod = (t) => Number(t.slice(11, 13));
  const aft = (h) => Math.max(0, 1 - Math.abs(h - 15) / 5);
  const aq = {
    utc_offset_seconds: offset,
    timezone: 'Asia/Kolkata',
    hourly: {
      time,
      pm2_5: time.map((t) =>
        Math.round(260 - 190 * aft(hod(t)) + 15 * Math.sin(Date.parse(t) / 3e6)),
      ),
      pm10: time.map((t) => Math.round(380 - 250 * aft(hod(t)))),
      nitrogen_dioxide: time.map((t) => Math.round(70 - 35 * aft(hod(t)))),
    },
  };
  const wx = {
    hourly: {
      time,
      boundary_layer_height: time.map((t) => Math.round(120 + 1500 * aft(hod(t)))),
      wind_speed_10m: time.map((t) => +(3 + 14 * aft(hod(t))).toFixed(1)),
      wind_direction_10m: time.map(() => 300),
      wind_speed_850hPa: time.map(() => 22),
      wind_direction_850hPa: time.map(() => 315),
      relative_humidity_2m: time.map((t) => Math.round(85 - 40 * aft(hod(t)))),
    },
  };
  const fires = [
    [40, 130],
    [20, 180],
    [-15, 230],
    [5, 290],
    [35, 340],
    [0, 360],
  ].map(([off, km], i) => {
    const [fl, fo] = destination(lat, lon, 315 + off, km);
    return { lat: fl, lon: fo, frp: 8 + i * 3, confidence: 'n', date: 'demo', time: '0000' };
  });
  const nowKeyOverride =
    hour == null ? undefined : time[48 + Math.max(0, Math.min(23, Math.round(hour)))].slice(0, 13);
  const snap = snapshotFrom({
    lat,
    lon,
    aq,
    wx,
    firms: { status: 'demo', fires },
    station: { status: 'demo', byKey: {} },
    nowKeyOverride,
  });
  snap.meta.demo = true;
  return snap;
}
