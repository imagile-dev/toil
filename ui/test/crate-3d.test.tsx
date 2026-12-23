// @vitest-environment jsdom
/** Crate's 3D art (#697): the models and their moves, the truck that carries the sprint's points, the crew, and what other themes and still screens get. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CrewGreeter, CrewMember } from '../src/components/crew.tsx';
import { Dock, cratesFor } from '../src/components/dock.tsx';
import { LiveIcon } from '../src/live-icons/LiveIcon.tsx';
import { UNITS, readModels } from '../src/live-icons/model.ts';
import { ICONS_3D, MOVES } from '../src/live-icons/moves.ts';
import { hasPictures } from '../src/pixel/art/pictures.ts';
import { poseOf } from '../src/pixel/picture.ts';
import type { Actor } from '../src/pixel/engine.ts';
import { ThemeProvider } from '../src/theme-context.ts';
import { THEMES, themeNamed } from '../src/themes.ts';

afterEach(cleanup);
const HARVEST = themeNamed('harvest')!;

describe.each(THEMES.filter((t) => t.assets.iconModels).map((t) => [t.name, t.assets.iconModels!] as const))('the models of %s', (theme, path) => {
  const file = readFileSync(join(import.meta.dirname, '..', 'themes', theme, path));
  const models = readModels(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
  it('hold every icon, and every part a move names', () => {
    expect(Object.keys(models.icons).sort()).toEqual([...ICONS_3D].sort());
    for (const name of ICONS_3D) {
      const parts = new Set(['root', ...models.icons[name]!.map((p) => p.n)]);
      for (const t of [0.1, 0.5, 0.9]) for (const part of Object.keys(MOVES[name].at(t))) expect(parts, `${name}: ${part}`).toContain(part);
    }
  });

  it('point inside the file, at vertices they have', () => {
    for (const parts of Object.values(models.icons))
      for (const p of parts)
        for (const [mat, verts, pos, nor, count, index] of p.m) {
          expect(models.mats[mat]).toBeDefined();
          expect(models.base + pos + verts * 8).toBeLessThanOrEqual(models.data.byteLength);
          expect(models.base + nor + verts * 4).toBeLessThanOrEqual(models.data.byteLength);
          expect(Math.max(...new Uint16Array(models.data, models.base + index, count))).toBeLessThan(verts);
        }
    expect(UNITS).toBeGreaterThan(0);
  });
});

describe('a move', () => {
  it.each(ICONS_3D)('of %s starts and ends at rest, so it can stop on its still picture', (name) => {
    for (const t of [0, 1])
      for (const n of Object.values(MOVES[name].at(t))) {
        const { size = 1, high = 1, ry = 0, rz = 0, ...rest } = n;
        for (const v of [size - 1, high - 1, ...Object.values(rest)]) expect(Math.abs(v)).toBeLessThan(0.02);
        // A whole turn, or a crate's quarter turn, is rest too.
        for (const v of [ry, rz]) expect(Math.abs(Math.sin(v * 2))).toBeLessThan(0.02);
      }
    expect(MOVES[name].ms).toBeLessThanOrEqual(1500);
  });
});

describe('the truck', () => {
  it('is never full with points left, nor empty with points done', () => {
    expect([[0, 21], [1, 86], [3, 21], [85, 86], [86, 86], [90, 86], [0, 0]].map(([d, t]) => cratesFor(d!, t!))).toEqual([0, 1, 1, 9, 10, 10, 0]);
  });

  it('carries the points read, says them in words, and is not drawn for points nobody read', () => {
    const { container, rerender } = render(<Dock of="card-payments" status="behind" points={{ done: 3, total: 21 }} />);
    expect(container.querySelector('[data-dock]')?.getAttribute('data-crates')).toBe('1');
    expect(container.textContent).toBe('3 of 21 points done');
    rerender(<Dock of="card-payments" status="none" points={{ done: null, total: 21 }} />);
    expect(container.querySelector('.dock__truck')).toBeNull();
    expect(container.textContent).toBe('');
  });
  it('is loaded once a visit, and after that only by the crates that are new', () => {
    const going = (c: HTMLElement) => c.querySelectorAll('[data-loads]').length;
    const truck = (done: number) => <Dock of="settlement" status="on-track" points={{ done, total: 10 }} />;
    const first = render(truck(3));
    expect(going(first.container)).toBe(3);
    first.unmount();
    const again = render(truck(3));
    expect(going(again.container)).toBe(0);
    again.rerender(truck(5));
    expect(going(again.container)).toBe(2);
  });
});

describe('a theme without the art', () => {
  it('gets no icon, truck, greeter or crew', () => {
    const { container } = render(
      <ThemeProvider value={{ ...HARVEST, assets: {} }}>
        <LiveIcon name="bell" />
        <Dock of="card-payments" status="behind" points={{ done: 3, total: 21 }} />
        <CrewMember adapter="codex" size={40} />
        <CrewGreeter />
      </ThemeProvider>,
    );
    expect(container.innerHTML).toBe('');
    expect(hasPictures({ ...HARVEST, assets: {} })).toBe(false);
    // Every theme that ships has its own.
    expect(THEMES.filter(hasPictures)).toHaveLength(THEMES.length);
  });
});

describe('a worker', () => {
  const actor = (a: Partial<Actor>) => ({ path: [], mood: 'none', place: 'queue', since: 3, age: 3, beat: 0.2, leaving: false, watched: null, ...a }) as Actor;
  it('has a pose for each thing it can be doing, one still picture each when nothing may move', () => {
    const still = [actor({}), actor({ place: 'reading' }), actor({ place: 'building' }), actor({ place: 'checking' }), actor({ mood: 'asks' }), actor({ mood: 'failed' }), actor({ mood: 'done' })].map((a) => poseOf(a, false));
    expect(still).toEqual([0, 11, 13, 15, 17, 19, 21]);
    for (let since = 0; since < 1; since += 0.05) expect(poseOf(actor({ path: [{ x: 1, y: 1 }], walked: since * 40 }), true)).toBeGreaterThanOrEqual(3);
  });

  it('jumps and faces you when you look, unless it is telling you something, and does neither where nothing may move', () => {
    const seen = (watched: number, a: Partial<Actor> = {}) => poseOf(actor({ place: 'building', watched, ...a }), true);
    expect(seen(0.1)).toBe(23);
    expect([0, 1, 2]).toContain(seen(2));
    // On its way somewhere, it stops for you.
    expect([0, 1, 2]).toContain(seen(2, { path: [{ x: 1, y: 1 }], walked: 3 }));
    expect([17, 18]).toContain(seen(2, { mood: 'asks' }));
    expect(poseOf(actor({ place: 'building', watched: 0.1 }), false)).toBe(13);
  });

  it('is decoration: the words beside it say what it shows', () => {
    const { container } = render(<CrewMember adapter="claude" state="failed" size={40} />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(container.textContent).toBe('');
  });
});
