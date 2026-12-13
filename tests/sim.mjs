// sim.mjs — headless logic tests (Node, no DOM): species table invariants,
// catch/economy simulation, reel-battle math under scripted players,
// spot unlocks, orders and gear. Run: node tests/sim.mjs
import { SPECIES, SPOTS, GEAR, RARITY, ORDER_POOL, WEATHER, speciesById } from '../game/src/data.js';
import {
  CASTS_PER_DAY, rollCatch, pickSpecies, newReel, stepReel, hookGrade,
  buyUpgrade, applyCatch, newDay, freshState, spotUnlocked, lineLimit,
} from '../game/src/logic.js';
import { Rng } from '../game/src/rng.js';

let failures = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`);
  if (!ok) failures++;
};

// --- content table ---
check('species >= 24', SPECIES.length >= 24, `(${SPECIES.length})`);
check('4 spots, each with >= 6 species', SPOTS.length === 4 &&
  SPOTS.every((_, i) => SPECIES.filter((s) => s.spot === i).length >= 6),
  `(${SPOTS.map((_, i) => SPECIES.filter((s) => s.spot === i).length).join('/')})`);
check('all rarities represented incl. legendary',
  [0, 1, 2, 3, 4].every((r) => SPECIES.some((s) => s.rarity === r)));
check('species ids unique, ranges sane', new Set(SPECIES.map((s) => s.id)).size === SPECIES.length &&
  SPECIES.every((s) => s.kg[0] < s.kg[1] && s.cm[0] < s.cm[1] && s.value > 0 && s.depth > 0 && s.depth <= 1));
check('rarer species pay more on average', (() => {
  const avg = (r) => { const p = SPECIES.filter((s) => s.rarity === r); return p.reduce((a, s) => a + s.value, 0) / p.length; };
  return avg(0) < avg(1) && avg(1) < avg(2) && avg(2) < avg(3) && avg(3) < avg(4);
})());
check('orders reference real species', ORDER_POOL.every((o) => speciesById(o.want)));
check('gear: 4 lines x 4 tiers, costs rise', GEAR.length === 4 && GEAR.every((g) =>
  g.tiers.length === 4 && g.tiers[1].cost > 0 && g.tiers[3].cost > g.tiers[2].cost));

// --- catch rolls ---
{
  const rng = new Rng('catch-sim');
  let junk = 0, legendary = 0, totalValue = 0;
  const seen = new Set();
  for (let i = 0; i < 20000; i++) {
    const spot = i % 4;
    const roll = rollCatch(rng, spot, { lureTier: 1, weather: WEATHER[0], power: 0.6 });
    if (roll.kind === 'junk') junk++;
    else {
      seen.add(roll.speciesId);
      if (roll.rarity === 4) legendary++;
      if (speciesById(roll.speciesId).spot !== spot) check('roll stays in spot pool', false);
    }
    totalValue += roll.value;
    if (!(roll.value > 0)) check('roll value positive', false);
  }
  check('junk is occasional (2-14%)', junk / 20000 > 0.02 && junk / 20000 < 0.14, `(${(junk / 200).toFixed(1)}%)`);
  check('legendaries are rare but reachable', legendary > 0 && legendary < 400, `(${legendary}/20000)`);
  check('most species reachable in 20k casts', seen.size >= 26, `(${seen.size}/${SPECIES.length})`);
  check('average catch pays > 25 coins', totalValue / 20000 > 25, `(${(totalValue / 20000).toFixed(1)})`);
}
{
  // Better lure + fog must measurably raise rare+ share.
  const rareShare = (opts) => {
    const rng = new Rng('lure-test');
    let rare = 0;
    for (let i = 0; i < 8000; i++) if (pickSpecies(rng, 3, opts).rarity >= 2) rare++;
    return rare / 8000;
  };
  const base = rareShare({ lureTier: 0, weather: WEATHER[0], power: 0.8 });
  const boosted = rareShare({ lureTier: 3, weather: WEATHER[2], power: 0.8 });
  check('lure+fog boost rare share', boosted > base * 1.5, `(${(base * 100).toFixed(1)}% -> ${(boosted * 100).toFixed(1)}%)`);
}
check('hook grades', hookGrade(0.1) === 'PERFECT' && hookGrade(0.5) === 'GOOD' && hookGrade(0.85) === 'LATE');

// --- reel battle: scripted players ---
function fight(fightStat, gear, strategy, seed) {
  const rng = new Rng(seed);
  const r = newReel({ fight: fightStat }, gear);
  // jitter surge timing per seed via initial offset
  r.surgeIn = 1 + rng.next() * 2.5;
  let t = 0;
  while (!r.done && t < 120) {
    const holding = strategy(r);
    stepReel(r, 1 / 60, holding, gear);
    t += 1 / 60;
  }
  return { outcome: r.done, time: t };
}
const smart = (r) => r.surge <= 0 && r.tension < r.limit * 0.78;
const alwaysHold = () => true;
const neverHold = () => false;
{
  let caught = 0, snapped = 0;
  for (let i = 0; i < 60; i++) {
    const res = fight(1.2, { rod: 0, line: 0 }, smart, `smart-${i}`);
    if (res.outcome === 'caught') caught++;
    if (res.outcome === 'snapped') snapped++;
  }
  check('smart play lands common fish reliably', caught >= 54, `(${caught}/60 caught, ${snapped} snapped)`);
}
{
  let snapped = 0;
  for (let i = 0; i < 40; i++) {
    if (fight(2.4, { rod: 0, line: 0 }, alwaysHold, `hold-${i}`).outcome === 'snapped') snapped++;
  }
  check('always-hold snaps on strong fish', snapped >= 36, `(${snapped}/40)`);
}
{
  let escaped = 0;
  for (let i = 0; i < 20; i++) {
    if (fight(1.0, { rod: 0, line: 0 }, neverHold, `never-${i}`).outcome === 'escaped') escaped++;
  }
  check('never-hold lets fish escape', escaped === 20, `(${escaped}/20)`);
}
{
  // Gear must matter: legendary fight, base gear vs max gear, smart play.
  const winRate = (gear) => {
    let c = 0;
    for (let i = 0; i < 60; i++) if (fight(3.2, gear, smart, `leg-${i}`).outcome === 'caught') c++;
    return c;
  };
  const base = winRate({ rod: 0, line: 0 });
  const maxed = winRate({ rod: 3, line: 3 });
  check('max gear beats base gear vs legendary', maxed > base, `(base ${base}/60, max ${maxed}/60)`);
  check('line tiers raise tension limit', lineLimit(3) > lineLimit(0));
}

// --- economy / meta simulation: 30 days of fishing ---
{
  const rng = new Rng('economy');
  const s = freshState();
  s.orders = ORDER_POOL.slice(0, 4).map((o) => ({ ...o, have: 0, done: false }));
  let orderBonuses = 0;
  for (let day = 0; day < 30; day++) {
    for (let cast = 0; cast < CASTS_PER_DAY; cast++) {
      const unlocked = [0,1,2,3].filter((i) => spotUnlocked(i, s.lifetimeEarned));
      const spot = unlocked[Math.floor(rng.next() * unlocked.length)];
      const roll = rollCatch(rng, spot, { lureTier: s.gear.lure, weather: WEATHER[day % 4], power: 0.3 + rng.next() * 0.7 });
      if (roll.kind === 'fish') {
        const res = fight(roll.fight, s.gear, smart, `eco-${day}-${cast}`);
        if (res.outcome !== 'caught') continue;
      }
      const { completed } = applyCatch(s, roll, rng.chance(0.3) ? 'PERFECT' : 'GOOD');
      orderBonuses += completed.length;
    }
    // Spend greedily on the cheapest available upgrade.
    for (const g of GEAR) buyUpgrade(s, g.id);
    newDay(s, rng);
    s.orders = ORDER_POOL.slice(day % 6, (day % 6) + 4).map((o) => ({ ...o, have: 0, done: false }));
  }
  check('30-day sim earns enough to unlock Moonlit Deep', spotUnlocked(3, s.lifetimeEarned),
    `(lifetime ${s.lifetimeEarned}, day ${s.day})`);
  check('30-day sim logs many species', Object.keys(s.log).length >= 18, `(${Object.keys(s.log).length})`);
  check('orders complete during sim', orderBonuses > 0, `(${orderBonuses})`);
  check('coins never negative', s.coins >= 0, `(${s.coins})`);
}
{
  const s = freshState();
  s.coins = 50;
  check('cannot buy what you cannot afford', buyUpgrade(s, 'rod').ok === false && s.coins === 50);
  s.coins = 100000;
  let bought = 0;
  for (const g of GEAR) while (buyUpgrade(s, g.id).ok) bought++;
  check('all 12 upgrades purchasable, then maxed', bought === 12 && GEAR.every((g) => s.gear[g.id] === 3), `(${bought})`);
}
check('spot unlock thresholds', spotUnlocked(0, 0) && !spotUnlocked(1, 399) && spotUnlocked(1, 400) &&
  !spotUnlocked(3, 5999) && spotUnlocked(3, 6000));

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL TESTS PASSED');
process.exit(failures ? 1 : 0);
