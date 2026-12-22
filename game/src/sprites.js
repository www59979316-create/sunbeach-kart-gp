// Sunbeach Kart GP — procedural drawing: karts, roadside props, item icons.
// Everything is drawn with canvas paths at render time; no image assets.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// A kart viewed from behind-quarter. w/h is the bounding box, lean tilts the
// body in corners, drift shows spark particles handled by the race module.
export function drawKart(ctx, x, y, w, h, racer, opts = {}) {
  const lean = opts.lean || 0;
  const spin = opts.spin || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.translate(-x, -y);
  // shadow
  ctx.fillStyle = 'rgba(20,30,40,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + h * 0.46, w * 0.52, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // rear wheels
  ctx.fillStyle = '#1c1f26';
  rr(ctx, x - w * 0.52, y + h * 0.08, w * 0.24, h * 0.34, w * 0.06); ctx.fill();
  rr(ctx, x + w * 0.28, y + h * 0.08, w * 0.24, h * 0.34, w * 0.06); ctx.fill();
  // body
  ctx.fillStyle = racer.body;
  rr(ctx, x - w * 0.38 + lean * w * 0.06, y - h * 0.30, w * 0.76, h * 0.62, w * 0.16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  rr(ctx, x - w * 0.38 + lean * w * 0.06, y - h * 0.30, w * 0.76, h * 0.20, w * 0.16); ctx.fill();
  // seat + driver torso
  ctx.fillStyle = '#2b3550';
  rr(ctx, x - w * 0.20, y - h * 0.52, w * 0.40, h * 0.30, w * 0.10); ctx.fill();
  ctx.fillStyle = racer.body;
  rr(ctx, x - w * 0.17, y - h * 0.46, w * 0.34, h * 0.24, w * 0.09); ctx.fill();
  // helmet
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(x + lean * w * 0.05, y - h * 0.58, w * 0.185, Math.PI, 0); ctx.fill();
  rr(ctx, x - w * 0.185 + lean * w * 0.05, y - h * 0.58, w * 0.37, h * 0.10, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(40,60,90,0.85)';
  rr(ctx, x - w * 0.15 + lean * w * 0.05, y - h * 0.60, w * 0.30, h * 0.075, w * 0.03); ctx.fill();
  // exhaust flames while boosting
  if (opts.flame) {
    const f = opts.flame;
    for (const sx of [-0.16, 0.16]) {
      const grad = ctx.createLinearGradient(x + sx * w, y + h * 0.34, x + sx * w, y + h * (0.34 + f));
      grad.addColorStop(0, 'rgba(120,200,255,0.95)');
      grad.addColorStop(0.45, 'rgba(255,160,40,0.9)');
      grad.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + (sx - 0.07) * w, y + h * 0.32);
      ctx.lineTo(x + (sx + 0.07) * w, y + h * 0.32);
      ctx.lineTo(x + sx * w, y + h * (0.34 + f));
      ctx.closePath(); ctx.fill();
    }
  }
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(110,220,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.05, w * 0.66, h * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (opts.star) {
    ctx.fillStyle = 'rgba(255,230,90,0.9)';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = x + Math.cos(a) * w * 0.62, py = y - h * 0.1 + Math.sin(a) * h * 0.62;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, w * 0.045), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawProp(ctx, kind, x, y, w, h) {
  // (x, y) is the ground point; props grow upward from it.
  ctx.save();
  if (kind === 'palm') {
    ctx.strokeStyle = '#8a6b42'; ctx.lineWidth = w * 0.09;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.1, y - h * 0.6, x + w * 0.22, y - h * 0.92); ctx.stroke();
    ctx.strokeStyle = '#2f9e4f'; ctx.lineWidth = w * 0.06;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(x + w * 0.22, y - h * 0.92);
      ctx.quadraticCurveTo(x + w * 0.22 + Math.cos(a) * w * 0.34, y - h * 0.92 - Math.sin(a) * h * 0.22, x + w * 0.22 + Math.cos(a) * w * 0.52, y - h * 0.80 - Math.sin(a) * h * 0.10);
      ctx.stroke();
    }
  } else if (kind === 'pine') {
    ctx.fillStyle = '#7a5a36'; ctx.fillRect(x - w * 0.05, y - h * 0.25, w * 0.1, h * 0.25);
    ctx.fillStyle = '#1e7a46';
    for (let i = 0; i < 3; i++) {
      const tw = w * (0.85 - i * 0.2), ty = y - h * (0.2 + i * 0.26);
      ctx.beginPath(); ctx.moveTo(x - tw / 2, ty); ctx.lineTo(x + tw / 2, ty); ctx.lineTo(x, ty - h * 0.34); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'billboard') {
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(x - w * 0.36, y - h * 0.55, w * 0.09, h * 0.55); ctx.fillRect(x + w * 0.27, y - h * 0.55, w * 0.09, h * 0.55);
    ctx.fillStyle = '#ff5d8f'; rr(ctx, x - w * 0.5, y - h * 1.05, w, h * 0.52, w * 0.04); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(6, h * 0.17)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText('SUNBEACH', x, y - h * 0.68);
  } else if (kind === 'tires') {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - (r === 2 ? 1 : 0); c++) {
      ctx.fillStyle = (r + c) % 2 ? '#e33' : '#f5f5f5';
      ctx.beginPath(); ctx.arc(x - w * 0.3 + c * w * 0.3, y - h * 0.16 - r * h * 0.3, w * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(x - w * 0.3 + c * w * 0.3, y - h * 0.16 - r * h * 0.3, w * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'umbrella') {
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = Math.max(1.5, w * 0.035);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.75); ctx.stroke();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.moveTo(x - w * 0.55, y - h * 0.72); ctx.quadraticCurveTo(x, y - h * 1.15, x + w * 0.55, y - h * 0.72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(x - w * 0.4, y - h * 0.06, w * 0.8, h * 0.06);
  } else if (kind === 'stand') {
    ctx.fillStyle = '#8d99ae'; rr(ctx, x - w * 0.9, y - h * 0.95, w * 1.8, h * 0.95, w * 0.05); ctx.fill();
    ctx.fillStyle = '#4361ee'; rr(ctx, x - w * 0.95, y - h * 1.12, w * 1.9, h * 0.2, w * 0.05); ctx.fill();
    const cols = ['#ff5d8f', '#ffd23e', '#4cc9f0', '#80ed99', '#f5f5f5'];
    ctx.fillStyle = cols[0];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
      ctx.fillStyle = cols[(r * 3 + c) % cols.length];
      ctx.beginPath(); ctx.arc(x - w * 0.72 + c * w * 0.18, y - h * 0.78 + r * h * 0.26, Math.max(1.5, w * 0.05), 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'gantry') {
    ctx.fillStyle = '#33415c'; ctx.fillRect(x - w * 0.02, y - h, w * 0.04, h);
    ctx.fillStyle = '#ffd23e'; rr(ctx, x - w * 0.5, y - h * 1.06, w, h * 0.24, w * 0.03); ctx.fill();
    ctx.fillStyle = '#1d3557'; ctx.font = `bold ${Math.max(7, h * 0.13)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText('SUNBEACH GP', x, y - h * 0.885);
  } else if (kind === 'flag') {
    ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = Math.max(1.5, w * 0.03);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    ctx.fillStyle = '#ff5d8f'; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w * 0.42, y - h * 0.88); ctx.lineTo(x, y - h * 0.76); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawItemBox(ctx, x, y, w, t) {
  const h = w * 0.9;
  const hue = (t * 90) % 360;
  ctx.save();
  ctx.fillStyle = `hsl(${hue} 85% 60%)`;
  rr(ctx, x - w / 2, y - h, w, h, w * 0.14); ctx.fill();
  ctx.fillStyle = `hsl(${(hue + 120) % 360} 85% 62%)`;
  rr(ctx, x - w / 2, y - h, w, h * 0.4, w * 0.14); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold ${h * 0.62}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText('?', x, y - h * 0.18);
  ctx.restore();
}

export function drawBanana(ctx, x, y, w) {
  ctx.save();
  ctx.strokeStyle = '#f7d117'; ctx.lineWidth = w * 0.30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - w * 0.55, w * 0.52, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
  ctx.strokeStyle = '#8a6d1f'; ctx.lineWidth = w * 0.10;
  ctx.beginPath(); ctx.moveTo(x + w * 0.42, y - w * 0.28); ctx.lineTo(x + w * 0.55, y - w * 0.52); ctx.stroke();
  ctx.restore();
}

export function drawItemIcon(ctx, item, x, y, s) {
  if (item === 1) { // turbo mushroom-ish boost can
    ctx.fillStyle = '#e63946'; rr(ctx, x - s * 0.4, y - s * 0.42, s * 0.8, s * 0.5, s * 0.12); ctx.fill();
    ctx.fillStyle = '#f1fa8c'; ctx.beginPath(); ctx.moveTo(x, y + s * 0.42); ctx.lineTo(x - s * 0.2, y + s * 0.05); ctx.lineTo(x + s * 0.2, y + s * 0.05); ctx.closePath(); ctx.fill();
  } else if (item === 2) drawBanana(ctx, x, y + s * 0.42, s * 0.8);
  else if (item === 3) {
    ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.moveTo(x, y - s * 0.45); ctx.lineTo(x + s * 0.38, y - s * 0.2); ctx.lineTo(x + s * 0.38, y + s * 0.15); ctx.quadraticCurveTo(x, y + s * 0.5, x - s * 0.38, y + s * 0.15); ctx.lineTo(x - s * 0.38, y - s * 0.2); ctx.closePath(); ctx.fill();
  } else if (item === 4) {
    ctx.fillStyle = '#ffd23e'; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? s * 0.2 : s * 0.46;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}
