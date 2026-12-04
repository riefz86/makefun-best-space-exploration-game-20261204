// The screenshot scenes behind ?shot=start|cover|survey|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// the same autopilot a mouse click uses (fly to the nearest unsurveyed site,
// scan on the way in, slow down to survey it, detour to a depot when fuel runs
// low), so the frame is what a real game looks like and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const COVER_SECONDS = 22;
const SURVEY_SECONDS = 40;
const END_LIMIT_SECONDS = 320;

/** How often the shot pilot fires a scan pulse, in seconds of game time. */
const SCAN_EVERY = 5;

/**
 * One autopilot step: pick the nearest unsurveyed site (or a depot when fuel is
 * low), steer toward it, and scan whenever the pulse is ready.
 */
function autopilotStep(world, scanTimer) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  // Head for a depot early, and stay docked until the tanks are full: a ship
  // that runs dry mid-sector drifts, and a drifting ship surveys nothing.
  const nearestDepot = () => {
    let best = null;
    let bestDist = Infinity;
    for (const depot of state.depots) {
      const dx = depot.x - ship.x;
      const dy = depot.y - ship.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) {
        bestDist = d;
        best = depot;
      }
    }
    return { depot: best, dist: bestDist };
  };
  const { depot, dist } = nearestDepot();
  if (ship.fuel < 45 || (ship.fuel < 95 && dist < depot.radius + 120)) {
    target = depot;
  } else {
    target = world.nearestUnsurveyed();
  }
  if (!target) return { turn: 0, thrust: false, brake: true, scan: false, autopilot: false };
  const control = world.steerToward(target.x, target.y);
  const scan = scanTimer <= 0 && ship.fuel > 10;
  return { turn: control.turn, thrust: control.thrust, brake: control.brake, scan, autopilot: false };
}

/** Run the world forward for `seconds`, steered by the autopilot. */
function runFor(world, seconds) {
  let scanTimer = 2;
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.state.over) break;
    const control = autopilotStep(world, scanTimer);
    scanTimer -= STEP;
    if (control.scan) scanTimer = SCAN_EVERY;
    events |= world.step(STEP, control, false);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, cover, survey or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'survey' && name !== 'end') {
    // Title backdrop: park the ship beside the first planet so the frame reads
    // as a place, not an empty corner of the sector.
    const planet = world.state.sites[0];
    world.state.ship.x = planet.x - planet.radius - 260;
    world.state.ship.y = planet.y + 40;
    world.state.ship.angle = 0.3;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, autopilot: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'cover') {
    runFor(world, COVER_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'survey') {
    runFor(world, SURVEY_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  // end: keep surveying until the mission ends, win or lose.
  const events = runFor(world, END_LIMIT_SECONDS);
  return { screen: SCREEN_OVER, best: world.state.score, won: !!(events & EVENT_WIN) };
}
