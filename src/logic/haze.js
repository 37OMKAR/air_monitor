/** Dark-channel-prior haze score (He et al. 2009). Input: { data: RGBA array, width, height }. */
function minFilter(src, w, h, r) {
  const tmp = new Float32Array(w * h),
    out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 255;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++)
        m = Math.min(m, src[y * w + k]);
      tmp[y * w + x] = m;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 255;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++)
        m = Math.min(m, tmp[k * w + x]);
      out[y * w + x] = m;
    }
  return out;
}

function darkChannel({ data, width: w, height: h }, radius = 3) {
  const mins = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) mins[i] = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  return minFilter(mins, w, h, radius);
}

/**
 * Score 0–100 (higher = hazier). A = mean colour intensity of the brightest 0.1% dark-channel
 * pixels; transmission t = 1 − ω·dark/A; score = 100·(1 − mean t).
 * Works best when the frame holds a distant skyline/trees, not only open sky.
 */
export function hazeScore(img, { omega = 0.95, radius = 3 } = {}) {
  const { data, width: w, height: h } = img;
  const dc = darkChannel(img, radius);
  const idx = [...dc.keys()]
    .sort((a, b) => dc[b] - dc[a])
    .slice(0, Math.max(1, Math.floor(w * h * 0.001)));
  let A = 0;
  for (const i of idx) A += (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
  A = Math.max(1, A / idx.length);
  let tSum = 0;
  for (let i = 0; i < dc.length; i++) tSum += 1 - omega * Math.min(1, dc[i] / A);
  const score = Math.max(0, Math.min(100, 100 * (1 - tSum / dc.length)));
  return { score, atmosphericLight: A, label: hazeLabel(score) };
}

const HAZE_LABELS = [
  [25, 'clear'],
  [50, 'hazy'],
  [75, 'very hazy'],
];

export function hazeLabel(score) {
  const match = HAZE_LABELS.find(([below]) => score < below);
  return match ? match[1] : 'dense haze';
}
