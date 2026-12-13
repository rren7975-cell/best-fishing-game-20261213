// audio.js — synthesized WebAudio SFX + gentle water ambience. No audio files.
let ctx = null, master = null, muted = false, ambienceOn = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startAmbience();
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol = 0.15, freq = 900, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, (dur * ctx.sampleRate) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t0);
}
function startAmbience() {
  if (!ctx || ambienceOn) return; ambienceOn = true;
  const len = 2 * ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.055;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.14;
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.025;
  lfo.connect(lfoG).connect(g.gain);
  src.connect(f).connect(g).connect(master); src.start(); lfo.start();
}

export const sfx = {
  cast() { noise(0.35, 0.1, 1600); tone(520, 0.25, 'sine', 0.05, 880); },
  splash() { noise(0.3, 0.2, 700); tone(220, 0.18, 'sine', 0.08, 90); },
  bite() { tone(1180, 0.12, 'square', 0.06); tone(1560, 0.16, 'square', 0.06, null, 0.1); },
  hook() { tone(340, 0.2, 'triangle', 0.18, 720); noise(0.15, 0.12, 1100); },
  reel() { tone(190 + Math.random() * 60, 0.05, 'square', 0.025); },
  surge() { tone(140, 0.4, 'sawtooth', 0.07, 90); },
  snap() { noise(0.12, 0.25, 2400); tone(900, 0.3, 'sine', 0.1, 160); },
  coin() { tone(1320, 0.09, 'square', 0.05); tone(1760, 0.14, 'square', 0.05, null, 0.07); },
  catchJingle(rarity = 0) {
    const base = [523, 587, 659, 784, 880];
    base.slice(0, 3 + Math.min(2, rarity)).forEach((f, i) => tone(f, 0.32, 'triangle', 0.14, null, i * 0.11));
    if (rarity >= 3) [1046, 1318, 1568].forEach((f, i) => tone(f, 0.4, 'sine', 0.1, null, 0.45 + i * 0.12));
  },
  click() { tone(760, 0.05, 'triangle', 0.06); },
  error() { tone(180, 0.18, 'square', 0.06, 140); },
};
