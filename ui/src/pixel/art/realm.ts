/**
 * Realm's floor (#697): the great hall of a house that keeps its ledgers. The worker is the theme's own owl in a hood the
 * colour of its agent, and work is parchment: a sealed scroll, a tome lying open, a chest for what is finished.
 * The throne is ergonomically certified. The certificate is also a scroll.
 */

import type { Painter } from '../paint.ts';
import type { Station } from '../layout.ts';
import { bookcase, desk, grounds, noise, racks, tiles, type Stuff } from './kit.ts';
import type { Scheme, ThemeArt } from './types.ts';

const OAK: Stuff = { line: '#26160b', fill: '#6d4526', hi: '#9a6a3c', lo: '#4a2d17' };
const IRON: Stuff = { line: '#14130f', fill: '#4c4943', hi: '#7d786d', lo: '#33302b' };
const GOLD: Stuff = { line: '#4d360b', fill: '#c9992f', hi: '#f3d778', lo: '#8e6918' };
const ROCK: Stuff = { line: '#25221d', fill: '#7a7468', hi: '#a39c8c', lo: '#575247' };

const HALL = {
  light: { wall: '#b9ab90', brick: '#a99a7e', mortar: '#8f8168', back: '#94846a', a: '#c7bba3', b: '#bcaf95', seam: '#a5977c', rug: '#8e2f2a', rug2: '#6f201d', trim: '#c9992f', foot: '#4a4032' },
  dark: { wall: '#24201b', brick: '#2b2620', mortar: '#1a1713', back: '#191511', a: '#2d2923', b: '#28241e', seam: '#1c1915', rug: '#571a1a', rug2: '#421213', trim: '#9b7524', foot: '#0d0b09' },
} as const;

/** A candle flame at its wick, leaning a little. */
function flame(p: Painter, x: number, y: number, t: number, lit = true) {
  if (!lit) return;
  const lean = Math.floor(t * 6 + x) % 3 === 0 ? 1 : 0;
  p.r(x - 2, y - 4, 5, 5, '#ffb347', 0.22);
  p.r(x, y - 1, 1, 2, '#ff8a2b');
  p.r(x + lean, y - 2, 1, 1, '#ffe08a');
}
function candle(p: Painter, x: number, y: number, h: number, t: number) {
  p.r(x, y - h, 1, h, '#efe3c4');
  p.r(x + 1, y - h, 1, h, '#c5b48b');
  flame(p, x, y - h - 1, t);
}

const stations: Record<Station['place'], (p: Painter, x: number, y: number, t: number, busy: boolean, scheme: Scheme) => void> = {
  // The bench in the antechamber, under the house's hourglass.
  queue(p, x, y, t, busy) {
    p.box(x - 7, y - 28, 14, 15, OAK.line, OAK.fill, OAK.hi);
    p.r(x - 4, y - 26, 8, 1, GOLD.fill);
    p.r(x - 4, y - 16, 8, 1, GOLD.fill);
    for (let i = 0; i < 4; i++) {
      p.r(x - 3 + i, y - 25 + i, 6 - i * 2, 1, '#cfe0e6');
      p.r(x - 3 + i, y - 17 - i, 6 - i * 2, 1, '#cfe0e6');
    }
    p.r(x - 2, y - 24, 4, 1, '#e6b34a');
    p.r(x - 2, y - 17, 4, 1, '#e6b34a');
    if (busy) p.r(x, y - 21 + (Math.floor(t * 6) % 3), 1, 1, '#e6b34a');
    p.box(x - 21, y - 10, 42, 4, OAK.line, OAK.hi, undefined, OAK.fill);
    for (const lx of [x - 19, x - 2, x + 15]) p.box(lx, y - 7, 4, 7, OAK.line, OAK.fill);
    for (const cx of [x - 16, x + 14]) {
      p.box(cx - 1, y - 12, 4, 2, IRON.line, IRON.hi);
      candle(p, cx, y - 12, 5, t);
    }
  },
  // The library.
  reading(p, x, y, t) {
    bookcase(p, x - 1, y, 34, 28, OAK, '#1c1008', ['#7d2b22', '#2f4f6b', '#c9992f', '#4d6135', '#8a7a5a', '#5b3566'], 3);
    p.box(x + 14, y - 11, 8, 3, OAK.line, OAK.hi);
    p.r(x + 17, y - 8, 2, 8, OAK.line);
    candle(p, x + 17, y - 11, 5, t);
    p.box(x - 22, y - 7, 7, 3, '#4a1a14', '#8e2f2a');
    p.box(x - 21, y - 4, 7, 4, '#26160b', '#2f4f6b');
  },
  // The forge: fire at the back, the anvil in front.
  building(p, x, y, t, busy) {
    p.box(x - 21, y - 24, 25, 24, ROCK.line, ROCK.fill, ROCK.hi, ROCK.lo);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) p.r(x - 19 + j * 8, y - 22 + i * 5, 6, 3, ROCK.hi, 0.4);
    p.box(x - 16, y - 28, 15, 5, ROCK.line, ROCK.lo);
    p.box(x - 17, y - 15, 17, 13, ROCK.line, '#1b0d07');
    const hot = busy ? 1 : 0.55;
    for (let i = 0; i < 7; i++) {
      const h = 3 + Math.floor((noise(i, busy ? Math.floor(t * 8) : 1) * 7 + 1) * hot);
      p.r(x - 15 + i * 2, y - 3 - h, 2, h, '#e2571e');
      p.r(x - 15 + i * 2, y - 3 - Math.floor(h * 0.6), 2, Math.floor(h * 0.6), '#ffb347');
    }
    p.r(x - 16, y - 4, 15, 2, '#ffe08a', hot);
    p.box(x + 8, y - 6, 9, 6, OAK.line, OAK.fill, OAK.hi);
    p.box(x + 5, y - 12, 16, 4, IRON.line, IRON.hi);
    p.r(x + 3, y - 11, 3, 2, IRON.line);
    p.box(x + 9, y - 9, 7, 4, IRON.line, IRON.fill);
    if (busy) p.r(x + 10, y - 13, 6, 1, '#ff8a2b');
  },
  // The alchemist's table: nothing is true until it has been boiled.
  checking(p, x, y, t, busy) {
    desk(p, x, y, 42, 11, OAK);
    const bub = (bx: number, by: number, h: number, seed: number) => busy && p.r(bx + (seed % 2), by - ((t * 6 + seed * 3) % h), 1, 1, '#ffffff', 0.8);
    // A flask over a flame, a retort, and a rack of phials.
    p.box(x - 17, y - 22, 4, 4, IRON.line, '#cfe0e6');
    p.box(x - 20, y - 19, 10, 8, IRON.line, '#57b36a', '#a5e6b0');
    bub(x - 16, y - 13, 5, 1);
    bub(x - 14, y - 13, 5, 2);
    p.box(x - 3, y - 25, 3, 8, IRON.line, '#cfe0e6');
    p.box(x - 7, y - 18, 11, 7, IRON.line, '#8a57c2', '#cda6f2');
    bub(x - 3, y - 12, 5, 3);
    p.r(x + 1, y - 24, 8, 1, '#cfe0e6');
    p.r(x + 8, y - 24, 1, 5, '#cfe0e6');
    p.box(x + 6, y - 18, 14, 7, OAK.line, OAK.fill, OAK.hi);
    for (const [i, c] of ['#e2571e', '#4aa3d8', '#e6b34a'].entries()) p.box(x + 8 + i * 4, y - 21, 3, 7, IRON.line, c);
    if (busy) for (let i = 0; i < 3; i++) p.r(x - 16 + i * 2, y - 24 - ((t * 5 + i * 2) % 4), 1, 1, '#a5e6b0', 0.6);
  },
  // The throne, between the house's banners. The petitioners are for you.
  you(p, x, y, t) {
    for (const bx of [x - 20, x + 12]) {
      p.r(bx - 1, y - 28, 10, 1, GOLD.hi);
      p.r(bx, y - 27, 8, 17, '#7d2320');
      p.r(bx, y - 27, 1, 17, '#a5403a');
      for (let i = 0; i < 4; i++) p.r(bx + i, y - 10 + i, 8 - i * 2, 1, '#7d2320');
      p.r(bx + 3, y - 22, 2, 7, GOLD.fill);
      p.r(bx + 1, y - 20, 6, 2, GOLD.fill);
    }
    p.box(x - 8, y - 26, 16, 24, GOLD.line, GOLD.fill, GOLD.hi, GOLD.lo);
    for (const sx of [x - 8, x + 5]) p.box(sx, y - 28, 3, 4, GOLD.line, GOLD.hi);
    p.r(x - 1, y - 28, 2, 3, '#d63c2a');
    p.r(x - 5, y - 23, 10, 12, '#8e2f2a');
    p.r(x - 4, y - 22, 8, 1, '#b8504a');
    p.box(x - 11, y - 11, 22, 5, GOLD.line, GOLD.fill, GOLD.hi);
    p.r(x - 6, y - 10, 12, 3, '#8e2f2a');
    p.box(x - 9, y - 6, 18, 4, GOLD.line, GOLD.lo);
    p.box(x - 13, y - 3, 26, 3, ROCK.line, ROCK.hi);
    for (const cx of [x - 11, x + 11]) candle(p, cx, y - 11, 3, t + cx);
  },
  // The hoard.
  finished(p, x, y, t, busy) {
    for (let i = 0; i < 7; i++) p.r(x - 21 + i * 2, y - 2 - i, 42 - i * 4, 2, i % 2 ? GOLD.fill : GOLD.hi);
    for (let i = 0; i < 16; i++) p.r(x - 18 + Math.floor(noise(i, 5) * 36), y - 2 - Math.floor(noise(5, i) * 5), 2, 1, i % 3 ? GOLD.hi : GOLD.lo);
    p.box(x - 10, y - 26, 20, 8, OAK.line, OAK.fill, OAK.hi, OAK.lo);
    p.r(x - 7, y - 25, 2, 6, GOLD.fill);
    p.r(x + 5, y - 25, 2, 6, GOLD.fill);
    p.r(x - 9, y - 18, 18, 4, '#120a04');
    p.r(x - 8, y - 17, 16, 3, GOLD.hi);
    p.r(x - 5, y - 18, 3, 1, '#d63c2a');
    p.r(x + 2, y - 18, 3, 1, '#4aa3d8');
    p.box(x - 11, y - 14, 22, 12, OAK.line, OAK.fill, OAK.hi, OAK.lo);
    for (const bx of [x - 8, x + 6]) p.r(bx, y - 13, 2, 10, GOLD.fill);
    p.box(x - 3, y - 13, 6, 5, GOLD.line, GOLD.hi);
    const g = Math.floor(t * 3) % 5;
    if (busy) for (const [i, [gx, gy]] of ([[-13, -4], [4, -18], [14, -3], [-6, -17], [9, -5]] as const).entries()) if (i === g) {
      p.r(x + gx - 1, y + gy, 3, 1, '#ffffff');
      p.r(x + gx, y + gy - 1, 1, 3, '#ffffff');
    }
  },
};

const EARS = ['..dd.......dd...', '..dAd.....dAd...', '..dAAdddddAAd...', '..dAAAaaaAAAd...', '.dAAfffffffAAd..'] as const;
const BREAST = ['.dAAfffyyfffAd..', '.dAAAffyyffAAd..', '.dAApppppppAAd..', '.dAAApqpqpAAAd..', '..dAApppppAAd...', '...ddddddddd....'] as const;

export const realm: ThemeArt = {
  worker: {
    body: [...EARS, '.dAfeeeffeeefAd.', '.dAfekefFekefAd.', '.dAfeeeffeeefAd.', ...BREAST],
    blink: [...EARS, '.dAffffffffffAd.', '.dAfkkkffkkkfAd.', '.dAffffffffffAd.', ...BREAST],
    legs: {
      stand: ['....pp...pp.....', '....yy...yy.....', '....yy...yy.....', '...yyyy.yyyy....'],
      stepA: ['...pp.....pp....', '...yy.....yy....', '..yy......yy....', '.yyyy.....yyyy..'],
      stepB: ['.....pp.pp......', '.....yy.yy......', '.....yy.yy......', '....yyyyyyyy....'],
    },
    palette: { f: '#e8d9b8', F: '#e8d9b8', e: '#ffd23f', k: '#17110b', y: '#e08a2b', p: '#b98f5c', q: '#7a5630' },
    hand: '#7a5630',
  },
  items: {
    TODO: ['............', '.oo......oo.', 'ollooooooLlo', 'ohsssssssslo', 'olsllllsssLo', 'ohssssssssLo', 'olslllsrrsLo', 'ohsssssrRsLo', 'ollooorroLlo', '.oo...rr.oo.', '............'],
    IN_PROGRESS: ['............', '.nnnn..nnnn.', 'nssssnnssssn', 'nsllsnnsllsn', 'nssssnnssssn', 'nsllsnnsllsn', 'nssssnnssssn', 'nsllsnnsllsn', 'nssssnnssssn', 'nnnnnnnnnnnn', '.oooooooooo.'],
    DONE: ['.oooooooooo.', 'obBBgBBgBBbo', 'obbbgbbgbbbo', 'obbbgbbgbbbo', 'oggggGGggggo', 'oooooGGooooo', 'obbbgGGgbbbo', 'obbbgbbgbbbo', 'obbbgbbgbbbo', 'olllgllglllo', '.oooooooooo.'],
    UNKNOWN: ['............', '.oo......oo.', 'ouuoooooouuo', 'ouukkkkkuuuo', 'oukkuuukkuuo', 'ouuuuukkuuuo', 'ouuuukkuuuuo', 'ouuuuuuuuuuo', 'ouuookkoouuo', '.oo......oo.', '............'],
  },
  itemPalette: () => ({ o: '#26160b', s: '#ecdcb4', h: '#fff6dc', l: '#b89c68', L: '#c9ad78', r: '#b3261e', R: '#e8645a', c: '#7d2b22', b: '#7a4b27', B: '#a5703f', g: '#d9aa3b', G: '#ffe58a', u: '#a49c8b', k: '#2a251d', n: '#2f5d9a' }),
  gap: { light: '#3a2c18', dark: '#a09276' },
  back(p, l, scheme) {
    const c = HALL[scheme];
    p.r(0, 0, l.w, l.floor, c.wall);
    racks(p, l, { shelf: scheme === 'dark' ? { ...OAK, fill: '#523318', hi: '#7a5230' } : OAK, post: { ...ROCK, lo: ROCK.line }, back: c.back, foot: c.foot });
    for (const b of l.bays) for (let y = 3, row = 0; y < l.floor - 6; y += 6, row++) for (let x = b.x + 4 + (row % 2) * 6; x < b.x + b.w - 12; x += 12) if (noise(x, y) > 0.72) p.r(x, y, 9, 4, c.mortar, 0.5);
    tiles(p, l, 16, c.a, c.b, c.seam);
    for (let y = l.floor + 6; y < l.h - 6; y += 16) for (let x = 5; x < l.w - 8; x += 16) if (noise(x, y) > 0.86) {
      p.r(x, y, 4, 1, c.seam);
      p.r(x + 3, y + 1, 1, 3, c.seam);
      p.r(x + 4, y + 3, 3, 1, c.seam);
    }
    grounds(p, l, (s, x, y, w, h) => {
      // A rug before each place, its fringe at both ends; the throne's is the red one.
      const throne = s.place === 'you';
      const a = throne ? c.rug : scheme === 'dark' ? '#2c3340' : '#5d6b7d';
      const b = throne ? c.rug2 : scheme === 'dark' ? '#232935' : '#4d5a6b';
      p.r(x + 1, y, w - 2, h, a);
      p.r(x + 4, y + 3, w - 8, h - 6, b);
      p.r(x + 6, y + 5, w - 12, h - 10, a);
      for (const ly of [y + 2, y + h - 3]) p.r(x + 3, ly, w - 6, 1, c.trim);
      for (const lx of [x + 3, x + w - 4]) p.r(lx, y + 2, 1, h - 4, c.trim);
      for (let i = 1; i < w - 1; i += 3) p.r(x + i, y + h, 1, 2, c.trim);
    });
  },
  station: (p, s, { t, busy, scheme }) => stations[s.place](p, s.stand.x, s.stand.y, t, busy, scheme),
  tool(p, place, x, y, beat, left) {
    if (place === 'reading') {
      const bx = left ? x - 8 : x - 1;
      p.box(bx, y - 1, 10, 5, '#4a1a14', '#fff6dc');
      p.r(bx + 5, y - 1, 1, 5, '#4a1a14');
      if (beat) p.r(bx + 4, y - 4, 1, 4, '#fff6dc');
      else {
        p.r(bx + 2, y + 1, 2, 1, '#8d7a55');
        p.r(bx + 7, y + 1, 2, 1, '#8d7a55');
      }
    } else if (place === 'building') {
      const d = left ? -1 : 1;
      if (beat) {
        p.r(x, y - 5, 1, 7, '#6d4526');
        p.box(x - 3, y - 8, 7, 4, '#14130f', '#7d786d');
      }
      else {
        p.r(left ? x - 4 : x, y, 5, 1, '#6d4526');
        p.box(x + d * 5 - 2, y - 2, 4, 6, '#14130f', '#7d786d');
      }
    } else {
      // A lens of rock crystal.
      const bx = left ? x - 6 : x + 1;
      p.box(bx, y - 5 + beat, 6, 6, '#c9992f', '#cfeaf2');
      p.r(bx + 1, y - 4 + beat, 2, 2, '#ffffff');
      p.r(left ? bx + 5 : bx, y + 1 + beat, 1, 3, '#6d4526');
    }
  },
  glow: '#ffb65c',
  spark: '#ff9a3c',
};
