// logic.js — pure, DOM-free game rules: species rolls, catch values,
// reel-battle math, economy, spot unlocks, orders. Headless-testable.
import { SPECIES, SPOTS, GEAR, RARITY, JUNK, WEATHER, speciesById } from './data.js';

export const CASTS_PER_DAY = 12;
export const lureMult = (tier) => [1, 1.5, 2.2, 3.2][tier] || 1;
export const baitMult = (tier) => [1, 1.4, 1.9, 2.6][tier] || 1;
export const rodMult = (tier) => [1, 1.25, 1.55, 1.95][tier] || 1;
export const lineLimit = (tier) => [100, 125, 155, 195][tier] || 100;

export function spotUnlocked(spotIdx, lifetimeEarned) {
  return lifetimeEarned >= SPOTS[spotIdx].unlock;
}

// Weight of a species in the pool: rarity base, boosted by lure/weather for
// rare+ fish, and by cast power matching the species' preferred depth band.
export function speciesWeight(sp, { lureTier = 0, weather = WEATHER[0], power = 0.5 } = {}) {
  let w = RARITY[sp.rarity].weight;
  if (sp.rarity >= 2) w *= lureMult(lureTier) * weather.rare;
  const depthFit = 1 - Math.min(0.65, Math.abs(power - sp.depth) * 0.9);
  return w * depthFit;
}

export function pickSpecies(rng, spotIdx, opts = {}) {
  const pool = SPECIES.filter((s) => s.spot === spotIdx);
  return rng.weighted(pool, (s) => speciesWeight(s, opts));
}

// Roll one catch: mostly fish, sometimes junk/treasure.
export function rollCatch(rng, spotIdx, opts = {}) {
  if (rng.chance(0.07)) {
    const junk = rng.weighted(JUNK, (j) => 30 / (1 + j.value / 12));
    return { kind: 'junk', name: junk.name, note: junk.note, value: junk.value, kg: 0.4, cm: 18, rarity: 0 };
  }
  const sp = pickSpecies(rng, spotIdx, opts);
  const t = Math.pow(rng.next(), 1.35); // skew small; big ones feel earned
  const kg = +(sp.kg[0] + t * (sp.kg[1] - sp.kg[0])).toFixed(2);
  const cm = Math.round(sp.cm[0] + t * (sp.cm[1] - sp.cm[0]));
  const sizeFrac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  const value = Math.max(1, Math.round(sp.value * (0.42 + sizeFrac * 0.78)));
  return { kind: 'fish', speciesId: sp.id, name: sp.name, note: sp.note, rarity: sp.rarity, kg, cm, value, fight: sp.fight, sizeFrac };
}

// ---- Reel battle -----------------------------------------------------------
// State: distance (m to pier), tension 0..limit, stamina 0..100, surge timer.
// Hold to reel: distance falls, tension rises (more during a surge).
// Release: tension falls, fish may pull distance back while surging.
// Snap: tension at limit for >0.9s. Escape: slack (tension<4) for >2.2s
// while distance > 6. Catch: distance <= 0.5.
export function newReel(catchRoll, gear = {}) {
  const fight = catchRoll.fight || 1;
  return {
    distance: 14 + fight * 7,
    maxDistance: 14 + fight * 7,
    tension: 26,
    limit: lineLimit(gear.line || 0),
    stamina: 55 + fight * 26,
    maxStamina: 55 + fight * 26,
    fight,
    surge: 0,          // seconds of surge remaining
    surgeIn: 2.2,      // seconds until next surge (telegraphed at <0.7)
    snapTimer: 0,
    slackTimer: 0,
    done: null,        // 'caught' | 'snapped' | 'escaped'
    grade: 'good',
  };
}

export function stepReel(r, dt, holding, gear = {}) {
  if (r.done) return r;
  const rod = rodMult(gear.rod || 0);
  // Surge scheduling: stronger fish surge more often and longer.
  if (r.surge > 0) r.surge -= dt;
  else {
    r.surgeIn -= dt;
    if (r.surgeIn <= 0) {
      r.surge = 0.9 + r.fight * 0.35;
      r.surgeIn = Math.max(1.6, 4.2 - r.fight * 0.7) * (0.75 + (r.stamina / r.maxStamina) * 0.6);
    }
  }
  const surging = r.surge > 0;
  const tired = 1 - r.stamina / r.maxStamina; // 0 fresh -> 1 spent

  if (holding) {
    const gain = (surging ? 34 : 15) * r.fight * (1 - tired * 0.45);
    r.tension += gain * dt;
    const pull = (2.6 * rod) * (surging ? 0.32 : 1) * (0.55 + tired * 0.8);
    r.distance -= pull * dt;
    r.stamina -= (surging ? 2.2 : 5.2) * dt * (0.7 + rod * 0.3);
  } else {
    r.tension -= 46 * dt;
    if (surging) r.distance += 1.5 * r.fight * (1 - tired * 0.6) * dt;
    r.stamina += 1.1 * dt; // fish recovers a little if you rest it
  }
  r.tension = Math.max(0, Math.min(r.limit, r.tension));
  r.stamina = Math.max(0, Math.min(r.maxStamina, r.stamina));
  r.distance = Math.min(r.maxDistance + 6, r.distance);

  if (r.tension >= r.limit - 0.01) { r.snapTimer += dt; if (r.snapTimer > 0.9) r.done = 'snapped'; }
  else r.snapTimer = Math.max(0, r.snapTimer - dt * 2);

  if (r.tension < 4 && r.distance > 6) { r.slackTimer += dt; if (r.slackTimer > 2.2) r.done = 'escaped'; }
  else r.slackTimer = Math.max(0, r.slackTimer - dt * 2);

  if (r.distance <= 0.5) { r.distance = 0; r.done = 'caught'; }
  return r;
}

// Hook timing grade from reaction seconds after the bite cue.
export function hookGrade(reaction) {
  if (reaction <= 0.28) return 'PERFECT';
  if (reaction <= 0.65) return 'GOOD';
  return 'LATE';
}
export const gradeBonus = (grade) => (grade === 'PERFECT' ? 1.25 : grade === 'GOOD' ? 1.0 : 0.8);

// ---- Economy / meta --------------------------------------------------------
export function buyUpgrade(state, gearId) {
  const def = GEAR.find((g) => g.id === gearId);
  if (!def) return { ok: false, why: 'unknown gear' };
  const tier = state.gear[gearId] || 0;
  if (tier >= def.tiers.length - 1) return { ok: false, why: 'max tier' };
  const cost = def.tiers[tier + 1].cost;
  if (state.coins < cost) return { ok: false, why: 'not enough coins', cost };
  state.coins -= cost;
  state.gear[gearId] = tier + 1;
  return { ok: true, cost, tier: tier + 1, name: def.tiers[tier + 1].name };
}

// Apply a landed catch to the persistent state; returns order completions.
export function applyCatch(state, roll, grade = 'GOOD') {
  const value = Math.round(roll.value * gradeBonus(grade));
  state.coins += value;
  state.lifetimeEarned += value;
  state.today.catches += 1;
  state.today.value += value;
  if (!state.today.best || value > state.today.best.value) {
    state.today.best = { name: roll.name, value, kg: roll.kg };
  }
  const completed = [];
  if (roll.kind === 'fish') {
    const log = state.log[roll.speciesId] || { count: 0, bestKg: 0 };
    log.count += 1;
    log.bestKg = Math.max(log.bestKg, roll.kg);
    state.log[roll.speciesId] = log;
    for (const order of state.orders) {
      if (order.done || order.want !== roll.speciesId) continue;
      order.have += 1;
      if (order.have >= order.n) {
        order.done = true;
        state.coins += order.bonus;
        state.lifetimeEarned += order.bonus;
        state.today.value += order.bonus;
        completed.push(order);
      }
    }
  }
  return { value, completed };
}

export function newDay(state, rng) {
  state.day += 1;
  state.castsLeft = CASTS_PER_DAY;
  state.today = { catches: 0, value: 0, best: null };
  state.weather = rng.pick(WEATHER).id;
  return state.weather;
}

export function freshState() {
  return {
    coins: 40, lifetimeEarned: 0, day: 1, castsLeft: CASTS_PER_DAY,
    spot: 0, weather: 'clear',
    gear: { rod: 0, line: 0, lure: 0, bait: 0 },
    log: {}, orders: [], today: { catches: 0, value: 0, best: null },
    totalCatches: 0,
  };
}

export const weatherOf = (state) => WEATHER.find((w) => w.id === state.weather) || WEATHER[0];
export { speciesById };
