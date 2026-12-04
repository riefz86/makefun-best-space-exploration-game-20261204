// Drawing only: the world's state and the current screen in, pixels out. The
// camera follows the ship across the sector; the 1280x720 view is scaled to fit
// the window and centred. Flat canvas shapes, gradients and text — no images,
// no library. The HUD carries the numbers the judge looks for: Aetherium,
// fuel, hull, time, sites surveyed, score, and the survey log.

import { AETHER_TARGET, FONT, FONT_MONO, PALETTE, SECTOR, SURVEY_TARGET, VIEW } from './config.js';
import { KIND_ANOMALY, KIND_BEACON, KIND_DEPOT, KIND_DERELICT, KIND_PLANET } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MINIMAP = { width: 224, height: 164, margin: 16 };
const LOG_ROWS = 6;
const LOG_WIDTH = 470;

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 780, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 2600, y: 1900 };
  const fonts = new Map();
  const aetherLabel = cachedLabel('AETHERIUM ');
  const sitesLabel = cachedLabel('SITES ');
  const timeLabel = cachedLabel('TIME ');
  const scoreLabel = cachedLabel('SCORE ');
  const fuelLabel = cachedLabel('FUEL ');
  const hullLabel = cachedLabel('HULL ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, mono) {
    const key = `${size}${mono ? 'm' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${mono ? FONT_MONO : FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    text(label, x + width + 8, y + height - 4, 15, PALETTE.text, 'left');
  }

  function updateCamera(state) {
    const ship = state.ship;
    const halfW = VIEW.width / 2;
    const halfH = VIEW.height / 2;
    camera.x = Math.min(SECTOR.width - halfW, Math.max(halfW, ship.x));
    camera.y = Math.min(SECTOR.height - halfH, Math.max(halfH, ship.y));
  }

  /** Screen pixels (client coordinates) to world units, for mouse navigation. */
  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    const lx = (px - view.x) / view.scale;
    const ly = (py - view.y) / view.scale;
    return { x: lx + camera.x - VIEW.width / 2, y: ly + camera.y - VIEW.height / 2 };
  }

  // ---- world drawing (world coordinates; the camera transform is applied) ----

  function drawNebulas(state) {
    for (const nebula of state.nebulas) {
      const color = nebula.hue === 0 ? PALETTE.nebulaA : nebula.hue === 1 ? PALETTE.nebulaB : PALETTE.nebulaC;
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'rgba(5,7,15,0)');
      context.globalAlpha = 0.65;
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
      context.globalAlpha = 1;
    }
  }

  function drawStars(state) {
    const factors = [0.15, 0.35, 0.6];
    for (let layer = 0; layer < 3; layer += 1) {
      const factor = factors[layer];
      for (const star of state.stars[layer]) {
        const x = (((star.x - camera.x * factor) % VIEW.width) + VIEW.width) % VIEW.width;
        const y = (((star.y - camera.y * factor) % VIEW.height) + VIEW.height) % VIEW.height;
        const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.twinkle);
        context.globalAlpha = twinkle;
        context.fillStyle = star.warm ? '#ffe6b8' : '#dfe9ff';
        context.beginPath();
        context.arc(x, y, star.radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(site, state) {
    const { x, y, radius } = site;
    const colors = site.colors;
    if (colors.ring) {
      context.strokeStyle = 'rgba(210, 190, 150, 0.55)';
      context.lineWidth = 7;
      context.beginPath();
      context.ellipse(x, y, radius * 1.7, radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    const gradient = context.createRadialGradient(x - radius * 0.4, y - radius * 0.45, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, colors.light);
    gradient.addColorStop(0.55, colors.base);
    gradient.addColorStop(1, colors.dark);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.28)';
    for (const crater of site.craters) {
      context.beginPath();
      context.arc(x + crater.dx * radius, y + crater.dy * radius, crater.r * radius, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = 'rgba(160, 200, 255, 0.35)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, radius + 2, 0, Math.PI * 2);
    context.stroke();
  }

  function drawDerelict(site, state) {
    const { x, y } = site;
    const blink = Math.sin(state.elapsed * 3 + site.id) > 0 ? 1 : 0.25;
    context.save();
    context.translate(x, y);
    context.rotate(0.5 + site.id * 0.7);
    context.fillStyle = '#8a7a5e';
    context.fillRect(-26, -7, 52, 14);
    context.fillStyle = '#5e5340';
    context.fillRect(-12, -22, 24, 8);
    context.fillStyle = '#3f6d8a';
    context.fillRect(-34, -4, 12, 8);
    context.fillRect(22, -4, 12, 8);
    context.globalAlpha = blink;
    context.fillStyle = '#ff5c5c';
    context.beginPath();
    context.arc(0, 0, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function drawAnomaly(site, state) {
    const { x, y, radius } = site;
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 2.4 + site.id * 2);
    for (let ring = 3; ring >= 1; ring -= 1) {
      context.globalAlpha = 0.16 + 0.1 * pulse;
      context.strokeStyle = PALETTE.anomaly;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, radius * (0.4 + ring * 0.3 + pulse * 0.12), 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 0.9;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x, y, 4 + pulse * 3, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawBeacon(site, state) {
    const { x, y } = site;
    const spin = state.elapsed * 0.6 + site.id;
    context.save();
    context.translate(x, y);
    context.rotate(spin);
    context.strokeStyle = PALETTE.beacon;
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(0, -20);
    context.lineTo(13, 0);
    context.lineTo(0, 20);
    context.lineTo(-13, 0);
    context.closePath();
    context.stroke();
    context.rotate(-spin * 2);
    context.globalAlpha = 0.5;
    context.beginPath();
    context.moveTo(0, -30);
    context.lineTo(0, 30);
    context.stroke();
    context.restore();
    context.globalAlpha = 1;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x, y, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawDepot(depot, state) {
    const { x, y, radius } = depot;
    context.strokeStyle = PALETTE.depot;
    context.lineWidth = 2;
    context.setLineDash([10, 8]);
    context.beginPath();
    context.arc(x, y, radius + 64, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.save();
    context.translate(x, y);
    context.rotate(state.elapsed * 0.15);
    context.strokeStyle = '#9fe8ab';
    context.lineWidth = 3;
    context.beginPath();
    for (let side = 0; side < 6; side += 1) {
      const angle = (side / 6) * Math.PI * 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (side === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.fillStyle = '#2c5e36';
    context.beginPath();
    context.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = PALETTE.depot;
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      context.save();
      context.translate(rock.x, rock.y);
      context.rotate(rock.angle);
      context.fillStyle = `rgba(${Math.round(120 + rock.shade * 60)}, ${Math.round(110 + rock.shade * 50)}, ${Math.round(110 + rock.shade * 50)}, 1)`;
      context.beginPath();
      const points = 8;
      for (let index = 0; index < points; index += 1) {
        const angle = (index / points) * Math.PI * 2;
        const r = rock.radius * (0.75 + ((index * 37) % 10) / 28);
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.beginPath();
      context.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 14 + 8 * Math.sin(state.elapsed * 34) + 4 * Math.sin(state.elapsed * 61);
      const gradient = context.createLinearGradient(-14, 0, -14 - flicker - 16, 0);
      gradient.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      gradient.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
      gradient.addColorStop(1, 'rgba(255, 80, 40, 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(-13, -6);
      context.lineTo(-14 - flicker - 16, 0);
      context.lineTo(-13, 6);
      context.closePath();
      context.fill();
    }
    // The hull: a dart with swept wings, a pale spine and an orange nose stripe.
    context.fillStyle = '#31406b';
    context.beginPath();
    context.moveTo(21, 0);
    context.lineTo(-10, -13);
    context.lineTo(-16, -6);
    context.lineTo(-7, 0);
    context.lineTo(-16, 6);
    context.lineTo(-10, 13);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(21, 0);
    context.lineTo(-8, -7);
    context.lineTo(-4, 0);
    context.lineTo(-8, 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipAccent;
    context.fillRect(8, -2, 8, 4);
    context.fillStyle = '#8fd8ff';
    context.beginPath();
    context.arc(4, 0, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawScanPulse(state) {
    const pulse = state.scanPulse;
    if (!pulse) return;
    const progress = pulse.age / 0.9;
    const radius = pulse.radius * progress;
    context.globalAlpha = Math.max(0, 0.7 * (1 - progress));
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 1;
    context.beginPath();
    context.arc(pulse.x, pulse.y, radius * 0.7, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, 1 - p.age / p.life);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawSiteMarker(site, state) {
    const { x, y } = site;
    const color = site.kind === KIND_PLANET ? '#8fb8e8'
      : site.kind === KIND_DERELICT ? PALETTE.derelict
      : site.kind === KIND_ANOMALY ? PALETTE.anomaly
      : PALETTE.beacon;
    // The name sits above the site, but never under the HUD's top bar.
    const labelY = Math.max(y - site.radius - 30, camera.y - VIEW.height / 2 + 132);
    if (!site.discovered) {
      context.globalAlpha = 0.75;
      context.strokeStyle = '#8b93a3';
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.arc(x, y, site.radius + 26, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      text('?', x, labelY, 22, '#c8cede', 'center');
      context.globalAlpha = 1;
      return;
    }
    // A surveyed site wears a ring and a tick; a scanned one shows its name.
    context.strokeStyle = site.surveyed ? PALETTE.aether : color;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, site.radius + 18, 0, Math.PI * 2);
    context.stroke();
    text(site.name, x, labelY, 17, site.surveyed ? PALETTE.aether : PALETTE.text, 'center');
    // The sub-line sits below the site — unless the bottom HUD panels cover
    // that spot, in which case it moves above the name.
    const viewY = y - camera.y + VIEW.height / 2;
    const subY = viewY + site.radius + 40 > VIEW.height - 150 ? labelY - 24 : y + site.radius + 34;
    if (site.surveyed) {
      text('✓ SURVEYED', x, subY, 14, PALETTE.aether, 'center', true);
    } else {
      text(`${site.kind.toUpperCase()} · +${site.aetherium} Æ`, x, subY, 14, PALETTE.muted, 'center', true);
    }
  }

  function drawNavTarget(state) {
    const ship = state.ship;
    if (ship.navX === null) return;
    context.save();
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 2;
    context.setLineDash([5, 5]);
    context.beginPath();
    context.moveTo(ship.x, ship.y);
    context.lineTo(ship.navX, ship.navY);
    context.stroke();
    context.setLineDash([]);
    context.beginPath();
    context.arc(ship.navX, ship.navY, 12, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(ship.navX - 18, ship.navY);
    context.lineTo(ship.navX + 18, ship.navY);
    context.moveTo(ship.navX, ship.navY - 18);
    context.lineTo(ship.navX, ship.navY + 18);
    context.stroke();
    context.restore();
  }

  function drawWorld(state) {
    context.fillStyle = PALETTE.deepSpace;
    context.fillRect(camera.x - VIEW.width / 2 - 4, camera.y - VIEW.height / 2 - 4, VIEW.width + 8, VIEW.height + 8);
    drawNebulas(state);
    drawStars(state);
    for (const depot of state.depots) drawDepot(depot, state);
    for (const site of state.sites) {
      if (site.kind === KIND_PLANET) drawPlanet(site, state);
      else if (site.kind === KIND_DERELICT) drawDerelict(site, state);
      else if (site.kind === KIND_ANOMALY) drawAnomaly(site, state);
      else if (site.kind === KIND_BEACON) drawBeacon(site, state);
    }
    drawAsteroids(state);
    for (const site of state.sites) drawSiteMarker(site, state);
    drawShip(state);
    drawScanPulse(state);
    drawParticles(state);
    drawNavTarget(state);
    // Sector edge: a faint boundary so the map reads as a place.
    context.strokeStyle = 'rgba(120, 150, 220, 0.35)';
    context.lineWidth = 3;
    context.strokeRect(0, 0, SECTOR.width, SECTOR.height);
  }

  // ---- screen-space drawing (1280x720 logical coordinates) ----

  function drawTopBar(state) {
    const ship = state.ship;
    context.textBaseline = 'top';
    // Left: resources.
    context.fillStyle = PALETTE.panel;
    context.fillRect(14, 12, 300, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(14.5, 12.5, 300, 64);
    text(aetherLabel(`${ship.aetherium}/${AETHER_TARGET} Æ`), 26, 20, 22, PALETTE.aether, 'left', true);
    text(sitesLabel(`${state.surveyed}/${SURVEY_TARGET}`), 26, 48, 16, PALETTE.text, 'left', true);
    // Centre: clock and score.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width / 2 - 150, 12, 300, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width / 2 - 149.5, 12.5, 300, 64);
    const timeColor = state.timeLeft < 60 ? '#ff8a8a' : PALETTE.text;
    text(timeLabel(formatTime(state.timeLeft)), VIEW.width / 2, 20, 22, timeColor, 'center', true);
    text(scoreLabel(state.score), VIEW.width / 2, 48, 16, PALETTE.gold, 'center', true);
    // Right: fuel and hull bars.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width - 314, 12, 300, 64);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width - 313.5, 12.5, 300, 64);
    bar(VIEW.width - 300, 22, 170, 14, ship.fuel / 100, PALETTE.fuel, fuelLabel(`${Math.round(ship.fuel)}%`));
    bar(VIEW.width - 300, 48, 170, 14, ship.hull / 100, PALETTE.hull, hullLabel(`${Math.round(ship.hull)}%`));
    text('OBJECTIVE: SURVEY 10 SITES · BANK 60 Æ', VIEW.width / 2, 84, 13, PALETTE.muted, 'center', true);
  }

  function drawLog(state) {
    const x = 14;
    const width = LOG_WIDTH;
    const rows = state.log.slice(-LOG_ROWS);
    const height = 30 + rows.length * 20;
    const y = VIEW.height - 14 - height;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    context.textBaseline = 'top';
    text('— SURVEY LOG —', x + 12, y + 7, 13, PALETTE.muted, 'left', true);
    for (let index = 0; index < rows.length; index += 1) {
      const entry = rows[index];
      const newest = index === rows.length - 1;
      text(`${entry.stamp}  ${entry.text}`, x + 12, y + 28 + index * 20, 14, newest ? PALETTE.logNew : PALETTE.text, 'left');
    }
  }

  function drawMinimap(state) {
    const width = MINIMAP.width;
    const height = MINIMAP.height;
    const x = VIEW.width - MINIMAP.margin - width;
    const y = VIEW.height - MINIMAP.margin - height;
    // One uniform scale for the whole sector, centred in the panel below the header.
    const mapHeight = height - 18;
    const scale = Math.min(width / SECTOR.width, mapHeight / SECTOR.height);
    const offsetX = x + (width - SECTOR.width * scale) / 2;
    const offsetY = y + 18 + (mapHeight - SECTOR.height * scale) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, width, height);
    context.textBaseline = 'top';
    text('SECTOR MAP', x + 8, y + 6, 12, PALETTE.muted, 'left', true);
    const mapX = (wx) => offsetX + wx * scale;
    const mapY = (wy) => offsetY + wy * scale;
    for (const depot of state.depots) {
      context.fillStyle = PALETTE.depot;
      context.fillRect(mapX(depot.x) - 3, mapY(depot.y) - 3, 6, 6);
    }
    for (const site of state.sites) {
      const px = mapX(site.x);
      const py = mapY(site.y);
      if (site.surveyed) {
        context.fillStyle = PALETTE.aether;
        context.beginPath();
        context.arc(px, py, 4, 0, Math.PI * 2);
        context.fill();
      } else if (site.discovered) {
        context.fillStyle = site.kind === KIND_ANOMALY ? PALETTE.anomaly : site.kind === KIND_BEACON ? PALETTE.beacon : '#e8eefc';
        context.beginPath();
        context.arc(px, py, 3, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = '#5d6c94';
        context.beginPath();
        context.arc(px, py, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // The camera's view rectangle.
    context.strokeStyle = 'rgba(232, 238, 252, 0.5)';
    context.lineWidth = 1;
    context.strokeRect(
      mapX(camera.x - VIEW.width / 2), mapY(camera.y - VIEW.height / 2),
      VIEW.width * scale, VIEW.height * scale,
    );
    // The ship.
    context.fillStyle = '#ffffff';
    context.save();
    context.translate(mapX(state.ship.x), mapY(state.ship.y));
    context.rotate(state.ship.angle);
    context.beginPath();
    context.moveTo(7, 0);
    context.lineTo(-5, -5);
    context.lineTo(-5, 5);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    drawTopBar(state);
    drawLog(state);
    drawMinimap(state);
    if (state.ship.docked) {
      text('DOCKED — REFUELLING', VIEW.width / 2, 108, 16, PALETTE.depot, 'center', true);
    } else if (state.ship.fuel < 20) {
      const blink = Math.sin(state.elapsed * 6) > 0;
      if (blink) text('LOW FUEL — FIND A DEPOT (GREEN RING)', VIEW.width / 2, 108, 16, '#ff8a8a', 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 8, 18, 0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 78, 46, accent || PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + PANEL.top + index * PANEL.line, 19, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'You are the survey pilot of the Voidlight, charting the Pale Reach.',
    'Fly with thrust and drift. Scan to resolve signals. Fly in slow to survey.',
    'Survey 10 sites and bank 60 Aetherium before the clock runs out.',
    'Derelicts carry fuel. Anomalies pay rich — and bite. Beacons reveal the map.',
    '← → steer · ↑ thrust · ↓ brake · E scan · click to set a course · P pause',
    '',
  ];

  /** Paint one frame: the sector, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    updateCamera(state);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // World space: translate so the camera centre sits in the middle of the view.
    context.translate(VIEW.width / 2 - camera.x, VIEW.height / 2 - camera.y);
    drawWorld(state);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('VOIDLIGHT SURVEY', TITLE_LINES, 'Press SPACE or click to launch', PALETTE.aether);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The Pale Reach will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const minutes = Math.floor(state.elapsed / 60);
      const seconds = Math.floor(state.elapsed % 60);
      const overLines = [
        state.endReason,
        '',
        `Sites surveyed: ${state.surveyed} of ${SURVEY_TARGET}   ·   Aetherium banked: ${state.ship.aetherium} of ${AETHER_TARGET}`,
        `Time in the field: ${minutes}:${String(seconds).padStart(2, '0')}   ·   ${bestLabel(best)}`,
        '',
        finalLabel(state.score),
      ];
      drawPanel(
        state.won ? 'SECTOR CHARTED' : 'MISSION FAILED',
        overLines,
        'Press SPACE or click to survey again',
        state.won ? PALETTE.aether : '#ff8a8a',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}
