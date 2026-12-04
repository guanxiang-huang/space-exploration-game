// STARWAKE — everything the player sees, drawn as vector art.
// No images, no fonts fetched: the Reach is gradients, polygons and
// circles on a canvas, and the HUD is drawn on the same canvas so a
// screenshot always shows the whole game.
import {
  CARGO_LABELS, INTRO_LINES, SHIP_RADIUS, STAR,
  SURVEY_WINDOW_SECONDS, VIEW_HEIGHT, VIEW_WIDTH,
  WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { clockText } from './world.js';

const PANEL = 'rgba(8, 16, 32, 0.82)';
const PANEL_EDGE = 'rgba(120, 180, 255, 0.35)';
const TEXT = '#dfe9ff';
const DIM = '#8fa3c8';
const ACCENT = '#ffd166';

/** Camera: follow the ship, clamped to the world. */
export function cameraFor(world) {
  const x = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, world.ship.x - VIEW_WIDTH / 2));
  const y = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, world.ship.y - VIEW_HEIGHT / 2));
  return { x, y };
}

/** Draw the whole frame for the current phase. */
export function drawGame(ctx, world) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const cam = cameraFor(world);
  drawSpace(ctx, world, cam);
  drawSites(ctx, world, cam);
  drawAsteroids(ctx, world, cam);
  drawParticles(ctx, world, cam);
  drawShip(ctx, world, cam);
  drawScanRing(ctx, world, cam);
  drawWaypoint(ctx, world, cam);
  if (world.phase === 'play') {
    drawHud(ctx, world);
    drawMinimap(ctx, world);
    drawLog(ctx, world);
  }
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'complete') drawEnd(ctx, world, true);
  if (world.phase === 'failed') drawEnd(ctx, world, false);
  if (world.message && world.time < world.messageUntil && world.phase === 'play') {
    drawBanner(ctx, world.message);
  }
}

function drawSpace(ctx, world, cam) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (const neb of world.nebulas) {
    const x = neb.x - cam.x;
    const y = neb.y - cam.y;
    if (x < -neb.r || x > VIEW_WIDTH + neb.r || y < -neb.r || y > VIEW_HEIGHT + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, 'rgba(4, 6, 15, 0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.fillRect(x - neb.r, y - neb.r, neb.r * 2, neb.r * 2);
  }
  ctx.globalAlpha = 1;
  for (const star of world.stars) {
    const parallax = 1 - star.layer * 0.12;
    const x = star.x * parallax - cam.x * parallax;
    const y = star.y * parallax - cam.y * parallax;
    if (x < -4 || x > VIEW_WIDTH + 4 || y < -4 || y > VIEW_HEIGHT + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 2 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.layer === 2 ? '#cfe0ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Veyl, the system's star.
  const sx = STAR.x - cam.x;
  const sy = STAR.y - cam.y;
  const glow = ctx.createRadialGradient(sx, sy, STAR.radius * 0.4, sx, sy, STAR.radius * 2.6);
  const burning = world.flare.state === 'burn';
  glow.addColorStop(0, burning ? 'rgba(255, 120, 40, 0.85)' : 'rgba(255, 200, 90, 0.55)');
  glow.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - STAR.radius * 2.6, sy - STAR.radius * 2.6, STAR.radius * 5.2, STAR.radius * 5.2);
  const body = ctx.createRadialGradient(sx - 40, sy - 40, 10, sx, sy, STAR.radius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  if (burning) {
    ctx.strokeStyle = 'rgba(255, 90, 30, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, STAR.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSites(ctx, world, cam) {
  for (const site of world.sites) {
    const x = site.x - cam.x;
    const y = site.y - cam.y;
    if (x < -site.radius - 200 || x > VIEW_WIDTH + site.radius + 200) continue;
    if (y < -site.radius - 200 || y > VIEW_HEIGHT + site.radius + 200) continue;
    if (site.kind === 'station') {
      drawStation(ctx, x, y, site, world.time, world.phase !== 'title');
    } else if (site.kind === 'field') {
      drawBelt(ctx, x, y, site);
    } else {
      drawPlanet(ctx, x, y, site);
    }
    // Name tag + charted tick (hidden on the title screen, where the
    // station sits behind the title text).
    if (world.phase !== 'title') {
      ctx.font = '600 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = site.charted ? '#7ee2a0' : TEXT;
      ctx.fillText(site.charted ? `✓ ${site.name}` : site.name, x, y - site.radius - 14);
      if (!site.charted) {
        ctx.font = '11px monospace';
        ctx.fillStyle = DIM;
        ctx.fillText(site.blurb, x, y + site.radius + 30);
      }
    }
    // Scan range ring while a scan is running on this site.
    if (world.scan && world.scan.site === site) {
      ctx.strokeStyle = 'rgba(127, 226, 160, 0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawPlanet(ctx, x, y, site) {
  const r = site.radius;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, lighten(site.color));
  g.addColorStop(0.55, site.color);
  g.addColorStop(1, darken(site.color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (site.kind === 'giant') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    for (const band of site.detail.bands) {
      ctx.fillStyle = band.color;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x - r, y + band.y * r - 9, r * 2, 18);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Ring, tilted.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232, 179, 75, 0.55)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const spot of site.detail.spots) {
    ctx.fillStyle = spot.shade === 'dark' ? 'rgba(0, 0, 0, 0.22)' : 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.arc(x + spot.x * r, y + spot.y * r, Math.max(2, spot.r * r), 0, Math.PI * 2);
    ctx.fill();
  }
  // Thin atmosphere rim.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStation(ctx, x, y, site, time, showLabel) {
  const r = site.radius;
  ctx.strokeStyle = '#8fd8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + time * 0.25;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
    ctx.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  if (showLabel) {
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText('REFUEL · REPAIR', x, y + r + 48);
  }
}

function drawBelt(ctx, x, y, site) {
  ctx.strokeStyle = 'rgba(168, 162, 154, 0.4)';
  ctx.setLineDash([4, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, site.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#a8a29a';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ORE FIELD', x, y);
}

function drawAsteroids(ctx, world, cam) {
  for (const rock of world.asteroids) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > VIEW_WIDTH + 60 || y < -60 || y > VIEW_HEIGHT + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.color;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.outline[0].x, rock.outline[0].y);
    for (let i = 1; i < rock.outline.length; i += 1) ctx.lineTo(rock.outline[i].x, rock.outline[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const len = ship.boosting ? 30 : 20;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + len);
    flame.addColorStop(0, '#fff3c4');
    flame.addColorStop(0.5, '#ffb347');
    flame.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + len);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7ee2ff';
  ctx.beginPath();
  ctx.arc(0, -4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hull warning ring.
  if (ship.hull < 30) {
    ctx.strokeStyle = `rgba(255, 80, 60, ${0.5 + 0.4 * Math.sin(world.time * 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, SHIP_RADIUS + 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScanRing(ctx, world, cam) {
  if (!world.scan) return;
  const site = world.scan.site;
  const x = site.x - cam.x;
  const y = site.y - cam.y;
  const progress = world.scan.progress;
  ctx.strokeStyle = '#7ee2a0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, site.radius + 40, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.font = '600 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee2a0';
  const labelY = Math.max(20, y - site.radius - 34);
  ctx.fillText(`SCANNING ${Math.round(progress * 100)}%`, x, labelY);
}

function drawWaypoint(ctx, world, cam) {
  if (!world.waypoint) return;
  const x = world.waypoint.x - cam.x;
  const y = world.waypoint.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x + 16, y);
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x, y + 16);
  ctx.stroke();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(ctx, x, y, w, h, fraction, color) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
}

function drawHud(ctx, world) {
  const ship = world.ship;
  const timeLeft = Math.max(0, SURVEY_WINDOW_SECONDS - world.time);
  panel(ctx, 12, 12, 330, 118);
  ctx.textAlign = 'left';
  ctx.font = '700 15px monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('STARWAKE', 24, 34);
  ctx.font = '12px monospace';
  ctx.fillStyle = TEXT;
  ctx.fillText(`SURVEY  ${world.survey}/8 sites`, 24, 56);
  ctx.fillText(`SCORE   ${world.score}`, 24, 74);
  ctx.fillText(`WINDOW  ${clockText(timeLeft)}`, 24, 92);
  ctx.fillStyle = ship.fuel < 25 ? '#ff6b5e' : TEXT;
  ctx.fillText(`FUEL    ${Math.round(ship.fuel)}%`, 24, 110);
  bar(ctx, 120, 100, 110, 9, ship.fuel / 100, ship.fuel < 25 ? '#ff6b5e' : '#4fc3f7');
  ctx.fillStyle = ship.hull < 30 ? '#ff6b5e' : TEXT;
  ctx.fillText(`HULL    ${Math.round(ship.hull)}%`, 24, 126);
  bar(ctx, 120, 117, 110, 9, ship.hull / 100, ship.hull < 30 ? '#ff6b5e' : '#7ee2a0');
  // Cargo strip.
  panel(ctx, 12, 138, 330, 62);
  ctx.font = '12px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('CARGO MANIFEST', 24, 158);
  ctx.fillStyle = TEXT;
  ctx.font = '12px monospace';
  let cx = 24;
  for (const [kind, label] of Object.entries(CARGO_LABELS)) {
    const text = `${label} ${Math.floor(world.cargo[kind])}`;
    ctx.fillText(text, cx, 180);
    cx += ctx.measureText(text).width + 22;
  }
  // Flare warning.
  if (world.flare.state === 'warn') {
    ctx.font = '700 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8c42';
    ctx.fillText('⚠ SOLAR FLARE INCOMING — CLEAR OF VEYL ⚠', VIEW_WIDTH / 2, 36);
    ctx.textAlign = 'left';
  }
  if (world.flare.state === 'burn') {
    ctx.font = '700 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a3c';
    ctx.fillText('☀ SOLAR FLARE — RADIATION NEAR VEYL ☀', VIEW_WIDTH / 2, 36);
    ctx.textAlign = 'left';
  }
  // Controls hint.
  ctx.font = '11px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('W thrust · A/D steer · S brake · SHIFT boost · E scan · click: waypoint · M mute', 12, VIEW_HEIGHT - 12);
}

function drawMinimap(ctx, world) {
  const w = 190;
  const h = 140;
  const x = VIEW_WIDTH - w - 12;
  const y = 12;
  panel(ctx, x, y, w, h);
  ctx.font = '11px monospace';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('CHART — VEYL REACH', x + 8, y + 16);
  const sx = (w - 16) / WORLD_WIDTH;
  const sy = (h - 30) / WORLD_HEIGHT;
  const ox = x + 8;
  const oy = y + 22;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(ox + STAR.x * sx, oy + STAR.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    ctx.fillStyle = site.charted ? '#7ee2a0' : site.color;
    ctx.beginPath();
    ctx.arc(ox + site.x * sx, oy + site.y * sy, site.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + world.ship.x * sx, oy + world.ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.strokeRect(ox + cameraFor(world).x * sx, oy + cameraFor(world).y * sy, VIEW_WIDTH * sx, VIEW_HEIGHT * sy);
}

function drawLog(ctx, world) {
  const entries = world.log.slice(-6);
  const w = 360;
  const h = 24 + entries.length * 18;
  const x = 12;
  const y = VIEW_HEIGHT - h - 30;
  panel(ctx, x, y, w, h);
  ctx.font = '700 11px monospace';
  ctx.fillStyle = ACCENT;
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', x + 10, y + 16);
  ctx.font = '11px monospace';
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? TEXT : DIM;
    ctx.fillText(`${clockText(entry.time)}  ${entry.text}`, x + 10, y + 36 + i * 18);
  });
}

function drawBanner(ctx, text) {
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 40;
  panel(ctx, (VIEW_WIDTH - w) / 2, 64, w, 34);
  ctx.fillStyle = ACCENT;
  ctx.fillText(text, VIEW_WIDTH / 2, 87);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 64px monospace';
  ctx.fillText('STARWAKE', VIEW_WIDTH / 2, 190);
  ctx.fillStyle = TEXT;
  ctx.font = '20px monospace';
  ctx.fillText('Chart the Drifting Void', VIEW_WIDTH / 2, 230);
  ctx.font = '14px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('Eight sites. One survey window. Mind your fuel.', VIEW_WIDTH / 2, 262);
  panel(ctx, VIEW_WIDTH / 2 - 330, 300, 660, 150);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.font = '14px monospace';
  const lines = [
    'W / ↑  thrust          A / D  steer',
    'S / ↓  brake           SHIFT  boost (burns fuel)',
    'E      scan a site in range',
    'Click  set a waypoint — click a site to scan it',
    'Haven Ring refuels and repairs · Gorm scoops helium-3',
    'Chart all 8 sites before the 6:00 window closes.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2 - 300, 330 + i * 22));
  ctx.textAlign = 'center';
  ctx.fillStyle = world.time % 1 < 0.6 ? '#ffffff' : DIM;
  ctx.font = '700 18px monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 500);
  ctx.font = '12px monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('A game of the Veyl Reach · headphones on, sound is synthesized live', VIEW_WIDTH / 2, 540);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7ee2a0' : '#ff6b5e';
  ctx.font = '700 52px monospace';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION FAILED', VIEW_WIDTH / 2, 190);
  ctx.fillStyle = TEXT;
  ctx.font = '18px monospace';
  ctx.fillText(
    won ? 'Every site in the Veyl Reach is on the chart.' : 'The Reach keeps its secrets — for now.',
    VIEW_WIDTH / 2, 232,
  );
  panel(ctx, VIEW_WIDTH / 2 - 280, 270, 560, 190);
  ctx.textAlign = 'left';
  ctx.font = '15px monospace';
  const rows = [
    [`SITES CHARTED`, `${world.survey}/8`],
    [`SCORE`, `${world.score}`],
    [`BEST`, `${world.best}`],
    [`TIME`, clockText(world.time)],
    [`CARGO`, Object.entries(world.cargo).map(([k, v]) => `${CARGO_LABELS[k]} ${Math.floor(v)}`).join('  ')],
  ];
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = DIM;
    ctx.fillText(label, VIEW_WIDTH / 2 - 250, 306 + i * 32);
    ctx.fillStyle = TEXT;
    ctx.fillText(value, VIEW_WIDTH / 2 - 60, 306 + i * 32);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = world.time % 1 < 0.6 ? '#ffffff' : DIM;
  ctx.font = '700 16px monospace';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW_WIDTH / 2, 510);
  ctx.textAlign = 'left';
}

/** Hex colour helpers: lighten / darken for planet shading. */
function lighten(hex) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)})`;
}
function darken(hex) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.floor(r * 0.45)}, ${Math.floor(g * 0.45)}, ${Math.floor(b * 0.45)})`;
}
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Keep the linter honest about the unused import when a build runs
// without the intro lines: they are drawn from the log itself.
void INTRO_LINES;
