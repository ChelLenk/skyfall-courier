// rng.js — seeded randomness so ?seed=N replays the same sky, clouds and gusts.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapDeg = (d) => ((d % 360) + 360) % 360;
export function angleDiff(a, b) {
  let d = wrapDeg(a - b);
  return d > 180 ? d - 360 : d;
}
