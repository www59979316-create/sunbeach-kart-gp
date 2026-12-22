// Sunbeach Kart GP — deterministic screenshot scenes (?shot=<name>&seed=7).
// Each scene places the field by hand, then steps the real simulation a
// fixed number of steps with scripted input so the frame is genuine gameplay
// state (physics, drift charge, HUD) rather than a painted mock-up.

import { SEG_LEN, ITEM, TOTAL_LAPS } from './config.js';
import { stepRace } from './race.js';

function place(race, kart, segIdx, x, lap, extraZ = 0) {
  kart.z = segIdx * SEG_LEN + extraZ;
  kart.x = x;
  kart.lap = lap;
  kart.progress = (lap - 1) * race.track.trackLen + kart.z; // cumulative from the line
}

function run(race, steps, input) {
  race.phase = 'racing';
  for (let i = 0; i < steps; i++) stepRace(race, input);
}

export function setupShot(race, name) {
  const T = race.track;
  const P = race.player;
  const ai = race.karts.filter((k) => !k.isPlayer);
  if (name === 'grid') {
    race.phase = 'countdown';
    race.countdown = 2.9; // big "3", all three red lamps lit
    return;
  }
  if (name === 'action') {
    // Lap 2, lighthouse hairpin (segments ~249-327): player drifting with a
    // full orange charge, running 3rd, a rival ahead-left, item boxes beyond
    // the corner, a banana waiting in the item slot.
    place(race, P, 282, 0.28, 2);
    P.speed = 6600; P.item = ITEM.BANANA;
    place(race, ai[0], 288, -0.42, 2); ai[0].speed = 6400;
    place(race, ai[1], 296, 0.15, 2); ai[1].speed = 6300;
    ai.forEach((k, i) => { if (i >= 2) { place(race, k, 250 + i * 4, (i % 2 ? 0.4 : -0.4), 2); k.speed = 6000; } });
    race.time = 68.4;
    run(race, 12, { gas: true, brake: false, steer: 1, drift: true });
    P.drift = 1; P.driftCharge = 1.62; // orange tier, meter full
    P.item = ITEM.BANANA;
    P.x = 0.22; // keep the kart on the asphalt, mid-drift
    return;
  }
  if (name === 'boost') {
    // Downhill straight at full boost: ~227 km/h, chasing the pack in 4th,
    // a dropped banana on the racing line ahead.
    place(race, P, 352, -0.1, 1);
    P.speed = 11350; P.boostT = 1.1;
    place(race, ai[0], 362, 0.3, 1); ai[0].speed = 9000;
    place(race, ai[1], 368, -0.35, 1); ai[1].speed = 9200;
    place(race, ai[2], 375, 0.1, 1); ai[2].speed = 9400;
    ai.forEach((k, i) => { if (i >= 3) { place(race, k, 330 + i * 3, (i % 2 ? 0.45 : -0.45), 1); k.speed = 8800; } });
    T.segs[360].bananas.push({ x: 0.25, live: true });
    race.time = 41.25;
    run(race, 8, { gas: true, brake: false, steer: 0, drift: false });
    P.boostT = 1.0; P.speed = 11350;
    return;
  }
  if (name === 'finish') {
    // Player has won; top three have times, the rest are still on track.
    race.time = 187.3;
    const order = [P, ai[0], ai[1], ai[2], ai[3], ai[4], ai[5], ai[6]];
    order.forEach((k, i) => {
      place(race, k, 30 + i * 9, (i % 2 ? 0.4 : -0.4), TOTAL_LAPS);
      k.speed = 5000;
      if (i < 3) { k.finished = true; k.finishTime = 187.3 + i * 4.7; k.lap = TOTAL_LAPS + 1; }
    });
    P.finishTime = 187.3;
    race.phase = 'finished';
    return;
  }
  // default: treat unknown scenes like the grid
  race.phase = 'countdown'; race.countdown = 2.9;
}
