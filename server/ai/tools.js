import { roomEstimate } from '../../src/logic/room.js';
import { ledgerFor, choiceIds } from '../../src/logic/ledger.js';
import { hourOfDay } from '../../src/logic/trap.js';
import { windowDose } from '../planner.js';

const S = (type, description, extra = {}) => ({ type, description, ...extra });
export const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'get_ventilation',
        description:
          "Today's ventilation: how many of next 24 h are trapped, current state, and best 2-hour ventilation window.",
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'get_smoke',
        description:
          'Upwind fire (smoke) risk from satellite detections at 850 hPa wind; counts are lower bounds.',
        parameters: { type: 'OBJECT', properties: {} },
      },
      {
        name: 'get_member_plan',
        description:
          'Baseline vs recommended outdoor window for a family member, with dose and cigarette-equivalent saved.',
        parameters: {
          type: 'OBJECT',
          properties: { member_id: S('STRING', 'member id') },
          required: ['member_id'],
        },
      },
      {
        name: 'evaluate_window',
        description:
          'Dose (µg) and cigarette equivalent for a member doing an activity at a place for N hours starting at a local hour in the next 24 h.',
        parameters: {
          type: 'OBJECT',
          properties: {
            member_id: S('STRING', 'member id'),
            start_hour: S('INTEGER', 'local hour 0-23'),
            duration_hours: S('INTEGER', 'hours 1-6'),
            place: S(
              'STRING',
              'outdoor|vehicle_open|vehicle_ac|indoor_open|indoor_closed|indoor_purifier',
            ),
            activity: S('STRING', 'sleep|rest|light|moderate|heavy'),
          },
          required: ['member_id', 'start_hour', 'duration_hours', 'place', 'activity'],
        },
      },
      {
        name: 'get_room_estimate',
        description: 'Indoor/outdoor ratio and time-to-clean for a room.',
        parameters: {
          type: 'OBJECT',
          properties: {
            ach: S('NUMBER', 'air changes per hour'),
            cadr_m3h: S('NUMBER', 'purifier clean air delivery rate m3/h'),
            volume_m3: S('NUMBER', 'room volume'),
          },
          required: ['ach', 'volume_m3'],
        },
      },
      {
        name: 'get_ledger',
        description: `Emit-vs-breathe for a trip. choice one of: ${choiceIds().join(', ')}.`,
        parameters: {
          type: 'OBJECT',
          properties: {
            choice: S('STRING', 'travel choice'),
            km: S('NUMBER', 'distance km'),
            age: S('INTEGER', 'traveller age'),
          },
          required: ['choice', 'km'],
        },
      },
    ],
  },
];

const round = (v, d = 1) => (typeof v === 'number' ? Number(v.toFixed(d)) : v);
const slim = (w) =>
  w && {
    startHour: w.startHour,
    endHour: w.endHour,
    durationH: w.durationH,
    place: w.place,
    activity: w.activity,
    meanPm25: round(w.meanPm25, 0),
    anyTrapped: w.anyTrapped,
    doseUg: round(w.doseUg, 0),
    cigarettes: round(w.cigarettes, 1),
  };

export function makeToolRunner({ snapshot, members, plans }) {
  const cur = snapshot.hours[snapshot.nowIndex];
  const find = (id) => {
    const m = members.find((x) => x.id === id);
    if (!m) throw new Error(`Unknown member_id ${id}`);
    return m;
  };
  return {
    get_ventilation: () => {
      const next = snapshot.hours.slice(snapshot.nowIndex, snapshot.nowIndex + 24);
      return {
        trappedHoursNext24: next.filter((h) => h.trapped).length,
        nowTrapped: cur.trapped,
        nowPm25: round(cur.pm25c, 0),
        bestWindow: snapshot.best && {
          startHour: snapshot.best.startHour,
          endHour: snapshot.best.endHour % 24,
        },
      };
    },
    get_smoke: () => {
      const s = snapshot.smoke;
      return {
        label: s.label,
        count: s.count,
        atLeast: true,
        etaHours: s.etaHours == null ? null : round(s.etaHours, 0),
        nearestKm: s.nearest ? round(s.nearest.distKm, 0) : null,
      };
    },
    get_member_plan: ({ member_id }) => {
      find(member_id);
      const p = plans[member_id];
      return {
        baseline: slim(p.baseline),
        recommended: slim(p.recommended),
        doseSavedUg: round(p.doseSavedUg, 0),
        cigarettesSaved: round(p.cigarettesSaved, 1),
        indoorAlt: slim(p.indoorAlt),
        changed: p.changed,
      };
    },
    evaluate_window: ({ member_id, start_hour, duration_hours, place, activity }) => {
      const m = find(member_id);
      const idx = snapshot.hours.findIndex(
        (h, i) => i >= snapshot.nowIndex && hourOfDay(h.time) === Number(start_hour),
      );
      if (idx < 0) throw new Error('start_hour not in next 24 h');
      const w = windowDose(
        m,
        snapshot,
        idx,
        Math.max(1, Math.min(6, Number(duration_hours))),
        place,
        activity,
      );
      if (!w) throw new Error('No data for that window');
      return slim(w);
    },
    get_room_estimate: ({ ach, cadr_m3h = 0, volume_m3 }) => {
      const r = roomEstimate({ ach, cadr: cadr_m3h, volume: volume_m3, outdoorPm25: cur.pm25c });
      return {
        ioRatio: round(r.io, 2),
        indoorPm25: round(r.indoorPm25, 0),
        timeToCleanMinutes: round(r.timeToCleanMinutes, 0),
      };
    },
    get_ledger: ({ choice, km, age = 30 }) => {
      const l = ledgerFor(choice, Number(km), { conc: cur.pm25c, age });
      return {
        choice: l.label,
        km: l.km,
        minutes: round(l.minutes, 0),
        co2_g: round(l.emit.co2_g, 0),
        pm25_mg: round(l.emit.pm25_mg, 0),
        doseUg: round(l.breathe.doseUg, 0),
        cigarettes: round(l.breathe.cigarettes, 1),
        factorsVerified: l.verified,
      };
    },
  };
}
