import config from './config.json' with { type: 'json' };

/** Cigarette equivalence: 22 µg/m³ × 16 m³ = 352 µg of PM2.5 inhaled per cigarette. */
export function cigaretteDoseUg(cfg = config) {
  return cfg.cigarette.pm25_ugm3 * cfg.cigarette.volume_m3;
}

export function cigarettesFromDose(doseUg, cfg = config) {
  return doseUg / cigaretteDoseUg(cfg);
}

export function ageGroup(age, cfg = config) {
  if (!Number.isFinite(age) || age < 0) throw new Error(`Invalid age: ${age}`);
  return cfg.ageGroups.find((g) => age <= g.maxAge).id;
}

/** BR(activity, age) in m³/h */
export function breathingRate(activity, age, cfg = config) {
  const row = cfg.breathingRate[ageGroup(age, cfg)];
  if (!(activity in row)) throw new Error(`Unknown activity: ${activity}`);
  return row[activity];
}

export function placeFactor(place, cfg = config) {
  if (!(place in cfg.placeFactor)) throw new Error(`Unknown place: ${place}`);
  return cfg.placeFactor[place];
}

/**
 * Dose = Σ C(h) × F_place × BR(activity, age) × hours   (µg of PM2.5 inhaled)
 * slots: [{ conc (µg/m³), place, activity, hours = 1 }]
 */
export function doseOf(slots, age, cfg = config) {
  let dose = 0;
  const breakdown = slots.map((s) => {
    const hours = s.hours ?? 1;
    if (!Number.isFinite(s.conc) || s.conc < 0) throw new Error(`Invalid concentration: ${s.conc}`);
    const d = s.conc * placeFactor(s.place, cfg) * breathingRate(s.activity, age, cfg) * hours;
    dose += d;
    return { ...s, hours, dose: d };
  });
  return { dose, cigarettes: cigarettesFromDose(dose, cfg), breakdown };
}

export function doseSaved(baselineUg, planUg, cfg = config) {
  const saved = baselineUg - planUg;
  return { doseSavedUg: saved, cigarettesSaved: cigarettesFromDose(saved, cfg) };
}
