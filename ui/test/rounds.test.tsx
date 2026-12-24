// @vitest-environment jsdom
/** The crew on its rounds (#697): round the vehicle by itself, caught when you look, and still where nothing may move. Attendance is taken. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CrewMember } from '../src/components/crew.tsx';
import { DockPicture } from '../src/components/dock.tsx';
import { resetMotionChoice } from '../src/motion.ts';
import { FRONT, POSES, ROUND, Rounds, roundAt, seenAt, workerAt, WORKER, type Stand } from '../src/rounds.ts';
import { THEMES } from '../src/themes.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resetMotionChoice();
});
const DT = 0.04;
const lap = Array.from({ length: Math.floor(ROUND / DT) }, (_, i) => roundAt(i * DT, 'worried'));
/** The first moment of a round that `is`. */
const when = (is: (s: Stand) => boolean) => lap.findIndex(is) * DT;

describe('a round', () => {
  it('starts and ends at home, in the mood the sprint is in', () => {
    expect(roundAt(2, 'worried')).toMatchObject({ x: 0, pose: POSES.worried, behind: false });
    expect(roundAt(2, 'pleased').pose).toBe(POSES.pleased);
    expect(Math.abs(lap.at(-1)!.x)).toBeLessThan(0.13);
  });

  it('walks round the vehicle, looks it over, writes it down and gives it a tap', () => {
    const poses = new Set(lap.map((s) => s.pose));
    for (const p of [...POSES.look, ...POSES.close, ...POSES.tap, ...POSES.write, 0, 1, 2, 3, 4, 5, 6, 7]) expect(poses).toContain(p);
    expect(lap.some((s) => s.behind)).toBe(true);
    expect(lap.some((s) => s.tapped)).toBe(true);
    expect(roundAt(when((s) => s.tapped), 'worried').pose).toBeGreaterThanOrEqual(POSES.tap[0]);
  });

  it('never jumps from one place to another, and goes behind only past the vehicle\'s ends', () => {
    for (let i = 1; i < lap.length; i++) {
      expect(Math.abs(lap[i]!.x - lap[i - 1]!.x)).toBeLessThan(0.07);
      if (lap[i]!.behind !== lap[i - 1]!.behind) expect(lap[i]!.x > -0.05 || lap[i]!.x < -3.7).toBe(true);
    }
  });

  it('goes as far as its own vehicle is long, and keeps its place when that changes', () => {
    const r = new Rounds('wave', when((s) => s.pose === POSES.write[0]));
    r.reach(-5);
    expect(r.step(0).x).toBeCloseTo(-3.6, 1);
    let far = 0;
    for (let t = 0; t < ROUND; t += DT) far = Math.min(far, r.step(DT).x);
    expect(far).toBeCloseTo(-5, 1);
  });

  it('is out of your sight for less than three seconds', () => {
    expect(lap.filter((s) => s.behind).length * DT).toBeLessThan(3);
  });
});

describe('being looked at', () => {
  const at = (t: number) => new Rounds('worried', t);
  it('is a jump, then facing you for as long as you look', () => {
    const r = at(when((s) => s.pose === POSES.write[0]));
    const x = r.step(0).x;
    r.look(true);
    expect(r.step(0.1)).toMatchObject({ x, pose: POSES.startled });
    expect(r.step(0).hop).toBeGreaterThan(0);
    for (let t = 0; t < 12; t += DT) {
      const s = r.step(DT);
      expect(s.x).toBe(x);
      if (t > 0.5) expect([POSES.stand, POSES.blink, POSES.wave, POSES.glance]).toContain(s.pose);
    }
  });

  it('brings one out from behind the vehicle, since nobody would see its face there', () => {
    const r = at(when((s) => s.behind && s.x > -1));
    r.look(true);
    for (let t = 0; t < 0.4; t += DT) r.step(DT);
    expect(r.step(DT)).toMatchObject({ x: 0, behind: false });
  });

  it('comes out clear of the front, never through it, when caught stepping round the far end', () => {
    const r = at(when((s) => s.behind && s.x < FRONT + 0.05));
    r.look(true);
    for (let t = 0; t < 0.6; t += DT) expect(r.step(DT).x).toBeLessThan(FRONT + 0.1);
    expect(r.step(DT).behind).toBe(false);
  });

  it('ends a moment after you look away, and it goes on from where it was', () => {
    const r = at(when((s) => s.pose === POSES.close[0]));
    const x = r.step(0).x;
    r.look(true);
    r.step(1);
    r.look(false);
    expect(r.step(0.1).pose).toBeGreaterThanOrEqual(POSES.startled);
    r.step(0.9);
    expect(r.step(DT)).toMatchObject({ x });
    expect(POSES.close).toContain(r.step(DT).pose);
  });

  it('startles an agent at work, and one already facing you goes on with what it was saying', () => {
    expect(workerAt(3, 'working', null).pose).toBeGreaterThanOrEqual(WORKER.working[0]);
    expect(workerAt(3, 'working', 0.1).pose).toBe(WORKER.startled);
    expect([...WORKER.idle, WORKER.blink]).toContain(workerAt(3, 'working', 2).pose);
    expect(WORKER['needs-you']).toContain(workerAt(3, 'needs-you', 2).pose);
    expect(seenAt(0.42).hop).toBe(0);
  });
});

describe('on the screen', () => {
  const points = { done: 3, total: 10 };
  /** Runs the frames a second and a half would have. */
  function frames(reduce: boolean) {
    let now = 1000;
    let waiting: FrameRequestCallback[] = [];
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }));
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => waiting.push(f));
    return (s: number) => {
      for (const end = now + s * 1000; now < end; now += 41) {
        const go = waiting;
        waiting = [];
        for (const f of go) f(now);
      }
      return waiting.length;
    };
  }

  it('it moves by itself, faces you when its card is reached, and nobody draws once it is gone', async () => {
    const run = frames(false);
    const { container, unmount } = render(
      <article data-crew-host="">
        <DockPicture of="a" status="behind" points={points} />
      </article>,
    );
    const crew = container.querySelector<HTMLElement>('[data-crew-rounds]')!;
    const places = new Set<string>();
    for (let i = 0; i < 24; i++) {
      run(1);
      places.add(crew.style.transform);
    }
    expect(places.size).toBeGreaterThan(5);
    const card = container.querySelector('article')!;
    vi.spyOn(card, 'matches').mockImplementation((s: string) => s === ':hover');
    await act(async () => void card.dispatchEvent(new Event('pointerenter')));
    expect(crew.hasAttribute('data-seen')).toBe(true);
    run(1.5);
    const held = crew.style.transform;
    run(2);
    expect(crew.style.transform).toBe(held);
    unmount();
    run(0.2);
    expect(run(0.2)).toBe(0);
  });

  it('is one still picture where nothing may move', () => {
    const run = frames(true);
    const { container } = render(
      <>
        <DockPicture of="a" status="behind" points={points} />
        <CrewMember adapter="claude" state="working" size={40} />
      </>,
    );
    const before = container.innerHTML;
    expect(run(2)).toBe(0);
    expect(container.innerHTML).toBe(before);
  });
});

describe.each(THEMES.map((t) => [t.name, t] as const))('the crew of %s', (name, theme) => {
  it('has every pose, on a sheet small enough to be fetched before anybody notices', () => {
    for (const [key, w, h, most] of [['crewRounds', 1296, 864, 136], ['floorWorkerClaude', 864, 576, 90], ['floorWorkerNone', 864, 576, 90]] as const) {
      const file = join(import.meta.dirname, '..', 'themes', name, theme.assets[key]!);
      const b = readFileSync(file);
      expect([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], key).toEqual([w, h]);
      expect(statSync(file).size, key).toBeLessThan(most * 1024);
    }
  });
});
