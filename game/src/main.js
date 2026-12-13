// main.js — Lantern Tide: Night Market Angler.
// Canvas game: cast → bite → reel battle → catch card, with 4 spots,
// 28 species, gear upgrades, market orders, day cycle and weather.
import { SPECIES, SPOTS, GEAR, RARITY, ORDER_POOL, speciesById, gearTier } from './data.js';
import {
  CASTS_PER_DAY, rollCatch, newReel, stepReel, hookGrade, buyUpgrade,
  applyCatch, newDay, freshState, weatherOf, spotUnlocked, baitMult,
} from './logic.js';
import { Rng } from './rng.js';
import { W, H, WATER_Y, rr, drawBackground, drawPier, drawFish, lantern } from './art.js';
import { initAudio, setMuted, isMuted, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = params.get('seed') || 'lantern-tide';
const rng = new Rng(seed + '-' + Date.now().toString(36));
const shotRng = new Rng(seed);

const SAVE_KEY = 'lantern-tide-save-v1';
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...freshState(), ...JSON.parse(raw) };
  } catch { /* fresh start */ }
  return freshState();
}

const G = {
  state: shotName ? freshState() : loadState(),
  t: 0, mode: 'aim', title: !shotName, panel: null, marketTab: 'log',
  paused: false, help: false,
  charge: 0, charging: false, aimAngle: -0.72,
  bobber: null, waitTimer: 0, biteTimer: 0, biteAt: 0, pending: null,
  reel: null, grade: 'GOOD', holding: false, lastCatch: null,
  ambient: [], particles: [], ripples: [], floaters: [], toasts: [],
  banner: null, buttons: [], mouse: { x: 0, y: 0 }, reelCrank: 0,
  message: '', messageUntil: 0, castPower: 0.5,
};
if (!G.state.orders.length) refreshOrders();

function save() {
  if (shotName) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.state)); } catch { /* ignore */ }
}
function refreshOrders() {
  const pool = [...ORDER_POOL];
  G.state.orders = [];
  for (let i = 0; i < 4 && pool.length; i++) {
    const idx = Math.floor((shotName ? shotRng : rng).next() * pool.length);
    const o = pool.splice(idx, 1)[0];
    G.state.orders.push({ ...o, have: 0, done: false });
  }
}
G.respawnAmbient = function () {
  const r = shotName ? new Rng(seed + G.state.spot) : rng;
  const pool = SPECIES.filter((s) => s.spot === G.state.spot);
  G.ambient = [];
  for (let i = 0; i < 15; i++) {
    const sp = r.weighted(pool, (s) => RARITY[s.rarity].weight);
    G.ambient.push({
      sp, x: 460 + i * 52 + r.range(-18, 18), y: WATER_Y + 60 + sp.depth * 330 + r.range(-26, 26),
      dir: r.chance(0.5) ? 1 : -1, speed: r.range(14, 34), phase: r.range(0, 9),
      size: Math.min(92, 42 + sp.cm[1] * 0.42),
    });
  }
};
G.splashAt = function (x, y, n = 16) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y, vx: (Math.random() - 0.5) * 190, vy: -60 - Math.random() * 190,
      life: 0.55 + Math.random() * 0.4, max: 0.95, r: 2 + Math.random() * 3.4, col: '#dff4ff',
    });
  }
  G.ripples.push({ x, y: WATER_Y + 3, r: 6, life: 1 });
};
G.sparkleAt = function (x, y, n = 30) {
  const cols = ['#ffd98c', '#8ce8ff', '#ffb4d9', '#b8ffc9'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 190;
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.8 + Math.random() * 0.9, max: 1.7, r: 2 + Math.random() * 3.6,
      col: cols[i % cols.length], spark: true,
    });
  }
};
function floater(x, y, text, col = '#ffe9a8', size = 24) {
  G.floaters.push({ x, y, text, col, size, life: 1.6 });
}
function toast(text, col = '#ffe9a8') {
  G.toasts.push({ text, col, life: 4.2 });
}
function say(text, secs = 2.6) { G.message = text; G.messageUntil = G.t + secs; }

G.respawnAmbient();
if (shotName) applyShot(shotName, G);

// ---------------------------------------------------------------- actions
function startCharge() {
  if (G.mode !== 'aim' || G.panel || G.title) return;
  if (G.state.castsLeft <= 0) { openDayEnd(); return; }
  G.charging = true; G.charge = 0; G.mode = 'charge';
}
function releaseCast() {
  if (G.mode !== 'charge') return;
  G.charging = false;
  const power = 0.25 + G.charge * 0.75;
  G.castPower = power;
  G.state.castsLeft -= 1;
  const tip = rodTip();
  const speed = 430 + power * 520;
  G.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(G.aimAngle) * speed, vy: Math.sin(G.aimAngle) * speed,
    landed: false,
  };
  G.mode = 'castfly';
  sfx.cast(); save();
}
function rodTip() {
  // Matches drawPier geometry (grip 336, WATER_Y-110, rod 196px).
  const bend = G.mode === 'reel' && G.reel ? G.reel.tension * 0.16 : G.mode === 'charge' ? G.charge * 14 : 0;
  const ang = rodAngle();
  return { x: 336 + Math.cos(ang) * 196, y: WATER_Y - 110 + Math.sin(ang) * 196 + bend };
}
function rodAngle() {
  if (G.mode === 'charge') return -0.95 + G.charge * 0.35;
  if (G.mode === 'reel') return -0.62 + (G.reel ? G.reel.tension / G.reel.limit : 0) * 0.3;
  if (G.mode === 'castfly') return -0.35;
  if (G.mode === 'bite') return -0.85;
  return -0.72 + Math.sin(G.t * 1.4) * 0.03;
}
function landBobber() {
  G.bobber.landed = true;
  G.bobber.y = WATER_Y + 2;
  G.mode = 'wait';
  const bait = baitMult(G.state.gear.bait);
  const weather = weatherOf(G.state);
  G.biteAt = (1.6 + rng.next() * 3.2) / (bait * weather.bite);
  G.waitTimer = 0;
  G.splashAt(G.bobber.x, WATER_Y, 18);
  sfx.splash();
  say('The bobber settles… watch for the bite!', 2.2);
}
function startBite() {
  G.mode = 'bite'; G.biteTimer = 0;
  sfx.bite();
  G.splashAt(G.bobber.x, WATER_Y, 12);
}
function hookAttempt() {
  if (G.mode === 'wait') {
    say('Too soon — you scared it off!', 2);
    endCast('scared');
    return;
  }
  if (G.mode !== 'bite') return;
  G.grade = hookGrade(G.biteTimer);
  G.pending = rollCatch(rng, G.state.spot, {
    lureTier: G.state.gear.lure, weather: weatherOf(G.state), power: G.castPower,
  });
  if (G.pending.kind === 'junk') {
    landCatch();
    return;
  }
  G.reel = newReel(G.pending, G.state.gear);
  // Start the fish where the bobber landed.
  const distPx = Math.max(120, G.bobber.x - 420);
  G.reel.distance = Math.min(G.reel.maxDistance, 4 + distPx / 46);
  G.mode = 'reel';
  sfx.hook();
  floater(G.bobber.x, WATER_Y - 70, G.grade + ' HOOK!', G.grade === 'PERFECT' ? '#ffd98c' : '#dff4ff', 30);
  G.splashAt(G.bobber.x, WATER_Y, 22);
}
function landCatch() {
  const roll = G.pending;
  const isNew = roll.kind === 'fish' && !G.state.log[roll.speciesId];
  const { value, completed } = applyCatch(G.state, roll, G.grade);
  G.state.totalCatches += 1;
  G.lastCatch = { roll, value, grade: G.grade, isNew, completed };
  G.mode = 'catchcard'; G.reel = null; G.bobber = null;
  sfx.catchJingle(roll.rarity || 0); sfx.coin();
  G.sparkleAt(640, 330, roll.rarity >= 3 ? 70 : 34);
  for (const o of completed) toast(`Order complete: ${o.who} +${o.bonus} coins`, '#b8ffc9');
  const nextSpot = SPOTS.findIndex((sp, i) => i > 0 && spotUnlocked(i, G.state.lifetimeEarned) && !G['unlocked' + i]);
  if (nextSpot > 0) { G['unlocked' + nextSpot] = true; toast(`New spot unlocked: ${SPOTS[nextSpot].name}! (key ${nextSpot + 1})`, '#8ce8ff'); }
  save();
}
function endCast(why) {
  G.bobber = null; G.reel = null; G.pending = null; G.holding = false;
  G.mode = 'aim';
  if (why === 'snapped') { sfx.snap(); say('The line snapped! Ease off during surges.', 3); }
  if (why === 'escaped') say('It slipped the hook… keep some tension on.', 3);
  if (G.state.castsLeft <= 0) setTimeout(() => { if (G.mode === 'aim' && !G.panel) openDayEnd(); }, 900);
  save();
}
function openDayEnd() { G.panel = 'dayend'; }
function nextDay() {
  newDay(G.state, rng);
  refreshOrders();
  G.panel = null; G.mode = 'aim';
  const w = weatherOf(G.state);
  toast(`Day ${G.state.day} — ${w.icon} ${w.name}. ${w.desc}`);
  save();
}
function switchSpot(i) {
  if (!spotUnlocked(i, G.state.lifetimeEarned)) {
    say(`${SPOTS[i].name} unlocks at ${SPOTS[i].unlock} lifetime coins (you: ${G.state.lifetimeEarned}).`, 3);
    sfx.error(); return;
  }
  if (G.mode !== 'aim') { say('Finish this cast first!', 1.6); return; }
  G.state.spot = i; G.panel = null;
  G.respawnAmbient();
  toast(`${SPOTS[i].name} — ${SPOTS[i].blurb}`);
  sfx.click(); save();
}

// ---------------------------------------------------------------- update
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = shotName ? 0 : Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!G.paused && !G.help) update(dt);
  draw();
}
function update(dt) {
  G.t += dt;
  // Ambient fish
  for (const f of G.ambient) {
    let vx = f.dir * f.speed;
    if ((G.mode === 'wait' || G.mode === 'bite') && G.bobber) {
      const dx = G.bobber.x - f.x, dy = (WATER_Y + 90 + f.sp.depth * 200) - f.y;
      if (Math.abs(dx) < 330) { vx += Math.sign(dx) * 26; f.y += dy * dt * 0.5; }
    }
    f.x += vx * dt;
    f.y += Math.sin(G.t * 1.3 + f.phase) * 7 * dt;
    if (f.x > 1300) { f.x = 420; f.dir = 1; }
    if (f.x < 400) { f.x = 1260; f.dir = -1; }
    if (vx > 2) f.dir = 1; else if (vx < -2) f.dir = -1;
  }
  // Particles / ripples / floaters / toasts
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.spark ? 130 : 560) * dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const r of G.ripples) { r.r += 46 * dt; r.life -= dt * 0.8; }
  G.ripples = G.ripples.filter((r) => r.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= 34 * dt; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
  for (const t of G.toasts) t.life -= dt;
  G.toasts = G.toasts.filter((t) => t.life > 0);

  if (G.mode === 'charge' && G.charging) {
    G.charge = Math.min(1, G.charge + dt * 0.85);
  } else if (G.mode === 'castfly' && G.bobber) {
    const b = G.bobber;
    b.vy += 760 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y >= WATER_Y && b.vy > 0) {
      b.x = Math.max(470, Math.min(1230, b.x));
      landBobber();
    }
  } else if (G.mode === 'wait') {
    G.waitTimer += dt;
    if (Math.random() < dt * 0.7) G.ripples.push({ x: G.bobber.x, y: WATER_Y + 3, r: 5, life: 0.9 });
    if (G.waitTimer >= G.biteAt) startBite();
  } else if (G.mode === 'bite') {
    G.biteTimer += dt;
    if (G.biteTimer > 0.9) { say('It stole the bait and vanished…', 2.4); endCast('missed'); }
  } else if (G.mode === 'reel' && G.reel) {
    const wasSurging = G.reel.surge > 0;
    stepReel(G.reel, dt, G.holding, G.state.gear);
    if (G.holding) { G.reelCrank += dt * 9; if (Math.random() < dt * 14) sfx.reel(); }
    if (!wasSurging && G.reel.surge > 0) { sfx.surge(); floater(hookedPos().x, hookedPos().y - 70, 'SURGE!', '#ff9e7a', 28); }
    if (Math.random() < dt * (G.reel.surge > 0 ? 6 : 2)) {
      const p = hookedPos();
      if (p.y < WATER_Y + 120) G.splashAt(p.x, WATER_Y, 7);
    }
    if (G.reel.done === 'caught') landCatch();
    else if (G.reel.done) endCast(G.reel.done);
  }
}
function hookedPos() {
  const sp = G.pending && G.pending.speciesId ? speciesById(G.pending.speciesId) : null;
  const depth = sp ? sp.depth : 0.5;
  const d = G.reel ? G.reel.distance : 8;
  return {
    x: 430 + d * 42,
    y: Math.min(690, WATER_Y + 46 + depth * 300 + Math.sin(G.t * 5) * 10 - Math.max(0, 6 - d) * 16),
  };
}

// ---------------------------------------------------------------- drawing
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
function text(str, x, y, size = 18, col = '#fff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function panelBox(x, y, w, h, fill = 'rgba(13,28,44,0.94)') {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, x + 5, y + 7, w, h, 18); ctx.fill();
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.55)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 18); ctx.stroke();
}
function button(x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(70,84,98,0.85)' : hover ? '#e8956d' : (opts.fill || '#274b63');
  rr(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.6)'; ctx.lineWidth = 1.6; rr(ctx, x, y, w, h, 11); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.disabled ? '#aebac2' : '#fff7e8', 'center');
  if (!opts.disabled) G.buttons.push({ x, y, w, h, action });
  return hover;
}

function draw() {
  G.buttons = [];
  const spot = SPOTS[G.state.spot];
  const weather = weatherOf(G.state);
  drawBackground(ctx, spot, G.t, weather.id);

  // Ambient fish (below surface)
  for (const f of G.ambient) {
    if (G.mode === 'reel' && G.pending && f.sp.id === G.pending.speciesId) continue;
    drawFish(ctx, f.sp, f.x, f.y, f.size, f.dir, G.t, { phase: f.phase });
  }
  // Hooked fish
  let fishPos = null;
  if (G.mode === 'reel' && G.pending) {
    fishPos = hookedPos();
    const sp = speciesById(G.pending.speciesId);
    const size = 74 + (G.pending.cm || 30) * 0.85;
    drawFish(ctx, sp, fishPos.x, fishPos.y, size, -1, G.t, { thrash: true, wagSpeed: 11 });
  }

  const pose = {
    rodAngle: rodAngle(),
    lean: G.mode === 'reel' ? -0.05 - (G.reel.tension / G.reel.limit) * 0.07 : G.mode === 'charge' ? 0.04 : 0,
    bend: G.mode === 'reel' && G.reel ? G.reel.tension * 0.16 : G.mode === 'charge' ? G.charge * 14 : 0,
    reelCrank: G.reelCrank,
  };
  const rod = drawPier(ctx, spot, G.t, pose);

  // Trajectory preview while charging
  if (G.mode === 'charge') {
    const power = 0.25 + G.charge * 0.75;
    const speed = 430 + power * 520;
    let px = rod.tipX, py = rod.tipY;
    let vx = Math.cos(G.aimAngle) * speed, vy = Math.sin(G.aimAngle) * speed;
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    for (let i = 0; i < 26; i++) {
      vy += 760 * 0.055; px += vx * 0.055; py += vy * 0.055;
      if (py > WATER_Y) break;
      ctx.globalAlpha = 0.9 - i * 0.03;
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Line + bobber / hooked fish
  const lineTarget = G.mode === 'reel' && fishPos ? fishPos
    : G.bobber ? { x: G.bobber.x, y: G.bobber.y } : null;
  if (lineTarget) {
    const taut = G.mode === 'reel' ? G.reel.tension / G.reel.limit : 0.25;
    const sag = (1 - taut) * 46;
    ctx.strokeStyle = G.mode === 'reel' && G.reel.tension > G.reel.limit * 0.82 ? '#ff7a6b' : 'rgba(255,250,235,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo((rod.tipX + lineTarget.x) / 2, (rod.tipY + lineTarget.y) / 2 + sag, lineTarget.x, lineTarget.y);
    ctx.stroke();
  }
  if (G.bobber && G.mode !== 'reel') {
    const b = G.bobber;
    const bobY = b.landed ? WATER_Y + Math.sin(G.t * 3.2) * 3 - (G.mode === 'bite' ? 9 : 0) : b.y;
    ctx.fillStyle = '#e84a3c'; ctx.beginPath(); ctx.arc(b.x, bobY, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff7e8'; ctx.beginPath(); ctx.arc(b.x, bobY, 10, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#7a2c20'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, bobY - 10); ctx.lineTo(b.x, bobY - 22); ctx.stroke();
    lantern(ctx, b.x, bobY - 27, 5, G.t * 2, '#ffd98c');
    if (G.mode === 'bite') {
      const pulse = 1 + Math.sin(G.t * 18) * 0.14;
      ctx.save(); ctx.translate(b.x, WATER_Y - 86); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.fill();
      ctx.strokeStyle = '#a85a1e'; ctx.lineWidth = 3; ctx.stroke();
      text('!', 0, 2, 40, '#7a2c10', 'center', 900);
      ctx.restore();
      text('HOOK IT!  [Space / Click]', b.x, WATER_Y - 132, 21, '#ffe9a8', 'center', 900);
    }
  }

  // Ripples + particles + floaters
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(230,250,255,${0.55 * r.life})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, 7); ctx.stroke();
  }
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(f.text, f.x, f.y, f.size, f.col, 'center', 900);
  }
  ctx.globalAlpha = 1;

  drawHUD(spot, weather);
  if (G.mode === 'charge') drawPowerMeter();
  if (G.mode === 'reel' && G.reel) drawReelUI();
  if (G.banner && G.t < G.banner.until) drawBanner();
  drawToasts();
  if (G.message && G.t < G.messageUntil && !G.panel) {
    const w = Math.max(360, G.message.length * 10.5);
    ctx.fillStyle = 'rgba(10,24,40,0.82)'; rr(ctx, 640 - w / 2, 716, w, 42, 12); ctx.fill();
    text(G.message, 640, 738, 19, '#ffeec9', 'center');
  }
  if (G.mode === 'catchcard' && G.lastCatch) drawCatchCard();
  if (G.panel === 'market') drawMarket();
  if (G.panel === 'spots') drawSpots();
  if (G.panel === 'dayend') drawDayEnd();
  if (G.help) drawHelp();
  if (G.paused) {
    ctx.fillStyle = 'rgba(6,14,26,0.62)'; ctx.fillRect(0, 0, W, H);
    text('PAUSED', 640, 360, 56, '#ffe9a8', 'center', 900);
    text('Esc / P to resume · M mute · H help', 640, 416, 20, '#dff0f5', 'center');
  }
  if (G.title) drawTitle();
  canvas.style.cursor = G.buttons.some((b) => G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h) ? 'pointer' : 'default';
}

function drawHUD(spot, weather) {
  const s = G.state;
  ctx.fillStyle = 'rgba(9,22,38,0.88)'; ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = 'rgba(255,205,120,0.5)'; ctx.fillRect(0, 58, W, 2);
  text('🏮 LANTERN TIDE', 18, 30, 21, '#ffd98c', 'left', 900);
  text(`🪙 ${s.coins}`, 252, 30, 21, '#ffe9a8');
  text(`Day ${s.day}  ${weather.icon} ${weather.name}`, 372, 30, 18, '#dff0f5');
  // Casts left as bobbers
  text('Casts', 606, 30, 16, '#a8c4d4');
  for (let i = 0; i < CASTS_PER_DAY; i++) {
    ctx.fillStyle = i < s.castsLeft ? '#e84a3c' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(664 + i * 17, 30, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = i < s.castsLeft ? '#fff7e8' : 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.arc(664 + i * 17, 32.5, 6.5, 0, Math.PI); ctx.fill();
  }
  text(`🎣 ${s.today.catches} today · ${s.today.value} coins`, 892, 30, 18, '#b8ffc9');
  // Second row: spot + gear + menu buttons
  ctx.fillStyle = 'rgba(9,22,38,0.72)'; rr(ctx, 12, 68, 470, 44, 12); ctx.fill();
  text(`📍 ${spot.name}`, 26, 91, 19, '#fff', 'left', 900);
  const gearStr = GEAR.map((g) => `${g.icon}${'★'.repeat(s.gear[g.id])}${'☆'.repeat(3 - s.gear[g.id])}`).join('  ');
  text(gearStr, 196, 91, 16, '#ffe9a8');
  const btns = [
    ['📖 Log [L]', () => { G.panel = G.panel === 'market' ? null : 'market'; G.marketTab = 'log'; }],
    ['🛒 Shop [B]', () => { G.panel = G.panel === 'market' ? null : 'market'; G.marketTab = 'shop'; }],
    ['🗺 Spots [1-4]', () => { G.panel = G.panel === 'spots' ? null : 'spots'; }],
    ['📋 Orders', () => { G.panel = G.panel === 'market' ? null : 'market'; G.marketTab = 'orders'; }],
    [isMuted() ? '🔇 [M]' : '🔊 [M]', () => { setMuted(!isMuted()); }],
    ['? Help', () => { G.help = !G.help; }],
  ];
  btns.forEach(([label, action], i) => button(560 + i * 118, 68, 110, 44, label, action, { size: 16 }));
  // Context hint, bottom-left
  const hints = {
    aim: 'Hold Space / mouse to charge your cast · ←/→ aim',
    charge: 'Release to cast! Farther casts reach deeper fish',
    castfly: '…', wait: 'Wait for the ! — then strike fast',
    bite: 'NOW! Press Space / click to hook!',
    reel: 'HOLD to reel · RELEASE during a SURGE · watch the tension!',
    catchcard: 'Space / click to keep fishing',
  };
  if (G.mode !== 'reel' && !G.panel && !G.title) {
    ctx.fillStyle = 'rgba(9,22,38,0.78)'; rr(ctx, 12, H - 50, 560, 40, 11); ctx.fill();
    text(hints[G.mode] || '', 26, H - 29, 17, '#ffeec9');
  }
}

function drawPowerMeter() {
  const x = 470, y = 640, w = 340, h = 30;
  panelBox(x - 16, y - 52, w + 32, 104);
  text('CAST POWER', x + w / 2, y - 30, 19, '#ffd98c', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(ctx, x, y, w, h, 9); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.6, '#ffcf5c'); grad.addColorStop(1, '#ff7a6b');
  ctx.fillStyle = grad; rr(ctx, x, y, Math.max(14, w * G.charge), h, 9); ctx.fill();
  text(`${Math.round(G.charge * 100)}%`, x + w / 2, y + h / 2 + 1, 19, '#20303e', 'center', 900);
  text('shallow ◀  depth zones  ▶ deep & rare', x + w / 2, y + h + 18, 15, '#a8c4d4', 'center');
}

function drawReelUI() {
  const r = G.reel, s = G.state;
  const sp = G.pending.speciesId ? speciesById(G.pending.speciesId) : null;
  const x = 330, y = 606, w = 620, h = 168;
  panelBox(x, y, w, h);
  const rarity = RARITY[G.pending.rarity];
  text(`${G.pending.name}  ${'★'.repeat(rarity.stars)}`, x + 24, y + 30, 25, rarity.color, 'left', 900);
  text(`${G.grade} hook · ${G.pending.kg} kg`, x + w - 24, y + 30, 17, '#a8c4d4', 'right');
  // Tension bar with safe zone
  const bx = x + 24, bw = w - 48;
  text('LINE TENSION', bx, y + 62, 15, '#dff0f5');
  const frac = r.tension / r.limit;
  ctx.fillStyle = 'rgba(255,255,255,0.13)'; rr(ctx, bx, y + 74, bw, 24, 8); ctx.fill();
  ctx.fillStyle = 'rgba(127,208,138,0.4)'; rr(ctx, bx + bw * 0.18, y + 74, bw * 0.52, 24, 8); ctx.fill();
  ctx.fillStyle = frac > 0.82 ? '#ff5a4a' : frac > 0.62 ? '#ffcf5c' : '#7fd08a';
  rr(ctx, bx, y + 74, Math.max(12, bw * frac), 24, 8); ctx.fill();
  text(frac > 0.82 ? '⚠ ABOUT TO SNAP — RELEASE!' : frac < 0.06 ? '⚠ TOO SLACK — REEL!' : frac > 0.7 ? 'HIGH TENSION' : 'safe zone', bx + bw / 2, y + 87, 16, '#16242f', 'center', 900);
  // Stamina + distance
  text('FISH STAMINA', bx, y + 118, 15, '#dff0f5');
  ctx.fillStyle = 'rgba(255,255,255,0.13)'; rr(ctx, bx + 130, y + 108, 210, 18, 7); ctx.fill();
  ctx.fillStyle = '#5db7e8'; rr(ctx, bx + 130, y + 108, Math.max(8, 210 * (r.stamina / r.maxStamina)), 18, 7); ctx.fill();
  text(`📏 ${r.distance.toFixed(1)} m to pier`, bx + bw, y + 117, 19, '#ffe9a8', 'right', 900);
  // Surge telegraph
  if (r.surge > 0) text('🌊 SURGE! RELEASE THE LINE!', x + w / 2, y + 146, 21, '#ff9e7a', 'center', 900);
  else if (r.surgeIn < 0.75) text('…it is gathering strength…', x + w / 2, y + 146, 18, '#ffcf5c', 'center', 900);
  else text(G.holding ? 'Reeling…' : 'Hold Space / mouse to reel', x + w / 2, y + 146, 18, '#a8c4d4', 'center');
  void sp; void s;
}

function drawBanner() {
  ctx.save();
  ctx.fillStyle = 'rgba(9,22,38,0.66)'; rr(ctx, 356, 126, 568, 104, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.75)'; ctx.lineWidth = 2.4; rr(ctx, 356, 126, 568, 104, 20); ctx.stroke();
  text(G.banner.title, 640, 168, 52, '#ffd98c', 'center', 900);
  text(G.banner.sub, 640, 208, 22, '#ffeec9', 'center');
  lantern(ctx, 392, 178, 15, G.t); lantern(ctx, 888, 178, 15, G.t + 2);
  ctx.restore();
}
function drawToasts() {
  G.toasts.slice(-3).forEach((t, i) => {
    const w = Math.max(380, t.text.length * 10);
    ctx.fillStyle = 'rgba(9,28,30,0.9)'; rr(ctx, 640 - w / 2, 122 + i * 48, w, 42, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(184,255,201,0.6)'; ctx.lineWidth = 1.6; rr(ctx, 640 - w / 2, 122 + i * 48, w, 42, 12); ctx.stroke();
    text(t.text, 640, 144 + i * 48, 18, t.col, 'center');
  });
}

function drawCatchCard() {
  const { roll, value, grade, isNew } = G.lastCatch;
  const rarity = RARITY[roll.rarity || 0];
  ctx.fillStyle = 'rgba(5,14,26,0.45)'; ctx.fillRect(0, 0, W, H);
  const x = 390, y = 150, w = 500, h = 430;
  panelBox(x, y, w, h, 'rgba(16,34,52,0.97)');
  text(isNew ? '✨ NEW SPECIES! ✨' : 'CAUGHT!', 640, y + 42, 30, '#ffd98c', 'center', 900);
  text(roll.name, 640, y + 86, 38, rarity.color, 'center', 900);
  text(`${rarity.name}  ${'★'.repeat(rarity.stars)}${'☆'.repeat(5 - rarity.stars)}`, 640, y + 124, 21, rarity.color, 'center', 900);
  if (roll.kind === 'fish') {
    const sp = speciesById(roll.speciesId);
    const glow = ctx.createRadialGradient(640, y + 228, 10, 640, y + 228, 190);
    glow.addColorStop(0, 'rgba(140,220,255,0.28)'); glow.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(430, y + 60, 420, 340);
    drawFish(ctx, sp, 640, y + 232, Math.min(248, 140 + roll.cm * 0.4), 1, G.t, { wagSpeed: 4 });
  } else text('🧰', 640, y + 228, 84, '#fff', 'center');
  const stats = roll.kind === 'fish'
    ? `⚖ ${roll.kg} kg    📏 ${roll.cm} cm    ${grade} hook`
    : 'Not a fish, but the market still pays.';
  text(stats, 640, y + 322, 21, '#dff0f5', 'center');
  text(`“${roll.note}”`, 640, y + 354, 17, '#a8c4d4', 'center', 600);
  text(`Sold for  🪙 ${value} coins`, 640, y + 392, 26, '#ffe9a8', 'center', 900);
  button(520, y + h + 18, 240, 52, 'Keep fishing ▸', () => dismissCatch(), { size: 20, fill: '#b85c38' });
}
function dismissCatch() {
  if (G.mode !== 'catchcard') return;
  G.lastCatch = null; G.mode = 'aim';
  if (G.state.castsLeft <= 0) openDayEnd();
}

function drawMarket() {
  const s = G.state;
  ctx.fillStyle = 'rgba(5,14,26,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 56, y = 84, w = 1168, h = 656;
  panelBox(x, y, w, h, 'rgba(12,30,48,0.97)');
  text('🏮 Night Market', x + 28, y + 40, 32, '#ffd98c', 'left', 900);
  const tabs = [['log', '📖 Collection'], ['shop', '🛒 Gear Shop'], ['orders', '📋 Orders']];
  tabs.forEach(([id, label], i) => {
    button(x + 330 + i * 196, y + 16, 184, 48, label, () => { G.marketTab = id; sfx.click(); },
      { size: 18, fill: G.marketTab === id ? '#b85c38' : '#274b63' });
  });
  button(x + w - 64, y + 16, 48, 48, '✕', () => { G.panel = null; }, { size: 20 });

  // Right column: what today was worth + gear summary (always visible)
  const rx = x + w - 322, ry = y + 84, rw = 294;
  ctx.fillStyle = 'rgba(255,205,120,0.1)'; rr(ctx, rx, ry, rw, 250, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.5)'; ctx.lineWidth = 1.6; rr(ctx, rx, ry, rw, 250, 14); ctx.stroke();
  text('TODAY AT THE MARKET', rx + rw / 2, ry + 30, 17, '#ffd98c', 'center', 900);
  text(`🪙 ${s.today.value}`, rx + rw / 2, ry + 78, 46, '#ffe9a8', 'center', 900);
  text('coins earned today', rx + rw / 2, ry + 112, 16, '#a8c4d4', 'center');
  text(`🎣 ${s.today.catches} catches · ${s.castsLeft} casts left`, rx + rw / 2, ry + 146, 18, '#dff0f5', 'center');
  text(s.today.best ? `Best: ${s.today.best.name}` : 'Best: —', rx + rw / 2, ry + 178, 18, '#b8ffc9', 'center');
  text(s.today.best ? `${s.today.best.kg} kg · ${s.today.best.value} coins` : '', rx + rw / 2, ry + 204, 16, '#a8c4d4', 'center');
  text(`Wallet 🪙 ${s.coins} · lifetime ${s.lifetimeEarned}`, rx + rw / 2, ry + 230, 15, '#ffeec9', 'center');
  text('YOUR GEAR', rx + rw / 2, ry + 286, 17, '#ffd98c', 'center', 900);
  GEAR.forEach((g, i) => {
    const tier = gearTier(s.gear, g.id);
    text(`${g.icon} ${tier.name}`, rx + 18, ry + 322 + i * 40, 17, '#fff');
    text(tier.desc, rx + rw - 14, ry + 322 + i * 40, 13, '#a8c4d4', 'right', 600);
  });
  const found = Object.keys(s.log).length;
  text(`Collection ${found}/${SPECIES.length} species · ${s.totalCatches} catches`, rx + rw / 2, ry + 500, 14.5, '#dff0f5', 'center');
  button(rx + 32, ry + 524, rw - 64, 46, s.castsLeft > 0 ? '🌙 End day & sleep' : '🌙 Sleep (day over)', () => openDayEnd(), { size: 17 });

  const cx = x + 28, cy = y + 84, cw = w - 380;
  if (G.marketTab === 'log') drawLog(cx, cy, cw);
  else if (G.marketTab === 'shop') drawShop(cx, cy, cw);
  else drawOrders(cx, cy, cw);
}

function drawLog(cx, cy, cw) {
  const s = G.state;
  const cols = 4, cellW = (cw - (cols - 1) * 12) / cols, cellH = 76;
  SPECIES.forEach((sp, i) => {
    const col = i % cols, row = (i / cols) | 0;
    const px = cx + col * (cellW + 12), py = cy + row * (cellH + 8);
    const log = s.log[sp.id];
    ctx.fillStyle = log ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    rr(ctx, px, py, cellW, cellH, 11); ctx.fill();
    ctx.strokeStyle = log ? RARITY[sp.rarity].color + '88' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.4; rr(ctx, px, py, cellW, cellH, 11); ctx.stroke();
    drawFish(ctx, sp, px + 40, py + 34, 64, 1, 2.2, log ? {} : { silhouette: true });
    if (log) {
      text(sp.name, px + 78, py + 24, 14, '#fff');
      text(`${'★'.repeat(RARITY[sp.rarity].stars)} ×${log.count}`, px + 78, py + 46, 14, RARITY[sp.rarity].color);
      text(`best ${log.bestKg} kg`, px + 78, py + 64, 12.5, '#a8c4d4', 'left', 600);
    } else {
      text('???', px + 78, py + 28, 18, '#7d929e');
      text(SPOTS[sp.spot].name, px + 78, py + 52, 12.5, '#5d737e', 'left', 600);
    }
  });
}

function drawShop(cx, cy, cw) {
  const s = G.state;
  text('Better gear = longer fights won, rarer fish, faster bites.', cx, cy + 16, 18, '#a8c4d4');
  GEAR.forEach((g, i) => {
    const py = cy + 48 + i * 128;
    const tier = s.gear[g.id] || 0;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, cx, py, cw, 114, 14); ctx.fill();
    text(`${g.icon} ${g.name}`, cx + 22, py + 30, 23, '#fff', 'left', 900);
    text(g.tiers[tier].name, cx + 22, py + 62, 19, '#ffd98c');
    text(g.tiers[tier].desc, cx + 22, py + 90, 16, '#a8c4d4', 'left', 600);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = k <= tier ? '#ffcf5c' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(cx + 300 + k * 30, py + 34, 10, 0, 7); ctx.fill();
    }
    if (tier >= 3) {
      text('MAX TIER', cx + cw - 110, py + 57, 20, '#b8ffc9', 'center', 900);
    } else {
      const next = g.tiers[tier + 1];
      text(`Next: ${next.name} — ${next.desc}`, cx + 300, py + 78, 16, '#dff0f5');
      button(cx + cw - 196, py + 28, 172, 58, `Buy 🪙 ${next.cost}`, () => {
        const res = buyUpgrade(s, g.id);
        if (res.ok) { sfx.coin(); toast(`${res.name} equipped!`); save(); }
        else { sfx.error(); say('Not enough coins yet — sell more fish!', 2.4); }
      }, { size: 19, disabled: s.coins < next.cost, fill: '#b85c38' });
    }
  });
}

function drawOrders(cx, cy, cw) {
  const s = G.state;
  text('Market orders: land the fish, the bonus pays itself. New orders each dawn.', cx, cy + 16, 18, '#a8c4d4');
  s.orders.forEach((o, i) => {
    const py = cy + 52 + i * 128;
    const sp = speciesById(o.want);
    ctx.fillStyle = o.done ? 'rgba(127,208,138,0.13)' : 'rgba(255,255,255,0.06)';
    rr(ctx, cx, py, cw, 112, 14); ctx.fill();
    drawFish(ctx, sp, cx + 86, py + 56, 120, 1, 2.2, {});
    text(o.who, cx + 176, py + 32, 22, '#fff', 'left', 900);
    text(`wants ${o.n} × ${sp.name} (${SPOTS[sp.spot].name})`, cx + 176, py + 64, 18, '#dff0f5');
    for (let k = 0; k < o.n; k++) {
      ctx.fillStyle = k < o.have ? '#7fd08a' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(cx + 188 + k * 32, py + 92, 11, 0, 7); ctx.fill();
      if (k < o.have) text('✓', cx + 188 + k * 32, py + 93, 15, '#14301c', 'center', 900);
    }
    text(o.done ? `✓ PAID +${o.bonus}` : `Bonus 🪙 ${o.bonus}`, cx + cw - 24, py + 56, 23, o.done ? '#7fd08a' : '#ffe9a8', 'right', 900);
  });
}

function drawSpots() {
  const s = G.state;
  ctx.fillStyle = 'rgba(5,14,26,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 76, y = 120, w = 1128, h = 520;
  panelBox(x, y, w, h, 'rgba(12,30,48,0.97)');
  text('🗺 Choose your fishing spot', x + 32, y + 46, 32, '#ffd98c', 'left', 900);
  button(x + w - 64, y + 20, 48, 48, '✕', () => { G.panel = null; }, { size: 20 });
  SPOTS.forEach((spot, i) => {
    const px = x + 32 + i * 272, py = y + 92, pw = 252, ph = 356;
    const unlocked = spotUnlocked(i, s.lifetimeEarned);
    const grad = ctx.createLinearGradient(0, py, 0, py + ph);
    grad.addColorStop(0, spot.sky[1]); grad.addColorStop(0.42, spot.sky[2]);
    grad.addColorStop(0.45, spot.water[0]); grad.addColorStop(1, spot.water[2]);
    ctx.fillStyle = grad; rr(ctx, px, py, pw, ph, 16); ctx.fill();
    ctx.strokeStyle = s.spot === i ? '#ffcf5c' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = s.spot === i ? 4 : 1.6; rr(ctx, px, py, pw, ph, 16); ctx.stroke();
    lantern(ctx, px + 42, py + 58, 13, G.t + i, spot.accent);
    const pool = SPECIES.filter((sp) => sp.spot === i);
    pool.slice(0, 4).forEach((sp, k) => {
      drawFish(ctx, sp, px + 70 + (k % 2) * 112, py + 210 + ((k / 2) | 0) * 74, 92, k % 2 ? -1 : 1, G.t, { phase: k * 2, silhouette: !unlocked });
    });
    ctx.fillStyle = 'rgba(8,20,34,0.82)'; rr(ctx, px + 10, py + 96, pw - 20, 86, 12); ctx.fill();
    text(`${i + 1}. ${spot.name}`, px + pw / 2, py + 122, 23, '#fff', 'center', 900);
    text(spot.blurb, px + pw / 2, py + 152, 14.5, '#cfe2ec', 'center', 600);
    if (unlocked) {
      button(px + 36, py + ph - 62, pw - 72, 48, s.spot === i ? '● You are here' : 'Fish here ▸',
        () => switchSpot(i), { size: 18, fill: s.spot === i ? '#3f7a4c' : '#b85c38' });
    } else {
      text(`🔒 ${spot.unlock} lifetime coins`, px + pw / 2, py + ph - 40, 17, '#ffe9a8', 'center', 900);
      text(`you: ${s.lifetimeEarned}`, px + pw / 2, py + ph - 16, 14, '#cfe2ec', 'center', 600);
    }
  });
  text('Deeper spots hold rarer, harder-fighting, better-paying fish.', 640, y + h - 30, 18, '#a8c4d4', 'center');
}

function drawDayEnd() {
  const s = G.state;
  ctx.fillStyle = 'rgba(5,10,24,0.66)'; ctx.fillRect(0, 0, W, H);
  const x = 340, y = 130, w = 600, h = 500;
  panelBox(x, y, w, h, 'rgba(14,28,50,0.97)');
  lantern(ctx, x + 70, y + 80, 17, G.t); lantern(ctx, x + w - 70, y + 80, 17, G.t + 2);
  text(`🌙 Day ${s.day} at the Night Market`, 640, y + 62, 32, '#ffd98c', 'center', 900);
  text('What the day was worth', 640, y + 104, 20, '#a8c4d4', 'center');
  text(`🪙 ${s.today.value}`, 640, y + 168, 64, '#ffe9a8', 'center', 900);
  text('coins earned', 640, y + 212, 18, '#a8c4d4', 'center');
  const rows = [
    ['🎣 Catches landed', `${s.today.catches}`],
    ['🏆 Best catch', s.today.best ? `${s.today.best.name} (${s.today.best.kg} kg, ${s.today.best.value} coins)` : '—'],
    ['📖 Collection', `${Object.keys(s.log).length} / ${SPECIES.length} species`],
    ['👛 Wallet', `${s.coins} coins`],
  ];
  rows.forEach(([k, v], i) => {
    text(k, x + 70, y + 262 + i * 44, 20, '#dff0f5');
    text(v, x + w - 70, y + 262 + i * 44, 20, '#fff', 'right', 900);
  });
  const nextSpot = SPOTS.find((sp, i) => i > 0 && !spotUnlocked(i, s.lifetimeEarned));
  if (nextSpot) {
    text(`Next spot: ${nextSpot.name} at ${nextSpot.unlock} lifetime coins (${nextSpot.unlock - s.lifetimeEarned} to go)`,
      640, y + 446, 16, '#8ce8ff', 'center', 600);
  }
  button(500, y + h + 20, 280, 56, `☀ Start Day ${s.day + 1}`, () => nextDay(), { size: 21, fill: '#b85c38' });
}

function drawHelp() {
  ctx.fillStyle = 'rgba(5,14,26,0.72)'; ctx.fillRect(0, 0, W, H);
  const x = 290, y = 96, w = 700, h = 600;
  panelBox(x, y, w, h, 'rgba(12,30,48,0.97)');
  text('How to fish', 640, y + 48, 36, '#ffd98c', 'center', 900);
  const lines = [
    ['🎯 Cast', 'Hold Space / mouse to charge, release to cast.'],
    ['', '←/→ (or A/D) adjust aim. Farther = deeper, rarer fish.'],
    ['❗ Bite', 'When the ! pops, strike fast: PERFECT hooks pay +25%.'],
    ['🎣 Reel', 'HOLD to reel in, RELEASE to ease tension.'],
    ['', 'Fish SURGE in bursts — releasing then saves your line.'],
    ['', 'Tension maxed = snap. Too slack = it shakes free.'],
    ['🪙 Earn', 'Every catch sells at the market on the spot.'],
    ['', 'Fill Orders for bonuses; buy gear in the Shop [B].'],
    ['🗺 Explore', 'Keys 1–4 switch spots (unlock with lifetime coins).'],
    ['🌙 Days', `${CASTS_PER_DAY} casts a day, then sleep. Weather changes daily:`],
    ['', 'rain = faster bites, fog = rarer fish, wind = drift.'],
    ['⌨ Keys', 'L log · B shop · O orders · H help · M mute · Esc pause'],
  ];
  lines.forEach(([k, v], i) => {
    if (k) text(k, x + 48, y + 108 + i * 38, 19, '#ffd98c', 'left', 900);
    text(v, x + 196, y + 108 + i * 38, 18.5, '#e8f2f7');
  });
  button(540, y + h - 74, 200, 50, 'Back to fishing', () => { G.help = false; }, { size: 18, fill: '#b85c38' });
}

function drawTitle() {
  ctx.fillStyle = 'rgba(5,12,26,0.42)'; ctx.fillRect(0, 0, W, H);
  lantern(ctx, 250, 210, 26, G.t); lantern(ctx, 1030, 210, 26, G.t + 2, '#ff9e7a');
  text('LANTERN TIDE', 640, 196, 92, '#ffd98c', 'center', 900);
  text('— Night Market Angler —', 640, 262, 34, '#ffeec9', 'center');
  text('Cast by lantern light. Fight the fish. Feed the market.', 640, 316, 22, '#dff0f5', 'center', 600);
  text('4 spots · 28 species · gear, orders & legendary things in the deep', 640, 352, 19, '#a8c4d4', 'center', 600);
  const hasSave = G.state.totalCatches > 0 || G.state.day > 1;
  button(490, 410, 300, 64, hasSave ? `▶ Continue · Day ${G.state.day}` : '▶ Start fishing', () => {
    G.title = false; initAudio(); sfx.click();
    say('Hold Space / mouse to charge your first cast!', 3.4);
  }, { size: 24, fill: '#b85c38' });
  button(490, 492, 300, 54, '? How to play', () => { G.help = true; }, { size: 20 });
  if (hasSave) {
    button(540, 562, 200, 44, 'New game', () => {
      G.state = freshState(); refreshOrders(); G.respawnAmbient(); save();
      G.title = false; initAudio();
    }, { size: 17 });
  }
  text('Mouse + keyboard · sound on for splashes · progress auto-saves', 640, 660, 16, '#8fa8b8', 'center', 600);
}

// ---------------------------------------------------------------- input
function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
}
canvas.addEventListener('pointermove', (e) => { G.mouse = toGame(e); });
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  G.mouse = toGame(e);
  const hit = [...G.buttons].reverse().find((b) => G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h);
  if (hit) { hit.action(); return; }
  if (G.title || G.panel || G.help || G.paused) return;
  if (G.mode === 'aim') startCharge();
  else if (G.mode === 'wait' || G.mode === 'bite') hookAttempt();
  else if (G.mode === 'reel') G.holding = true;
  else if (G.mode === 'catchcard') dismissCatch();
});
window.addEventListener('pointerup', () => {
  if (G.mode === 'charge') releaseCast();
  G.holding = false;
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  initAudio();
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    if (G.title) { G.title = false; return; }
    if (G.panel || G.help) return;
    if (G.mode === 'aim') startCharge();
    else if (G.mode === 'wait' || G.mode === 'bite') hookAttempt();
    else if (G.mode === 'reel') G.holding = true;
    else if (G.mode === 'catchcard') dismissCatch();
  } else if (k === 'arrowleft' || k === 'a') G.aimAngle = Math.max(-1.15, G.aimAngle - 0.07);
  else if (k === 'arrowright' || k === 'd') G.aimAngle = Math.min(-0.3, G.aimAngle + 0.07);
  else if (['1', '2', '3', '4'].includes(k)) switchSpot(Number(k) - 1);
  else if (k === 'l') { G.panel = G.panel === 'market' && G.marketTab === 'log' ? null : 'market'; G.marketTab = 'log'; }
  else if (k === 'b') { G.panel = G.panel === 'market' && G.marketTab === 'shop' ? null : 'market'; G.marketTab = 'shop'; }
  else if (k === 'o') { G.panel = G.panel === 'market' && G.marketTab === 'orders' ? null : 'market'; G.marketTab = 'orders'; }
  else if (k === 'h' || k === '?') G.help = !G.help;
  else if (k === 'm') setMuted(!isMuted());
  else if (k === 'escape' || k === 'p') {
    if (G.help) G.help = false;
    else if (G.panel && G.panel !== 'dayend') G.panel = null;
    else G.paused = !G.paused;
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') {
    if (G.mode === 'charge') releaseCast();
    G.holding = false;
  }
});

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
