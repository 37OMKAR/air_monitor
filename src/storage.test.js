// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { load, save } from './storage.js';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('storage', () => {
  it('round-trips JSON values', () => {
    save('family', [{ name: 'Asha' }]);
    expect(load('family', null)).toEqual([{ name: 'Asha' }]);
  });
  it('returns the fallback for a missing key', () => {
    expect(load('nothing', 'fallback')).toBe('fallback');
  });
  it('returns the fallback for corrupted data instead of throwing', () => {
    localStorage.setItem('lang', '{not json');
    expect(load('lang', 'en')).toBe('en');
  });
  it('does not throw when storage is blocked or full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => save('lang', 'hi')).not.toThrow();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(load('lang', 'en')).toBe('en');
  });
});
