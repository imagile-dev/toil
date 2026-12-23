/** The rooms the 3D floors stand in (#697): one a theme, painted at any width, the same each time, and still when nothing may move. */
import { describe, expect, it } from 'vitest';
import { contrast } from './theme-rules.ts';
import { layoutFor, picturesAt } from '../src/pixel/layout.ts';
import { drawPictures, paintRoom, type Pictures } from '../src/pixel/picture.ts';
import { Floor } from '../src/pixel/engine.ts';
import { ROOMS } from '../src/pixel/rooms/index.ts';
import type { Room } from '../src/pixel/rooms/types.ts';
import { THEMES } from '../src/themes.ts';

it('every theme has its own room', () => {
  expect(Object.keys(ROOMS).sort()).toEqual(THEMES.map((t) => t.name).sort());
  expect(new Set(Object.values(ROOMS).map((r) => r.colors.light.floor)).size).toBe(THEMES.length);
});

/** A canvas that writes down what it is told, and refuses a number that isn't one. */
function recorder() {
  const said: string[] = [];
  const fill = { addColorStop: (at: number, c: string) => (said.push(`stop ${at} ${c}`), expect(at).toBeGreaterThanOrEqual(0), expect(at).toBeLessThanOrEqual(1)) };
  const g = new Proxy({} as Record<string, unknown>, {
    get: (_, k: string) => (...a: unknown[]) => {
      for (const v of a) if (typeof v === 'number') expect(Number.isFinite(v), `${k}(${a.join(', ')})`).toBe(true);
      said.push(`${k} ${JSON.stringify(a.filter((v) => typeof v !== 'object' || Array.isArray(v)))}`);
      return /^create.*Gradient$/.test(k) ? fill : undefined;
    },
    set: (_, k: string, v) => (said.push(`${k}=${typeof v === 'object' ? 'gradient' : v}`), true),
  });
  return { g: g as unknown as CanvasRenderingContext2D, said };
}
const picture = {} as CanvasImageSource;
const every = new Proxy({}, { get: () => picture });
const pictures = { workers: every, stations: every, items: every } as unknown as Pictures;

describe.each(Object.entries(ROOMS))('%s', (_name, room: Room) => {
  it.each(['light', 'dark'] as const)('keeps an item\'s place visible on its wall, in %s', (scheme) => {
    const c = room.colors[scheme];
    for (const wall of [c.wall, c.wallLow]) expect(contrast(c.gap, wall), `${c.gap} on ${wall}`).toBeGreaterThanOrEqual(3);
    for (const light of [c.light, c.call]) expect(light).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
  });

  it.each([180, 246, 368, 700].flatMap((w) => [3, 4].map((bays) => [w, bays] as const)))('is painted %i wide with %i bays, the same each time', (w, bays) => {
    const layout = layoutFor(w, bays, 12, 2, 6, picturesAt(w));
    for (const scheme of ['light', 'dark'] as const) {
      const input = { layout, crates: [], scheme, art: { pictures, room }, res: 1 };
      const once = recorder();
      const again = recorder();
      paintRoom(once.g, input, input.art);
      paintRoom(again.g, input, input.art);
      expect(once.said.length).toBeGreaterThan(20);
      expect(again.said).toEqual(once.said);
    }
  });

  it('holds still when nothing may move', () => {
    const layout = layoutFor(368, 3, 12, 2, 6, picturesAt(368));
    const input = { layout, crates: [], scheme: 'light' as const, art: { pictures, room }, res: 1 };
    const [a, b] = [recorder(), recorder()];
    drawPictures(a.g, new Floor(layout, false), input, input.art, 0);
    drawPictures(b.g, new Floor(layout, false), input, input.art, 0);
    expect(a.said).toEqual(b.said);
  });
});
