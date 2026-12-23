/** The rides a person can pick (#697): every theme ships every one, in full and in small, with the two parts of it a person can paint, and each moves only parts it has. Seating is unallocated. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readModels } from '../src/live-icons/model.ts';
import { RIDE_MOVES } from '../src/live-icons/ride-moves.ts';
import { PARTS, RIDES, rideLayer, rideScene } from '../src/rides.ts';
import { THEMES } from '../src/themes.ts';

const folder = (theme: string) => join(import.meta.dirname, '..', 'themes', theme);
/** A webp's size in pixels, from its header: all of these have an alpha channel, so all are the extended kind. */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file);
  expect(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16), file).toBe('RIFFWEBPVP8X');
  return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
}
const TIMES = Array.from({ length: 41 }, (_, i) => i / 40);

describe.each(THEMES.map((t) => [t.name, t] as const))('the rides of %s', (name, theme) => {
  const file = (key: string) => {
    const path = theme.assets[key];
    expect(path, `${name} has no ${key}`).toBeDefined();
    const at = join(folder(name), path!);
    expect(existsSync(at), at).toBe(true);
    return at;
  };
  const load = () => { const b = readFileSync(file('rideModels')); return readModels(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };

  it.each(RIDES)('have a scene for %s, and a layer for each part a colour goes on, all the size of the dock', (ride) => {
    for (const [key, most] of [[rideScene(ride), 40], ...PARTS.map((p) => [rideLayer(ride, p), 16] as const)] as const) {
      const at = file(key);
      expect(webpSize(at), key).toEqual([960, 480]);
      if (key !== 'dockTruck') expect(statSync(at).size, key).toBeLessThan(most * 1024);
    }
  });

  it('have one strip of small pictures, and one for each part, in the same places', () => {
    for (const key of ['rides', 'ridesPaint', 'ridesTrim']) {
      expect(webpSize(file(key)), key).toEqual([160 * RIDES.length, 160]);
      expect(statSync(file(key)).size, key).toBeLessThan(40 * 1024);
    }
  });

  it('have a small model of each, in order, whose two parts have a colour of their own', () => {
    expect(statSync(file('rideModels')).size).toBeLessThan(262 * 1024);
    const models = load();
    expect(Object.keys(models.icons)).toEqual([...RIDES]);
    for (const ride of RIDES) {
      const used = new Set(models.icons[ride]!.flatMap((p) => p.m.map(([mat]) => mat)));
      for (const mat of used) expect(models.mats[mat], mat).toBeDefined();
      for (const part of PARTS) expect(used).toContain(`${ride}:${part}`);
    }
  });

  it('have every part their move names', () => {
    const models = load();
    for (const ride of RIDES) {
      const parts = new Set(['root', ...models.icons[ride]!.map((p) => p.n)]);
      for (const t of TIMES) for (const part of Object.keys(RIDE_MOVES[ride].at(t))) expect(parts, `${ride}: ${part}`).toContain(part);
    }
  });
});

describe('the move of', () => {
  it.each(RIDES)('%s starts and ends at rest, is short, and has no jump in it', (ride) => {
    const { ms, at } = RIDE_MOVES[ride];
    expect(ms).toBeLessThanOrEqual(1500);
    for (const t of [0, 1])
      for (const [part, { size = 1, high = 1, rx = 0, ry = 0, rz = 0, ...shift }] of Object.entries(at(t))) {
        for (const v of [size - 1, high - 1, ...Object.values(shift)]) expect(Math.abs(v), `${part} at ${t}`).toBeLessThan(0.02);
        for (const v of [rx, ry, rz]) expect(Math.abs(Math.sin(v / 2)), `${part} at ${t}`).toBeLessThan(0.02);
      }
    // What moves far between two frames has to be too small to see while it does: a puff is, on its way back to the funnel.
    const step = 1 / (ms / 16);
    for (let t = 0; t < 1 - step; t += step) {
      const [a, b] = [at(t), at(t + step)];
      for (const part of Object.keys(a)) if ((a[part]!.size ?? 1) > 0.1) expect(Math.abs((a[part]!.y ?? 0) - (b[part]?.y ?? 0)), `${part} at ${t}`).toBeLessThan(0.08);
    }
  });
});
