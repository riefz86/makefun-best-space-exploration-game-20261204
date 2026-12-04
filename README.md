# makefun-best-space-exploration-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/riefz86/makefun-best-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/riefz86/makefun-best-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Voidlight Survey — chart the Pale Reach. Fly a survey ship across a seeded, uncharted sector, scan unknown signals, fly in slow to survey planets, derelicts, anomalies and ancient beacons, and bank Aetherium before the mission clock runs out. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests — plain static files.

## How to play

- **← → or A D** steer · **↑ or W** thrust · **↓ or S** brake · **E** scan pulse · **click** to set a course (the ship steers itself there) · **P** pause · **M** mute
- **Scan** to resolve unknown signals into named sites. **Fly in slow** (under survey speed) near a site to survey it — arriving too fast just warns you to slow down.
- **Mission:** survey 10 of the 12 sites and bank 60 Aetherium in 5 minutes. Surveying a planet pays 10 Æ; a derelict pays 8 Æ plus salvaged fuel; an anomaly pays 20 Æ but costs hull; a beacon pays 5 Æ and its old charts resolve every nearby signal.
- **Fuel** burns only while thrusting. Refuel by docking slow at a green-ringed depot (Meridian Depot, Hollow Anchorage). **Hull** is lost to asteroid strikes — the rocks drift, so mind your route.
- **Score:** 10 per Aetherium, 40 per surveyed site, plus 2 per second left when the mission completes.

## The game

- **A sector worth exploring:** a seeded 5200×3800 star map — five named planets with rings and craters, three derelict hulks, two anomalies, two ancient beacons, two fuel depots and drifting asteroids, under three parallax star layers and nebulae. The same seed builds the same sector every run.
- **Thrust and drift you can feel:** inertia physics with an engine flame, exhaust particles, a brake, and a mouse-course autopilot that flies the same arrive-and-stop steering the screenshot scenes use.
- **Decisions, not chores:** fuel and the clock make every leg a route choice; derelicts trade fuel for a detour; anomalies trade hull for a rich payout; beacons trade a detour for map knowledge.
- **The fiction stays on screen:** a live survey log with timestamps, a sector minimap with the camera's view rectangle, site markers that change as signals resolve and surveys land, and a low-fuel warning when the tanks run dry.
- **Feel:** WebAudio synth only — a thrust hum, a scan ping, a survey chime, a hull-strike thud, a win arpeggio. No audio files.
- **Structure:** one job per file — `config.js` (tuning), `random.js` (seeded RNG), `world.js` (sector, physics, rules, autopilot steering), `input.js` (keyboard + mouse), `render.js` (canvas, HUD, minimap), `audio.js` (synth), `shots.js` (screenshot scenes), `main.js` (boot + fixed-step loop).

---

<sub>Entered on [make.fun](https://make.fun/?ref=9hts85as&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
