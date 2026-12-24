/** Dimensions shared with blender/build_stepwell.py. Three.js axes: Y up, palace on -Z. */
export const LEVELS = 9;
export const RISER = 2.4;
export const POOL = 7;
export const TERRACE = 2.7;
export const TOP = LEVELS * RISER;
export const PLINTH_TOP = 0.6;
export const ringRadius = (i: number) => POOL + i * TERRACE;

const PALACE = 7.2, PITCH = 3.72, UNIT_W = 3.5, LANDING = 0.62, STEPS = 7, STAIR_D = 1.25;

export interface Seat { x: number; y: number; z: number; rot: number; ring: number; standing: boolean; order: number; seed: number }

/** Small deterministic PRNG so the crowd is identical on every visit. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every place a person can sit or stand, ordered so that the well fills from the water upwards. */
export function buildSeats(max: number): Seat[] {
  const rand = rng(11);
  const seats: Seat[] = [];
  const place = (k: number, x: number, out: number, y: number, ring: number, standing: boolean) => {
    // k: 0 palace(-Z) 1 right(+X) 2 near(+Z) 3 left(-X); figures are modelled facing +Z
    const p = [[x, -out, 0], [out, x, -Math.PI / 2], [-x, out, Math.PI], [-out, -x, Math.PI / 2]][k];
    seats.push({
      x: p[0], y, z: p[1], rot: p[2] + (rand() - 0.5) * 0.5, ring, standing,
      order: 0, seed: rand(),
    });
  };
  const row = (k: number, a: number, b: number, i: number) => {
    const count = Math.floor((b - a) / PITCH);
    const off = a + (b - a - count * PITCH) / 2;
    const h = RISER / STEPS, dx = (UNIT_W - LANDING) / 2 / STEPS, front = ringRadius(i) - STAIR_D + 0.16;
    for (let u = 0; u < count; u++) {
      const cx = off + (u + 0.5) * PITCH;
      for (const s of [-1, 1]) for (const step of [1, 4]) {
        if (rand() < 0.42) place(k, cx + s * (UNIT_W / 2 - (step + 0.5) * dx), front, i * RISER + (step + 1) * h, i, false);
      }
      if (rand() < 0.5) place(k, cx, front, (i + 1) * RISER, i, false);
    }
  };
  for (let i = 0; i < LEVELS; i++) {
    const r = ringRadius(i), inner = i ? ringRadius(i - 1) : POOL - 0.55;
    for (let k = 0; k < 4; k++) {
      if (k) row(k, -r + 1.3, r - 1.3, i);
      else if (r - 1.3 - PALACE > PITCH) { row(k, PALACE + 0.1, r - 1.3, i); row(k, -r + 1.3, -PALACE - 0.1, i); }
      const standing = Math.round(i * (k ? 0.9 : 1.2));
      for (let n = 0; n < standing; n++) {
        place(k, (rand() * 2 - 1) * (inner - 0.6), inner + 0.15 + rand() * (r - inner - 1.6), i * RISER, i, true);
      }
    }
  }
  for (let n = 0; n < 90; n++) place(n % 4, (rand() * 2 - 1) * 27, 29.3 + rand() * 3, TOP, LEVELS, true);
  for (const s of seats) s.order = (s.ring / LEVELS) * 0.72 + s.seed * 0.28;
  seats.sort((a, b) => a.order - b.order);
  // Keep the sightline from the speaking camera to the plinth clear.
  for (let i = seats.length - 1; i >= 0; i--) if (seats[i].z > 8 && seats[i].z < 19 && Math.abs(seats[i].x) < 2.4) seats.splice(i, 1);
  // Thin evenly when the device budget is smaller than the number of seats.
  if (seats.length <= max) return seats;
  return Array.from({ length: max }, (_, i) => seats[Math.floor((i * seats.length) / max)]);
}

/** Cells of the voiceprint: square rings walked outward from the plinth, so time runs away from the speaker. */
export interface Cell { x: number; z: number; ring: number }
export function buildVoiceCells(): Cell[] {
  const cells: Cell[] = [], size = 0.46;
  for (let ring = 0; ring < 8; ring++) {
    const half = 6 + ring, n = half * 2;
    for (let i = 0; i < n * 4; i++) {
      const s = Math.floor(i / n), t = (i % n) - half;
      const [a, b] = [[t, half], [half, -t], [-t, -half], [-half, t]][s];
      cells.push({ x: a * size, z: b * size, ring });
    }
  }
  return cells;
}
/** Height in metres of one voiceprint cell. Silence leaves open water. */
export const cellHeight = (level: number) => (level < 0.06 ? 0 : 0.12 + level ** 1.7 * 2.9);
