/**
 * Starship's floor (#697): the working decks. The worker is the theme's own dome droid, its dome the colour of its agent,
 * and work is cargo: a sealed pod, a pod open and glowing, a pod cleared to leave.
 * The airlock has been risk-assessed. It scored "airlock".
 */

import type { Painter } from '../paint.ts';
import type { Station } from '../layout.ts';
import { grounds, noise, racks, screen, tiles, type Stuff } from './kit.ts';
import type { Scheme, ThemeArt } from './types.ts';

const HULL: Stuff = { line: '#141c33', fill: '#5b6c94', hi: '#9fb2da', lo: '#3c4a6e' };
const PALE: Stuff = { line: '#26304d', fill: '#c4cee4', hi: '#f1f5ff', lo: '#8f9cbd' };
const DARK: Stuff = { line: '#0a1022', fill: '#27335a', hi: '#4a5c94', lo: '#1a2342' };
const CYAN = '#35d6ff';

const DECK = {
  light: { wall: '#b9c5de', back: '#8b9abd', a: '#ccd5e8', b: '#c2cce2', seam: '#a9b5d0', rivet: '#94a2c2', pad: '#b3bfda', line: '#2f9fc8', foot: '#4a5878' },
  dark: { wall: '#0c1226', back: '#080d1d', a: '#151d38', b: '#121931', seam: '#0c1226', rivet: '#28345c', pad: '#1b2547', line: '#2aa6d0', foot: '#05080f' },
} as const;

const stations: Record<Station['place'], (p: Painter, x: number, y: number, t: number, busy: boolean, scheme: Scheme) => void> = {
  // The transporter: three pads, humming while somebody waits on them.
  queue(p, x, y, t, busy) {
    p.box(x - 21, y - 28, 42, 6, HULL.line, HULL.fill, HULL.hi, HULL.lo);
    p.box(x - 21, y - 5, 42, 5, HULL.line, HULL.fill, HULL.hi, HULL.lo);
    for (const [i, px] of [x - 14, x, x + 14].entries()) {
      p.r(px - 5, y - 23, 10, 2, CYAN);
      p.r(px - 5, y - 6, 10, 2, CYAN);
      p.r(px - 5, y - 21, 10, 15, CYAN, busy ? 0.16 : 0.08);
      for (let k = 0; k < 5; k++) {
        const up = ((busy ? t * 9 : 0) + noise(k, i) * 15) % 15;
        p.r(px - 4 + Math.floor(noise(i, k) * 9), y - 7 - Math.floor(up), 1, 2, '#ffffff', busy ? 0.85 : 0.4);
      }
    }
    p.r(x - 19, y - 26, 4, 2, busy ? '#ffb347' : '#6a5a3a');
  },
  // The star chart: a table with the sky over it.
  reading(p, x, y, t, busy, scheme) {
    // By day the sky is drawn darker, or its stars are white on white.
    const sky = scheme === 'light' ? '#1c6f96' : CYAN;
    const thick = scheme === 'light' ? 2.6 : 1;
    p.r(x - 17, y - 26, 34, 18, sky, (busy ? 0.2 : 0.12) * thick);
    p.r(x - 13, y - 28, 26, 22, sky, (busy ? 0.12 : 0.07) * thick);
    const stars = [[-12, 4], [-7, 9], [-1, 5], [5, 11], [10, 6]] as const;
    for (const [i, [sx, sy]] of stars.entries()) {
      const next = stars[i + 1];
      if (next) for (let k = 1; k < 5; k++) p.r(x + sx + ((next[0] - sx) * k) / 5, y - 26 + sy + ((next[1] - sy) * k) / 5, 1, 1, CYAN, 0.7);
      p.r(x + sx - 1, y - 26 + sy - 1, 3, 3, i === 2 ? '#ffd166' : '#eafcff');
    }
    const a = busy ? t * 1.4 : 0.6;
    p.r(x - 1 + Math.cos(a) * 9, y - 21 + Math.sin(a) * 4, 2, 2, '#ff8f6b');
    p.box(x - 19, y - 8, 38, 4, HULL.line, HULL.hi);
    p.r(x - 16, y - 7, 32, 1, CYAN);
    p.box(x - 13, y - 5, 26, 5, HULL.line, HULL.fill, undefined, HULL.lo);
    for (let i = 0; i < 6; i++) p.r(x - 10 + i * 4, y - 3, 2, 1, i % 3 ? CYAN : '#ffb347');
  },
  // Engineering: the core, and what keeps it in.
  building(p, x, y, t, busy) {
    for (const sx of [x - 21, x + 11]) {
      p.box(sx, y - 20, 10, 20, HULL.line, HULL.fill, HULL.hi, HULL.lo);
      for (let i = 0; i < 4; i++) p.r(sx + 2, y - 17 + i * 4, 6, 2, busy && Math.floor(t * 5 + i + sx) % 4 === 0 ? '#ffd166' : HULL.line);
    }
    p.box(x - 11, y - 28, 22, 5, HULL.line, HULL.fill, HULL.hi);
    p.box(x - 11, y - 5, 22, 5, HULL.line, HULL.fill, HULL.hi, HULL.lo);
    p.box(x - 7, y - 24, 14, 20, DARK.line, '#0b1a33');
    const pulse = busy ? 0.5 + 0.5 * Math.sin(t * 5) : 0.25;
    p.r(x - 5, y - 23, 10, 18, CYAN, 0.25 + pulse * 0.25);
    p.r(x - 3, y - 23, 6, 18, CYAN, 0.35 + pulse * 0.35);
    p.r(x - 1, y - 23, 2, 18, '#ffffff', 0.55 + pulse * 0.45);
    const band = busy ? Math.floor(t * 12) % 6 : 2;
    for (let i = 0; i < 3; i++) p.r(x - 5, y - 22 + ((i * 6 + band) % 17), 10, 1, '#ffffff', 0.5);
  },
  // The scanner ring, and the pod in it.
  checking(p, x, y, t, busy) {
    p.box(x - 16, y - 5, 32, 5, HULL.line, HULL.fill, HULL.hi, HULL.lo);
    const ring = [[-6, 0, 12], [-10, 1, 20], [-13, 3, 5], [-15, 6, 4], [-16, 10, 4]] as const;
    // Its outline first, a pixel all round, so it stands off a pale deck.
    for (const [dx, dy, w] of ring.slice(0, 2)) p.r(x + dx - 1, y - 29 + dy, w + 2, 4, PALE.line);
    for (const [dx, dy, w] of ring.slice(2)) for (const side of [x + dx, x - dx - w]) p.r(side - 1, y - 29 + dy, w + 2, 7, PALE.line);
    for (const side of [x - 15, x + 11]) p.r(side - 1, y - 14, 6, 10, PALE.line);
    for (const [dx, dy, w] of ring.slice(0, 2)) p.r(x + dx, y - 28 + dy, w, 2, PALE.fill);
    for (const [dx, dy, w] of ring.slice(2)) for (const side of [x + dx, x - dx - w]) p.r(side, y - 28 + dy, w, 5, PALE.fill);
    for (const side of [x - 15, x + 11]) {
      p.r(side, y - 14, 4, 10, PALE.fill);
      p.r(side, y - 14, 1, 10, PALE.hi);
    }
    p.r(x - 6, y - 28, 12, 1, PALE.hi);
    p.box(x - 5, y - 15, 10, 10, HULL.line, PALE.fill, PALE.hi, PALE.lo);
    p.r(x - 3, y - 11, 6, 2, CYAN);
    const sweep = busy ? Math.round(9 + 8 * Math.sin(t * 2.6)) : 8;
    p.r(x - 11, y - 24 + sweep, 22, 1, '#7dffb0', busy ? 1 : 0.4);
    if (busy) p.r(x - 11, y - 25 + sweep, 22, 3, '#7dffb0', 0.25);
    p.r(x - 2, y - 27, 4, 1, busy ? '#7dffb0' : '#3f6b57');
  },
  // The captain's chair, before the main screen. It is yours.
  you(p, x, y, t, busy) {
    p.box(x - 21, y - 28, 42, 17, HULL.line, '#0a1230', HULL.hi);
    for (let i = 0; i < 14; i++) p.r(x - 19 + ((noise(i, 4) * 38 + (busy ? t * (2 + (i % 3) * 2) : 0)) % 38), y - 26 + Math.floor(noise(4, i) * 13), 1, 1, i % 4 ? '#cfe3ff' : '#ffffff', 0.9);
    p.r(x + 7, y - 24, 8, 8, '#c9764a');
    p.r(x + 6, y - 23, 10, 6, '#c9764a');
    p.r(x + 7, y - 22, 5, 2, '#eba077');
    if (busy && t % 1.6 < 0.8) {
      p.r(x - 19, y - 26, 12, 3, '#ffb347');
      p.r(x - 17, y - 25, 8, 1, '#4a2a00');
    }
    p.box(x - 7, y - 17, 14, 12, DARK.line, '#7a2438', '#b8455f', '#571626');
    p.r(x - 4, y - 14, 8, 6, '#93304a');
    p.box(x - 12, y - 9, 6, 6, DARK.line, HULL.fill, HULL.hi);
    p.box(x + 6, y - 9, 6, 6, DARK.line, HULL.fill, HULL.hi);
    p.r(x - 10, y - 7, 2, 1, CYAN);
    p.r(x + 8, y - 7, 2, 1, '#ffb347');
    p.box(x - 8, y - 5, 16, 3, DARK.line, HULL.lo);
    p.r(x - 3, y - 2, 6, 2, DARK.line);
  },
  // The airlock, and a ship on the other side of it.
  finished(p, x, y, t, busy) {
    p.box(x - 20, y - 28, 40, 28, HULL.line, HULL.fill, HULL.hi, HULL.lo);
    p.box(x - 13, y - 24, 26, 24, HULL.line, '#070b1c');
    for (let i = 0; i < 9; i++) p.r(x - 11 + Math.floor(noise(i, 8) * 22), y - 22 + Math.floor(noise(8, i) * 17), 1, 1, '#dbe6ff');
    const drift = busy ? Math.round(Math.sin(t) * 1) : 0;
    p.box(x - 8, y - 15 + drift, 16, 5, PALE.line, PALE.fill, PALE.hi);
    p.r(x - 2, y - 18 + drift, 5, 3, PALE.fill);
    p.r(x - 1, y - 17 + drift, 3, 1, CYAN);
    p.r(x - 10, y - 14 + drift, 2, 3, busy ? '#ffb347' : '#7a5a34');
    for (const dx of [x - 12, x + 8]) p.box(dx, y - 23, 4, 22, HULL.line, PALE.lo, PALE.fill);
    for (let i = 0; i < 5; i++) {
      p.r(x - 18, y - 24 + i * 5, 2, 3, '#f2c230');
      p.r(x + 16, y - 24 + i * 5, 2, 3, '#f2c230');
    }
    p.r(x - 4, y - 27, 8, 2, busy ? '#7dffb0' : '#3f6b57');
  },
};

const DOME = ['.......aa.......', '.....dddddd.....', '...ddAaaAAAdd...', '..dAAaaAAAAAAd..', '..dAaaAAAkkkAd..', '..dAAAAAAkckAd..', '..dddddddddddd..'] as const;
const CHEST = ['..ohggggggggLo..', '..oggoooooogLo..'] as const;
const BASE = ['..oggoooooogLo..', '..ohggggggggLo..', '..ogArgggggALo..', '...oLLLLLLLLo...'] as const;

export const starship: ThemeArt = {
  worker: {
    body: [...DOME, ...CHEST, '..oggoccccogLo..', ...BASE],
    blink: [...DOME, ...CHEST, '..oggooccoogLo..', ...BASE],
    legs: {
      stand: ['...oLo.oo.oLo...', '..oggo.oo.oggo..', '..oggo.oo.oggo..', '..oooo....oooo..'],
      stepA: ['...oLo.oo.oLo...', '..oggo.....oggo.', '.oggo......oggo.', '.oooo......oooo.'],
      stepB: ['...oLo.oo.oLo...', '...oggo..oggo...', '...oggo..oggo...', '...oooo..oooo...'],
    },
    palette: { o: '#1a2342', g: '#dbe3f5', h: '#ffffff', L: '#98a6c8', k: '#0b1226', c: '#5ce1ff', r: '#ff6b5a' },
    hand: '#98a6c8',
  },
  items: {
    TODO: ['..oooooooo..', '.ohhggggglo.', 'ohggggggggLo', 'oggoooooogLo', 'oggoddddogLo', 'oggoddddogLo', 'oggoooooogLo', 'ogggggggggLo', 'ogyyggggggLo', '.oLLLLLLLLo.', '..oooooooo..'],
    IN_PROGRESS: ['.oooooooooo.', '.ohggggggLo.', '..oooooooo..', '...cccccc...', '..cCwwwwCc..', '..cCwwwwCc..', '...cccccc...', '..oooooooo..', '.ohggggggLo.', 'oggyyggggLLo', '.oooooooooo.'],
    DONE: ['..oooooooo..', '.oGGGGGGGGo.', 'oGGGGGGGGGGo', 'oEEEEEEEEwEo', 'oEEEEEEEwwEo', 'oEwwEEEwwEEo', 'oEEwwEwwEEEo', 'oEEEwwwEEEEo', 'oEEEEwEEEEEo', '.ollllllllo.', '..oooooooo..'],
    UNKNOWN: ['..oooooooo..', '.ouuuuuuuuo.', 'ouuukkkkuuuo', 'ouukkuukkuuo', 'ouuuuuukkuuo', 'ouuuuukkuuuo', 'ouuuukkuuuuo', 'ouuuuuuuuuuo', 'ouuuukkuuuuo', '.ouuuuuuuuo.', '..oooooooo..'],
  },
  itemPalette: () => ({ o: '#141c33', g: '#b7c3de', h: '#f1f5ff', l: '#7f8db0', L: '#7f8db0', d: '#3c4a6e', y: '#f2c230', c: '#35d6ff', C: '#8cecff', w: '#ffffff', u: '#8c96ad', k: '#1f2740', G: '#7df0ab', E: '#1f9e5c' }),
  gap: { light: '#1f2a4a', dark: '#8b9cc9' },
  back(p, l, scheme) {
    const c = DECK[scheme];
    p.r(0, 0, l.w, l.floor, c.wall);
    racks(p, l, { shelf: scheme === 'dark' ? { ...HULL, fill: '#33426b', hi: '#5d72a8' } : HULL, post: { ...HULL, lo: CYAN }, back: c.back, foot: c.foot });
    if (scheme === 'dark') for (const b of l.bays) for (let i = 0; i < b.w / 5; i++) p.r(b.x + 4 + Math.floor(noise(i, b.x) * (b.w - 8)), 2 + Math.floor(noise(b.x + 1, i) * (l.floor - 6)), 1, 1, '#9fb4e6', 0.6);
    tiles(p, l, 20, c.a, c.b, c.seam);
    for (let y = l.floor + 3; y < l.h; y += 20) for (let x = 3; x < l.w; x += 20) {
      p.r(x, y, 1, 1, c.rivet);
      p.r(x + 14, y, 1, 1, c.rivet);
    }
    grounds(p, l, (s, x, y, w, h) => {
      const line = s.place === 'you' ? (scheme === 'dark' ? '#ffb347' : '#c9660a') : c.line;
      p.r(x + 2, y, w - 4, h, c.pad);
      p.r(x, y + 2, w, h - 4, c.pad);
      // A lit line round the deck plate, broken at the middle where one steps on.
      const gap = Math.floor(w / 2) - 8;
      for (const ly of [y, y + h - 1]) {
        p.r(x + 3, ly, gap - 3, 1, line);
        p.r(x + w - gap, ly, gap - 3, 1, line);
      }
      for (const lx of [x, x + w - 1]) p.r(lx, y + 3, 1, h - 6, line);
    });
  },
  station: (p, s, { t, busy, scheme }) => stations[s.place](p, s.stand.x, s.stand.y, t, busy, scheme),
  tool(p, place, x, y, beat, left) {
    const d = left ? -1 : 1;
    if (place === 'reading') {
      const bx = left ? x - 6 : x;
      screen(p, bx, y - 4, 7, 9, '#141c33', '#0b2a3d', [CYAN, '#eafcff'], beat, true);
    } else if (place === 'building') {
      // A welder, its tip alight every other beat.
      p.r(left ? x - 3 : x, y, 4, 2, '#3c4a6e');
      p.r(x + d * 4, y, 1, 1, '#f1f5ff');
      if (beat) {
        p.r(x + d * 5 - 1, y - 1, 3, 3, '#ffd166');
        p.r(x + d * 5, y, 1, 1, '#ffffff');
      }
    } else {
      p.box(left ? x - 3 : x, y - 1, 4, 4, '#141c33', '#7dffb0');
      if (beat) for (let i = 0; i < 3; i++) p.r(x + d * (5 + i * 2), y - i, 1, 2 + i * 2, '#7dffb0', 0.8 - i * 0.2);
    }
  },
  glow: '#7fdcff',
  spark: '#ffd166',
};
