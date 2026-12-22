// Sunbeach Kart GP — race simulation: player physics, drift, AI, items,
// positions, laps, particles. Fixed-step (DT) so screenshot scenes and the
// Node self-test are deterministic for a given seed and input script.

import {
  SEG_LEN, MAX_SPEED, ACCEL, BRAKE, COAST, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, DT, ITEM, TOTAL_LAPS, RACERS, LANES_X,
} from './config.js';
import { mulberry32, clamp, lerp, wrapDelta, pickWeighted } from './random.js';
import { segAt } from './track.js';

export function createRace(track, seed = 7) {
  const rng = mulberry32(seed * 31337 + 5);
  const karts = RACERS.map((r, i) => {
    // grid: two staggered columns, player (index 0) starts 6th
    const order = [5, 0, 1, 2, 3, 4, 6, 7]; // grid slot -> racer index shuffle below
    return {
      idx: i, racer: r, isPlayer: i === 0,
      x: 0, z: 0, speed: 0,
      lap: 1, progress: 0, finished: false, finishTime: null,
      item: ITEM.NONE, shieldT: 0, starT: 0, boostT: 0, spinT: 0, spinAngle: 0,
      drift: 0, driftDir: 0, driftCharge: 0,
      aiPhase: rng() * Math.PI * 2, aiItemT: 2 + rng() * 5, skill: r.skill,
      offroad: false, hitCooldown: 0,
    };
  });
  // place karts on the grid: slot s sits behind the line, two columns
  const gridOrder = [1, 2, 3, 4, 5, 0, 6, 7]; // racer indices by grid slot; player slot 5 (6th)
  gridOrder.forEach((racerIdx, slot) => {
    const k = karts[racerIdx];
    const row = Math.floor(slot / 2);
    k.x = LANES_X[slot % 2];
    k.z = track.trackLen - (row + 1) * SEG_LEN * 6;
    // negative until the line is crossed; the small per-slot epsilon breaks
    // the tie between the two karts sharing a grid row
    k.progress = k.z - track.trackLen + (7 - slot) * 2;
  });
  return {
    track, rng, karts,
    time: 0, phase: 'countdown', countdown: 3.999, goFlash: 0,
    particles: [], events: [],
    player: karts[0],
  };
}

function totalProgress(race, k) {
  // k.progress is cumulative distance from the start line (it keeps growing
  // past one track length), so it already encodes the lap.
  return k.progress;
}

export function standings(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return totalProgress(race, b) - totalProgress(race, a);
  });
}
export function playerPosition(race) {
  return standings(race).indexOf(race.player) + 1;
}

function grantItem(race, k) {
  const pos = standings(race).indexOf(k) + 1;
  // rubber-band draw: leaders mostly bananas/shields, trailers turbo/star
  const table = pos <= 2
    ? [[ITEM.BANANA, 5], [ITEM.SHIELD, 4], [ITEM.TURBO, 2], [ITEM.STAR, 1]]
    : pos <= 5
      ? [[ITEM.TURBO, 4], [ITEM.BANANA, 3], [ITEM.SHIELD, 3], [ITEM.STAR, 2]]
      : [[ITEM.TURBO, 5], [ITEM.STAR, 4], [ITEM.SHIELD, 2], [ITEM.BANANA, 1]];
  k.item = pickWeighted(race.rng, table);
}

export function useItem(race, k) {
  if (k.item === ITEM.NONE || k.spinT > 0) return;
  const it = k.item; k.item = ITEM.NONE;
  if (it === ITEM.TURBO) { k.boostT = Math.max(k.boostT, 1.5); race.events.push('boost'); }
  else if (it === ITEM.STAR) { k.starT = 5; race.events.push('star'); }
  else if (it === ITEM.SHIELD) { k.shieldT = 8; race.events.push('shield'); }
  else if (it === ITEM.BANANA) {
    const behind = ((k.z - SEG_LEN * 1.4) % race.track.trackLen + race.track.trackLen) % race.track.trackLen;
    segAt(race.track, behind).bananas.push({ x: k.x, live: true });
    race.events.push('banana-drop');
  }
}

function hitKart(race, k, why) {
  if (k.starT > 0 || k.spinT > 0) return;
  if (k.shieldT > 0) { k.shieldT = 0; race.events.push('shield-block'); return; }
  if (why === 'banana') {
    k.spinT = 0.9; k.spinAngle = 0; race.events.push('spin');
  }
}

function spawnParticles(race, x, z, kind, n, color) {
  for (let i = 0; i < n; i++) {
    race.particles.push({
      x: x + (race.rng() - 0.5) * 0.2, z, kind,
      vx: (race.rng() - 0.5) * 0.9, vy: -(0.4 + race.rng() * 0.9),
      life: 0.45 + race.rng() * 0.4, age: 0, color,
    });
  }
}

function stepKart(race, k, input) {
  const track = race.track;
  const seg = segAt(track, k.z);
  const speedPct = k.speed / MAX_SPEED;
  const startZ = k.z;

  // steering: player from input, AI follows the racing line (road centre
  // pulled against the upcoming curve) and dodges bananas ahead.
  let steer = 0;
  if (k.isPlayer) {
    steer = input.steer;
  } else {
    const ahead = segAt(track, k.z + k.speed * 0.55);
    let target = -ahead.curve * 0.16 + Math.sin(race.time * 0.7 + k.aiPhase) * 0.05;
    for (const b of ahead.bananas) if (b.live && Math.abs(b.x - k.x) < 0.35) target += b.x > k.x ? -0.5 : 0.5;
    for (const row of [seg, ahead]) for (const box of row.boxes) {
      if (!box.taken) { target = lerp(target, box.x, 0.35); break; }
    }
    steer = clamp((target - k.x) * 2.4, -1, 1);
  }
  const steerRate = 2.05 * (k.spinT > 0 ? 0 : 1);
  k.x += steer * steerRate * DT * Math.min(1, speedPct * 1.6);

  // drift: hold Shift while steering at speed; charge builds, release pays out
  const wantsDrift = input.drift && steer !== 0 && speedPct > 0.45 && k.spinT <= 0;
  if (wantsDrift) {
    if (!k.drift) { k.drift = 1; k.driftDir = Math.sign(steer); k.driftCharge = 0; }
    k.driftCharge += DT;
    k.x += k.driftDir * 1.15 * DT * speedPct;
    const col = k.driftCharge >= 1.5 ? '#ff8c2e' : k.driftCharge >= 0.7 ? '#54c8ff' : '#ffffff';
    if (race.rng() < 0.75) spawnParticles(race, k.x - k.driftDir * 0.3, k.z, 'spark', 2, col);
  } else if (k.drift) {
    if (k.driftCharge >= 1.5) k.boostT = Math.max(k.boostT, 1.05);
    else if (k.driftCharge >= 0.7) k.boostT = Math.max(k.boostT, 0.65);
    k.drift = 0; k.driftCharge = 0;
  }

  // centrifugal push + offroad
  k.x -= seg.curve * CENTRIFUGAL * speedPct * speedPct * DT * 2.2 * (k.drift ? 0.45 : 1);
  k.offroad = Math.abs(k.x) > 1;

  // longitudinal physics
  let accel = COAST;
  const topSpeed = MAX_SPEED * (k.isPlayer ? 1 : 0.86 + k.skill * 0.13) * (k.offroad ? 1 : 1);
  if (k.spinT > 0) { k.spinT -= DT; k.spinAngle += DT * (Math.PI * 2 / 0.9); k.speed = Math.max(0, k.speed - MAX_SPEED * DT * 1.6); }
  else {
    if (input.gas) accel = ACCEL;
    if (input.brake) accel = BRAKE;
    if (k.boostT > 0) { k.boostT -= DT; accel = ACCEL * 1.7; }
    if (k.starT > 0) { k.starT -= DT; accel = Math.max(accel, ACCEL * 1.25); }
    k.speed += accel * DT;
    const cap = k.boostT > 0 || k.starT > 0 ? MAX_SPEED * 1.28 : topSpeed;
    if (k.speed > cap) k.speed = Math.max(cap, k.speed - MAX_SPEED * DT * 1.4);
    if (k.offroad && k.starT <= 0 && k.speed > OFFROAD_LIMIT) k.speed += OFFROAD_DECEL * DT;
    if (k.speed < 0) k.speed = 0;
  }
  if (k.shieldT > 0) k.shieldT -= DT;
  if (k.hitCooldown > 0) k.hitCooldown -= DT;

  k.z = (k.z + k.speed * DT) % track.trackLen;
  k.progress += wrapDelta(k.z - startZ, track.trackLen);
  const newLap = Math.floor(totalProgress(race, k) / track.trackLen) + 1;
  if (newLap !== k.lap) {
    k.lap = newLap;
    if (k.lap > TOTAL_LAPS && !k.finished) {
      k.finished = true; k.finishTime = race.time;
      if (k.isPlayer) race.events.push('finish');
    }
  }

  // boost pads
  if (seg.boost && Math.abs(k.x) < 0.8 && k.speed > 0) {
    if (k.boostT < 0.5) race.events.push('pad');
    k.boostT = Math.max(k.boostT, 0.9);
  }
  // item boxes
  for (const box of seg.boxes) {
    if (box.taken > 0) box.taken -= DT;
    else if (k.item === ITEM.NONE && Math.abs(k.x - box.x) < 0.30 && Math.abs(wrapDelta(k.z - seg.index * SEG_LEN, track.trackLen)) < SEG_LEN) {
      box.taken = 6; grantItem(race, k); race.events.push('pickup');
    }
  }
  // bananas on the road
  for (const b of seg.bananas) {
    if (b.live && Math.abs(k.x - b.x) < 0.26 && k.speed > 0) { b.live = false; hitKart(race, k, 'banana'); }
  }
  // kart-to-kart bumps
  for (const other of race.karts) {
    if (other === k || k.hitCooldown > 0) continue;
    const dz = wrapDelta(other.z - k.z, track.trackLen);
    if (Math.abs(dz) < SEG_LEN * 0.55 && Math.abs(other.x - k.x) < 0.34) {
      if (k.starT > 0 && other.starT <= 0) { other.spinT = 0.7; other.spinAngle = 0; race.events.push('star-hit'); }
      else if (other.speed < k.speed) { k.speed = other.speed; k.hitCooldown = 0.25; race.events.push('bump'); }
    }
  }
  // AI item usage + throttle discipline in corners
  if (!k.isPlayer) {
    k.aiItemT -= DT;
    if (k.aiItemT <= 0) { useItem(race, k); k.aiItemT = 3 + race.rng() * 6; }
  }
  return seg;
}

export function stepRace(race, input) {
  race.events.length = 0;
  if (race.phase === 'countdown') {
    race.countdown -= DT;
    if (race.countdown <= 0) { race.phase = 'racing'; race.goFlash = 0.9; race.events.push('go'); }
    return race.events;
  }
  if (race.phase === 'finished') return race.events;
  race.time += DT;
  if (race.goFlash > 0) race.goFlash -= DT;

  for (const k of race.karts) {
    let inp;
    if (k.isPlayer) inp = input;
    else {
      const seg = segAt(race.track, k.z);
      const sharp = Math.abs(seg.curve) >= 4 && k.speed > MAX_SPEED * 0.8;
      // rubber band: trailers get a small pace gift, leaders ease a touch
      const pos = standings(race).indexOf(k);
      const band = pos >= 6 ? 1.03 : pos <= 1 ? 0.985 : 1;
      inp = {
        gas: !sharp, brake: sharp,
        steer: 0, // computed inside stepKart from the racing line
        drift: Math.abs(seg.curve) >= 3 && race.rng() < 0.012,
      };
      k._band = band;
    }
    const before = k.speed;
    stepKart(race, k, inp);
    if (k._band) { k.speed = Math.min(MAX_SPEED * 1.05, k.speed * (1 + (k._band - 1) * DT * 2)); k._band = 0; }
    void before;
  }

  // particles age out
  race.particles = race.particles.filter((p) => (p.age += DT) < p.life);
  for (const p of race.particles) { p.x += p.vx * DT; }

  if (race.player.finished) race.phase = 'finished';
  return race.events;
}

export { DT };
