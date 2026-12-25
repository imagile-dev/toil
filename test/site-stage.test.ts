import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { describe, expect, it } from 'vitest';

/**
 * The rules behind the site's 3D pieces (#697): who gets them, and how the runner walks. The
 * modules are read as text with their types taken off, because importing one would load the site's tsconfig, which needs
 * site/'s own install. None of them imports anything, so each stands alone, as witnesses are asked to.
 */
const load = (name: string) => import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(readFileSync(new URL(`../site/src/scripts/stage/${name}.ts`, import.meta.url), 'utf8')))}`);
const gate = await load('gate');
const w = await load('walk');

describe('the gate', () => {
  const fine = { reducedMotion: false, stopped: false, saveData: false, width: 1440, cores: 8 };
  it('lets a wide, quick machine with nothing turned off through', () => {
    expect(gate.admits(fine)).toBe(true);
    expect(gate.admits({ ...fine, width: 1024, cores: 4 })).toBe(true);
    expect(gate.admits({ ...fine, cores: undefined })).toBe(true);
  });
  it.each([['reduced motion', { reducedMotion: true }], ['"Stop motion"', { stopped: true }], ['data saver', { saveData: true }], ['a phone', { width: 375 }], ['anything narrower than a laptop', { width: 1023 }], ['two cores', { cores: 2 }]])('keeps the still for %s', (_, change) => {
    expect(gate.admits({ ...fine, ...change })).toBe(false);
  });
});

describe('the runner', () => {
  const small = { 'a small map': { ask: -5.2, reach: 5.2, badge: 0.76 }, 'the full map': { ask: -2.9, reach: 2.9, badge: 0.76 } };
  /** The home page from 1280px up, where he is big on the asking side and `away` on the other. */
  const big = { ask: -1.71, reach: 1.83, badge: 0.38, away: 0.46 };
  const tracks = { ...small, 'the home page': big };
  const build = { face: 0.8, legL: -0.7, legR: 0.7, hip: 0.46, leg: 0.69 };
  const FRAME = 1 / 60;
  /** Walks him until he is where he was sent, and says how long it took. */
  const arrive = (me: { to: unknown }, track: object) => {
    let s = 0;
    for (; me.to && s < 10; s += FRAME) w.walk(me, track, FRAME);
    return s;
  };

  it.each(Object.entries(tracks))('crosses the wire of %s in under two seconds and stops on the mark', (_, track) => {
    const me = w.newWalker(track);
    w.send(me, track, 'reach');
    const s = arrive(me, track);
    expect(s).toBeGreaterThan(1);
    expect(s).toBeLessThan(2);
    expect(me.x).toBe(track.reach);
    for (let t = 0; t < 2; t += FRAME) w.walk(me, track, FRAME);
    expect(w.settled(me)).toBe(true);
  });

  it.each(Object.entries(small))('is hidden by the badge on %s before he reaches it', (_, track) => {
    // 1.75 of his lengths from feet to hat, his feet on the wire that meets the badge halfway up.
    expect(w.depth(track.badge + 0.5, track)).toBe(w.FAR);
    expect(w.FAR * 1.75).toBeLessThan(track.badge);
    expect(w.depth(track.ask, track)).toBe(1);
  });

  it('is big where there is room for him, and small past the badge, with no step between', () => {
    expect(w.depth(big.ask, big)).toBe(1);
    expect(w.depth(0, big)).toBe(w.FAR);
    expect(w.depth(big.reach, big)).toBeCloseTo(big.away, 2);
    for (let x = big.ask; x < big.reach; x += 0.01) expect(Math.abs(w.depth(x + 0.01, big) - w.depth(x, big))).toBeLessThan(0.02);
  });

  it.each(Object.entries(tracks))('never jumps and never queues on %s, however often somebody changes their mind', (_, track) => {
    const me = w.newWalker(track);
    let before = me.x;
    for (let i = 0; i < 600; i++) {
      if (i % 7 === 0) w.send(me, track, i % 2 ? 'ask' : 'reach');
      w.walk(me, track, FRAME);
      expect(Math.abs(me.x - before)).toBeLessThan(0.25);
      expect(Object.values(w.posture(me, build)).flatMap((n) => Object.values(n as object)).every(Number.isFinite)).toBe(true);
      before = me.x;
    }
    // One trip is left, to the last place asked for.
    w.send(me, track, 'ask');
    expect(arrive(me, track)).toBeLessThan(2.5);
    expect(me.x).toBe(track.ask);
  });

  it('comes back from a sleeping tab where he was', () => {
    const track = small['a small map'];
    const me = w.newWalker(track);
    w.send(me, track, 'reach');
    w.walk(me, track, 3600);
    expect(me.x - track.ask).toBeLessThan(0.1);
  });

  it('keeps a foot on the wire at every step, and both off it only between them', () => {
    const track = small['a small map'];
    const me = w.newWalker(track);
    w.send(me, track, 'reach');
    let off = 0;
    for (let i = 0; i < 110; i++) {
      w.walk(me, track, FRAME);
      const p = w.posture(me, build);
      const lowest = build.hip + p.hero.y - build.leg * Math.max(Math.cos(p.legL.rx + build.legL), Math.cos(p.legR.rx + build.legR));
      expect(Math.abs(lowest)).toBeLessThan(0.21);
      if (lowest > 0.05) off++;
    }
    expect(off).toBeGreaterThan(10);
  });

  it('raises one hand to wave, faces you, and puts it down again', () => {
    const track = small['a small map'];
    const me = w.newWalker(track);
    const down = w.posture(me, build).armR.rx;
    w.wave(me, 1.5);
    let up = down;
    const sides = [];
    for (let t = 0; t < 1.5; t += FRAME) {
      w.walk(me, track, FRAME);
      const { armR } = w.posture(me, build);
      up = Math.min(up, armR.rx);
      sides.push(armR.ry);
      expect(w.settled(me)).toBe(false);
    }
    expect(up).toBeLessThan(-1.2);
    expect(Math.max(...sides.slice(40)) - Math.min(...sides.slice(40))).toBeGreaterThan(0.4);
    expect(Math.abs(me.face[0])).toBeLessThan(0.3);
    for (let t = 0; t < 3; t += FRAME) w.walk(me, track, FRAME);
    expect(w.settled(me)).toBe(true);
    expect(w.posture(me, build).armR.rx).toBeCloseTo(down, 1);
  });

  it('strolls a level floor at one size, and at the pace he was given', () => {
    const track = { ask: -4, reach: 4, badge: 0, pace: 2 };
    const me = w.newWalker(track);
    for (const x of [-4, -1, 0, 4]) {
      expect(w.out(x, track)).toBe(1);
      expect(w.depth(x, track)).toBe(1);
    }
    w.send(me, track, 'reach');
    const s = arrive(me, track);
    expect(s).toBeGreaterThan(4);
    expect(s).toBeLessThan(5.5);
    expect(me.x).toBe(track.reach);
  });

  it('crouches before he goes, and leans into it', () => {
    const track = small['a small map'];
    const me = w.newWalker(track);
    w.send(me, track, 'reach');
    w.walk(me, track, 0.05);
    w.walk(me, track, 0.05);
    expect(me.x).toBe(track.ask);
    expect(me.tall[0]).toBeLessThan(0.95);
    for (let i = 0; i < 12; i++) w.walk(me, track, FRAME);
    expect(me.lean[0]).toBeLessThan(-0.15);
  });
});
