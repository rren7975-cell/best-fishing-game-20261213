# Lantern Tide — Night Market Angler

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/rren7975-cell/best-fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/rren7975-cell/best-fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A lantern-lit fishing game about feeding a night market. Cast from a wooden
pier at dusk, watch the split above/below-water scene as fish shadows gather
under your bobber, strike on the bite, then fight the fish home against line
tension and telegraphed surges. Every catch sells on the spot — spend the
coins on better gear, fill market orders, unlock stranger waters, and end
each day with a reckoning of what the day was worth.

## Play

Serve the repo root and open the game (no build, no dependencies, works offline):

```sh
python3 -m http.server
# then open http://localhost:8000/game/
```

Hold `Space` or the mouse to charge a cast, release to throw (`←`/`→` aim;
farther casts reach deeper, rarer fish). When the **!** pops over the bobber,
strike fast — a PERFECT hook pays +25%. In the reel battle, **hold** to reel
and **release** to ease tension, especially during a SURGE: maxed tension
snaps the line, too much slack shakes the fish free. Keys `1`–`4` switch
spots, `L` collection log, `B` gear shop, `O` orders, `H`/`?` help, `M`
mute, `Esc`/`P` pause. Progress auto-saves in localStorage; `?seed=anything`
replays a deterministic sea.

## What's inside

- **Split cross-section scene**: dusk sky, moon and stars, parallax hills,
  lantern boats and a lantern-strung pier with an animated angler (and a cat)
  above the waterline; god rays, kelp/coral/reeds, bubbles and a living
  school of fish below it.
- **Full cast → bite → reel loop**: charge power meter with dotted trajectory,
  bobber splash and ripples, fish visibly approaching the bait, timed hook
  grading (PERFECT / GOOD / LATE), then a tension-vs-stamina reel battle with
  safe zone, distance meter, surge telegraphs, snap and escape failure states.
- **4 spots** with distinct palettes, decor and species pools — Dawn Pier,
  Reed Marsh, Coral Drop, Moonlit Deep — unlocked by lifetime earnings
  (400 / 2,000 / 6,000 coins).
- **28 species** (7 per spot) across common → legendary, each with its own
  drawn shape (koi, ray, eel, shark, lanternfish…), pattern, colours, weight
  and length ranges, preferred depth and fight strength — plus occasional
  junk/treasure catches (old boots, message bottles, coin purses).
- **Night-market economy**: catches sell instantly; 10 market orders
  (deliver N of a species for a bonus, refreshed daily); a gear shop with
  **4 gear lines × 4 tiers** (rod reel speed, line tension limit, lure rare
  chance, bait bite speed), all with real mechanical effects.
- **Collection log**: species grid with mini portraits, rarity stars, catch
  counts, best weights and silhouettes for the ones still out there.
- **Day cycle**: 12 casts a day, daily weather (clear / warm rain / river fog /
  lantern wind) that bends bite speed and rarity, and an end-of-day summary —
  coins earned, catches, best catch, collection progress.
- **Feel**: splash/sparkle particles, floating hook grades, order toasts,
  synthesized WebAudio SFX and water ambience (no audio files), pause/help
  overlays, seeded RNG, localStorage save/continue.

## Structure

One job per file under `game/src/`:

| File | Job |
| --- | --- |
| `data.js` | content as data: spots, 28 species, gear tiers, orders, weather |
| `rng.js` | seeded mulberry32 randomness |
| `logic.js` | pure rules: catch rolls, reel-battle math, economy, unlocks (DOM-free, headless-testable) |
| `art.js` | all canvas drawing: scene, pier + angler, parametric fish |
| `audio.js` | synthesized sound |
| `shots.js` | deterministic screenshot scenes (`?shot=cover\|reel\|market\|deep`) |
| `main.js` | game state machine, HUD, panels, input |

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output`
(or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored library.

## Tests

```sh
node tests/sim.mjs
```

Headless simulation: species-table invariants, 20k catch rolls (junk rate,
legendary rarity, lure/weather effects), scripted reel battles (smart play
lands fish, always-hold snaps, never-hold escapes, gear matters), and a
30-day economy simulation proving spot unlocks, orders and upgrades all work.
