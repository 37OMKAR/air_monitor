import { describe, it, expect } from 'vitest';
import { ledgerFor, compareChoices, choiceIds } from './ledger.js';
import emissions from './emissions.json' with { type: 'json' };

describe('ledger', () => {
  it('every factor row cites a source', () => {
    for (const [id, c] of Object.entries(emissions.choices)) {
      expect(c.source, id).toBeTruthy();
      expect(typeof c.verified).toBe('boolean');
    }
  });
  it('walk emits nothing but breathes', () => {
    const w = ledgerFor('walk', 2, { conc: 150, age: 30 });
    expect(w.emit.co2_g).toBe(0);
    expect(w.breathe.doseUg).toBeGreaterThan(0);
    expect(w.minutes).toBeCloseTo((2 / 4.5) * 60, 6);
  });
  it('car emits more CO2 than bus per km', () => {
    const [car, bus] = compareChoices(['car_petrol', 'bus'], 10, { conc: 100 });
    expect(car.emit.co2_g).toBeGreaterThan(bus.emit.co2_g);
  });
  it('AC car breathes less per hour than open scooter at equal time', () => {
    const car = ledgerFor('car_petrol', 10, { conc: 100 });
    const two = ledgerFor('two_wheeler', 10, { conc: 100 });
    expect(car.breathe.doseUg / car.minutes).toBeLessThan(two.breathe.doseUg / two.minutes);
  });
  it('rejects unknown choice / bad km', () => {
    expect(() => ledgerFor('teleport', 1, { conc: 1 })).toThrow();
    expect(() => ledgerFor('walk', 0, { conc: 1 })).toThrow();
    expect(choiceIds().length).toBeGreaterThan(4);
  });
});
