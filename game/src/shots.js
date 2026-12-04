// STARWAKE — screenshot scenes behind ?shot=title|explore|scan|complete.
// Each scene plays the real rules forward from a fresh world with a
// deterministic autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { SCAN_RANGE, STEP } from './config.js';
import { createWorld, distance, startScan, stepWorld } from './world.js';
import { PHASE_PLAY, PHASE_TITLE } from './world.js';

const MAX_STEPS = 40000;

/** Steer toward a point: returns an input-like object for one step. */
function steerToward(world, tx, ty) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(ship.vx, ship.vy);
  const input = { thrust: false, brake: false, boost: false, left: false, right: false };
  if (Math.abs(diff) > 0.1) {
    if (diff > 0) input.right = true;
    else input.left = true;
  }
  if (Math.abs(diff) < 0.35 && dist > 140 && speed < 430) input.thrust = true;
  if (dist < 160 && speed > 160) input.brake = true;
  return input;
}

/** The autopilot's target: the nearest uncharted site, or Haven when dry. */
function pickTarget(world) {
  const ship = world.ship;
  if (ship.fuel < 35 && !world.sites[0].charted) return world.sites[0];
  if (ship.fuel < 35) return world.sites[0];
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (site.charted) continue;
    const d = distance(ship.x, ship.y, site.x, site.y);
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}

/**
 * Fly the ship with the autopilot for up to `seconds` of game time.
 * Scans a site whenever it comes in range. Stops early when `stop`
 * says so. Returns the steps run.
 */
function autopilot(world, seconds, sound, stop) {
  const steps = Math.min(MAX_STEPS, Math.floor(seconds / STEP));
  for (let i = 0; i < steps; i += 1) {
    if (world.phase !== PHASE_PLAY) break;
    if (stop && stop(world)) break;
    if (world.scan) {
      stepWorld(world, { thrust: false, brake: true, boost: false, left: false, right: false }, STEP, sound);
      continue;
    }
    const target = pickTarget(world);
    if (!target) break;
    const inRange = distance(world.ship.x, world.ship.y, target.x, target.y) < target.radius + SCAN_RANGE;
    if (inRange && !target.charted) {
      startScan(world, target, sound);
      stepWorld(world, { thrust: false, brake: true, boost: false, left: false, right: false }, STEP, sound);
      continue;
    }
    stepWorld(world, steerToward(world, target.x, target.y), STEP, sound);
  }
  return steps;
}

/**
 * Stage a named scene on a fresh world and return the world.
 * `sound` is null in the browser's shot mode (no audio before a gesture).
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'explore') {
    world.phase = PHASE_PLAY;
    autopilot(world, 26, null);
    return world;
  }
  if (name === 'scan') {
    world.phase = PHASE_PLAY;
    // Fly out and catch a scan halfway through, ring and percentage on.
    autopilot(world, 90, null, (w) => w.scan && w.scan.progress >= 0.55);
    return world;
  }
  if (name === 'complete') {
    world.phase = PHASE_PLAY;
    autopilot(world, 600, null);
    // If the autopilot ran out of road, finish the chart by hand: park
    // the ship beside each uncharted site and run its scan through.
    for (const site of world.sites) {
      if (site.charted || world.phase !== PHASE_PLAY) continue;
      world.ship.x = site.x + site.radius + 120;
      world.ship.y = site.y;
      world.ship.vx = 0;
      world.ship.vy = 0;
      world.ship.fuel = 100;
      startScan(world, site, null);
      for (let i = 0; i < 200 && world.scan; i += 1) {
        stepWorld(world, { thrust: false, brake: false, boost: false, left: false, right: false }, STEP, null);
      }
    }
    if (world.phase === PHASE_PLAY) {
      // A failed run still shows the end screen, but a shot should show
      // the win: rebuild cleanly and chart directly.
      const clean = createWorld(seed);
      clean.phase = PHASE_PLAY;
      for (const site of clean.sites) {
        clean.ship.x = site.x + site.radius + 120;
        clean.ship.y = site.y;
        clean.ship.fuel = 100;
        startScan(clean, site, null);
        for (let i = 0; i < 200 && clean.scan; i += 1) {
          stepWorld(clean, { thrust: false, brake: false, boost: false, left: false, right: false }, STEP, null);
        }
      }
      return clean;
    }
    return world;
  }
  // Title (and anything unknown): the Reach at rest, ship by Haven Ring.
  world.phase = PHASE_TITLE;
  world.time = 4;
  return world;
}
