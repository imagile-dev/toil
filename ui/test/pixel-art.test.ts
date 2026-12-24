/** The pixel view's art (#697): every theme has its own, and every sprite is the size the scene stamps it at, in colours it has. */
import { describe, expect, it } from 'vitest';
import { ART } from '../src/pixel/art/index.ts';
import { AGENT_COLOR } from '../src/pixel/engine.ts';
import { CRATE, WORKER } from '../src/pixel/layout.ts';
import type { Grid, Palette } from '../src/pixel/paint.ts';
import { THEMES } from '../src/themes.ts';

const problems = (grid: Grid, palette: Palette, w: number, h: number): string[] => [
  ...(grid.length === h ? [] : [`${grid.length} rows, not ${h}`]),
  ...grid.flatMap((row, y) => [
    ...(row.length === w ? [] : [`row ${y} is ${row.length} wide, not ${w}: ${row}`]),
    ...[...row].filter((c) => c !== '.' && !palette[c]).map((c) => `row ${y} uses ${c}, which its palette hasn't got`),
  ]),
];

it('every theme draws its own floor', () => {
  expect(Object.keys(ART).sort()).toEqual(THEMES.map((t) => t.name).sort());
});

describe.each(Object.entries(ART))('%s', (_name, art) => {
  const who = { ...art.worker.palette, ...AGENT_COLOR.claude };
  it.each([
    ['body', art.worker.body, 14],
    ['blink', art.worker.blink, 14],
    ['standing', art.worker.legs.stand, WORKER.h - 14],
    ['one step', art.worker.legs.stepA, WORKER.h - 14],
    ['the other step', art.worker.legs.stepB, WORKER.h - 14],
  ] as const)("the worker's %s", (_part, grid, h) => {
    expect(problems(grid, who, WORKER.w, h)).toEqual([]);
  });
  it('wears its agent\'s colour, so the agents can be told apart', () => {
    expect(art.worker.body.join('')).toMatch(/A/);
  });
  it.each(['light', 'dark'] as const)('its items, in %s', (scheme) => {
    for (const [category, grid] of Object.entries(art.items)) expect({ category, problems: problems(grid, art.itemPalette(scheme), CRATE.w, CRATE.h) }).toEqual({ category, problems: [] });
  });
  it('draws each column\'s items differently', () => {
    expect(new Set(Object.values(art.items).map((g) => g.join('\n'))).size).toBe(4);
  });
});
