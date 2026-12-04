// STARWAKE — the world: ship physics, survey, hazards and the log.
// The ship drifts (thrust is acceleration, not velocity), fuel is the
// real budget, and every discovery is a line in the ship's log. The
// simulation is a fixed step so a seed always replays the same flight.
import {
  ASTEROID_COUNT, ASTEROID_DAMAGE, CARGO_LABELS, CHART_POINTS,
  FLARE_DAMAGE_PER_SECOND, FLARE_FIRST_AT, FLARE_PERIOD, FLARE_SECONDS,
  FLARE_WARN_SECONDS, FUEL_BOOST_PER_SECOND, FUEL_MAX, FUEL_THRUST_PER_SECOND,
  HULL_MAX, INTRO_LINES, SCAN_RANGE, SCAN_SECONDS, SHIP_BOOST, SHIP_BRAKE,
  SHIP_DRAG, SHIP_RADIUS, SHIP_THRUST, SHIP_TURN, SITE_DEFS, STAR,
  SURVEY_WINDOW_SECONDS, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { makeRandom, pick, range, rockOutline } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_COMPLETE = 'complete';
export const PHASE_FAILED = 'failed';

const FLARE_COLORS = ['#ffd9a0', '#ffb347', '#ff8c42'];

/** The distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Mission clock as mm:ss. */
export function clockText(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** A fresh world from a seed: sites, starfield, rocks, and the ship. */
export function createWorld(seed) {
  const random = makeRandom(seed);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 90 + layer * 40; i += 1) {
      stars.push({
        x: random() * WORLD_WIDTH,
        y: random() * WORLD_HEIGHT,
        r: 0.6 + random() * (1.1 + layer * 0.5),
        layer,
        twinkle: random() * Math.PI * 2,
      });
    }
  }
  const nebulas = [];
  for (let i = 0; i < 7; i += 1) {
    nebulas.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      r: range(random, 420, 780),
      color: pick(random, ['#1d3a5f', '#3d2358', '#123f3a', '#4a2c3d']),
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    const inBelt = i < 16;
    const cx = inBelt ? 1650 + range(random, -330, 330) : range(random, 300, WORLD_WIDTH - 300);
    const cy = inBelt ? 2750 + range(random, -330, 330) : range(random, 300, WORLD_HEIGHT - 300);
    const radius = range(random, 14, 46);
    asteroids.push({
      x: cx, y: cy,
      vx: range(random, -8, 8), vy: range(random, -8, 8),
      radius, angle: random() * Math.PI * 2,
      spin: range(random, -0.25, 0.25),
      outline: rockOutline(random, radius),
      color: pick(random, ['#8d8578', '#7a7268', '#9a8f80']),
    });
  }
  const sites = SITE_DEFS.map((def) => ({
    ...def,
    charted: false,
    detail: makeSurface(random, def),
  }));
  return {
    seed,
    time: 0,
    phase: PHASE_TITLE,
    ship: {
      x: 620, y: 900, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: FUEL_MAX, hull: HULL_MAX, thrusting: false, boosting: false,
    },
    sites,
    stars,
    nebulas,
    asteroids,
    cargo: { helium: 0, ice: 0, ore: 0, relics: 0 },
    survey: 0,
    score: 0,
    log: INTRO_LINES.map((text) => ({ time: 0, text })),
    scan: null,
    waypoint: null,
    flare: { state: 'calm', until: FLARE_FIRST_AT, warned: false },
    message: '',
    messageUntil: 0,
    particles: [],
    best: 0,
  };
}

/** Seeded surface detail for a planet: craters, bands or speckles. */
function makeSurface(random, def) {
  const spots = [];
  const count = def.kind === 'giant' ? 0 : 14;
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = random() * 0.72;
    spots.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      r: 0.04 + random() * 0.09,
      shade: random() < 0.5 ? 'dark' : 'light',
    });
  }
  const bands = [];
  if (def.kind === 'giant') {
    for (let i = 0; i < 7; i += 1) bands.push({ y: -0.8 + i * 0.27, color: pick(random, FLARE_COLORS) });
  }
  return { spots, bands };
}

/** Append a line to the discovery log (newest last, capped at 40). */
export function addLog(world, text) {
  world.log.push({ time: world.time, text });
  if (world.log.length > 40) world.log.splice(0, world.log.length - 40);
}

/** A short-lived banner message above the HUD. */
export function announce(world, text, seconds = 4) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

/** The nearest site to a point, when it is inside `range` of it. */
export function siteNear(world, x, y, rangePx) {
  let best = null;
  let bestDist = rangePx;
  for (const site of world.sites) {
    const d = distance(x, y, site.x, site.y) - site.radius;
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}

/** Begin a scan of a site, if the ship is close enough and free. */
export function startScan(world, site, sound) {
  if (!site || site.charted || world.scan) return false;
  if (distance(world.ship.x, world.ship.y, site.x, site.y) > site.radius + SCAN_RANGE) return false;
  world.scan = { site, progress: 0 };
  if (sound) sound.scanPing();
  return true;
}

/** Finish a scan: chart the site, pay out cargo, log the discovery. */
function finishScan(world, sound) {
  const site = world.scan.site;
  world.scan = null;
  site.charted = true;
  world.survey += 1;
  world.score += CHART_POINTS;
  for (const [kind, amount] of Object.entries(site.cargo)) {
    if (kind === 'fuel') {
      world.ship.fuel = FUEL_MAX;
    } else {
      world.cargo[kind] = (world.cargo[kind] || 0) + amount;
      world.score += amount * 5;
    }
  }
  addLog(world, `Charted ${site.name}: ${site.survey}`);
  announce(world, `${site.name} charted — ${world.survey}/8 sites`);
  if (sound) sound.scanDone();
  if (world.survey === world.sites.length) {
    const timeLeft = Math.max(0, SURVEY_WINDOW_SECONDS - world.time);
    world.score += Math.round(timeLeft) * 2 + Math.round(world.ship.hull);
    world.phase = PHASE_COMPLETE;
    if (world.score > world.best) world.best = world.score;
    if (sound) sound.fanfare();
  }
}

/** Damage the hull (clamped), with a thud and a log line when it hurts. */
function damageHull(world, amount, cause, sound) {
  const ship = world.ship;
  ship.hull = Math.max(0, ship.hull - amount);
  if (sound) sound.thud();
  if (cause) addLog(world, `${cause} — hull ${Math.round(ship.hull)}%`);
  if (ship.hull <= 0 && world.phase === PHASE_PLAY) {
    world.phase = PHASE_FAILED;
    if (world.score > world.best) world.best = world.score;
  }
}

/** One fixed step of the simulation. `input` may be null (autopilot). */
export function stepWorld(world, input, dt, sound) {
  if (world.phase !== PHASE_PLAY) return;
  world.time += dt;
  const ship = world.ship;

  // --- Solar flare cycle: warn, burn, calm. ---
  const flare = world.flare;
  if (flare.state === 'calm' && world.time >= flare.until - FLARE_WARN_SECONDS && !flare.warned) {
    flare.warned = true;
    flare.state = 'warn';
    addLog(world, 'Solar flare incoming — keep clear of Veyl!');
    announce(world, 'SOLAR FLARE INCOMING', 5);
    if (sound) sound.alarm();
  } else if (flare.state === 'warn' && world.time >= flare.until) {
    flare.state = 'burn';
  } else if (flare.state === 'burn' && world.time >= flare.until + FLARE_SECONDS) {
    flare.state = 'calm';
    flare.until = world.time + FLARE_PERIOD;
    flare.warned = false;
    addLog(world, 'Flare passed. The Reach is quiet again.');
  }
  if (flare.state === 'burn' && distance(ship.x, ship.y, STAR.x, STAR.y) < STAR.flareRadius) {
    damageHull(world, FLARE_DAMAGE_PER_SECOND * dt, 'Flare radiation scorches the hull', null);
  }

  // --- Steering and thrust. ---
  const left = input ? input.left : false;
  const right = input ? input.right : false;
  if (left) ship.angle -= SHIP_TURN * dt;
  if (right) ship.angle += SHIP_TURN * dt;

  let thrust = input ? input.thrust : false;
  let boost = input ? input.boost : false;
  if (world.waypoint && input && !input.thrust && !input.left && !input.right) {
    const dx = world.waypoint.x - ship.x;
    const dy = world.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const wanted = Math.atan2(dy, dx);
    let diff = wanted - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 0.12) {
      ship.angle += Math.sign(diff) * SHIP_TURN * dt;
    } else if (dist > 60) {
      thrust = true;
    }
    if (dist < 70) world.waypoint = null;
  }
  if (input && input.brake) {
    ship.vx *= Math.max(0, 1 - SHIP_BRAKE * dt);
    ship.vy *= Math.max(0, 1 - SHIP_BRAKE * dt);
  }

  ship.thrusting = false;
  ship.boosting = false;
  if (thrust && ship.fuel > 0) {
    const power = boost ? SHIP_BOOST : SHIP_THRUST;
    const burn = boost ? FUEL_BOOST_PER_SECOND : FUEL_THRUST_PER_SECOND;
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - burn * dt);
    ship.thrusting = true;
    ship.boosting = boost;
    spawnExhaust(world, boost);
  }
  if (sound) sound.setThrust(ship.thrusting ? (ship.boosting ? 1 : 0.6) : 0);

  // Drag, then move, then keep the ship inside the Reach.
  ship.vx *= Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vy *= Math.max(0, 1 - SHIP_DRAG * dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // --- Refuel and repair. ---
  const haven = world.sites[0];
  const nearHaven = distance(ship.x, ship.y, haven.x, haven.y) < haven.radius + 160;
  const gorm = world.sites[3];
  const nearGorm = distance(ship.x, ship.y, gorm.x, gorm.y) < gorm.radius + 220;
  if (nearHaven) {
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + 25 * dt);
    ship.hull = Math.min(HULL_MAX, ship.hull + 10 * dt);
  } else if (nearGorm) {
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + 12 * dt);
    world.cargo.helium = Math.min(99, world.cargo.helium + 0.4 * dt);
  }

  // --- Asteroids drift, spin, and hurt when they hit. ---
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < 0) rock.x += WORLD_WIDTH;
    if (rock.x > WORLD_WIDTH) rock.x -= WORLD_WIDTH;
    if (rock.y < 0) rock.y += WORLD_HEIGHT;
    if (rock.y > WORLD_HEIGHT) rock.y -= WORLD_HEIGHT;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP_RADIUS) {
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.radius + SHIP_RADIUS + 1);
      ship.y = rock.y + ny * (rock.radius + SHIP_RADIUS + 1);
      const push = 140;
      ship.vx += nx * push;
      ship.vy += ny * push;
      damageHull(world, ASTEROID_DAMAGE, 'Asteroid strike', sound);
    }
  }

  // --- The star itself burns. ---
  if (distance(ship.x, ship.y, STAR.x, STAR.y) < STAR.radius + SHIP_RADIUS) {
    damageHull(world, 20 * dt, 'Too close to Veyl — heat damage', null);
  }

  // --- Scanning. ---
  if (world.scan) {
    const site = world.scan.site;
    if (distance(ship.x, ship.y, site.x, site.y) > site.radius + SCAN_RANGE + 40) {
      world.scan = null;
      announce(world, 'Scan lost — moved out of range', 3);
    } else {
      world.scan.progress += dt / SCAN_SECONDS;
      if (world.scan.progress >= 1) finishScan(world, sound);
    }
  }

  // --- Particles age out. ---
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  // --- The window closes. ---
  if (world.time >= SURVEY_WINDOW_SECONDS && world.phase === PHASE_PLAY) {
    world.phase = PHASE_FAILED;
    addLog(world, 'Survey window closed — the Reach keeps its secrets.');
    if (world.score > world.best) world.best = world.score;
  }
}

/** Engine exhaust particles behind the ship. */
function spawnExhaust(world, boost) {
  const ship = world.ship;
  const back = ship.angle + Math.PI;
  const speed = boost ? 260 : 160;
  world.particles.push({
    x: ship.x + Math.cos(back) * 18,
    y: ship.y + Math.sin(back) * 18,
    vx: Math.cos(back) * speed + (Math.random() - 0.5) * 40,
    vy: Math.sin(back) * speed + (Math.random() - 0.5) * 40,
    life: 0.5,
    maxLife: 0.5,
    color: boost ? '#9fd8ff' : '#ffb347',
    r: boost ? 4 : 3,
  });
  if (world.particles.length > 240) world.particles.splice(0, world.particles.length - 240);
}

/** The cargo manifest as a short line for the HUD. */
export function cargoSummary(world) {
  return Object.entries(world.cargo)
    .map(([kind, amount]) => `${CARGO_LABELS[kind]} ${Math.floor(amount)}`)
    .join('   ');
}
