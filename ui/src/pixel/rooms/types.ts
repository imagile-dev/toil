/**
 * The room a theme's 3D floor stands in (#697): its colours, and anything it draws its own way. The pictures (workers, places,
 * items) are rendered (scripts/art/); a room is as wide as the window, so it is drawn. Everything is in the plan's own units
 * (layout.ts), where a worker is about 24 tall. Colours are planned to the last lumen; the lumens are on back order.
 */

import type { Box, Layout } from '../layout.ts';
import type { Scheme } from '../art/types.ts';
import type { Spark } from '../engine.ts';
import type { Place } from '../where.ts';

export interface RoomColors {
  /** The wall behind the racks and the floor, each from its top colour to its low one. Close to the page's own, so the crew are the bright things. */
  wall: string;
  wallLow: string;
  floor: string;
  floorLow: string;
  /** The lines of the default floor. */
  joint: string;
  /** Where the workers of one place stand, and its dashed edge. */
  bay: string;
  bayEdge: string;
  /** The default rack's uprights and shelves, each with its lit side. */
  post: string;
  postLit: string;
  shelf: string;
  shelfLit: string;
  shade: string;
  /** The dashed outline an item leaves on its shelf while a worker has it: at least 3:1 on the wall. */
  gap: string;
  /** The light over a place somebody works at, and over the one where somebody waits on you: "r g b". */
  light: string;
  call: string;
}

type G = CanvasRenderingContext2D;

export interface Room {
  colors: Record<Scheme, RoomColors>;
  /** The floor's own pattern over its colour, instead of poured slabs. Painted once. */
  ground?(g: G, l: Layout, scheme: Scheme): void;
  /** What hangs on or shows through the wall, behind the racks: y 0 to `l.floor`. Painted once. */
  wall?(g: G, l: Layout, scheme: Scheme): void;
  /** One column's rack, instead of the depot's: items stand with their feet on each of `shelves` (a y). Painted once. */
  rack?(g: G, box: Box, shelves: readonly number[], scheme: Scheme): void;
  /** The strip that marks where somebody waits on you, instead of black and yellow tape. Painted once. */
  mark?(g: G, x: number, y: number, w: number, h: number, scheme: Scheme): void;
  /** Light and small movement over a place's picture, every frame: `t` is 0 when nothing may move, `on` 0 to 1 as somebody comes to stand there. */
  live?(g: G, place: Place, box: Box, t: number, on: number, scheme: Scheme): void;
  /** Laid over a place's picture in the dark scheme, so the crew is brighter than the furniture. */
  dim?: string;
  sparks?: Partial<Record<Spark['color'], readonly string[]>>;
}
