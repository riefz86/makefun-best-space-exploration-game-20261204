// VOIDLIGHT SURVEY — every tuning number and colour in one place.
// The camera shows a 1280x720 window onto a much larger sector; no rule below
// depends on the screen size, only on the sector and the ship.

export const VIEW = { width: 1280, height: 720 };

/** The charted sector, in world units. The ship never leaves it. */
export const SECTOR = { width: 5200, height: 3800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The mission clock, in seconds: survey the sector before it runs out. */
export const MISSION_TIME = 300;

/** How many sites must be surveyed and how much Aetherium banked to complete the mission. */
export const SURVEY_TARGET = 10;
export const AETHER_TARGET = 60;

export const SHIP = {
  /** radians per second the nose turns. */
  turnRate: 3.6,
  /** thrust acceleration, world units per second squared. */
  thrust: 300,
  /** top speed, world units per second. */
  maxSpeed: 430,
  /** gentle drag so the ship settles instead of drifting forever. */
  drag: 0.10,
  /** brake deceleration. */
  brake: 420,
  /** fuel burned per second of full thrust. */
  fuelPerSecond: 2.6,
  /** fuel a scan pulse costs. */
  scanCost: 2,
  /** radius a scan pulse reveals, in world units. */
  scanRadius: 560,
  /** seconds between scans. */
  scanCooldown: 1.2,
  /** seconds of invulnerability after an asteroid hit. */
  invulnerable: 1.2,
  /** collision radius of the hull. */
  radius: 16,
};

export const WORLD = {
  /** how many survey sites the sector holds. */
  siteCount: 12,
  /** how many fuel depots the sector holds (depots are not survey sites). */
  depotCount: 2,
  /** drifting rocks. */
  asteroidCount: 28,
  /** hull lost to one asteroid hit. */
  asteroidDamage: 12,
  /** speed below which a site can be surveyed (fly in slow, or the survey fails). */
  surveyMaxSpeed: 230,
  /** distance from a site's edge at which its survey triggers. */
  surveyReach: 74,
  /** distance from a depot's edge at which refuelling starts. */
  dockReach: 64,
  /** speed below which docking works. */
  dockMaxSpeed: 130,
  /** fuel per second while docked. */
  refuelRate: 30,
};

export const SCORE = {
  perAetherium: 10,
  perSite: 40,
  /** bonus per second left on the clock when the mission completes. */
  perSecondLeft: 2,
};

/** Fixed seed for the sector every run and every screenshot shares. */
export const DEFAULT_SEED = 20261204;

export const PALETTE = {
  backdrop: '#05070f',
  deepSpace: '#0a0e22',
  nebulaA: '#1c2a5e',
  nebulaB: '#3d1c4e',
  nebulaC: '#0e3a44',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2c3d6b',
  text: '#e8eefc',
  muted: '#93a3c8',
  dim: '#5d6c94',
  gold: '#f2c94c',
  aether: '#7fe7d4',
  fuel: '#ffb454',
  hull: '#ff6b6b',
  scan: '#7fd4ff',
  ship: '#dfe9ff',
  shipAccent: '#ff9d5c',
  beacon: '#b78cff',
  anomaly: '#ff7fd4',
  derelict: '#c8b18a',
  depot: '#7fe08a',
  logNew: '#a8ffce',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidlight-survey.best';
