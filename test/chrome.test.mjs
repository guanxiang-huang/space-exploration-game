// STARWAKE — headless Chrome test + screenshot driver.
// Serves game/ locally, drives the installed Chrome over CDP with Node's
// built-in WebSocket, and:
//   1. loads the game, counts console errors and network requests (every
//      request must be localhost or a data: URI — zero external ones);
//   2. plays it with real key and mouse events: the ship must launch,
//      thrust, steer, and scan a site to chart it;
//   3. opens each ?shot= scene from shots.json and saves a real render
//      as screenshots/<name> (JPEG, 1280x720, under 256 KiB).
//   node test/chrome.test.mjs [--shoot-only]
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const CHROME = '/home/hatch/workspace/.chrome/chrome-linux64/chrome';
const PORT = 8093;
const CDP_PORT = 9335;
const PROFILE = '/tmp/starwake-chrome-profile';
const shootOnly = process.argv.includes('--shoot-only');

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) { passed += 1; console.log(`ok   ${name}`); }
  else { failed += 1; console.log(`FAIL ${name} ${detail}`); }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const res = await fetch(url); if (res.ok) return true; } catch { /* not up yet */ }
    await sleep(200);
  }
  return false;
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = [];
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners) fn(msg);
      }
    };
  }
  ready() { return new Promise((res) => { this.ws.onopen = res; }); }
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    this.ws.send(JSON.stringify(msg));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  on(fn) { this.listeners.push(fn); }
}

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1280,720', '--hide-scrollbars',
  'about:blank',
], { stdio: 'ignore' });

let exitCode = 0;
try {
  check('local server starts', await waitFor(`http://127.0.0.1:${PORT}/index.html`));
  check('chrome devtools responds', await waitFor(`http://127.0.0.1:${CDP_PORT}/json/list`));
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const cdp = new Cdp(page.webSocketDebuggerUrl);
  await cdp.ready();
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: page.id, flatten: true });
  const send = (m, p = {}) => cdp.send(m, p, sessionId);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  const consoleErrors = [];
  const requests = [];
  cdp.on((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exception');
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (msg.method === 'Network.requestWillBeSent') {
      requests.push(msg.params.request.url);
    }
  });

  async function evalJs(expr) {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval failed');
    return r.result.value;
  }
  async function key(type, k, code, keyCode) {
    await send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  async function clickAt(x, y) {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  async function navigate(url) {
    await send('Page.navigate', { url });
    await sleep(2500);
  }

  if (!shootOnly) {
    // --- Play test: load, launch, fly, scan. ---
    await navigate(`http://127.0.0.1:${PORT}/index.html`);
    check('game object exists', await evalJs(`!!window.__starwake`));
    check('title phase on load', await evalJs(`window.__starwake.world.phase === 'title'`));
    await clickAt(640, 400);
    await sleep(500);
    check('launch on click', await evalJs(`window.__starwake.world.phase === 'play'`));
    // Hold W for 3 s: the ship must pick up speed and burn fuel.
    await key('keyDown', 'w', 'KeyW', 87);
    let peakSpeed = 0;
    let fuelStart = await evalJs(`window.__starwake.world.ship.fuel`);
    for (let i = 0; i < 6; i++) {
      await sleep(500);
      peakSpeed = Math.max(peakSpeed, await evalJs(`Math.hypot(window.__starwake.world.ship.vx, window.__starwake.world.ship.vy)`));
    }
    await key('keyUp', 'w', 'KeyW', 87);
    const fuelAfter = await evalJs(`window.__starwake.world.ship.fuel`);
    check('ship accelerates', peakSpeed > 100, `peakSpeed=${Math.round(peakSpeed)}`);
    check('thrust burns fuel', fuelAfter < fuelStart, `fuel ${fuelStart} -> ${fuelAfter}`);
    // Steering: hold A, heading must change.
    const a0 = await evalJs(`window.__starwake.world.ship.angle`);
    await key('keyDown', 'a', 'KeyA', 65);
    await sleep(1200);
    await key('keyUp', 'a', 'KeyA', 65);
    const a1 = await evalJs(`window.__starwake.world.ship.angle`);
    check('steering turns the ship', Math.abs(a1 - a0) > 0.3, `dAngle=${(a1 - a0).toFixed(2)}`);
    // Waypoint: click open space, the ship takes a waypoint.
    await clickAt(900, 500);
    await sleep(300);
    check('click sets a waypoint', await evalJs(`!!window.__starwake.world.waypoint`));
    // Scan: park the ship beside Emberfall and press E.
    await evalJs(`(() => {
      const w = window.__starwake.world;
      w.ship.x = 1560 + 150 + 100; w.ship.y = 780; w.ship.vx = 0; w.ship.vy = 0; w.waypoint = null;
      return true;
    })()`);
    await key('keyDown', 'e', 'KeyE', 69);
    await key('keyUp', 'e', 'KeyE', 69);
    await sleep(400);
    check('scan starts near a site', await evalJs(`!!window.__starwake.world.scan`));
    await sleep(1500);
    check('scan charts the site', await evalJs(`window.__starwake.world.survey === 1`), `survey=${await evalJs(`window.__starwake.world.survey`)}`);
    check('chart pays ore and logs it', await evalJs(`window.__starwake.world.cargo.ore === 8 && window.__starwake.world.log.some((l) => l.text.includes('Emberfall'))`));
    check('no console errors while playing', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    const external = requests.filter((u) => !u.startsWith(`http://127.0.0.1:${PORT}`) && !u.startsWith('data:') && !u.startsWith('about:'));
    check('zero external network requests', external.length === 0, external.slice(0, 3).join(', '));
  }

  // --- Screenshots: real renders of each ?shot= scene. ---
  const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
  mkdirSync(join(root, 'screenshots'), { recursive: true });
  for (const shot of shots) {
    await navigate(`http://127.0.0.1:${PORT}/index.html${shot.query}`);
    await sleep(1500);
    if (shot.query.includes('shot=explore')) {
      check('explore shot is mid-flight', await evalJs(`window.__starwake.world.phase === 'play' && window.__starwake.world.survey >= 1`), `survey=${await evalJs(`window.__starwake.world.survey`)}`);
    }
    if (shot.query.includes('shot=scan')) {
      const scanState = await evalJs(`window.__starwake.world.scan ? 'scanning ' + Math.round(window.__starwake.world.scan.progress * 100) + '%' : 'none'`);
      check('scan shot shows a scan running', await evalJs(`!!window.__starwake.world.scan`), `scan=${scanState}`);
    }
    if (shot.query.includes('shot=complete')) {
      check('complete shot shows the win', await evalJs(`window.__starwake.world.phase === 'complete' && window.__starwake.world.survey === 8`), `phase=${await evalJs(`window.__starwake.world.phase`)} survey=${await evalJs(`window.__starwake.world.survey`)}`);
    }
    const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const buf = Buffer.from(data, 'base64');
    const out = join(root, 'screenshots', shot.name);
    writeFileSync(out, buf);
    const bytes = statSync(out).size;
    check(`screenshot ${shot.name} under 256 KiB`, bytes < 262144, `${bytes} bytes`);
    console.log(`     ${shot.name}: ${bytes} bytes`);
  }
  // Shot scenes must also be error-free.
  check('no console errors in shot scenes', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} finally {
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) exitCode = 1;
process.exit(exitCode);
