/**
 * Reads the file of 3D icon models a theme ships (#697, scripts/art/icons.py): four bytes of header length, a JSON header,
 * then plain whole numbers the header points into. Kept apart from three.js so a test can read the same file without a screen.
 * The form has one box, and it is already filled in.
 */

/** One colour's worth of a part: material name, vertices, where their positions and normals start, indices, and where they start. */
export type Mesh = readonly [mat: string, verts: number, positions: number, normals: number, indices: number, index: number];
/** A part that moves as one. `up` is the part it is carried by, or -1; `t`, `r` (a quaternion) and `s` are where it rests. */
export interface Part { n: string; up: number; t: [number, number, number]; r: [number, number, number, number]; s: number; m: Mesh[] }
/** Red, green, blue (linear), roughness, metalness; then, for a lamp or a glass, the light it gives off and how solid it is. */
export type Mat = readonly [number, number, number, number, number, ...([number, number, number, number] | [])];
export interface Models { mats: Record<string, Mat>; icons: Record<string, Part[]>; data: ArrayBuffer; base: number }

/** Positions are stored as whole numbers, this many to a unit. */
export const UNITS = 8000;

export function readModels(file: ArrayBuffer): Models {
  const length = new DataView(file).getUint32(0, true);
  const { mats, icons } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as Pick<Models, 'mats' | 'icons'>;
  return { mats, icons, data: file, base: 4 + length };
}
