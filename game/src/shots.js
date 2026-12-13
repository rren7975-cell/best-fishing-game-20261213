// shots.js — deterministic screenshot scenes (?shot=cover|reel|market|deep).
// Seeds a rich mid-game state so each frame shows the game's real depth.
import { SPECIES } from './data.js';
import { newReel } from './logic.js';

export function applyShot(name, G) {
  const s = G.state;
  s.coins = 2480; s.lifetimeEarned = 9240; s.day = 6; s.castsLeft = 7;
  s.gear = { rod: 2, line: 2, lure: 1, bait: 2 };
  s.today = { catches: 9, value: 1864, best: { name: 'Ember Bream', value: 412, kg: 2.05 } };
  s.totalCatches = 87;
  const caught = {
    sprat: [14, 0.28], perch: [11, 0.86], mullet: [8, 1.52], bream: [6, 2.05], koi: [2, 2.9],
    catfish: [5, 4.1], golden: [1, 1.7], minnow: [9, 0.16], frogfish: [4, 1.02], pike: [5, 3.4],
    eel: [2, 0.81], sturgeon: [1, 11.8], lotus: [1, 3.6], clown: [7, 0.22], tang: [6, 0.64],
    parrot: [4, 2.1], lion: [2, 1.05], turtle: [1, 13.5], lanternfish: [8, 0.27], hatchet: [3, 0.44],
  };
  s.log = {};
  for (const [id, [count, bestKg]] of Object.entries(caught)) s.log[id] = { count, bestKg };
  s.orders = [
    { id: 'o1', who: 'Noodle Stall Mei', want: 'perch', n: 3, have: 3, bonus: 90, done: true },
    { id: 'o2', who: 'Innkeeper Bo', want: 'bream', n: 2, have: 1, bonus: 140, done: false },
    { id: 'o6', who: 'Sushi Cart Aya', want: 'tang', n: 3, have: 2, bonus: 240, done: false },
    { id: 'o10', who: 'Lantern Guild', want: 'angler', n: 1, have: 0, bonus: 700, done: false },
  ];
  G.title = false; G.panel = null; G.banner = null; G.toasts = [];
  G.t = 14.6;

  if (name === 'cover') {
    s.spot = 0; s.weather = 'clear';
    G.mode = 'reel';
    G.pending = { kind: 'fish', speciesId: 'koi', name: 'Paper Koi', rarity: 2, kg: 2.9, cm: 57, value: 238, fight: 1.3, note: '' };
    G.reel = newReel(G.pending, s.gear);
    G.reel.distance = 4.6; G.reel.tension = 58; G.reel.stamina = 38; G.reel.surge = 0; G.reel.surgeIn = 2.4;
    G.grade = 'PERFECT';
    G.banner = { title: 'LANTERN TIDE', sub: 'Night Market Angler', until: Infinity };
    G.splashAt(560, 302, 26);
  } else if (name === 'reel') {
    s.spot = 2; s.weather = 'rain';
    s.today = { catches: 6, value: 1240, best: { name: 'Lionfish', value: 388, kg: 1.05 } };
    G.mode = 'reel';
    G.pending = { kind: 'fish', speciesId: 'ray', name: 'Spotted Ray', rarity: 3, kg: 7.4, cm: 118, value: 712, fight: 2.1, note: '' };
    G.reel = newReel(G.pending, s.gear);
    G.reel.distance = 13.5; G.reel.tension = 118; G.reel.stamina = 64; G.reel.surge = 1.1; G.reel.surgeIn = 0;
    G.grade = 'GOOD';
    G.splashAt(880, 302, 18);
  } else if (name === 'market') {
    s.spot = 1; s.weather = 'fog';
    G.mode = 'aim'; G.panel = 'market'; G.marketTab = 'log';
  } else if (name === 'deep') {
    s.spot = 3; s.weather = 'clear';
    s.today = { catches: 11, value: 4380, best: { name: 'Lantern Leviathan', value: 3120, kg: 64.2 } };
    s.log.leviathan = { count: 1, bestKg: 64.2 };
    s.log.angler = { count: 1, bestKg: 3.1 };
    s.log.viper = { count: 2, bestKg: 1.3 };
    G.mode = 'catchcard';
    G.lastCatch = {
      roll: { kind: 'fish', speciesId: 'leviathan', name: 'Lantern Leviathan', rarity: 4, kg: 64.2, cm: 388, value: 3120, note: 'The first lantern was lit to warn it off.' },
      value: 3120, grade: 'PERFECT', isNew: true, completed: [],
    };
    G.sparkleAt(640, 360, 60);
  }
  G.respawnAmbient();
  return SPECIES.length;
}
