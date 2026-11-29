import emissions from './emissions.json' with { type: 'json' };
import { doseOf } from './dose.js';

export const choiceIds = () => Object.keys(emissions.choices);

/**
 * For one trip: what we emit vs what we breathe.
 * emit: CO2 (g), PM2.5 (mg) from the emission-factor table. breathe: PM2.5 dose (µg) via dose.js.
 */
export function ledgerFor(choice, km, { conc, age = 30, table = emissions } = {}) {
  const c = table.choices[choice];
  if (!c) throw new Error(`Unknown choice: ${choice}`);
  if (!(km > 0)) throw new Error('km must be > 0');
  const hours = km / c.speed_kmh;
  const { dose, cigarettes } = doseOf([{ conc, place: c.place, activity: c.activity, hours }], age);
  return {
    choice,
    label: c.label,
    km,
    minutes: hours * 60,
    emit: { co2_g: c.co2_g_per_km * km, pm25_mg: c.pm25_mg_per_km * km },
    breathe: { doseUg: dose, cigarettes },
    source: c.source,
    verified: c.verified,
  };
}

export function compareChoices(choices, km, opts) {
  return choices.map((c) => ledgerFor(c, km, opts));
}
