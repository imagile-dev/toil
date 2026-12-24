/**
 * What a theme draws for the floor view (#697): its floor and walls, what an item looks like in each column, its worker,
 * and the furniture of the six places. The plan (layout.ts) and the rules for who stands where (where.ts) are the same
 * in every theme: a theme changes what a place looks like, never what standing in it means. Art here is script, like a
 * skin, so it lives in `src/` and not in the theme's folder, which holds none (test/themes.test.ts).
 * Set dressing, on loan. Please return the anvil.
 */

import type { Layout, Station } from '../layout.ts';
import type { Grid, Painter, Palette } from '../paint.ts';
import type { Pictures } from '../picture.ts';
import type { Room } from '../rooms/types.ts';
import type { Place } from '../where.ts';
import type { StatusCategory } from '../../toil.ts';

export type Scheme = 'light' | 'dark';

/** What a piece of furniture is told as it is drawn: the time in seconds (0 when nothing may move), and whether anybody stands there. */
export interface Lit {
  t: number;
  busy: boolean;
  scheme: Scheme;
}

/** A floor drawn with rendered pictures (picture.ts) rather than pixels; null while they are being fetched. */
export interface PictureArt {
  pictures: Pictures | null;
  room: Room;
}

export interface ThemeArt {
  /** The worker, facing right: `WORKER.w` wide; the body is 14 rows and each pair of legs 4. `A` and `a` are the agent's colour and its light. */
  worker: { body: Grid; blink: Grid; legs: { stand: Grid; stepA: Grid; stepB: Grid }; palette: Palette; hand: string };
  /** An item in each column, `CRATE` sized. */
  items: Record<StatusCategory, Grid>;
  itemPalette: (scheme: Scheme) => Palette;
  /** The dashed outline an item leaves on its shelf while a worker has it: at least 3:1 on the back of the rack. */
  gap: Readonly<Record<Scheme, string>>;
  /** The wall, the floor and the racks: everything that never moves, painted once. */
  back(p: Painter, l: Layout, scheme: Scheme): void;
  /** One place's furniture, standing on `s.stand`, at most 28 pixels tall; drawn every frame. */
  station(p: Painter, s: Station, lit: Lit): void;
  /** What a worker holds while it works at a place, over its hand at a point; `beat` is 0 or 1. */
  tool(p: Painter, place: Place, x: number, y: number, beat: 0 | 1, left: boolean): void;
  /** The colour of the light over a busy place in the dark scheme, and of the sparks a worker makes. */
  glow: string;
  spark: string;
}
