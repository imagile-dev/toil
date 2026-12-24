/**
 * Sprawl's floor (#697): a back room in the megacity, by neon or at dawn. The worker is a netrunner in a hood the colour
 * of its agent and a visor that never comes off, and work is data: a locked shard, a shard running, a shard delivered.
 * Access is by invitation, retina scan and a form in triplicate, in ascending order of difficulty.
 */

import type { Painter } from '../paint.ts';
import type { Station } from '../layout.ts';
import { grounds, noise, racks, screen, tiles, type Stuff } from './kit.ts';
import type { Scheme, ThemeArt } from './types.ts';

const SLAB: Stuff = { line: '#0b0a1c', fill: '#3a3560', hi: '#6a62a3', lo: '#262247' };
const PLATE: Stuff = { line: '#0b0a1c', fill: '#575a7d', hi: '#8f93bd', lo: '#3d3f5e' };
const PINK = '#ff3d9a';
const CYAN = '#2ff3ff';
const LIME = '#8dff6a';
const AMBER = '#ffc14d';

const STREET = {
  light: { wall: '#c9bfdc', back: '#a99cc6', a: '#d8cfe4', b: '#cdc3dd', seam: '#b3a7cb', pad: '#beb2d4', line: '#d1277b', wet: '#efe7f7', foot: '#544a77' },
  dark: { wall: '#0d0b20', back: '#090717', a: '#14112b', b: '#110e26', seam: '#0a0818', pad: '#1b173a', line: '#c22a78', wet: '#2b2560', foot: '#04030b' },
} as const;

/** A neon tube: the line, and its light on what is behind it. A tired one flickers. */
function neon(p: Painter, x: number, y: number, w: number, h: number, color: string, on = true) {
  if (on) p.r(x - 1, y - 1, w + 2, h + 2, color, 0.28);
  p.r(x, y, w, h, color, on ? 1 : 0.35);
}

const stations: Record<Station['place'], (p: Painter, x: number, y: number, t: number, busy: boolean, scheme: Scheme) => void> = {
  // The turnstile: take a number.
  queue(p, x, y, t, busy) {
    p.box(x - 12, y - 28, 24, 9, SLAB.line, '#120f28', SLAB.hi);
    const n = busy ? Math.floor(t * 0.7) % 3 : 0;
    for (let i = 0; i < 3; i++) p.r(x - 9 + i * 7, y - 25, 4, 3, AMBER, i <= n ? 1 : 0.3);
    p.r(x - 1, y - 19, 2, 5, SLAB.line);
    for (const px of [x - 20, x - 3, x + 14]) {
      p.box(px, y - 14, 7, 14, PLATE.line, PLATE.fill, PLATE.hi, PLATE.lo);
      p.r(px + 2, y - 11, 3, 2, px === x - 3 && busy ? LIME : PINK);
    }
    neon(p, x - 13, y - 8, 10, 1, CYAN);
    neon(p, x + 4, y - 8, 10, 1, CYAN);
  },
  // A wall of terminals, all of them talking.
  reading(p, x, y, t, busy) {
    p.box(x - 21, y - 28, 42, 21, SLAB.line, SLAB.fill, SLAB.hi);
    screen(p, x - 19, y - 26, 15, 9, '#0b0a1c', '#07131f', [CYAN, '#b9fbff'], t, busy);
    screen(p, x - 3, y - 26, 10, 9, '#0b0a1c', '#1a0716', [PINK, '#ffb3d6'], t + 3, busy);
    screen(p, x + 8, y - 26, 11, 9, '#0b0a1c', '#0a1607', [LIME], t + 5, busy);
    screen(p, x - 19, y - 16, 9, 8, '#0b0a1c', '#0a1607', [LIME], t + 1, busy);
    screen(p, x - 9, y - 16, 18, 8, '#0b0a1c', '#07131f', [CYAN, '#ffffff', PINK], t + 2, busy);
    screen(p, x + 10, y - 16, 9, 8, '#0b0a1c', '#1b1204', [AMBER], t + 4, busy);
    p.box(x - 18, y - 7, 36, 4, PLATE.line, PLATE.hi, undefined, PLATE.fill);
    for (let i = 0; i < 8; i++) p.r(x - 14 + i * 3 + (i > 3 ? 4 : 0), y - 6, 2, 1, SLAB.line);
    for (const lx of [x - 16, x + 13]) p.r(lx, y - 3, 3, 3, PLATE.line);
  },
  // The rig: a stack of iron, its fans, and every cable it ever needed.
  building(p, x, y, t, busy) {
    p.box(x - 20, y - 26, 16, 26, SLAB.line, SLAB.fill, SLAB.hi, SLAB.lo);
    for (let i = 0; i < 5; i++) {
      p.r(x - 18, y - 24 + i * 5, 12, 3, '#120f28');
      for (let k = 0; k < 4; k++) p.r(x - 17 + k * 3, y - 23 + i * 5, 1, 1, busy ? (noise(k + Math.floor(t * 7), i) > 0.45 ? LIME : PINK) : '#4d477f');
    }
    p.box(x - 2, y - 24, 22, 14, SLAB.line, PLATE.fill, PLATE.hi);
    for (const fx of [x + 3, x + 14]) {
      p.box(fx - 4, y - 22, 9, 9, SLAB.line, '#120f28');
      const s = busy ? Math.floor(t * 14) % 2 : 0;
      p.r(fx, y - 21, 1, 7, s ? CYAN : '#5b58a0');
      p.r(fx - 3, y - 18, 7, 1, s ? '#5b58a0' : CYAN);
    }
    p.box(x - 1, y - 10, 21, 4, PLATE.line, PLATE.hi, undefined, PLATE.fill);
    for (const lx of [x + 1, x + 16]) p.r(lx, y - 6, 2, 6, PLATE.line);
    for (const [i, c] of [PINK, CYAN, AMBER].entries()) {
      p.r(x - 5 + i, y - 8 + i * 2, 5 + i * 3, 1, c);
      p.r(x + i * 4, y - 8 + i * 2, 1, 8 - i * 2, c);
    }
  },
  // The gate: a wall of ice, and only what is clean goes through it.
  checking(p, x, y, t, busy) {
    for (const px of [x - 19, x + 13]) {
      p.box(px, y - 28, 6, 28, PLATE.line, PLATE.fill, PLATE.hi, PLATE.lo);
      p.r(px + 2, y - 26, 2, 3, busy ? LIME : AMBER);
    }
    p.box(x - 19, y - 28, 38, 4, PLATE.line, PLATE.fill, PLATE.hi);
    p.r(x - 13, y - 24, 26, 24, CYAN, busy ? 0.18 : 0.1);
    for (let i = 0; i < 5; i++) {
      const by = y - 22 + ((i * 5 + (busy ? t * 7 : 0)) % 21);
      p.r(x - 13, by, 26, 1, i % 2 ? CYAN : PINK, 0.85);
    }
    p.box(x - 5, y - 15, 10, 9, SLAB.line, '#120f28', PINK);
    p.r(x - 3, y - 18, 1, 4, PINK);
    if (!busy || t % 3 < 2) p.r(x + 2, y - 18, 1, 4, PINK);
    p.r(x - 3, y - 19, 6, 1, PINK);
    p.r(x - 1, y - 12, 2, 3, CYAN);
  },
  // The fixer's booth. The fixer is you.
  you(p, x, y, t, busy) {
    p.box(x - 21, y - 20, 42, 20, SLAB.line, SLAB.fill, SLAB.hi);
    p.r(x - 19, y - 12, 38, 6, '#120f28');
    const on = t === 0 || !busy || t % 2.8 > 0.14;
    // An eye over the counter in neon: somebody is expecting you.
    neon(p, x - 7, y - 27, 14, 1, PINK, on);
    neon(p, x - 7, y - 21, 14, 1, PINK, on);
    for (const [dx, dy] of [[-9, 26], [8, 26], [-9, 23], [8, 23], [-11, 24], [10, 24]] as const) p.r(x + dx, y - dy, 2, 1, PINK, on ? 1 : 0.35);
    neon(p, x - 2, y - 26, 4, 4, CYAN, on);
    p.box(x - 13, y - 17, 8, 12, '#2a0a1c', '#8a1f56', '#c7407f');
    p.box(x + 5, y - 17, 8, 12, '#2a0a1c', '#8a1f56', '#c7407f');
    p.box(x - 21, y - 9, 42, 9, SLAB.line, '#8a1f56', '#d24a8c', '#5c1238');
    for (let i = 0; i < 6; i++) p.r(x - 18 + i * 7, y - 6, 1, 4, '#5c1238');
    p.box(x - 3, y - 12, 5, 4, SLAB.line, AMBER, '#ffe3a6');
    p.box(x + 14, y - 13, 4, 5, SLAB.line, CYAN);
  },
  // The drop: a wall of lockers, the paid ones lit.
  finished(p, x, y, t, busy) {
    p.box(x - 20, y - 27, 40, 27, PLATE.line, PLATE.lo, PLATE.hi);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const full = noise(i + 2, j + 3) > 0.4;
        const bx = x - 18 + i * 9;
        const by = y - 25 + j * 8;
        p.box(bx, by, 9, 8, PLATE.line, full ? '#173a2c' : PLATE.fill, full ? LIME : PLATE.hi);
        p.r(bx + 6, by + 3, 1, 2, full ? LIME : PINK);
        if (full) {
          p.r(bx + 2, by + 4, 1, 1, LIME);
          p.r(bx + 3, by + 5, 1, 1, LIME);
          p.r(bx + 4, by + 3, 1, 2, LIME);
        }
        if (busy && full && Math.floor(t * 2) % 5 === i) p.r(bx + 1, by + 1, 7, 6, LIME, 0.35);
      }
  },
};

const HOOD = ['.....dddddd.....', '....dAAaaAAd....', '...dAAaaAAAAd...', '..dAAaAAAAAAAd..', '..dAAAoooooooo..', '..dAAooooooooo..'] as const;
const COAT = ['..dAAossssssoo..', '..dAAAossssood..', '...dAAAooooAd...', '..occAAAAAAAcco.', '..occcAcccAccco.', '..ocgcAcccAcgco.', '..ocgccccccccco.'] as const;

export const sprawl: ThemeArt = {
  worker: {
    body: [...HOOD, '..dAAovvvvvvvo..', ...COAT],
    blink: [...HOOD, '..dAAoVVvvVVVo..', ...COAT],
    legs: {
      stand: ['...occcoocco....', '...occo.occo....', '...occo.occo....', '...ogggooggg....'],
      stepA: ['...occcoocco....', '..occo...occo...', '.occo....occo...', '.oggg....oggg...'],
      stepB: ['...occccco......', '....occcco......', '.....occo.......', '.....ogggg......'],
    },
    palette: { o: '#15122e', c: '#4d4788', g: '#7f7ac0', s: '#d9a07a', v: '#2ff3ff', V: '#ffffff' },
    hand: '#d9a07a',
  },
  items: {
    TODO: ['..oooooooo..', '.ohhggggggo.', '.ohooooooGo.', '.ogoPPPPoGo.', '.ogoPoopoGo.', '.ogoPPPPoGo.', '.ogoPppPoGo.', '.ogooooooGo.', '.oggggggGGo.', '.okokokokoo.', '..oooooooo..'],
    IN_PROGRESS: ['..oooooooo..', '.oCCCCCCCCo.', '.oCooooooCo.', '.oCoccccoCo.', '.oCoCwwcoCo.', '.oCocccwoCo.', '.oCowwccoCo.', '.oCooooooCo.', '.oCCCCCCCCo.', '.ockckckcko.', '..oooooooo..'],
    DONE: ['..oooooooo..', '.oLLLLLLLLo.', '.oLooooooLo.', '.oLoooolLLo.', '.oLooollLLo.', '.oLllolloLo.', '.oLolllooLo.', '.oLoolooolo.', '.oLLLLLLLLo.', '.olklklklko.', '..oooooooo..'],
    UNKNOWN: ['..oooooooo..', '.ouuuuuuuuo.', '.ouukkkkuuo.', '.oukkuukkuo.', '.ouuuuukkuo.', '.ouuuukkuuo.', '.ouuukkuuuo.', '.ouuuuuuuuo.', '.ouuukkuuuo.', '.ouuuuuuuuo.', '..oooooooo..'],
  },
  itemPalette: () => ({ o: '#0b0a1c', g: '#6a62a3', h: '#a9a2e0', G: '#453f75', k: '#c9a44a', P: '#ff3d9a', p: '#8a1f56', c: '#1398b3', C: '#2ff3ff', w: '#d6fdff', L: '#3fae5a', l: '#a4ff86', u: '#8b88a6' }),
  gap: { light: '#3a2f63', dark: '#8d88c4' },
  back(p, l, scheme) {
    const c = STREET[scheme];
    p.r(0, 0, l.w, l.floor, c.wall);
    racks(p, l, { shelf: scheme === 'dark' ? { ...SLAB, hi: PINK } : { ...SLAB, hi: '#e0508f' }, post: { ...PLATE, lo: CYAN }, back: c.back, foot: c.foot });
    if (scheme === 'dark') for (const b of l.bays) for (let i = 0; i < b.w / 7; i++) p.r(b.x + 4 + Math.floor(noise(i, b.x + 3) * (b.w - 8)), 3 + Math.floor(noise(b.x, i) * (l.floor - 14)), 1, 3, '#4d4a9c', 0.5);
    tiles(p, l, 18, c.a, c.b, c.seam);
    // Rain, on the floor by the time it gets here.
    for (let i = 0; i < l.w / 12; i++) {
      const x = Math.floor(noise(i, 12) * l.w);
      const y = l.floor + 8 + Math.floor(noise(12, i) * (l.h - l.floor - 14));
      p.r(x, y, 9, 2, c.wet, 0.55);
      p.r(x + 2, y - 1, 5, 1, c.wet, 0.55);
    }
    grounds(p, l, (s, x, y, w, h) => {
      p.r(x, y, w, h, c.pad);
      const line = s.place === 'you' ? '#1fb8c6' : c.line;
      p.r(x, y, 8, 1, line);
      p.r(x, y, 1, 8, line);
      p.r(x + w - 8, y + h - 1, 8, 1, line);
      p.r(x + w - 1, y + h - 8, 1, 8, line);
      for (let i = 0; i < 5; i++) p.r(x + w - 12 + i * 2, y + 2, 1, 1, line);
    });
  },
  station: (p, s, { t, busy, scheme }) => stations[s.place](p, s.stand.x, s.stand.y, t, busy, scheme),
  tool(p, place, x, y, beat, left) {
    const d = left ? -1 : 1;
    if (place === 'reading') {
      // A page of light, with nothing behind it.
      const bx = left ? x - 8 : x;
      p.r(bx, y - 5, 9, 8, CYAN, 0.28);
      p.r(bx, y - 5, 9, 1, CYAN);
      for (let i = 0; i < 3; i++) p.r(bx + 1, y - 3 + i * 2, (i + beat) % 2 ? 4 : 6, 1, CYAN);
    } else if (place === 'building') {
      // A deck, and fast hands.
      const bx = left ? x - 7 : x;
      p.box(bx, y + 1, 9, 4, '#0b0a1c', '#6a62a3');
      for (let i = 0; i < 3; i++) p.r(bx + 1 + i * 3, y + 2, 1, 1, (i + beat) % 2 ? PINK : CYAN);
    } else {
      p.box(left ? x - 3 : x, y - 1, 4, 3, '#0b0a1c', PINK);
      p.r(left ? x - 10 : x + 4, y, 7, 1, PINK, beat ? 1 : 0.4);
      p.r(x + d * 10, y - 1, 1, 3, PINK, beat ? 1 : 0.4);
    }
  },
  glow: '#ff6fb8',
  spark: '#2ff3ff',
};
