// Senja Kickoff — a tiny seeded RNG (mulberry32) so staged screenshots and
// the AI's choices are reproducible from a seed, never from Math.random.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a value in [min, max) from the rng.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Clamp a number into [min, max].
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// Length of a 2D vector.
export function len(x, y) {
  return Math.sqrt(x * x + y * y);
}

// Move a point toward a target by at most `step` px, returning the new point.
export function stepToward(px, py, tx, ty, step) {
  const dx = tx - px;
  const dy = ty - py;
  const d = len(dx, dy);
  if (d <= step || d === 0) return [tx, ty];
  const s = step / d;
  return [px + dx * s, py + dy * s];
}
