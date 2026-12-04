// STARWAKE — a small seeded random source.
// One mulberry32 stream per world, so a seed always builds the same
// Reach: the same starfield, the same tumbling rocks, the same shot.
/** A deterministic 32-bit generator from an integer seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A jagged polygon outline for an asteroid, as offsets from its centre. */
export function rockOutline(random, radius) {
  const points = [];
  const count = 9 + Math.floor(random() * 4);
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const r = radius * (0.72 + random() * 0.45);
    points.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return points;
}
