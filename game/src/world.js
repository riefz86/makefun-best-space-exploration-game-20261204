// The sector and its rules, with no drawing and no browser in it: the seeded star
// map (planets, derelicts, anomalies, beacons, depots, asteroids), the survey ship
// with thrust-and-drift physics, scanning, surveying, fuel, hull and the mission
// clock. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (sound, announcements) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import { AETHER_TARGET, MISSION_TIME, SCORE, SECTOR, SHIP, SURVEY_TARGET, WORLD } from './config.js';
import { pick, range } from './random.js';

export const KIND_PLANET = 'planet';
export const KIND_DERELICT = 'derelict';
export const KIND_ANOMALY = 'anomaly';
export const KIND_BEACON = 'beacon';
export const KIND_DEPOT = 'depot';

export const EVENT_SCAN = 1;
export const EVENT_SURVEY = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_REFUEL = 32;
export const EVENT_TOO_FAST = 64;
export const EVENT_LOW_FUEL = 128;

const PLANET_NAMES = [
  'Veyra', 'Keth Prime', 'Ossuary', 'Thale', 'Nerys',
];
const PLANET_COLORS = [
  { base: '#c96a3b', light: '#e8a06a', dark: '#5e2f16', ring: true },
  { base: '#4b7fc9', light: '#8fb8e8', dark: '#1d3a66', ring: false },
  { base: '#7a5fb0', light: '#b39ddb', dark: '#33254f', ring: false },
  { base: '#4fae8a', light: '#93d9bd', dark: '#1f5240', ring: true },
  { base: '#c9b458', light: '#e8d98a', dark: '#6b5a1d', ring: false },
];
const DERELICT_NAMES = ['Hulk Kestrel', 'Wreck of the Amaranth', 'Silent Choir'];
const ANOMALY_NAMES = ['The Hollow Choir', 'Pale Signal'];
const BEACON_NAMES = ['Beacon of the First Cartographer', 'Beacon of the Long Silence'];
const DEPOT_NAMES = ['Meridian Depot', 'Hollow Anchorage'];

/** Flavour lines the survey log shows when a site is surveyed. */
const SURVEY_LINES = {
  planet: [
    'Atmosphere breathes. Charts updated.',
    'Strange tides under a still sea.',
    'Old impact scars, nothing alive — yet.',
  ],
  derelict: [
    'Salvaged fuel cells. Crew manifest ends mid-sentence.',
    'Hull cold. Something still hums in the dark.',
    'Cargo manifest: seeds, glass, and one locked drawer.',
  ],
  anomaly: [
    'The instruments disagree with themselves.',
    'A signal that answers before it is asked.',
  ],
  beacon: [
    'A voice older than the sector, counting stars.',
    'The beacon remembers every ship that passed.',
  ],
};

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** A point inside the sector at least `minGap` from every point in `others`. */
function scatteredPoint(random, others, minGap, margin) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const x = range(random, margin, SECTOR.width - margin);
    const y = range(random, margin, SECTOR.height - margin);
    let clear = true;
    for (let index = 0; index < others.length; index += 1) {
      if (distance(x, y, others[index].x, others[index].y) < minGap) {
        clear = false;
        break;
      }
    }
    if (clear) return { x, y };
  }
  return { x: range(random, margin, SECTOR.width - margin), y: range(random, margin, SECTOR.height - margin) };
}

export function createWorld(random) {
  const placed = [];
  const sites = [];
  const depots = [];
  const asteroids = [];
  const stars = [[], [], []];
  const nebulas = [];

  // Three parallax star layers, each star fixed in sector space.
  const starCounts = [260, 180, 110];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let index = 0; index < starCounts[layer]; index += 1) {
      stars[layer].push({
        x: random() * SECTOR.width,
        y: random() * SECTOR.height,
        radius: 0.6 + random() * (layer === 2 ? 1.6 : 1.0),
        twinkle: random() * Math.PI * 2,
        warm: random() < 0.22,
      });
    }
  }
  for (let index = 0; index < 6; index += 1) {
    nebulas.push({
      x: random() * SECTOR.width,
      y: random() * SECTOR.height,
      radius: range(random, 500, 1100),
      hue: index % 3,
    });
  }

  // Five planets, spread wide so the map rewards going further.
  for (let index = 0; index < 5; index += 1) {
    const point = scatteredPoint(random, placed, 1100, 420);
    placed.push(point);
    const colors = PLANET_COLORS[index];
    const craters = [];
    for (let c = 0; c < 7; c += 1) {
      craters.push({ dx: range(random, -0.55, 0.55), dy: range(random, -0.55, 0.55), r: range(random, 0.06, 0.16) });
    }
    sites.push({
      id: sites.length,
      kind: KIND_PLANET,
      name: PLANET_NAMES[index],
      x: point.x,
      y: point.y,
      radius: range(random, 74, 138),
      colors,
      craters,
      discovered: false,
      surveyed: false,
      aetherium: 10,
      fuelBonus: 0,
      hullCost: 0,
      line: pick(random, SURVEY_LINES.planet),
      tooFastWarned: false,
    });
  }

  // Three derelicts: salvage gives fuel as well as Aetherium.
  for (let index = 0; index < 3; index += 1) {
    const point = scatteredPoint(random, placed, 900, 320);
    placed.push(point);
    sites.push({
      id: sites.length,
      kind: KIND_DERELICT,
      name: DERELICT_NAMES[index],
      x: point.x,
      y: point.y,
      radius: 26,
      discovered: false,
      surveyed: false,
      aetherium: 8,
      fuelBonus: 15,
      hullCost: 0,
      line: pick(random, SURVEY_LINES.derelict),
      tooFastWarned: false,
    });
  }

  // Two anomalies: rich in Aetherium, but the survey costs hull.
  for (let index = 0; index < 2; index += 1) {
    const point = scatteredPoint(random, placed, 950, 360);
    placed.push(point);
    sites.push({
      id: sites.length,
      kind: KIND_ANOMALY,
      name: ANOMALY_NAMES[index],
      x: point.x,
      y: point.y,
      radius: 42,
      discovered: false,
      surveyed: false,
      aetherium: 20,
      fuelBonus: 0,
      hullCost: 8,
      line: pick(random, SURVEY_LINES.anomaly),
      tooFastWarned: false,
    });
  }

  // Two ancient beacons: surveying one resolves every nearby signal.
  for (let index = 0; index < 2; index += 1) {
    const point = scatteredPoint(random, placed, 950, 360);
    placed.push(point);
    sites.push({
      id: sites.length,
      kind: KIND_BEACON,
      name: BEACON_NAMES[index],
      x: point.x,
      y: point.y,
      radius: 22,
      discovered: false,
      surveyed: false,
      aetherium: 5,
      fuelBonus: 0,
      hullCost: 0,
      line: pick(random, SURVEY_LINES.beacon),
      tooFastWarned: false,
    });
  }

  // Two fuel depots on opposite corners, so a route can always be planned
  // around one; the ship starts docked beside the first.
  for (let index = 0; index < WORLD.depotCount; index += 1) {
    const point = index === 0
      ? { x: 620, y: SECTOR.height - 620 }
      : { x: SECTOR.width - 620, y: 620 };
    placed.push(point);
    depots.push({
      id: index,
      kind: KIND_DEPOT,
      name: DEPOT_NAMES[index],
      x: point.x,
      y: point.y,
      radius: 48,
    });
  }

  for (let index = 0; index < WORLD.asteroidCount; index += 1) {
    asteroids.push({
      x: range(random, 120, SECTOR.width - 120),
      y: range(random, 120, SECTOR.height - 120),
      vx: range(random, -26, 26),
      vy: range(random, -26, 26),
      radius: range(random, 10, 34),
      angle: random() * Math.PI * 2,
      spin: range(random, -0.5, 0.5),
      shade: range(random, 0.25, 0.6),
    });
  }

  const ship = {
    x: depots[0].x + 130,
    y: depots[0].y,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: 100,
    hull: 100,
    aetherium: 0,
    scanCooldown: 0,
    invulnerable: 0,
    thrusting: false,
    braking: false,
    navX: null,
    navY: null,
    autopilot: false,
    docked: false,
    lowFuelWarned: false,
  };
  const home = { x: ship.x, y: ship.y };

  const state = {
    ship,
    sites,
    depots,
    asteroids,
    stars,
    nebulas,
    home,
    timeLeft: MISSION_TIME,
    elapsed: 0,
    surveyed: 0,
    discovered: 0,
    score: 0,
    over: false,
    won: false,
    endReason: '',
    scanPulse: null,
    log: [],
    particles: [],
  };

  function logLine(text) {
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60);
    const stamp = `${minutes}:${String(seconds).padStart(2, '0')}`;
    state.log.push({ stamp, text });
    if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
  }

  function spawnParticles(x, y, count, color, speed) {
    for (let index = 0; index < count; index += 1) {
      if (state.particles.length > 240) return;
      const angle = random() * Math.PI * 2;
      const power = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: 0.5 + random() * 0.7,
        age: 0,
        color,
        radius: 1.5 + random() * 2.5,
      });
    }
  }

  function reset() {
    ship.x = home.x;
    ship.y = home.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = 0;
    ship.fuel = 100;
    ship.hull = 100;
    ship.aetherium = 0;
    ship.scanCooldown = 0;
    ship.invulnerable = 0;
    ship.thrusting = false;
    ship.braking = false;
    ship.navX = null;
    ship.navY = null;
    ship.autopilot = false;
    ship.docked = false;
    ship.lowFuelWarned = false;
    for (const site of sites) {
      site.discovered = false;
      site.surveyed = false;
      site.tooFastWarned = false;
    }
    state.timeLeft = MISSION_TIME;
    state.elapsed = 0;
    state.surveyed = 0;
    state.discovered = 0;
    state.score = 0;
    state.over = false;
    state.won = false;
    state.endReason = '';
    state.scanPulse = null;
    state.log.length = 0;
    state.particles.length = 0;
    logLine('Survey launched from Meridian Depot. Chart the Pale Reach.');
    logLine(`Mission: survey ${SURVEY_TARGET} sites, bank ${AETHER_TARGET} Aetherium.`);
  }

  function computeScore() {
    return ship.aetherium * SCORE.perAetherium + state.surveyed * SCORE.perSite;
  }

  function finish(won, reason) {
    state.over = true;
    state.won = won;
    state.endReason = reason;
    state.score = computeScore() + (won ? Math.floor(state.timeLeft) * SCORE.perSecondLeft : 0);
    logLine(won ? 'Mission complete. The Pale Reach is charted.' : reason);
  }

  /**
   * Steer the ship toward (tx, ty) and arrive there: the wanted velocity points
   * at the target and shrinks as the distance does, so the ship brakes into a
   * stop instead of orbiting the point and burning fuel around it. Returns
   * {turn, thrust, brake} for one step.
   */
  function steerToward(tx, ty) {
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const desiredSpeed = Math.min(300, dist * 0.9);
    const dirX = dist > 0 ? dx / dist : 0;
    const dirY = dist > 0 ? dy / dist : 0;
    const dvx = dirX * desiredSpeed - ship.vx;
    const dvy = dirY * desiredSpeed - ship.vy;
    const dv = Math.sqrt(dvx * dvx + dvy * dvy);
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (dv < 25 && dist < 60) return { turn: 0, thrust: false, brake: speed > 40 };
    const want = Math.atan2(dvy, dvx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1;
    const thrust = dv > 25 && Math.abs(diff) < 0.7;
    const brake = speed > desiredSpeed + 80 && dv < 60;
    return { turn, thrust, brake };
  }

  /** The nearest site not yet surveyed, or null when the sector is charted. */
  function nearestUnsurveyed() {
    let best = null;
    let bestDist = Infinity;
    for (const site of sites) {
      if (site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    return best;
  }

  function doScan() {
    ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
    ship.scanCooldown = SHIP.scanCooldown;
    state.scanPulse = { x: ship.x, y: ship.y, age: 0, radius: SHIP.scanRadius };
    let found = 0;
    for (const site of sites) {
      if (site.discovered) continue;
      if (distance(ship.x, ship.y, site.x, site.y) <= SHIP.scanRadius + site.radius) {
        site.discovered = true;
        state.discovered += 1;
        found += 1;
        logLine(`Signal resolved: ${site.name} (${site.kind}).`);
      }
    }
    if (found === 0) logLine('Scan pulse: no new signals in range.');
    return EVENT_SCAN;
  }

  function surveySite(site) {
    site.surveyed = true;
    state.surveyed += 1;
    ship.aetherium += site.aetherium;
    if (site.fuelBonus > 0) ship.fuel = Math.min(100, ship.fuel + site.fuelBonus);
    if (site.hullCost > 0) ship.hull = Math.max(0, ship.hull - site.hullCost);
    spawnParticles(site.x, site.y, 26, '#7fe7d4', 160);
    logLine(`Surveyed ${site.name}: +${site.aetherium} Aetherium${site.fuelBonus > 0 ? `, +${site.fuelBonus} fuel` : ''}${site.hullCost > 0 ? `, -${site.hullCost} hull` : ''}.`);
    logLine(site.line);
    if (site.kind === KIND_BEACON) {
      // A beacon's old charts resolve every signal near it.
      let resolved = 0;
      for (const other of sites) {
        if (!other.discovered && distance(site.x, site.y, other.x, other.y) <= 1300) {
          other.discovered = true;
          state.discovered += 1;
          resolved += 1;
        }
      }
      if (resolved > 0) logLine(`Beacon charts resolve ${resolved} nearby signal${resolved === 1 ? '' : 's'}.`);
    }
    return EVENT_SURVEY;
  }

  /**
   * One fixed step. `control` is {turn (-1, 0, 1), thrust, brake, scan, autopilot}
   * from the input layer (or the shot autopilot). With `harmless` set (the title
   * screen's backdrop) the ship drifts, nothing scores and the clock does not run.
   */
  function step(dt, control, harmless) {
    let events = 0;
    if (state.over) return events;

    // Asteroids always drift, even on the title screen.
    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 60) { rock.x = 60; rock.vx = Math.abs(rock.vx); }
      if (rock.x > SECTOR.width - 60) { rock.x = SECTOR.width - 60; rock.vx = -Math.abs(rock.vx); }
      if (rock.y < 60) { rock.y = 60; rock.vy = Math.abs(rock.vy); }
      if (rock.y > SECTOR.height - 60) { rock.y = SECTOR.height - 60; rock.vy = -Math.abs(rock.vy); }
    }
    if (state.scanPulse) {
      state.scanPulse.age += dt;
      if (state.scanPulse.age > 0.9) state.scanPulse = null;
    }
    for (let index = state.particles.length - 1; index >= 0; index -= 1) {
      const p = state.particles[index];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.life) state.particles.splice(index, 1);
    }

    if (harmless) {
      // Title backdrop: the ship hangs near home, drifting slowly.
      ship.angle += 0.12 * dt;
      return events;
    }

    state.elapsed += dt;
    state.timeLeft -= dt;
    if (ship.scanCooldown > 0) ship.scanCooldown -= dt;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;

    // Steering: manual keys, or the autopilot when a nav target is set.
    let turn = control.turn || 0;
    let thrust = !!control.thrust;
    let brake = !!control.brake;
    ship.autopilot = !!control.autopilot;
    if (control.autopilot && ship.navX !== null) {
      const auto = steerToward(ship.navX, ship.navY);
      turn = auto.turn;
      thrust = auto.thrust;
      brake = auto.brake;
      if (distance(ship.x, ship.y, ship.navX, ship.navY) < 40) {
        ship.navX = null;
        ship.navY = null;
      }
    }
    ship.angle += turn * SHIP.turnRate * dt;
    ship.thrusting = false;
    ship.braking = false;
    if (thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      ship.thrusting = true;
      spawnParticles(
        ship.x - Math.cos(ship.angle) * 18,
        ship.y - Math.sin(ship.angle) * 18,
        2, '#ff9d5c', 90,
      );
    }
    if (brake) {
      const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      if (speed > 0) {
        const factor = Math.max(0, 1 - (SHIP.brake / speed) * dt);
        ship.vx *= factor;
        ship.vy *= factor;
      }
      ship.braking = true;
    }
    const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= dragFactor;
    ship.vy *= dragFactor;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 40, SECTOR.width - 40);
    ship.y = clamp(ship.y + ship.vy * dt, 40, SECTOR.height - 40);
    if (ship.x === 40 || ship.x === SECTOR.width - 40) ship.vx = 0;
    if (ship.y === 40 || ship.y === SECTOR.height - 40) ship.vy = 0;

    if (control.scan && ship.scanCooldown <= 0 && ship.fuel >= SHIP.scanCost) {
      events |= doScan();
    }

    // Survey: fly in slow near a site to chart it.
    const shipSpeed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    for (const site of sites) {
      if (site.surveyed) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d > site.radius + WORLD.surveyReach) continue;
      if (shipSpeed > WORLD.surveyMaxSpeed) {
        if (!site.tooFastWarned) {
          site.tooFastWarned = true;
          logLine(`Too fast to survey ${site.discovered ? site.name : 'the signal'} — slow down.`);
          events |= EVENT_TOO_FAST;
        }
        continue;
      }
      events |= surveySite(site);
      if (!site.discovered) {
        site.discovered = true;
        state.discovered += 1;
      }
      if (state.surveyed >= SURVEY_TARGET && ship.aetherium >= AETHER_TARGET) {
        finish(true, 'Mission complete.');
        return events | EVENT_WIN | EVENT_OVER;
      }
    }

    // Refuel at a depot: slow and close.
    ship.docked = false;
    for (const depot of depots) {
      const d = distance(ship.x, ship.y, depot.x, depot.y);
      if (d <= depot.radius + WORLD.dockReach && shipSpeed < WORLD.dockMaxSpeed && ship.fuel < 100) {
        ship.fuel = Math.min(100, ship.fuel + WORLD.refuelRate * dt);
        if (!ship.docked) logLine(`Docked at ${depot.name} — refuelling.`);
        ship.docked = true;
        events |= EVENT_REFUEL;
      }
    }

    // Asteroid hits.
    if (ship.invulnerable <= 0) {
      for (const rock of asteroids) {
        if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
          ship.hull -= WORLD.asteroidDamage;
          ship.invulnerable = SHIP.invulnerable;
          const dx = ship.x - rock.x;
          const dy = ship.y - rock.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          ship.vx += (dx / len) * 260;
          ship.vy += (dy / len) * 260;
          spawnParticles(ship.x, ship.y, 18, '#ff6b6b', 200);
          logLine(`Hull strike! -${WORLD.asteroidDamage} hull. ${ship.hull > 0 ? 'Plating held.' : 'Hull breached.'}`);
          events |= EVENT_HIT;
          if (ship.hull <= 0) {
            finish(false, 'Hull breached. The survey ends here.');
            return events | EVENT_OVER;
          }
          break;
        }
      }
    }

    if (!ship.lowFuelWarned && ship.fuel < 20) {
      ship.lowFuelWarned = true;
      logLine('Warning: fuel below 20. Find a depot.');
      events |= EVENT_LOW_FUEL;
    } else if (ship.fuel > 30) {
      ship.lowFuelWarned = false;
    }

    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      const met = state.surveyed >= SURVEY_TARGET && ship.aetherium >= AETHER_TARGET;
      finish(met, met ? 'Mission complete.' : 'Time up. The sector stays uncharted.');
      return events | EVENT_OVER | (met ? EVENT_WIN : 0);
    }
    state.score = computeScore();
    return events;
  }

  reset();
  return { state, reset, step, nearestUnsurveyed, steerToward };
}
