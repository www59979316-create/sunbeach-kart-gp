// Sunbeach Kart GP — renderer: sky/sea backdrop, projected road, sprites,
// karts, HUD, title / countdown / results screens. Classic segment
// projection: each segment is projected from camera space, drawn far-to-near
// as quads, then sprites and karts are placed by their segment's scale.

import { VIEW_W, VIEW_H, SEG_LEN, DRAW_DIST, CAM_HEIGHT, CAM_DEPTH, ROAD_W, TOTAL_LAPS, ITEM, ITEM_NAMES } from './config.js';
import { clamp, lerp } from './random.js';
import { drawKart, drawProp, drawItemBox, drawBanana, drawItemIcon } from './sprites.js';
import { standings, playerPosition } from './race.js';

function project(p, camX, camY, camZ) {
  const dz = Math.max(1, p.z - camZ);
  const scale = CAM_DEPTH / dz;
  p.scale = scale;
  p.sx = Math.round(VIEW_W / 2 + scale * (p.x - camX) * VIEW_W / 2);
  p.sy = Math.round(VIEW_H / 2 - scale * (p.y - camY) * VIEW_H / 2);
  p.sw = Math.round(scale * ROAD_W * VIEW_W / 2);
}

function quad(ctx, x1, y1, w1, x2, y2, w2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
  ctx.closePath(); ctx.fill();
}

function backdrop(ctx, playerX, curveAccum) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.55);
  sky.addColorStop(0, '#3d8bfd'); sky.addColorStop(0.75, '#9fd8ff'); sky.addColorStop(1, '#dff6ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // sun + clouds
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(VIEW_W * 0.82, 82, 38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 331 + 90 - curveAccum * 14) % (VIEW_W + 240) + VIEW_W + 240) % (VIEW_W + 240) - 120;
    const cy = 52 + (i % 3) * 38;
    ctx.beginPath(); ctx.ellipse(cx, cy, 62, 17, 0, 0, Math.PI * 2); ctx.ellipse(cx + 34, cy + 5, 44, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
  // distant mountains (left) and sea (right), parallax by player X
  ctx.fillStyle = '#7fb069';
  ctx.beginPath(); ctx.moveTo(0, VIEW_H * 0.52);
  for (let i = 0; i <= 6; i++) ctx.lineTo(i * VIEW_W / 6 - playerX * 12, VIEW_H * 0.52 - 52 - Math.abs(Math.sin(i * 1.7)) * 66);
  ctx.lineTo(VIEW_W, VIEW_H * 0.52); ctx.closePath(); ctx.fill();
  const sea = ctx.createLinearGradient(0, VIEW_H * 0.5, 0, VIEW_H * 0.62);
  sea.addColorStop(0, '#48cae4'); sea.addColorStop(1, '#0077b6');
  ctx.fillStyle = sea; ctx.fillRect(0, VIEW_H * 0.505, VIEW_W, VIEW_H * 0.1);
  ctx.fillStyle = '#ffe8a3'; ctx.fillRect(0, VIEW_H * 0.585, VIEW_W, VIEW_H * 0.035);
}

export function renderRace(ctx, race, opts = {}) {
  const track = race.track;
  const player = race.player;
  const baseSeg = Math.floor(player.z / SEG_LEN) % track.totalSegs;
  const basePct = (player.z % SEG_LEN) / SEG_LEN;
  const playerSegObj = track.segs[baseSeg];
  const camY = CAM_HEIGHT + lerp(playerSegObj.y1, playerSegObj.y2, basePct);
  const camZ = player.z - CAM_HEIGHT * CAM_DEPTH;
  const camX = player.x * ROAD_W;

  backdrop(ctx, player.x, playerSegObj.curve);

  // project the visible window
  const pts = [];
  let x = 0, dx = -(playerSegObj.curve * basePct);
  let maxY = VIEW_H;
  for (let i = 0; i < DRAW_DIST; i++) {
    const seg = track.segs[(baseSeg + i) % track.totalSegs];
    const looped = seg.index < baseSeg;
    const segZ = seg.index * SEG_LEN + (looped ? track.trackLen : 0);
    const p1 = { x: 0, y: seg.y1, z: segZ, scale: 0, sx: 0, sy: 0, sw: 0 };
    const p2 = { x: 0, y: seg.y2, z: segZ + SEG_LEN, scale: 0, sx: 0, sy: 0, sw: 0 };
    project(p1, camX + x, camY, camZ); project(p2, camX + x + dx, camY, camZ);
    x += dx; dx += seg.curve;
    seg._clip = maxY;
    seg._p1 = p1; seg._p2 = p2; seg._drawn = p1.sy < maxY || p2.sy < maxY;
    pts.push(seg);
    if (p2.sy < maxY) maxY = p2.sy;
  }
  // draw far to near
  for (let i = pts.length - 1; i >= 0; i--) {
    const seg = pts[i];
    if (!seg._drawn && i > 4) continue;
    const p1 = seg._p1, p2 = seg._p2;
    if (p2.sy >= p1.sy && i > 0) { /* still draw ground */ }
    const grass = seg.index % 2 ? '#69b455' : '#61aa4e';
    ctx.fillStyle = seg.index % 2 ? '#f2d492' : '#eed394';
    ctx.fillRect(0, p2.sy, VIEW_W, p1.sy - p2.sy);
    // sand shoulders
    quad(ctx, p1.sx, p1.sy, p1.sw * 1.28, p2.sx, p2.sy, p2.sw * 1.28, seg.index % 2 ? '#f7e3a1' : '#f2d492');
    // rumble strips
    quad(ctx, p1.sx, p1.sy, p1.sw * 1.12, p2.sx, p2.sy, p2.sw * 1.12, seg.rumble ? '#e63946' : '#f8f9fa');
    // asphalt
    quad(ctx, p1.sx, p1.sy, p1.sw, p2.sx, p2.sy, p2.sw, seg.index % 2 ? '#5b6470' : '#565e68');
    // boost pad chevrons
    if (seg.boost) {
      quad(ctx, p1.sx, p1.sy, p1.sw * 0.55, p2.sx, p2.sy, p2.sw * 0.55, '#2ec4ff');
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const my = (p1.sy + p2.sy) / 2, mw = (p1.sw + p2.sw) * 0.18;
      ctx.beginPath(); ctx.moveTo(p1.sx - mw, my); ctx.lineTo(p1.sx, my - (p1.sy - p2.sy) * 0.4 - 2); ctx.lineTo(p1.sx + mw, my); ctx.lineTo(p1.sx, my + 3); ctx.closePath(); ctx.fill();
    }
    // start line checkers on segment 0
    if (seg.index === 0) {
      for (let c = 0; c < 10; c++) {
        ctx.fillStyle = c % 2 ? '#111' : '#fff';
        const lx = p1.sx - p1.sw + (c * 2 * p1.sw) / 10;
        ctx.fillRect(lx, p2.sy, (2 * p1.sw) / 10, Math.max(1, p1.sy - p2.sy));
      }
    }
    void grass;
  }
  // sprites + boxes + bananas, far to near
  for (let i = pts.length - 1; i >= 0; i--) {
    const seg = pts[i];
    const p1 = seg._p1;
    if (!p1 || p1.scale <= 0) continue;
    for (const sp of seg.sprites) {
      const sx = p1.sx + sp.side * p1.sw * sp.off;
      // prop width as a fraction of the projected road half-width, per kind
      const frac = { palm: 0.62, pine: 0.55, billboard: 0.95, tires: 0.5, umbrella: 0.55, stand: 1.55, gantry: 2.1, flag: 0.4 }[sp.kind] || 0.6;
      const ratio = { stand: 0.42, gantry: 0.5, billboard: 0.8, tires: 0.55 }[sp.kind] || 1.15;
      const ww = clamp(p1.sw * frac * sp.scale, 2, 640);
      drawProp(ctx, sp.kind, sx, p1.sy, ww, ww * ratio);
    }
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const bx = p1.sx + box.x * p1.sw;
      const bw = clamp(p1.sw * 0.20, 3, 120);
      drawItemBox(ctx, bx, p1.sy - bw * 0.25, bw, race.time + seg.index);
    }
    for (const b of seg.bananas) {
      if (!b.live) continue;
      const bx = p1.sx + b.x * p1.sw;
      drawBanana(ctx, bx, p1.sy, clamp(p1.sw * 0.16, 3, 90));
    }
  }
  // opponent karts far to near (by wrapped distance ahead of player)
  const others = race.karts.filter((k) => k !== player).map((k) => {
    let dz = (k.z - player.z) % track.trackLen; if (dz < 0) dz += track.trackLen;
    return { k, dz };
  }).filter((o) => o.dz < DRAW_DIST * SEG_LEN).sort((a, b) => b.dz - a.dz);
  for (const { k, dz } of others) {
    const segIdx = Math.floor(k.z / SEG_LEN) % track.totalSegs;
    const seg = track.segs[segIdx];
    const ref = seg._p1;
    if (!ref || !seg._drawn) continue;
    const kx = ref.sx + k.x * ref.sw;
    const kw = clamp(ref.sw * 0.42, 4, 300);
    drawKart(ctx, kx, ref.sy - kw * 0.30, kw, kw * 0.78, k.racer, {
      lean: 0, spin: k.spinT > 0 ? k.spinAngle : 0,
      flame: k.boostT > 0 ? 0.5 + Math.sin(race.time * 31) * 0.15 : 0,
      shield: k.shieldT > 0, star: k.starT > 0,
    });
  }
  // particles near the player
  for (const p of race.particles) {
    const seg = track.segs[Math.floor(p.z / SEG_LEN) % track.totalSegs];
    if (!seg._p1) continue;
    ctx.fillStyle = p.color;
    const px = seg._p1.sx + p.x * seg._p1.sw;
    ctx.fillRect(px, seg._p1.sy - 8 - p.age * 30, 4, 4);
  }
  // player kart, fixed low-centre, leans with steering
  const pw = 250;
  const lean = (opts.steer || 0);
  drawKart(ctx, VIEW_W / 2 + player.x * 60, VIEW_H - 92, pw, pw * 0.78, player.racer, {
    lean, spin: player.spinT > 0 ? player.spinAngle : 0,
    flame: player.boostT > 0 || player.starT > 0 ? 0.55 + Math.sin(race.time * 34) * 0.18 : 0,
    shield: player.shieldT > 0, star: player.starT > 0,
  });
  // speed lines while boosting
  if (player.boostT > 0 || player.starT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const y = 90 + ((i * 97 + race.time * 900) % (VIEW_H - 200));
      const side = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(VIEW_W / 2 + side * 240, y); ctx.lineTo(VIEW_W / 2 + side * (330 + (i % 3) * 40), y); ctx.stroke();
    }
  }
  drawHUD(ctx, race);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (race.goFlash > 0) bigText(ctx, 'GO!', VIEW_H * 0.34, 92, '#37e08b');
  if (race.phase === 'finished') drawResults(ctx, race);
}

function bigText(ctx, text, y, size, color) {
  ctx.font = `900 ${size}px system-ui`;
  ctx.textAlign = 'center';
  ctx.lineWidth = size / 9; ctx.strokeStyle = 'rgba(20,30,50,0.85)';
  ctx.strokeText(text, VIEW_W / 2, y);
  ctx.fillStyle = color; ctx.fillText(text, VIEW_W / 2, y);
}

function drawCountdown(ctx, race) {
  const n = Math.max(1, Math.ceil(race.countdown));
  // three red lamps that clear at GO
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < n ? '#ff3b30' : 'rgba(255,59,48,0.25)';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 60 + i * 60, 108, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#223'; ctx.lineWidth = 3; ctx.stroke();
  }
  bigText(ctx, String(n), VIEW_H * 0.44, 110, '#ffd23e');
}

export function fmtTime(t) {
  if (t == null) return 'on track';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawHUD(ctx, race) {
  const player = race.player;
  const pos = playerPosition(race);
  ctx.textAlign = 'left';
  // position + lap, top-left
  ctx.fillStyle = 'rgba(15,25,45,0.55)'; ctx.beginPath(); ctx.roundRect(18, 16, 196, 92, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '900 44px system-ui';
  ctx.fillText(`POS ${pos}/8`, 34, 66);
  ctx.font = '700 24px system-ui'; ctx.fillStyle = '#ffd23e';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 98);
  // timer + speed, top-right
  ctx.fillStyle = 'rgba(15,25,45,0.55)'; ctx.beginPath(); ctx.roundRect(VIEW_W - 232, 16, 214, 92, 12); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 32px system-ui'; ctx.textAlign = 'right';
  ctx.fillText(fmtTime(race.time), VIEW_W - 34, 56);
  const kmh = Math.round(player.speed / (12000) * 240);
  ctx.font = '900 30px system-ui'; ctx.fillStyle = player.boostT > 0 ? '#54c8ff' : '#fff';
  ctx.fillText(`${kmh} km/h`, VIEW_W - 34, 96);
  ctx.textAlign = 'left';
  // drift meter
  if (player.drift || player.boostT > 0) {
    const charge = clamp(player.driftCharge / 1.5, 0, 1);
    const mx = VIEW_W - 300; // right of the player kart, above the progress bar
    ctx.fillStyle = 'rgba(15,25,45,0.55)'; ctx.beginPath(); ctx.roundRect(mx, VIEW_H - 52, 260, 26, 8); ctx.fill();
    ctx.fillStyle = charge >= 1 ? '#ff8c2e' : charge >= 0.47 ? '#54c8ff' : '#e9ecef';
    ctx.beginPath(); ctx.roundRect(mx + 6, VIEW_H - 46, 248 * (player.drift ? charge : 1), 14, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(player.drift ? 'DRIFT' : 'MINI-TURBO!', mx + 130, VIEW_H - 62);
    ctx.textAlign = 'left';
  }
  // item slot, bottom-left
  ctx.fillStyle = 'rgba(15,25,45,0.55)'; ctx.beginPath(); ctx.roundRect(18, VIEW_H - 108, 92, 92, 12); ctx.fill();
  if (player.item !== ITEM.NONE) {
    drawItemIcon(ctx, player.item, 64, VIEW_H - 62, 56);
    ctx.fillStyle = '#fff'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(ITEM_NAMES[player.item], 64, VIEW_H - 26);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '700 15px system-ui';
    ctx.fillText('ITEM', 40, VIEW_H - 56);
  }
  if (player.shieldT > 0) { ctx.fillStyle = '#8be9ff'; ctx.font = '800 18px system-ui'; ctx.fillText('SHIELD', 122, VIEW_H - 30); }
  if (player.starT > 0) { ctx.fillStyle = '#ffd23e'; ctx.font = '800 18px system-ui'; ctx.fillText('STAR!', 122, VIEW_H - 30); }
  // whole-field progress bar along the bottom
  const total = TOTAL_LAPS * race.track.trackLen;
  ctx.fillStyle = 'rgba(15,25,45,0.45)'; ctx.fillRect(150, VIEW_H - 14, VIEW_W - 300, 6);
  for (const k of race.karts) {
    const p = clamp(k.progress / total, 0, 1);
    ctx.fillStyle = k.racer.body;
    ctx.beginPath(); ctx.arc(150 + p * (VIEW_W - 300), VIEW_H - 11, k.isPlayer ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(10,20,40,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const rows = standings(race);
  const won = rows[0] === race.player;
  bigText(ctx, won ? 'YOU WIN!' : `FINISH — P${rows.indexOf(race.player) + 1}`, 128, 64, won ? '#ffd23e' : '#ffffff');
  // confetti
  const cols = ['#ff5d8f', '#ffd23e', '#4cc9f0', '#80ed99', '#ff8c42'];
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = cols[i % cols.length];
    const cx = (i * 173 + 60) % VIEW_W, cy = (i * 89 + (race.time * 40 + i * 13) % 200) % VIEW_H;
    ctx.fillRect(cx, cy, 7, 4);
  }
  const x0 = VIEW_W / 2 - 300, y0 = 168;
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.beginPath(); ctx.roundRect(x0, y0, 600, 8 * 46 + 22, 14); ctx.fill();
  rows.forEach((k, i) => {
    const y = y0 + 40 + i * 46;
    ctx.fillStyle = '#223'; ctx.font = '800 25px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, x0 + 26, y);
    ctx.fillStyle = k.racer.body; ctx.fillRect(x0 + 66, y - 20, 30, 22);
    ctx.fillStyle = '#223'; ctx.fillText(k.racer.name, x0 + 112, y);
    ctx.textAlign = 'right'; ctx.fillText(k.finished ? fmtTime(k.finishTime) : 'on track', x0 + 574, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#fff'; ctx.font = '800 24px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', VIEW_W / 2, y0 + 8 * 46 + 62);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, race) {
  renderRace(ctx, race, {});
  ctx.fillStyle = 'rgba(10,25,50,0.38)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigText(ctx, 'SUNBEACH KART GP', 210, 84, '#ffd23e');
  ctx.fillStyle = '#fff'; ctx.font = '700 27px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('8 karts · 3 laps · drift, items and seaside chaos', VIEW_W / 2, 268);
  ctx.font = '600 22px system-ui';
  ctx.fillText('Arrows / WASD drive · Shift drift · Space item', VIEW_W / 2, 316);
  bigText(ctx, 'PRESS ENTER OR CLICK TO START', 420, 34, '#ffffff');
  ctx.textAlign = 'left';
}
