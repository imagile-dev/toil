/**
 * The floor plan of the floor view (#697), in the scene's own pixels: a bay per board column along the back wall, with
 * its items on racks, and under them the six places a worker can stand. Pure functions of a width, so the same plan is
 * drawn on the canvas, laid over it as links and measured by the tests. A wide board puts the places in one row; a
 * narrow one (a phone) in three rows of two. Every number is a whole pixel, and the page scales the picture by a whole
 * number, so no edge is ever half a pixel.
 *
 * Fire exits are marked. The scheme is otherwise compliant with a building code nobody has been able to locate.
 */

import { PLACES, type Place } from './where.ts';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** A worker's sprite, and an item's; a worker's point is where its feet are, in the middle. */
export const WORKER = { w: 16, h: 18 } as const;
export const CRATE = { w: 12, h: 11 } as const;
/** An item's cell on a rack: at the smallest scale, 2, it is a 28 by 30 pixel target. */
export const CELL = { w: 14, h: 15 } as const;

/** How much room what stands on the floor needs. Pixel art has one size; pictures are larger, and larger again where there is room. */
export interface Sizes {
  worker: { w: number; h: number };
  /** The tallest piece of furniture. */
  furniture: number;
  /** The width one worker is given in a row. */
  seat: number;
  /** The fewest shelves a rack is drawn with. */
  shelves: number;
  /** Room over a worker's head for its bubble. */
  bubble: number;
  /** How much of a corner a walker cuts: none in pixels, where small right angles read as a walk; pictures walk in the round. */
  cut: number;
}
export const PIXELS: Sizes = { worker: WORKER, furniture: 28, seat: 26, shelves: 2, bubble: 11, cut: 0 };
export const picturesAt = (w: number): Sizes => (w < COMPACT ? { worker: { w: 18, h: 21 }, furniture: 38, seat: 34, shelves: 1, bubble: 15, cut: 14 } : { worker: { w: 20, h: 24 }, furniture: 45, seat: 24, shelves: 1, bubble: 15, cut: 14 });
/** Under this width, a phone's, the places stand in three rows of two. */
const COMPACT = 300;
/** The page's own text laid over the picture, in CSS pixels: a sign over a bay or a place, and the key under a worker's feet. */
const SIGN_CSS = 29;
const KEY_CSS = 18;
const AISLE = 12;

export interface Station extends Box {
  place: Place;
  /** Where the furniture stands: its middle, and the floor line under it. */
  stand: Point;
  seats: Point[];
  /** The y workers walk along in front of this place. */
  lane: number;
}
export interface Bay extends Box {
  cells: Point[];
  /** The y workers walk along in front of the bays. */
  lane: number;
}
export interface Layout {
  w: number;
  h: number;
  sizes: Sizes;
  compact: boolean;
  bays: Bay[];
  stations: Record<Place, Station>;
  /** The room each worker has across: what its key must fit in. */
  room: number;
  /** Where the back wall ends and the floor begins. */
  floor: number;
  /** Upright gaps between places a worker may walk through, from the bays down. */
  corridors: number[];
}

/** The whole number the picture is drawn at for a width in CSS pixels: as large as keeps a full row of places, never under 2. */
export function scaleFor(cssWidth: number): number {
  return Math.max(2, Math.min(4, Math.floor(cssWidth / 400)));
}

/** `crowd` is how many workers the fullest place holds: a wide board has a second row of seats only when one row can't take them. `most` is how many items the fullest bay holds: the racks are as tall as that asks for, two shelves at least and four at most. The signs and keys are text, which is not scaled with the picture, so they take more of its pixels the smaller it is drawn. */
export function layoutFor(w: number, bays: number, most = Infinity, scale = 3, crowd = Infinity, sizes: Sizes = PIXELS): Layout {
  const { worker, furniture } = sizes;
  const sign = Math.ceil(SIGN_CSS / scale);
  const key = Math.ceil(KEY_CSS / scale);
  const seatRow = worker.h + sizes.bubble + key + 1;
  const compact = w < COMPACT;
  const bayW = Math.floor(w / bays);
  const perRow = Math.max(1, Math.floor((bayW - 8) / CELL.w));
  const rows = Math.max(sizes.shelves, Math.min(compact ? 4 : 3, Math.ceil(most / perRow)));
  const rackTop = sign + 2;
  const wall = rackTop + rows * CELL.h + 2;
  const bayList: Bay[] = Array.from({ length: bays }, (_, i) => {
    const x = i * bayW;
    const left = x + Math.floor((bayW - perRow * CELL.w) / 2);
    return {
      x,
      y: 0,
      w: i === bays - 1 ? w - x : bayW,
      h: wall,
      lane: wall + 8,
      cells: Array.from({ length: rows * perRow }, (_, n) => ({ x: left + (n % perRow) * CELL.w + 1, y: rackTop + Math.floor(n / perRow) * CELL.h + 1 })),
    };
  });

  const across = compact ? 2 : PLACES.length;
  const placeW = Math.floor(w / across);
  const seatsAcross = Math.max(1, Math.floor((placeW - 6) / sizes.seat));
  const seatRows = !compact && crowd > seatsAcross ? 2 : 1;
  // Clear of the furniture, bubble and all.
  const front = worker.h + sizes.bubble + 1;
  const placeH = sign + furniture + front + key + (seatRows - 1) * seatRow + 8;
  const top = wall + AISLE;
  const stations = Object.fromEntries(
    PLACES.map((place, i) => {
      const col = i % across;
      const x = col * placeW;
      const y = top + Math.floor(i / across) * placeH;
      const width = col === across - 1 ? w - x : placeW;
      const gap = (width - 6) / seatsAcross;
      const ground = y + sign + furniture;
      const seats = Array.from({ length: seatRows }, (_, row) => row).flatMap((row) => Array.from({ length: seatsAcross }, (_, n) => ({ x: Math.round(x + 3 + gap * (n + 0.5)), y: ground + front + row * seatRow })));
      // The middle of the front row first: one worker alone stands by the furniture, not in a corner.
      const mid = x + width / 2;
      seats.sort((a, b) => a.y - b.y || Math.abs(a.x - mid) - Math.abs(b.x - mid) || a.x - b.x);
      return [place, { place, x, y, w: width, h: placeH, stand: { x: Math.round(mid), y: ground }, seats, lane: y + placeH - 3 }] as const;
    }),
  ) as Record<Place, Station>;
  // Room under the last lane for the key of whoever walks along it.
  return { w, h: top + Math.ceil(PLACES.length / across) * placeH + key - 2, sizes, compact, bays: bayList, stations, room: Math.floor((placeW - 6) / seatsAcross), floor: wall, corridors: Array.from({ length: across + 1 }, (_, i) => Math.min(w - 4, Math.max(4, i * placeW))) };
}

/**
 * The way from one point to another: straight down to the lane in front, along it, through the nearest gap between two
 * places where the way crosses a row, and up again. Never through the furniture, and never diagonally: a floor of small
 * right angles is what makes a walk read as a walk.
 */
export function route(l: Layout, from: Point, to: Point): Point[] {
  const laneOf = (p: Point): number => (p.y <= l.bays[0]!.lane ? l.bays[0]!.lane : (Object.values(l.stations).find((s) => p.y >= s.y && p.y <= s.y + s.h)?.lane ?? l.h - 3));
  const a = laneOf(from);
  const b = laneOf(to);
  const path: Point[] = [{ x: from.x, y: a }];
  if (a !== b) {
    const gate = l.corridors.reduce((best, c) => (Math.abs(c - from.x) + Math.abs(c - to.x) < Math.abs(best - from.x) + Math.abs(best - to.x) ? c : best));
    path.push({ x: gate, y: a }, { x: gate, y: b });
  }
  path.push({ x: to.x, y: b }, { x: to.x, y: to.y });
  // Steps that go nowhere are dropped, so a walker never stops to turn on the spot.
  let at = from;
  const square = path.filter((p) => (p.x === at.x && p.y === at.y ? false : ((at = p), true)));
  const cut = l.sizes.cut;
  if (!cut) return square;
  // Each corner is two points a little before and after it, so a turn is walked and not stood through.
  return square.flatMap((p, i) => {
    const next = square[i + 1];
    if (!next) return [p];
    const prev = square[i - 1] ?? from;
    const near = (q: Point): Point => {
      const far = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      const by = Math.min(cut, far / 2) / far;
      return { x: p.x + (q.x - p.x) * by, y: p.y + (q.y - p.y) * by };
    };
    return [near(prev), near(next)];
  });
}
