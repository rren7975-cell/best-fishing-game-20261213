// art.js — all canvas drawing: split above/below-water scene, parametric
// fish (every species has its own shape/pattern/colours), pier + angler.
export const W = 1280, H = 800, WATER_Y = 302;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function drawBackground(ctx, spot, t, weatherId) {
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, spot.sky[0]); sky.addColorStop(0.62, spot.sky[1]); sky.addColorStop(1, spot.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER_Y);
  // Stars (more in the Deep)
  const starN = spot.id === 'deep' ? 150 : 70;
  for (let i = 0; i < starN; i++) {
    const x = hash(i) * W, y = hash(i + 500) * 210;
    ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(x, y, hash(i + 9) > 0.85 ? 2.4 : 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  // Moon + halo
  const mx = 1152, my = 176;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)'); halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 140, my - 140, 280, 280);
  ctx.fillStyle = '#fdf3d0'; ctx.beginPath(); ctx.arc(mx, my, 33, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(220,200,150,0.55)';
  [[-12, -8, 8], [14, 10, 6], [4, -20, 5]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, 7); ctx.fill(); });
  // Hills, two parallax layers
  for (const [base, amp, col, seed] of [[WATER_Y, 74, spot.hill, 3], [WATER_Y, 44, spot.sky[0], 11]]) {
    ctx.fillStyle = col; ctx.globalAlpha = seed === 3 ? 0.75 : 0.9;
    ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 32) {
      const y = base - 18 - amp * (0.45 + 0.55 * Math.abs(Math.sin(x * 0.0022 + seed) * Math.cos(x * 0.0011 + seed * 2)));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, base); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Distant lantern boats
  for (let i = 0; i < 3; i++) {
    const bx = 620 + i * 230 + Math.sin(t * 0.4 + i * 2) * 6, by = WATER_Y - 12 - i * 5;
    ctx.fillStyle = 'rgba(20,26,44,0.9)';
    ctx.beginPath(); ctx.moveTo(bx - 34, by); ctx.lineTo(bx + 34, by); ctx.lineTo(bx + 22, by + 10); ctx.lineTo(bx - 22, by + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,44,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 30); ctx.stroke();
    lantern(ctx, bx, by - 36, 7, t + i * 1.7, spot.accent);
  }
  // Water body
  const wat = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wat.addColorStop(0, spot.water[0]); wat.addColorStop(0.45, spot.water[1]); wat.addColorStop(1, spot.water[2]);
  ctx.fillStyle = wat; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // God rays
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const rx = 240 + i * 190 + Math.sin(t * 0.25 + i) * 26;
    const g = ctx.createLinearGradient(rx, WATER_Y, rx + 90, H);
    g.addColorStop(0, 'rgba(255,240,190,0.13)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(rx, WATER_Y); ctx.lineTo(rx + 54, WATER_Y); ctx.lineTo(rx + 170, H); ctx.lineTo(rx + 40, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Surface shimmer line
  ctx.strokeStyle = 'rgba(255,246,214,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.03 + t * 2.2) * 2.2;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let i = 0; i < 26; i++) {
    const x = hash(i + 77) * W, y = WATER_Y + 8 + hash(i + 31) * 46;
    ctx.globalAlpha = 0.1 + 0.25 * Math.abs(Math.sin(t * 1.6 + i * 2.4));
    ctx.fillStyle = '#ffeec2'; ctx.fillRect(x, y, 22 + hash(i) * 40, 2.4);
  }
  ctx.globalAlpha = 1;
  drawBottom(ctx, spot, t);
  if (weatherId === 'rain') drawRain(ctx, t);
  if (weatherId === 'fog') {
    const fg = ctx.createLinearGradient(0, 120, 0, WATER_Y + 90);
    fg.addColorStop(0, 'rgba(230,238,240,0)'); fg.addColorStop(0.6, 'rgba(230,238,240,0.42)'); fg.addColorStop(1, 'rgba(230,238,240,0.08)');
    ctx.fillStyle = fg; ctx.fillRect(0, 110, W, WATER_Y);
  }
}

function drawRain(ctx, t) {
  ctx.strokeStyle = 'rgba(200,225,245,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = (hash(i + 900) * (W + 200) + t * 260) % (W + 200) - 100;
    const y = (hash(i + 40) * H + t * 620) % H;
    ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
  }
  ctx.stroke();
}

function drawBottom(ctx, spot, t) {
  // Sandy/rocky floor
  ctx.fillStyle = spot.id === 'deep' ? '#0a2438' : '#14424f';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 26 - 20 * Math.abs(Math.sin(x * 0.006 + 2)));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // Rocks
  for (let i = 0; i < 12; i++) {
    const x = 60 + hash(i + 210) * 1180, s = 22 + hash(i + 5) * 52;
    ctx.fillStyle = i % 2 ? '#1d4a57' : '#265a66';
    ctx.beginPath(); ctx.ellipse(x, H - 18, s, s * 0.55, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.ellipse(x - s * 0.3, H - 18 - s * 0.28, s * 0.4, s * 0.16, -0.4, 0, 7); ctx.fill();
  }
  if (spot.decor === 'coral') {
    const cols = ['#ff8a7a', '#ffb45c', '#e87ab8', '#7ad9c4'];
    for (let i = 0; i < 14; i++) {
      const x = 90 + hash(i + 330) * 1120, hgt = 44 + hash(i + 8) * 84, c = cols[i % 4];
      ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath(); ctx.moveTo(x, H - 22);
        ctx.quadraticCurveTo(x + b * 16, H - 22 - hgt * 0.6, x + b * 30 + Math.sin(t + i) * 3, H - 22 - hgt);
        ctx.stroke();
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + b * 30, H - 22 - hgt, 6, 0, 7); ctx.fill();
      }
    }
  } else if (spot.decor === 'reeds') {
    for (let i = 0; i < 26; i++) {
      const x = 40 + hash(i + 410) * 1220, hgt = 130 + hash(i + 3) * 190;
      const sway = Math.sin(t * 0.9 + i * 1.3) * 9;
      ctx.strokeStyle = i % 3 ? '#2e6b4a' : '#4a8c5a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, H - 14);
      ctx.quadraticCurveTo(x + sway * 0.4, H - hgt * 0.6, x + sway, H - hgt); ctx.stroke();
      if (i % 4 === 0) { ctx.fillStyle = '#7a5a34'; rr(ctx, x + sway - 4, H - hgt - 26, 8, 30, 4); ctx.fill(); }
    }
  } else {
    // Kelp strands (pier + deep)
    for (let i = 0; i < 16; i++) {
      const x = 70 + hash(i + 610) * 1160, hgt = 90 + hash(i + 7) * 170;
      const sway = Math.sin(t * 0.8 + i * 1.7) * 13;
      ctx.strokeStyle = spot.id === 'deep' ? '#1d5c5c' : '#22705c'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, H - 16);
      ctx.bezierCurveTo(x - sway, H - hgt * 0.35, x + sway, H - hgt * 0.7, x + sway * 0.6, H - hgt);
      ctx.stroke();
      ctx.fillStyle = spot.id === 'deep' ? '#2a7a72' : '#2f8c6e';
      for (let l = 1; l <= 3; l++) {
        const ly = H - (hgt * l) / 4;
        ctx.beginPath(); ctx.ellipse(x + Math.sin(t + i + l) * 8 + (l % 2 ? 13 : -13), ly, 15, 6, l % 2 ? 0.6 : -0.6, 0, 7); ctx.fill();
      }
    }
  }
  if (spot.id === 'deep') {
    for (let i = 0; i < 70; i++) {
      const x = hash(i + 1200) * W, y = WATER_Y + 30 + hash(i + 60) * 430;
      ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 1.3 + i * 2.1));
      ctx.fillStyle = i % 3 ? '#8ce8ff' : '#ffd98c';
      ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.5 + i) * 8, y, 2.1, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Bubbles
  for (let i = 0; i < 22; i++) {
    const x = hash(i + 1500) * W + Math.sin(t * 1.4 + i) * 5;
    const y = H - ((hash(i + 21) * 460 + t * (16 + hash(i) * 22)) % 470);
    ctx.strokeStyle = 'rgba(220,245,255,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, 2.5 + hash(i + 4) * 4, 0, 7); ctx.stroke();
  }
}

export function lantern(ctx, x, y, r, t, color = '#ffb45c') {
  const flick = 0.86 + 0.14 * Math.sin(t * 7 + x);
  const g = ctx.createRadialGradient(x, y, 2, x, y, r * 4.6);
  g.addColorStop(0, 'rgba(255,190,90,0.55)'); g.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r * flick, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,20,0.65)'; ctx.lineWidth = 1.3;
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(1.5, r * Math.abs(f) * 1.5), r * flick, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#5c3a1e';
  ctx.fillRect(x - r * 0.4, y - r * flick - 3, r * 0.8, 4);
  ctx.fillRect(x - r * 0.4, y + r * flick - 1, r * 0.8, 4);
}

// Pier + angler. pose: {rodAngle, lean, reelCrank} rodAngle rad from horizontal.
export function drawPier(ctx, spot, t, pose) {
  const deckY = WATER_Y - 14, deckW = 392;
  // Posts into the water
  ctx.fillStyle = '#4a3421';
  for (const px of [36, 150, 264, 368]) ctx.fillRect(px, deckY, 17, 190);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (const px of [36, 150, 264, 368]) ctx.fillRect(px, deckY + 30, 17, 5);
  // Deck planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#7a5636' : '#8a6440';
    ctx.fillRect(i * 45 - 6, deckY, 43, 15);
  }
  ctx.fillStyle = '#5c3f26'; ctx.fillRect(0, deckY + 15, deckW, 9);
  // Lantern posts + string of lanterns
  ctx.fillStyle = '#4a3421'; ctx.fillRect(52, deckY - 118, 9, 118); ctx.fillRect(338, deckY - 118, 9, 118);
  ctx.strokeStyle = 'rgba(30,24,20,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(56, deckY - 116);
  ctx.quadraticCurveTo(200, deckY - 78, 342, deckY - 116); ctx.stroke();
  const cols = ['#ffb45c', '#ff8a7a', '#ffd98c', '#8ce8c4', '#ffb45c'];
  for (let i = 0; i < 5; i++) {
    const f = 0.1 + i * 0.2;
    const x = 56 + (342 - 56) * f, y = deckY - 116 + Math.sin(f * Math.PI) * 26 + 13;
    lantern(ctx, x, y, 11, t + i * 1.3, cols[i]);
  }
  lantern(ctx, 56, deckY - 132, 14, t, '#ffb45c');
  // Crate, bucket, cat
  ctx.fillStyle = '#96683e'; ctx.fillRect(96, deckY - 34, 46, 34);
  ctx.strokeStyle = '#6b4726'; ctx.lineWidth = 3; ctx.strokeRect(96, deckY - 34, 46, 34);
  ctx.beginPath(); ctx.moveTo(96, deckY - 34); ctx.lineTo(142, deckY); ctx.moveTo(142, deckY - 34); ctx.lineTo(96, deckY); ctx.stroke();
  ctx.fillStyle = '#5d737a';
  ctx.beginPath(); ctx.moveTo(158, deckY - 26); ctx.lineTo(188, deckY - 26); ctx.lineTo(183, deckY); ctx.lineTo(163, deckY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.beginPath(); ctx.ellipse(173, deckY - 26, 15, 4, 0, 0, 7); ctx.fill();
  drawCat(ctx, 216, deckY, t);
  // Angler
  const ax = 302, ay = deckY; // feet
  const lean = pose.lean || 0, bob = Math.sin(t * 2.1) * 1.6;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(lean);
  // legs + boots
  ctx.strokeStyle = '#33415c'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-14, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -52); ctx.lineTo(20, -4); ctx.stroke();
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(-26, -8, 22, 8); ctx.fillRect(10, -8, 24, 8);
  // coat
  ctx.fillStyle = '#c9563c';
  ctx.beginPath();
  ctx.moveTo(-19, -52); ctx.quadraticCurveTo(-24, -104 + bob, -8, -116 + bob);
  ctx.lineTo(16, -116 + bob); ctx.quadraticCurveTo(26, -96 + bob, 20, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8432c'; ctx.fillRect(-19, -66, 40, 8); // belt/sash
  ctx.fillStyle = '#f4d35e'; ctx.fillRect(2, -66, 9, 8);
  // scarf
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath(); ctx.ellipse(4, -114 + bob, 15, 7, 0.15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -112 + bob);
  ctx.quadraticCurveTo(-30 - Math.sin(t * 3) * 4, -96 + bob, -24, -74 + bob);
  ctx.lineTo(-12, -78 + bob); ctx.quadraticCurveTo(-14, -98 + bob, -2, -108 + bob); ctx.closePath(); ctx.fill();
  // head + hat
  ctx.fillStyle = '#f0c297'; ctx.beginPath(); ctx.arc(5, -132 + bob, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2c22'; ctx.beginPath(); ctx.arc(11, -130 + bob, 2.2, 0, 7); ctx.fill(); // eye
  ctx.strokeStyle = '#b87a52'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, -124 + bob, 5, 0.15, 1.5); ctx.stroke(); // smile
  ctx.fillStyle = '#e8b93e';
  ctx.beginPath(); ctx.ellipse(3, -144 + bob, 27, 7, -0.06, 0, 7); ctx.fill(); // brim
  ctx.beginPath(); ctx.moveTo(-14, -144 + bob); ctx.quadraticCurveTo(3, -170 + bob, 20, -144 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9563c'; ctx.fillRect(-13, -149 + bob, 33, 6);
  // arms to rod grip
  const grip = { x: 34, y: -96 + bob };
  ctx.strokeStyle = '#c9563c'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(12, -106 + bob); ctx.quadraticCurveTo(30, -102 + bob, grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -100 + bob); ctx.quadraticCurveTo(22, -88 + bob, grip.x - 8, grip.y + 8); ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(grip.x - 8, grip.y + 8, 5.5, 0, 7); ctx.fill();
  ctx.restore();
  // Rod (drawn unrotated from grip so the tip math matches the line)
  const gx = ax + 34, gy = ay - 96 + bob;
  const ang = pose.rodAngle, len = 196, bend = pose.bend || 0;
  const tipX = gx + Math.cos(ang) * len, tipY = gy + Math.sin(ang) * len + bend;
  const midX = gx + Math.cos(ang) * len * 0.55, midY = gy + Math.sin(ang) * len * 0.55 + bend * 0.35;
  ctx.strokeStyle = '#6b4726'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx - Math.cos(ang) * 22, gy - Math.sin(ang) * 22);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = '#a8763e'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(midX, midY, tipX, tipY); ctx.stroke();
  // Reel
  const crank = pose.reelCrank || 0;
  ctx.fillStyle = '#39424e'; ctx.beginPath(); ctx.arc(gx + 4, gy + 13, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#c9d6da'; ctx.beginPath(); ctx.arc(gx + 4, gy + 13, 5.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#39424e'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(gx + 4, gy + 13);
  ctx.lineTo(gx + 4 + Math.cos(crank) * 15, gy + 13 + Math.sin(crank) * 15); ctx.stroke();
  return { tipX, tipY, gripX: gx, gripY: gy, deckY };
}

function drawCat(ctx, x, deckY, t) {
  const tail = Math.sin(t * 2.4) * 7;
  ctx.fillStyle = '#2e3440';
  ctx.beginPath(); ctx.ellipse(x, deckY - 13, 19, 13, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 15, deckY - 27, 10.5, 0, 7); ctx.fill();
  ctx.beginPath(); // ears
  ctx.moveTo(x + 7, deckY - 34); ctx.lineTo(x + 9, deckY - 45); ctx.lineTo(x + 15, deckY - 36);
  ctx.moveTo(x + 17, deckY - 36); ctx.lineTo(x + 23, deckY - 45); ctx.lineTo(x + 25, deckY - 33);
  ctx.fill();
  ctx.strokeStyle = '#2e3440'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 17, deckY - 10);
  ctx.quadraticCurveTo(x - 34, deckY - 16, x - 30 + tail, deckY - 38); ctx.stroke();
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath(); ctx.arc(x + 19, deckY - 28, 1.9, 0, 7); ctx.fill();
}

// Parametric fish. size = body length px. dir = 1 facing right, -1 left.
export function drawFish(ctx, sp, x, y, size, dir, t, opts = {}) {
  const shape = sp.shape || 'round';
  const ratio = { long: 0.34, round: 0.52, flat: 0.72, eel: 0.2, koi: 0.42, shark: 0.36, ray: 0.3, lantern: 0.58 }[shape] || 0.45;
  const L = size, Hh = size * ratio;
  const wag = Math.sin(t * (opts.wagSpeed || 6) + (opts.phase || 0)) * (opts.thrash ? 0.5 : 0.16);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate((opts.tilt || 0) + wag * 0.22);
  if (opts.silhouette) ctx.globalAlpha = 0.9;
  const body = opts.silhouette ? '#33566b' : sp.body;
  const belly = opts.silhouette ? '#33566b' : sp.belly;
  const fin = opts.silhouette ? '#33566b' : sp.fin;

  if (shape === 'ray') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(0, -Hh * 1.15 + wag * 14, -L * 0.42, -Hh * 0.2);
    ctx.quadraticCurveTo(-L * 0.2, Hh * 0.5, L * 0.1, Hh * 0.42);
    ctx.quadraticCurveTo(L * 0.38, Hh * 0.3, L * 0.5, 0);
    ctx.fill();
    if (!opts.silhouette) {
      ctx.fillStyle = belly; ctx.globalAlpha = 0.85;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(L * (0.3 - hash(i + L) * 0.6), (hash(i + 30 + L) - 0.5) * Hh * 0.9, Math.max(2, Hh * 0.09), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = fin; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 0.4, 0);
    ctx.quadraticCurveTo(-L * 0.75, wag * 22, -L * 0.98, wag * 30 + 8); ctx.stroke();
  } else if (shape === 'eel') {
    ctx.strokeStyle = body; ctx.lineWidth = Hh * 0.95; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const f = i / 8, px = L * 0.5 - f * L, py = Math.sin(f * 5.2 - t * 7 + (opts.phase || 0)) * Hh * 0.85 * f;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = belly;
    ctx.beginPath(); ctx.ellipse(L * 0.42, Hh * 0.12, L * 0.13, Hh * 0.3, 0, 0, 7); ctx.fill();
  } else {
    // Tail fin
    ctx.fillStyle = fin;
    ctx.save(); ctx.translate(-L * 0.44, 0); ctx.rotate(wag);
    ctx.beginPath();
    if (shape === 'shark') {
      ctx.moveTo(0, 0); ctx.lineTo(-L * 0.3, -Hh * 0.85); ctx.lineTo(-L * 0.2, 0); ctx.lineTo(-L * 0.26, Hh * 0.5);
    } else if (shape === 'koi') {
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(-L * 0.34, -Hh * 0.8, -L * 0.4, -Hh * 0.15);
      ctx.quadraticCurveTo(-L * 0.3, 0, -L * 0.4, Hh * 0.3);
      ctx.quadraticCurveTo(-L * 0.3, Hh * 0.75, 0, Hh * 0.18);
    } else {
      ctx.moveTo(0, 0); ctx.lineTo(-L * 0.3, -Hh * 0.72); ctx.lineTo(-L * 0.22, 0); ctx.lineTo(-L * 0.3, Hh * 0.72);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
    // Dorsal fin
    ctx.fillStyle = fin;
    ctx.beginPath();
    if (shape === 'shark' || shape === 'lantern') {
      ctx.moveTo(-L * 0.08, -Hh * 0.42); ctx.quadraticCurveTo(L * 0.02, -Hh * 1.05, L * 0.14, -Hh * 0.4);
    } else {
      ctx.moveTo(-L * 0.22, -Hh * 0.4); ctx.quadraticCurveTo(0, -Hh * 0.85, L * 0.18, -Hh * 0.42);
    }
    ctx.quadraticCurveTo(0, -Hh * 0.3, -L * 0.22, -Hh * 0.4);
    ctx.fill();
    // Body
    const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
    grad.addColorStop(0, body); grad.addColorStop(0.72, body); grad.addColorStop(1, belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(L * 0.28, -Hh * 0.58, -L * 0.05, -Hh * 0.5);
    ctx.quadraticCurveTo(-L * 0.42, -Hh * 0.34, -L * 0.48, 0);
    ctx.quadraticCurveTo(-L * 0.42, Hh * 0.36, -L * 0.05, Hh * 0.5);
    ctx.quadraticCurveTo(L * 0.3, Hh * 0.56, L * 0.5, 0);
    ctx.fill();
    // Pattern, clipped to body
    if (!opts.silhouette && sp.pattern && sp.pattern !== 'none') {
      ctx.save(); ctx.clip();
      if (sp.pattern === 'stripes') {
        ctx.fillStyle = fin; ctx.globalAlpha = 0.75;
        for (let i = 0; i < 4; i++) {
          const sx = L * 0.3 - i * L * 0.19;
          ctx.beginPath();
          ctx.moveTo(sx, -Hh * 0.6); ctx.lineTo(sx - L * 0.07, -Hh * 0.6);
          ctx.lineTo(sx - L * 0.13, Hh * 0.6); ctx.lineTo(sx - L * 0.05, Hh * 0.6);
          ctx.closePath(); ctx.fill();
        }
      } else if (sp.pattern === 'spots') {
        ctx.fillStyle = fin; ctx.globalAlpha = 0.8;
        for (let i = 0; i < 9; i++) {
          const sx = L * (0.36 - hash(i + L) * 0.78), sy = (hash(i + 40 + L) - 0.5) * Hh * 0.72;
          ctx.beginPath(); ctx.arc(sx, sy, Hh * (0.07 + hash(i + 8) * 0.09), 0, 7); ctx.fill();
        }
      } else if (sp.pattern === 'band') {
        ctx.fillStyle = fin; ctx.globalAlpha = 0.85;
        ctx.fillRect(L * 0.16, -Hh * 0.6, L * 0.11, Hh * 1.2);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-L * 0.3, -Hh * 0.08, L * 0.62, Hh * 0.13);
      } else if (sp.pattern === 'glow') {
        for (let i = 0; i < 6; i++) {
          const sx = L * (0.34 - i * 0.14), sy = Hh * 0.22;
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, Hh * 0.3);
          g.addColorStop(0, 'rgba(160,240,255,0.95)'); g.addColorStop(1, 'rgba(160,240,255,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, Hh * 0.3, 0, 7); ctx.fill();
          ctx.fillStyle = '#dff8ff'; ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, Hh * 0.055), 0, 7); ctx.fill();
        }
      }
      ctx.restore(); ctx.globalAlpha = opts.silhouette ? 0.9 : 1;
    }
    // Pectoral fin
    ctx.fillStyle = fin; ctx.globalAlpha *= 0.92;
    ctx.save(); ctx.translate(L * 0.14, Hh * 0.18); ctx.rotate(0.7 + wag * 0.8);
    ctx.beginPath(); ctx.ellipse(-L * 0.07, 0, Math.min(30, L * 0.13), Math.min(15, Hh * 0.16), 0, 0, 7); ctx.fill();
    ctx.restore(); ctx.globalAlpha = opts.silhouette ? 0.9 : 1;
    // Gill + mouth
    if (!opts.silhouette) {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = Math.max(1.4, Hh * 0.045);
      ctx.beginPath(); ctx.arc(L * 0.24, 0, Hh * 0.34, -1.1, 1.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(L * 0.46, Hh * 0.08, Hh * 0.12, 0.4, 2.2); ctx.stroke();
      if (shape === 'koi' || sp.id === 'catfish') {
        ctx.strokeStyle = fin; ctx.lineWidth = 2;
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(L * 0.48, Hh * 0.1 * s);
          ctx.quadraticCurveTo(L * 0.62, Hh * 0.24 * s, L * 0.66, Hh * 0.4 * s); ctx.stroke();
        }
      }
      if (shape === 'lantern') {
        // Teeth + lure stalk
        ctx.fillStyle = '#f4f0e0';
        for (let i = 0; i < 5; i++) {
          const tx = L * (0.3 + i * 0.045);
          ctx.beginPath(); ctx.moveTo(tx, Hh * 0.16); ctx.lineTo(tx + 3, Hh * 0.16); ctx.lineTo(tx + 1.5, Hh * 0.34); ctx.fill();
        }
        ctx.strokeStyle = fin; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(L * 0.2, -Hh * 0.46);
        ctx.quadraticCurveTo(L * 0.42, -Hh * 1.05, L * 0.62, -Hh * 0.72); ctx.stroke();
        lantern(ctx, L * 0.64, -Hh * 0.66, Math.max(5, Hh * 0.17), t * 1.4, '#a8e8ff');
      }
    }
  }
  // Eye
  if (!opts.silhouette) {
    const ex = shape === 'ray' ? L * 0.34 : L * 0.34, ey = shape === 'eel' ? -Hh * 0.18 : -Hh * 0.14;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, Math.min(13, Math.max(2.6, Hh * 0.13)), 0, 7); ctx.fill();
    ctx.fillStyle = '#18222e'; ctx.beginPath(); ctx.arc(ex + Math.min(6, Hh * 0.04), ey, Math.min(7.5, Math.max(1.6, Hh * 0.075)), 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + Hh * 0.07, ey - Hh * 0.04, Math.max(0.8, Hh * 0.03), 0, 7); ctx.fill();
  }
  ctx.restore();
}
