/** The pixel view's plan and its movement (#697), with no canvas and no clock: the floor is moved on by hand. */
import { describe, expect, it } from 'vitest';
import { Floor, beatOf, seated, type CrateView } from '../src/pixel/engine.ts';
import { PIXELS, layoutFor, picturesAt, route, scaleFor, type Box } from '../src/pixel/layout.ts';
import { PLACES, type Place, type Worker } from '../src/pixel/where.ts';

const apart = (a: Box, b: Box) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
/** The widths the board is drawn at, from a phone to a wide screen. */
const PLANS = [300, 343, 736, 992, 1248, 1408, 1888].flatMap((css) => [3, 4].flatMap((bays) => (['pixels', 'pictures'] as const).map((art) => ({ css, bays, art, scale: scaleFor(css) }))));

describe.each(PLANS)('the plan at $css pixels with $bays columns, in $art', ({ css, bays, art, scale }) => {
  const w = Math.floor(css / scale);
  const l = layoutFor(w, bays, 40, scale, Infinity, art === 'pixels' ? PIXELS : picturesAt(w));
  it('keeps every bay and place inside the picture and off its neighbours', () => {
    const all: Box[] = [...l.bays, ...Object.values(l.stations)];
    for (const b of all) expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= l.w && b.y + b.h <= l.h).toBe(true);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
  });
  it('seats at least two at every place, each inside it, with room for a key', () => {
    for (const s of Object.values(l.stations)) {
      expect(s.seats.length).toBeGreaterThanOrEqual(2);
      for (const p of s.seats) expect(p.x > s.x && p.x < s.x + s.w && p.y > s.stand.y && p.y < s.y + s.h).toBe(true);
    }
    expect(l.room * scale).toBeGreaterThanOrEqual(50);
  });
  it('walks between any two places, in right angles in pixels, ending where it was going', () => {
    for (const a of PLACES)
      for (const b of PLACES) {
        const from = l.stations[a].seats[0]!;
        const to = l.stations[b].seats[1]!;
        let at = from;
        for (const p of route(l, from, to)) {
          if (art === 'pixels') expect(p.x === at.x || p.y === at.y).toBe(true);
          expect(p.x >= 0 && p.x <= l.w && p.y >= 0 && p.y <= l.h).toBe(true);
          at = p;
        }
        expect(at).toEqual(to);
      }
  });
});

const l = layoutFor(468, 3, 6, 3);
const crates: CrateView[] = [{ id: 'x', category: 'TODO', at: l.bays[0]!.cells[0]!, flagged: false, out: true }];
const worker = (place: Place, id = 'w'): Worker => ({ id, item: 'x', adapter: 'codex', agent: 'Codex', place, mood: 'none', step: 'Implement', now: '', since: '2026-12-01T09:00:00Z' });
const cat = () => 'TODO' as const;
/** Where one worker alone stands: in front of the furniture, whatever the seats. */
const middle = (p: Place) => ({ x: l.stations[p].stand.x, y: l.stations[p].seats[0]!.y });
const run = (f: Floor, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) f.step(1 / 30);
};

describe('the workers', () => {
  it('each keep a pace of their own', () => {
    const taps = (beat: number) => Array.from({ length: 300 }, (_, i) => beatOf({ since: i / 30, beat }, 2.5)).join('');
    expect(new Set([0, 0.25, 0.5, 0.75].map(taps)).size).toBe(4);
  });
  it('call for the faster picture only while something crosses the floor', () => {
    const f = new Floor(l, true, () => 0.5);
    f.set([worker('reading')], crates, cat);
    run(f, 1);
    expect(f.lively).toBe(false);
    f.set([worker('checking')], crates, cat);
    run(f, 1);
    expect(f.lively).toBe(true);
    run(f, 8);
    expect(f.lively).toBe(false);
    f.set([], crates, cat);
    expect(f.lively).toBe(true);
  });
  it('are in place when the board opens, with no walking in', () => {
    const f = new Floor(l, true);
    f.set([worker('reading')], crates, cat);
    expect(f.actors.get('w')).toMatchObject({ place: 'reading', path: [], ...middle('reading') });
  });
  it('stay a moment, then walk to where the run now is', () => {
    const f = new Floor(l, true, () => 0.5);
    f.set([worker('reading')], crates, cat);
    f.set([worker('checking')], crates, cat);
    run(f, 0.5);
    expect(f.actors.get('w')!.place).toBe('reading');
    run(f, 2);
    expect(f.actors.get('w')!.path.length).toBeGreaterThan(0);
    run(f, 6);
    expect(f.actors.get('w')).toMatchObject({ place: 'checking', path: [], ...middle('checking') });
  });
  it('go nowhere for work that changes back before they set off', () => {
    const f = new Floor(l, true);
    f.set([worker('reading')], crates, cat);
    f.set([worker('building')], crates, cat);
    run(f, 1);
    f.set([worker('reading')], crates, cat);
    run(f, 5);
    expect(f.actors.get('w')).toMatchObject({ place: 'reading', path: [] });
  });
  it('fetch the item of a run that starts, and carry it back when the run is gone', () => {
    const f = new Floor(l, true);
    f.set([], crates, cat);
    f.set([worker('building')], crates, cat);
    expect(f.actors.get('w')!.y).toBe(l.bays[0]!.lane);
    run(f, 8);
    f.set([], crates, cat);
    expect(f.actors.get('w')!.leaving).toBe(true);
    run(f, 8);
    expect(f.actors.size).toBe(0);
  });
  it('keep walking when only a crate on the racks changed', () => {
    const f = new Floor(l, true);
    f.set([worker('building')], crates, cat);
    f.set([], crates, cat);
    run(f, 0.5);
    const at = { x: f.actors.get('w')!.x, y: f.actors.get('w')!.y };
    f.resize(l);
    expect(f.actors.get('w')).toMatchObject({ leaving: true, ...at });
    f.resize(layoutFor(400, 3, 6, 3));
    expect(f.actors.size).toBe(0);
  });
  it('have their item with them until they put it back, and say when they have', () => {
    const f = new Floor(l, true);
    let home = 0;
    f.home = () => home++;
    f.set([worker('building')], crates, cat);
    f.set([], crates, cat);
    run(f, 0.5);
    expect([f.carries('x'), home]).toEqual([true, 0]);
    while (f.actors.get('w')?.path.length) f.step(1 / 30);
    expect([f.carries('x'), home]).toEqual([false, 1]);
  });
  it('turn round at once when their work is over, and show how it went where it is taken, not on the way', () => {
    const f = new Floor(l, true, () => 0.5);
    f.set([worker('reading')], crates, cat);
    f.set([worker('building')], crates, cat);
    while (!f.actors.get('w')!.path.length) f.step(1 / 30);
    run(f, 0.3);
    f.set([{ ...worker('finished'), mood: 'done' }], crates, cat);
    expect(f.actors.get('w')).toMatchObject({ place: 'finished', news: 'done' });
    f.step(1 / 30);
    const cheers = () => f.sparks.filter((k) => k.color === 'cheer').length;
    while (f.actors.get('w')!.path.length) {
      expect(cheers()).toBe(0);
      f.step(1 / 30);
    }
    run(f, 0.1);
    expect(cheers()).toBeGreaterThan(0);
  });
  it('step aside when somebody joins them, and back to the middle when they are alone again', () => {
    const f = new Floor(l, true);
    f.set([worker('you', 'a')], crates, cat);
    expect(f.actors.get('a')).toMatchObject(middle('you'));
    f.set([worker('you', 'a'), worker('you', 'b')], crates, cat);
    run(f, 8);
    expect(l.stations.you.seats).toContainEqual({ x: f.actors.get('a')!.x, y: f.actors.get('a')!.y });
    f.set([worker('you', 'a')], crates, cat);
    run(f, 8);
    expect(f.actors.get('a')).toMatchObject(middle('you'));
  });
  it('move their feet by how far they went, and pull away and up gently', () => {
    const f = new Floor(l, true, () => 0.5);
    f.set([worker('reading')], crates, cat);
    f.set([worker('checking')], crates, cat);
    run(f, 1.6);
    const a = f.actors.get('w')!;
    const steps: number[] = [];
    let at = { x: a.x, y: a.y };
    let walked = a.walked;
    for (let i = 0; i < 300; i++) {
      f.step(1 / 30);
      const went = Math.hypot(a.x - at.x, a.y - at.y);
      // A corner is walked round, so the feet may go a little further than the straight line.
      expect(a.walked - walked).toBeGreaterThanOrEqual(went - 1e-6);
      if (went > 0) steps.push(went);
      at = { x: a.x, y: a.y };
      walked = a.walked;
    }
    expect(steps[0]!).toBeLessThan(Math.max(...steps) * 0.7);
    expect(steps[steps.length - 1]!).toBeLessThan(Math.max(...steps) * 0.7);
  });
  it('appear in their place when the window grows enough to draw them, for their runs did not just start', () => {
    const small = layoutFor(180, 3, 4, 2, 6, picturesAt(180));
    const wide = layoutFor(368, 3, 4, 2, 6, picturesAt(368));
    const f = new Floor(small, true, () => 0.5);
    const three = ['a', 'b', 'c'].map((id) => worker('you', id));
    f.set(three, crates, cat);
    const drawn = new Set(f.actors.keys());
    expect(drawn.size).toBeLessThan(3);
    f.resize(wide);
    f.set(three, crates, cat);
    expect(f.actors.size).toBe(3);
    // Whoever was there may step over to make room; nobody new walks in.
    for (const a of f.actors.values()) if (!drawn.has(a.id)) expect(a).toMatchObject({ place: 'you', path: [] });
  });
  it('never share a seat', () => {
    const f = new Floor(l, true);
    f.set(['a', 'b', 'c', 'd'].map((id) => worker('you', id)), crates, cat);
    expect(new Set([...f.actors.values()].map((a) => `${a.x},${a.y}`)).size).toBe(4);
  });
  it('leave the last seat for the way to the rest when a place is full', () => {
    const seats = l.stations.you.seats.length;
    const many = Array.from({ length: seats + 3 }, (_, i) => worker('you', `w${i}`));
    expect(seated(many.slice(0, seats), l, 'you')).toHaveLength(seats);
    expect(seated(many, l, 'you')).toHaveLength(seats - 1);
  });
});

describe('with nothing allowed to move', () => {
  it('puts everyone in place at once, and lets no spark fly', () => {
    const f = new Floor(l, false);
    f.set([worker('reading')], crates, cat);
    f.set([{ ...worker('finished'), mood: 'done' }], crates, cat);
    expect(f.actors.get('w')).toMatchObject({ place: 'finished', path: [] });
    expect(f.sparks).toHaveLength(0);
    f.set([], crates, cat);
    expect(f.actors.size).toBe(0);
  });
  it('stops a walk part way at its end', () => {
    const f = new Floor(l, true);
    f.set([worker('reading')], crates, cat);
    run(f, 2);
    f.set([worker('finished')], crates, cat);
    run(f, 0.3);
    expect(f.actors.get('w')!.path.length).toBeGreaterThan(0);
    f.still();
    expect(f.actors.get('w')).toMatchObject({ place: 'finished', path: [], ...middle('finished') });
  });
});
