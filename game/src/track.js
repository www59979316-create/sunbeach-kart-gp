// Sunbeach Kart GP — builds the Sunbeach Circuit as a list of segments.
// Each segment carries its curve, world Y at both ends, colours, roadside
// sprites, item-box rows and boost pads. Layout follows the design brief:
// start straight, beach right-hander, climbing left, lighthouse hairpin,
// downhill straight, palm-grove S-curves, final left back to the straight.

import { SEG_LEN, RUMBLE } from './config.js';
import { mulberry32 } from './random.js';

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

export function buildTrack(seed = 7) {
  const rng = mulberry32(seed * 7919 + 13);
  const segs = [];
  let lastY = 0;

  function addSeg(curve, y) {
    const n = segs.length;
    segs.push({
      index: n,
      curve,
      y1: lastY, y2: y,
      sprites: [], boxes: [], bananas: [],
      boost: false,
      rumble: Math.floor(n / RUMBLE) % 2 === 0,
      fog: 0,
    });
    lastY = y;
  }
  function addRoad(enter, hold, leave, curve, dy) {
    const startY = lastY;
    const endY = startY + dy * SEG_LEN;
    const total = enter + hold + leave;
    for (let i = 0; i < enter; i++) addSeg(easeIn(0, curve, i / enter), easeInOut(startY, endY, i / total));
    for (let i = 0; i < hold; i++) addSeg(curve, easeInOut(startY, endY, (enter + i) / total));
    for (let i = 0; i < leave; i++) addSeg(easeInOut(curve, 0, i / leave), easeInOut(startY, endY, (enter + hold + i) / total));
  }
  const straight = (n) => addRoad(n, n, n, 0, 0);
  const hill = (n, dy) => addRoad(n, n, n, 0, dy);
  const bend = (n, curve, dy = 0) => addRoad(n, n, n, curve, dy);

  straight(25);            // start/finish straight: grid, grandstand, gantry
  bend(30, 2, 0);          // beach right-hander
  bend(28, -3, 14);        // climbing left
  bend(26, 5, 4);          // lighthouse hairpin (tightest right)
  hill(30, -20);           // downhill straight
  bend(24, -4, 0);         // palm grove S: left
  bend(24, 4, 0);          // palm grove S: right
  bend(28, -2, 2);         // final left sweeper
  straight(18);            // run back to the line

  const trackLen = segs.length * SEG_LEN;

  // --- roadside dressing -------------------------------------------------
  const kinds = ['palm', 'pine', 'billboard', 'tires', 'umbrella', 'flag'];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (i % 7 === 0) s.sprites.push({ kind: kinds[Math.floor(rng() * 3)], side: -1, off: 2.4 + rng() * 1.6, scale: 0.9 + rng() * 0.5 });
    if (i % 9 === 4) s.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], side: 1, off: 2.5 + rng() * 1.8, scale: 0.9 + rng() * 0.5 });
    if (i % 23 === 10) s.sprites.push({ kind: 'umbrella', side: rng() < 0.5 ? -1 : 1, off: 3.4 + rng(), scale: 1 });
  }
  // start straight: grandstand left, gantry + flags at the line
  for (let i = 2; i < 16; i++) segs[i].sprites.push({ kind: 'stand', side: -1, off: 3.1, scale: 1.25 });
  segs[4].sprites.push({ kind: 'gantry', side: 0, off: 0, scale: 1 });
  for (let i = 0; i < segs.length; i += 31) segs[i].sprites.push({ kind: 'flag', side: 1, off: 2.2, scale: 1.1 });

  // --- item box rows: a rainbow line of four across the road -------------
  const boxRows = [60, 150, 235, 330, 420, 505, 585];
  for (const at of boxRows) {
    for (let k = 0; k < segs.length; k++) {
      if (Math.abs(k - at) < segs.length - 4 && segs[at]) {
        segs[at].boxes = [-0.66, -0.22, 0.22, 0.66].map((x) => ({ x, taken: 0 }));
        break;
      }
    }
  }
  // --- boost pads on the downhill and out of the hairpin -----------------
  for (const at of [268, 272, 380, 384, 388, 470]) if (segs[at]) segs[at].boost = true;

  return { segs, trackLen, totalSegs: segs.length };
}

export function segAt(track, z) {
  const n = Math.floor(z / SEG_LEN) % track.totalSegs;
  return track.segs[(n + track.totalSegs) % track.totalSegs];
}
