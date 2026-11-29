import { describe, it, expect } from 'vitest';
import { num, pickImageType, pickLanguage, sanitizeMembers } from './validation.js';

const person = { id: 'a', name: 'Asha', age: 30, activity: 'light', startHour: 7, durationH: 1 };

describe('num', () => {
  it('accepts numbers (and numeric strings) inside the range', () => {
    expect(num('12.5', 0, 20)).toBe(12.5);
    expect(num(0, 0, 20)).toBe(0);
    expect(num(20, 0, 20)).toBe(20);
  });
  it.each([[-1], [21], ['abc'], [NaN], [Infinity], [undefined]])('rejects %s', (v) => {
    expect(num(v, 0, 20)).toBeNull();
  });
});

describe('pickers', () => {
  it('falls back to English for an unknown language', () => {
    expect(pickLanguage('hi')).toBe('hi');
    expect(pickLanguage('klingon')).toBe('en');
    expect(pickLanguage(undefined)).toBe('en');
  });
  it('falls back to JPEG for an unknown image type', () => {
    expect(pickImageType('image/png')).toBe('image/png');
    expect(pickImageType('application/x-evil')).toBe('image/jpeg');
  });
});

describe('sanitizeMembers', () => {
  it.each([[undefined], [null], [[]], ['x'], [{}]])(
    'rejects a non-list or empty list: %j',
    (raw) => {
      expect(sanitizeMembers(raw)).toBeNull();
    },
  );
  it('rejects more than 8 people', () => {
    expect(sanitizeMembers(Array.from({ length: 9 }, () => person))).toBeNull();
    expect(sanitizeMembers(Array.from({ length: 8 }, () => person))).toHaveLength(8);
  });
  it.each([
    ['age', { age: 'x' }],
    ['age', { age: -1 }],
    ['age', { age: 200 }],
    ['startHour', { startHour: 24 }],
    ['durationH', { durationH: 0 }],
    ['durationH', { durationH: 7 }],
    ['activity', { activity: 'flying' }],
  ])('rejects a bad %s', (_field, patch) => {
    expect(sanitizeMembers([{ ...person, ...patch }])).toBeNull();
  });
  it('rejects the whole list when any one person is bad', () => {
    expect(sanitizeMembers([person, { ...person, age: 'x' }])).toBeNull();
  });
  it('rounds numbers, truncates text, fills defaults and validates the home place', () => {
    const [m] = sanitizeMembers([
      {
        age: 30.6,
        startHour: 6.4,
        durationH: 1.5,
        activity: 'rest',
        name: 'N'.repeat(99),
        homePlace: 'moon',
      },
    ]);
    expect(m).toMatchObject({
      id: '0',
      age: 31,
      startHour: 6,
      durationH: 2,
      homePlace: 'indoor_closed',
    });
    expect(m.name).toHaveLength(30);
    expect(sanitizeMembers([{ ...person, homePlace: 'indoor_purifier' }])[0].homePlace).toBe(
      'indoor_purifier',
    );
    expect(sanitizeMembers([{ ...person, name: '' }])[0].name).toBe('Person 1');
  });
});
