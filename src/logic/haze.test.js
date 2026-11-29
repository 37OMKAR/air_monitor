import { describe, it, expect } from 'vitest';
import { hazeScore, hazeLabel } from './haze.js';

function img(w, h, fn) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  return { data, width: w, height: h };
}
describe('haze (dark channel prior)', () => {
  // Clear: saturated dark objects against bright sky
  const clearPixel = (x, y) => {
    if (y < 10) return [200, 220, 255]; // sky
    return (x + y) % 7 === 0 ? [10, 80, 20] : [30, 40, 15]; // dark foliage
  };
  const clear = img(40, 30, clearPixel);
  // Hazy: everything lifted to a bright greyish veil
  const hazy = img(40, 30, (x, y) => (y < 10 ? [215, 215, 220] : [190 + ((x + y) % 5), 188, 192]));
  it('clear scene scores lower than hazy scene', () => {
    const c = hazeScore(clear),
      h = hazeScore(hazy);
    expect(c.score).toBeLessThan(h.score);
    expect(h.score).toBeGreaterThan(50);
    expect(c.score).toBeGreaterThanOrEqual(0);
    expect(h.score).toBeLessThanOrEqual(100);
  });
  it('labels', () => {
    expect(hazeLabel(10)).toBe('clear');
    expect(hazeLabel(60)).toBe('very hazy');
  });
});
