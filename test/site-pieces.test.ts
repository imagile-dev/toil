import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readModels } from '../ui/src/live-icons/model.js';
import { cordLine, LOWEST, THICK, type Point } from '../site/src/scripts/stage/cord.js';
import { gesture, GESTURES } from '../site/src/scripts/stage/gestures.js';
import models from '../site/src/scripts/stage/models.json' with { type: 'json' };
import { blend, mover, type At, type Pose } from '../site/src/scripts/stage/motion.js';
import { ARM_DOWN, PLUG_MS, plugMove, SOCKETS } from '../site/src/scripts/stage/switchboard.js';
import { flip, FLIP_MS, MOVES, resting, send, verdict, VERDICT, type Outcome } from '../site/src/scripts/stage/write-gate.js';

/**
 * The switchboard's and the write gate's moves (#697), checked as what they are: pure functions of time. Each starts
 * where the stage is, ends where the models say, and never jumps, a press in the middle of another included. Filming them shows
 * whether they are any good; this only certifies that nobody teleported on company time.
 */

type Values = Record<string, number>;
const rest = { size: 1, high: 1 } as Values;
const value = (pose: Pose, part: string, key: string) => (pose[part] as Values | undefined)?.[key] ?? rest[key] ?? 0;
const HIDDEN = .01;

/** The largest change in anything a person can see between two poses. The belt is left out: its slats repeat, so it wraps. */
function step(a: Pose, b: Pose): { by: number; what: string } {
  let most = { by: 0, what: '' };
  for (const part of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (part === 'belt') continue;
    const holder = part === 'mark' ? 'parcel' : part;
    if (value(a, holder, 'size') < HIDDEN || value(b, holder, 'size') < HIDDEN) continue;
    for (const key of new Set([...Object.keys(a[part] ?? {}), ...Object.keys(b[part] ?? {})])) {
      const by = Math.abs(value(a, part, key) - value(b, part, key));
      if (!(by <= most.by)) most = { by, what: `${part}.${key}` };
    }
  }
  return most;
}
/** Walks a move a millisecond at a time. */
function smooth(ms: number, at: At) {
  for (let i = 1; i <= ms; i++) {
    const { by, what } = step(at((i - 1) / ms), at(i / ms));
    expect(by, `${what} at ${i} ms`).toBeLessThan(.045);
  }
}
const same = (a: Pose, b: Pose) => expect(step(a, b), JSON.stringify([a, b])).toEqual({ by: expect.closeTo(0, 3), what: expect.any(String) });

const file = readFileSync(join(import.meta.dirname, '..', 'site', 'public', '3d', 'kit.bin'));
/** The kinds of tool on /connect/. The site's own module, read as Vite reads it: this package's compiler has no such build step. */
const { reach } = (await import(new URL('../site/src/data/map.ts', import.meta.url).href)) as { reach: Array<{ id: string }> };
const kit = readModels(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);

describe('the switchboard', () => {
  it('has a socket and a lamp for every kind of tool on /connect/', () => {
    expect(SOCKETS).toBe(reach.length);
    const names = kit.icons.switchboard!.map((p) => p.n);
    for (let i = 1; i <= reach.length; i++) expect(names).toEqual(expect.arrayContaining([`socket${i}`, `lamp${i}`]));
  });

  it('puts the plug in the socket it was asked for, and lights that lamp alone', () => {
    const part = (n: string) => kit.icons.switchboard!.find((p) => p.n === n)!;
    for (let i = 0; i < SOCKETS; i++) {
      const end = plugMove({}, i).at(1);
      const [plug, rack, socket] = [part('plug'), part('rack'), part(`socket${i + 1}`)];
      expect(plug.up).toBe(rack.up);
      expect(plug.t[0] + end.plug!.x!).toBeCloseTo(rack.t[0] + socket.t[0], 2);
      expect(plug.t[1] + end.plug!.y!).toBeCloseTo(rack.t[1] + socket.t[1], 2);
      for (let j = 0; j < SOCKETS; j++) expect(end[`lamp${j + 1}`]!.size).toBeCloseTo(j === i ? models.shown : 1);
    }
  });

  it('starts where the plug is, from his hand, another socket or mid-air, and never jumps', () => {
    const froms: Pose[] = [{}, plugMove({}, 0).at(1), plugMove({}, 7).at(1), plugMove({}, 2).at(.45)];
    for (const from of froms) for (const i of [0, 3, 6]) {
      const move = plugMove(from, i);
      same(move.at(0), from);
      smooth(move.ms, move.at);
    }
  });

  it('leaves the crate as it found him, with his plug arm let down', () => {
    const end = plugMove({}, 5).at(1);
    same({ hero: end.hero!, armR: end.armR!, armL: end.armL!, eyes: end.eyes!, rack: end.rack! }, { armR: { ...ARM_DOWN } });
  });

  it('keeps the cord on the plug and on the cabinet, and off the floor, all the way through a throw', () => {
    const part = (n: string) => kit.icons.switchboard!.find((p) => p.n === n)!;
    const [plug, rack] = [part('plug'), part('rack')];
    const sum = (...all: Array<readonly number[]>) => [0, 1, 2].map((i) => all.reduce((n, p) => n + p[i]!, 0)) as unknown as Point;
    for (const from of [{}, plugMove({}, 4).at(1)] as Pose[]) for (let i = 0; i < SOCKETS; i++) for (let t = 0; t <= 1; t += .05) {
      const now = plugMove(from, i).at(t).plug!;
      const ry = now.ry ?? 0;
      const back = models.cord.plug[2]!;
      const out: Point = [Math.sin(ry), 0, Math.cos(ry)];
      const start = sum(plug.t, [now.x ?? 0, now.y ?? 0, now.z ?? 0], out.map((n) => n * back));
      const end = sum(rack.t, models.cord.rack);
      const line = cordLine(start, out, end, [0, 0, 1]);
      expect(Math.hypot(...sum(line[0]!, start.map((n) => -n)))).toBeLessThan(.001);
      expect(Math.hypot(...sum(line.at(-1)!, end.map((n) => -n)))).toBeLessThan(.001);
      expect(Math.min(...line.map((p) => p[1]))).toBeGreaterThan(LOWEST - THICK);
    }
  });

  it('knows where every socket and lamp is in the still, so the page can light one', () => {
    const spots = models.spots as Record<string, number[]>;
    for (let i = 1; i <= SOCKETS; i++) for (const name of [`socket${i}`, `lamp${i}`]) {
      expect(spots[name], name).toHaveLength(2);
      for (const share of spots[name]!) expect(share > 0 && share < 1, name).toBe(true);
    }
    expect(spots.lamp3![1]).toBeLessThan(spots.socket3![1]!);
  });
});

describe('the write gate', () => {
  it('decides as toil does', () => {
    for (const writes of [true, false]) expect(verdict('read', writes)).toBe('read');
    expect(verdict('change', false)).toBe('writesOff');
    expect(verdict('change', true)).toBe('written');
  });

  it('starts at rest, ends on the pose its still picture shows, and never jumps', () => {
    for (const [name, move] of Object.entries(MOVES)) {
      same(move.at(0), resting(name !== 'stopped'));
      same({ ...move.at(1), belt: {} }, models.poses.gate[name as keyof typeof MOVES] as Pose);
      smooth(move.ms, move.at);
    }
  });

  it('lights one lamp, and not before the verdict', () => {
    for (const [name, lit, dark, at] of [['read', 'lampG', 'lampR', VERDICT.read], ['stopped', 'lampR', 'lampG', VERDICT.stopped], ['passed', 'lampG', 'lampR', VERDICT.written]] as const) {
      expect(value(MOVES[name].at(at), lit, 'size')).toBeCloseTo(1);
      expect(value(MOVES[name].at(1), lit, 'size')).toBeCloseTo(models.shown);
      expect(value(MOVES[name].at(1), dark, 'size')).toBe(1);
    }
  });

  it('clears the belt before the next one, without a jump', () => {
    const sent: Array<[Outcome, boolean]> = [['read', true], ['read', false], ['writesOff', false], ['written', true]];
    for (const [was, on] of sent) for (const [next, writes] of sent.filter((s) => s[1] === on)) for (const t of [1, .5]) {
      const before = send(was, resting(on), on);
      const move = send(next, before.at(t), writes);
      expect(move.verdict).toBeLessThan(move.ms);
      same(move.at(0), before.at(t));
      smooth(move.ms, move.at);
    }
  });

  it('moves the barrier with the switch, from wherever things are, and leaves it there', () => {
    for (const writes of [true, false]) for (const from of [resting(!writes), send(writes ? 'writesOff' : 'written', resting(!writes)).at(1)]) {
      const move = flip(from, writes);
      expect(move.ms).toBe(FLIP_MS);
      same(move.at(0), from);
      same(move.at(1), resting(writes));
      smooth(move.ms, move.at);
    }
  });

  it('keeps the barrier down for a read through a read-only connection, and brings the read back all the same', () => {
    const move = send('read', resting(false), false);
    for (let t = 0; t <= 1; t += .1) expect(move.at(t).barrier!.rx).toBeCloseTo(resting(false).barrier!.rx!);
    expect(value(move.at(1), 'lampG', 'size')).toBeCloseTo(models.shown);
  });
});

describe('what the crate does when nobody is asking', () => {
  it('leaves everything as it found it, and never jumps', () => {
    for (const from of [{}, resting(false), MOVES.passed.at(1), plugMove({}, 3).at(1)] as Pose[]) for (const name of Object.keys(GESTURES) as (keyof typeof GESTURES)[]) {
      const move = gesture(from, name);
      same(move.at(0), from);
      same(move.at(1), from);
      smooth(move.ms, move.at);
    }
  });
});

describe('a press in the middle of a move', () => {
  /** A player whose clock is the test's own. */
  function stage() {
    let now: { ms: number; at: At; done: () => void } | undefined;
    return {
      play: (ms: number, at: At) => { now?.done(); return new Promise<void>((done) => { now = { ms, at, done }; }); },
      show: (ms: number) => now!.at(Math.min(1, ms / now!.ms)),
      finish: () => now!.done(),
    };
  }

  it('takes over from where things are, smoothly, and the first press never finishes', async () => {
    const s = stage();
    const go = mover(s);
    const first = go((from) => plugMove(from, 0));
    const before = s.show(PLUG_MS * .5);
    const second = go((from) => plugMove(from, 6));
    let last = s.show(0);
    same(last, before);
    for (let ms = 1; ms <= PLUG_MS; ms++) {
      const pose = s.show(ms);
      expect(step(last, pose).by, `${step(last, pose).what} at ${ms} ms`).toBeLessThan(.045);
      last = pose;
    }
    same(last, plugMove({}, 6).at(1));
    s.finish();
    expect(await first).toBe(false);
    expect(await second).toBe(true);
  });

  it('keeps up with somebody leaning on the button', () => {
    const s = stage();
    const go = mover(s);
    let last: Pose = {};
    for (let press = 0; press < 60; press++) {
      void go((from) => send(press % 3 ? 'written' : 'read', from));
      for (let ms = 0; ms < 70; ms++) {
        const pose = s.show(ms);
        expect(step(last, pose).by, `${step(last, pose).what}, press ${press}, ${ms} ms`).toBeLessThan(.045);
        last = pose;
      }
    }
  });

  it('blends a part one pose leaves out as at rest', () => {
    expect(blend({ a: { x: 1 } }, { b: { size: 3 } }, .5)).toEqual({ a: { x: .5 }, b: { size: 2 } });
  });
});
