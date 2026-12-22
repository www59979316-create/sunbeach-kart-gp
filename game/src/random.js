// Sunbeach Kart GP — deterministic seeded RNG (mulberry32).
// Same seed => same track dressing, same AI jitter, same screenshot scenes.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickWeighted(rng, pairs) {
  // pairs: [[value, weight], ...]
  let total = 0;
  for (const [, w] of pairs) total += w;
  let roll = rng() * total;
  for (const [v, w] of pairs) {
    roll -= w;
    if (roll <= 0) return v;
  }
  return pairs[pairs.length - 1][0];
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// shortest signed wrap of a track position into (-len/2, len/2]
export function wrapDelta(d, len) {
  let x = d % len;
  if (x > len / 2) x -= len;
  if (x < -len / 2) x += len;
  return x;
}
