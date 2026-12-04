// STARWAKE — boot and the main loop.
// One fixed-step simulation, one canvas, one requestAnimationFrame.
// `?shot=<name>&seed=<n>` stages a screenshot scene instead of a fresh
// game; `window.__starwake` exposes the world for play-testing.
import { STEP, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import {
  PHASE_COMPLETE, PHASE_FAILED, PHASE_PLAY, PHASE_TITLE,
  addLog, announce, createWorld, siteNear, startScan, stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const sound = new SoundEngine();
const input = new Input(canvas);

let world;
const frozen = params.has('shot');
if (frozen) {
  // A staged screenshot scene: the frame is the render, so the
  // simulation does not advance in real time after staging.
  world = stageShot(params.get('shot'), seed);
} else {
  world = createWorld(seed);
}

function launch() {
  sound.ensure();
  world.phase = PHASE_PLAY;
  announce(world, 'Survey window open — chart all 8 sites', 5);
  sound.click();
}

function restart() {
  const best = world.best;
  world = createWorld(seed);
  world.best = best;
  world.phase = PHASE_PLAY;
  announce(world, 'Survey window open — chart all 8 sites', 5);
}

function handleClick(click) {
  if (!click) return;
  sound.ensure();
  if (world.phase === PHASE_TITLE) { launch(); return; }
  if (world.phase === PHASE_COMPLETE || world.phase === PHASE_FAILED) { restart(); return; }
  // Translate the click into world coordinates through the camera.
  const camX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, world.ship.x - VIEW_WIDTH / 2));
  const camY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, world.ship.y - VIEW_HEIGHT / 2));
  const wx = click.x + camX;
  const wy = click.y + camY;
  const site = siteNear(world, wx, wy, 60);
  if (site) {
    if (!site.charted && startScan(world, site, sound)) return;
    if (site.charted) { announce(world, `${site.name} already charted`, 2); return; }
    announce(world, 'Too far to scan — fly closer', 2);
    return;
  }
  world.waypoint = { x: wx, y: wy };
  sound.click();
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  const click = input.takeClick();
  if (click) handleClick(click);

  if (world.phase === PHASE_TITLE) {
    if (input.pressed('Enter') || input.pressed('Space')) launch();
  } else if (world.phase === PHASE_COMPLETE || world.phase === PHASE_FAILED) {
    if (input.pressed('KeyR') || input.pressed('Enter')) restart();
  } else if (world.phase === PHASE_PLAY) {
    if (input.pressed('KeyM')) {
      sound.setMuted(!sound.muted);
      addLog(world, sound.muted ? 'Audio muted.' : 'Audio on.');
    }
    if (input.pressed('KeyE')) {
      const near = siteNear(world, world.ship.x, world.ship.y, 460);
      if (near && !near.charted) startScan(world, near, sound);
      else if (near) announce(world, `${near.name} already charted`, 2);
      else announce(world, 'No site in scan range', 2);
    }
    accumulator += elapsed;
    while (accumulator >= STEP && !frozen) {
      stepWorld(world, input, STEP, sound);
      accumulator -= STEP;
    }
  }
  // The title screen twinkles: advance the clock without simulating.
  if (world.phase === PHASE_TITLE && !frozen) world.time += elapsed;

  drawGame(ctx, world);
  requestAnimationFrame(frame);
}

// Play-test handle: the state the tests read and steer.
window.__starwake = {
  get world() { return world; },
  launch,
  restart,
};

requestAnimationFrame(frame);
