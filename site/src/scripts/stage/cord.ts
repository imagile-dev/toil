/**
 * The cord between the switchboard's plug and its cabinet (#697). A cord cannot be one of the models, which only move, turn and
 * grow: it has to reach from wherever the plug is to a jack that stays put. So its line is worked out here, with no 3D in it,
 * from where its two ends are and which way they point, and studio.ts draws a tube along it. Both ends stay attached at
 * all times, which is the only performance target it has ever been set and the only one it has met.
 */
export type Point = readonly [x: number, y: number, z: number];

/** How many times the cord is wound, how wide the winding is, and how thick the cord. */
const TURNS = 15;
const WIDE = .075;
export const THICK = .027;
/** It never sags lower than this above the floor, so it never hangs past the foot of the cabinet. */
export const LOWEST = .14;
const EACH = 9;
const COUNT = TURNS * EACH;

const add = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Point): Point => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The cord's middle line, before it is wound: out of each end the way that end points, with a sag that a longer reach pulls flat. */
export function hang(from: Point, out: Point, to: Point, back: Point, k: number): Point {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const ease = Math.min(.6, .22 + far * .2);
  const sag = .5 / (1 + far);
  const low = (p: Point): Point => [p[0], Math.max(LOWEST + WIDE, p[1] - sag), p[2]];
  const [b, c] = [low(add(from, out, ease)), low(add(to, back, ease * .6))];
  const u = 1 - k;
  return add(add(add([from[0] * u ** 3, from[1] * u ** 3, from[2] * u ** 3], b, 3 * u * u * k), c, 3 * u * k * k), to, k ** 3);
}

/** The points the tube runs through: `hang`, wound like a telephone's, and straight for a little way at each end. */
export function cordLine(from: Point, out: Point, to: Point, back: Point): Point[] {
  const line: Point[] = [];
  let side: Point = [1, 0, 0];
  for (let i = 0; i <= COUNT; i++) {
    const k = i / COUNT;
    const at = hang(from, out, to, back, k);
    const along = unit(add(hang(from, out, to, back, Math.min(1, k + .01)), hang(from, out, to, back, Math.max(0, k - .01)), -1));
    // Carried along from the last point rather than worked out afresh, so the winding never flips over where the line turns.
    const up = unit(cross(along, side));
    side = unit(cross(up, along));
    const wide = WIDE * Math.min(1, Math.max(0, Math.min(k, 1 - k) - .06) / .09);
    const turn = (i / EACH) * Math.PI * 2;
    line.push(add(add(at, side, Math.cos(turn) * wide), up, Math.sin(turn) * wide));
  }
  return line;
}
