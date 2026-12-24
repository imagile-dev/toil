/**
 * What more than one theme's scene is built from (#697): floors, racks, desks, screens and shelves, each in whatever
 * colours it is given. What only one theme has is in that theme's own file.
 * Flat-packed. The spare screw is not a defect.
 */

import { CELL, CRATE, type Layout, type Station } from '../layout.ts';
import type { Painter } from '../paint.ts';
import { PLACES } from '../where.ts';

/** A material: its outline, its face, its lit edge and its shaded one. */
export interface Stuff {
  line: string;
  fill: string;
  hi: string;
  lo: string;
}

/** A number from 0 to 1 that is always the same for a pixel: speckles and knots that don't crawl when the scene is painted again. */
export const noise = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** The floor in square tiles, two shades and a seam. */
export function tiles(p: Painter, l: Layout, size: number, a: string, b: string, seam: string) {
  p.r(0, l.floor, l.w, l.h - l.floor, a);
  for (let y = l.floor, row = 0; y < l.h; y += size, row++) {
    for (let x = 0, col = 0; x < l.w; x += size, col++) if ((row + col) % 2) p.r(x, y, size, size, b);
    p.r(0, y, l.w, 1, seam);
  }
  for (let x = 0; x < l.w; x += size) p.r(x, l.floor, 1, l.h - l.floor, seam);
}

/** The floor in long boards, their joints staggered. */
export function boards(p: Painter, l: Layout, size: number, a: string, b: string, seam: string) {
  p.r(0, l.floor, l.w, l.h - l.floor, a);
  for (let y = l.floor, row = 0; y < l.h; y += size, row++) {
    p.r(0, y, l.w, 1, seam);
    for (let x = -Math.floor(noise(row, 3) * 40), n = 0; x < l.w; x += 48, n++) {
      if (noise(n, row) > 0.5) p.r(x, y + 1, 48, size - 1, b);
      p.r(x, y, 1, size, seam);
    }
  }
}

/** Specks over the floor: grit, stars, straw. */
export function specks(p: Painter, l: Layout, step: number, odds: number, colors: readonly string[], w = 1) {
  for (let y = l.floor + 2; y < l.h - 1; y += step)
    for (let x = 2; x < l.w - 1; x += step) {
      const n = noise(x, y);
      if (n < odds) p.r(x + Math.floor(noise(y, x) * step), y + Math.floor(noise(x + 9, y) * step), w, 1, colors[Math.floor((n / odds) * colors.length)]!);
    }
}

/** The racks: a shelf under every row of every bay, posts between the bays, and the foot of the wall. */
export function racks(p: Painter, l: Layout, c: { shelf: Stuff; post: Stuff; back: string; foot: string }) {
  for (const b of l.bays) {
    p.r(b.x + 2, 2, b.w - 4, b.h - 3, c.back);
    const rows = [...new Set(b.cells.map((k) => k.y))];
    for (const y of rows) {
      p.r(b.x + 2, y + CRATE.h, b.w - 4, 1, c.shelf.hi);
      p.r(b.x + 2, y + CRATE.h + 1, b.w - 4, 2, c.shelf.fill);
      p.r(b.x + 2, y + CRATE.h + 3, b.w - 4, 1, c.shelf.line);
    }
  }
  for (const [i, b] of l.bays.entries()) {
    for (const x of i === 0 ? [b.x, b.x + b.w - 2] : [b.x + b.w - 2]) {
      const w = x === 0 || x + 2 >= l.w ? 2 : 4;
      p.r(x, 0, w, l.floor, c.post.line);
      p.r(x + (w === 4 ? 1 : 0), 0, w === 4 ? 2 : 1, l.floor, c.post.fill);
      for (let y = 5; y < l.floor; y += 5) p.r(x + (w === 4 ? 1 : 0), y, 1, 1, c.post.lo);
    }
  }
  p.r(0, l.floor - 1, l.w, 2, c.foot);
  p.r(0, l.floor + 1, l.w, 2, '#000000', 0.22);
  p.r(0, l.floor + 3, l.w, 1, '#000000', 0.1);
}
export const RACK_ROW = CELL.h;

/** The ground of each place, inside its edges: a mat, a rug, a deck plate. */
export function grounds(p: Painter, l: Layout, draw: (s: Station, x: number, y: number, w: number, h: number) => void) {
  for (const place of PLACES) {
    const s = l.stations[place];
    draw(s, s.x + 3, s.stand.y - 3, s.w - 6, s.y + s.h - s.stand.y);
  }
}

/** A table: a thick top, a front, two legs. `x` is its middle, `y` the floor line. */
export function desk(p: Painter, x: number, y: number, w: number, h: number, c: Stuff, drawers = 0) {
  const l = x - Math.floor(w / 2);
  p.box(l, y - h, w, 5, c.line, c.hi, undefined, c.fill);
  p.r(l + 1, y - h + 5, w - 2, 3, c.lo);
  for (const lx of [l + 1, l + w - 4]) p.box(lx, y - h + 5, 3, h - 5, c.line, c.fill);
  if (drawers) {
    p.box(l + w - 4 - drawers, y - h + 4, drawers + 2, h - 5, c.line, c.fill, c.hi);
    p.r(l + w - 4 - drawers + 2, y - h + 7, drawers - 2, 1, c.line);
    p.r(l + w - 3 - drawers + Math.floor(drawers / 2) - 1, y - h + 6, 2, 1, c.hi);
  }
}

/** A row of books standing on a shelf at `y`, heights and colours always the same for a place. */
export function books(p: Painter, x: number, y: number, w: number, h: number, colors: readonly string[]) {
  for (let bx = x, n = 0; bx < x + w - 1; n++) {
    const bw = 1 + Math.floor(noise(bx, y) * 2.4);
    const bh = h - Math.floor(noise(y, bx) * 3);
    const color = colors[(n + Math.floor(noise(bx, 7) * colors.length)) % colors.length]!;
    if (bx + bw <= x + w && noise(n, y + 1) > 0.08) {
      p.r(bx, y - bh, bw, bh, color);
      if (bw > 1) p.r(bx, y - bh + 1, bw, 1, '#ffffff', 0.35);
    }
    bx += bw + (bw > 1 ? 0 : 0);
  }
}

/** A case of shelves full of books: `x` is its middle, `y` the floor line. */
export function bookcase(p: Painter, x: number, y: number, w: number, h: number, c: Stuff, dark: string, colors: readonly string[], shelves = 2) {
  const l = x - Math.floor(w / 2);
  p.box(l, y - h, w, h, c.line, c.fill, c.hi);
  const each = Math.floor((h - 3) / shelves);
  for (let i = 0; i < shelves; i++) {
    const top = y - h + 2 + i * each;
    p.r(l + 2, top, w - 4, each - 1, dark);
    books(p, l + 3, top + each - 1, w - 6, each - 2, colors);
    p.r(l + 1, top + each - 1, w - 2, 1, c.hi);
  }
}

/** A screen with lines of text on it; busy, the lines keep coming. */
export function screen(p: Painter, x: number, y: number, w: number, h: number, frame: string, glass: string, ink: readonly string[], t: number, busy: boolean) {
  p.box(x, y, w, h, frame, glass);
  const at = busy ? Math.floor(t * 4) : 0;
  for (let i = 0; i < Math.floor((h - 3) / 2); i++) {
    const n = noise(i + at, w);
    p.r(x + 2 + (n > 0.6 ? 2 : 0), y + 2 + i * 2, Math.max(2, Math.floor((w - 6) * (0.3 + n * 0.7))), 1, ink[(i + at) % ink.length]!);
  }
}

/** Light falling from a point: three steps of it, wider and fainter. */
export function halo(p: Painter, x: number, y: number, r: number, color: string, alpha: number) {
  for (let i = 3; i > 0; i--) {
    const d = Math.round((r * i) / 3);
    p.r(x - d, y - Math.round(d * 0.6), d * 2, Math.round(d * 1.2), color, alpha);
    p.r(x - Math.round(d * 0.6), y - d, Math.round(d * 1.2), d * 2, color, alpha);
  }
}
