// Sunbeach Kart GP — boot + state machine.
// States: title -> countdown -> racing -> finished -> (Enter) title again.
// ?shot=<scene>&seed=<n> renders one deterministic scene for screenshots.

import { VIEW_W, VIEW_H, DT } from './config.js';
import { buildTrack } from './track.js';
import { createRace, stepRace, useItem } from './race.js';
import { renderRace, drawTitle } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const track = buildTrack(seed);
let race = createRace(track, seed);
let state = 'title';

const audio = createAudio();
const { input, consumeUseItem } = createInput(canvas, startRace);

function startRace() {
  if (shot) return;
  audio.init();
  if (state === 'title' || state === 'finished') {
    race = createRace(track, seed + Math.floor(Math.random() * 1000));
    state = 'race';
  }
}

if (shot) {
  setupShot(race, shot);
  renderRace(ctx, race, { steer: shot === 'action' ? 1 : 0 });
} else {
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= DT) {
      acc -= DT;
      if (state === 'race') {
        if (consumeUseItem()) useItem(race, race.player);
        const events = stepRace(race, input);
        for (const ev of events) audio.event(ev === 'shield-block' ? 'bump' : ev);
        if (race.phase === 'finished') state = 'finished';
      }
    }
    if (state === 'title') drawTitle(ctx, race);
    else renderRace(ctx, race, { steer: input.steer });
    audio.setEngine(race.player.speed / 12000, state === 'race' && race.phase === 'racing');
  }
  requestAnimationFrame(frame);
}
