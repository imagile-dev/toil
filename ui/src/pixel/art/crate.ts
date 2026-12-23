/**
 * Crate's floor (#697): a goods depot. The worker is the brand's own crate, blue with its label for a face and hazard
 * tape round its middle, in a hard hat the colour of its agent. Work is parcels: taped shut until somebody starts, open
 * while it is under way, strapped and ticked when it is done. By day the depot is drafting paper; by night, its yard.
 * Hard hats are mandatory. The crates were issued theirs before anyone established that crates have heads.
 */

import type { Painter } from '../paint.ts';
import type { Station } from '../layout.ts';
import { desk, grounds, noise, racks, screen, tiles, type Stuff } from './kit.ts';
import type { Scheme, ThemeArt } from './types.ts';

const STEEL: Stuff = { line: '#1d2a38', fill: '#5d7387', hi: '#9db1c4', lo: '#3e5163' };
const BLUE: Stuff = { line: '#1c3a57', fill: '#4f86b8', hi: '#8dbce4', lo: '#33628d' };
const WOOD: Stuff = { line: '#3f2a17', fill: '#b07b45', hi: '#d9a566', lo: '#83572d' };
const CARD: Stuff = { line: '#4a3219', fill: '#c8975a', hi: '#e6bd85', lo: '#9c6f3b' };

const FLOOR = {
  light: { wall: '#c9d3dc', back: '#b3c0cb', a: '#e4ddd0', b: '#ddd5c6', seam: '#cfc6b4', speck: ['#c2b8a4', '#f2ede2'], mat: '#d3cab8', edge: '#a99f8b', foot: '#7e8c99' },
  dark: { wall: '#1a222c', back: '#141b24', a: '#232a33', b: '#1f262e', seam: '#191f27', speck: ['#2f3843', '#171c23'], mat: '#2b333e', edge: '#46515f', foot: '#0c1016' },
} as const;

/** Hazard tape, the brand's one flourish: a strip of slanted stripes. */
function tape(p: Painter, x: number, y: number, w: number, h: number, a = '#f2b62a', b = '#20252c') {
  p.r(x, y, w, h, a);
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if ((x + i + j) % 6 < 3) p.r(x + i, y + j, 1, 1, b);
}

function parcel(p: Painter, x: number, y: number, w: number, h: number) {
  p.box(x, y - h, w, h, CARD.line, CARD.fill, CARD.hi, CARD.lo);
  p.r(x + Math.floor(w / 2) - 1, y - h + 1, 2, h - 2, '#eed9b4');
}

const stations: Record<Station['place'], (p: Painter, x: number, y: number, t: number, busy: boolean, scheme: Scheme) => void> = {
  // A roller conveyor with the next parcels on it. It runs while somebody is waiting their turn.
  queue(p, x, y, t, busy) {
    const go = busy ? Math.floor(t * 8) : 0;
    p.box(x - 21, y - 12, 42, 6, STEEL.line, STEEL.fill, STEEL.hi);
    for (let i = 0; i < 10; i++) p.r(x - 19 + i * 4, y - 9, 2, 2, (i + go) % 2 ? '#c6d3de' : STEEL.lo);
    for (const lx of [x - 18, x + 15]) p.box(lx, y - 7, 3, 7, STEEL.line, STEEL.fill);
    parcel(p, x - 15 + (go % 4 === 1 ? 1 : 0), y - 12, 11, 9);
    parcel(p, x + 1, y - 12, 9, 7);
    p.r(x + 14, y - 20, 1, 8, STEEL.fill);
    p.box(x + 11, y - 24, 7, 5, '#20252c', busy ? '#f2b62a' : '#6b5a2c');
  },
  // The manifest desk: a drawing on a tilted board, a lamp over it, and the filing.
  reading(p, x, y, _t, busy) {
    p.box(x + 9, y - 24, 12, 24, STEEL.line, STEEL.fill, STEEL.hi, STEEL.lo);
    for (const dy of [22, 15, 8]) {
      p.box(x + 10, y - dy, 10, 6, STEEL.lo, '#6f879c', '#a9bccd');
      p.r(x + 13, y - dy + 3, 4, 1, STEEL.line);
    }
    desk(p, x - 6, y, 30, 11, WOOD);
    p.box(x - 19, y - 21, 23, 11, BLUE.line, '#2f6ea8', '#6aa5d8');
    p.r(x - 16, y - 18, 8, 1, '#cfe6fb');
    p.r(x - 16, y - 18, 1, 5, '#cfe6fb');
    p.r(x - 9, y - 18, 1, 5, '#cfe6fb');
    p.r(x - 16, y - 14, 8, 1, '#cfe6fb');
    p.r(x - 5, y - 17, 6, 1, '#9cc7ec');
    p.r(x - 5, y - 15, 4, 1, '#9cc7ec');
    p.r(x + 6, y - 26, 1, 15, STEEL.fill);
    p.r(x - 1, y - 27, 8, 1, STEEL.fill);
    p.box(x - 5, y - 28, 6, 3, STEEL.line, busy ? '#ffe08a' : '#8c99a6');
  },
  // The packing bench, under a board of tools hung where they belong.
  building(p, x, y, _t, busy) {
    p.box(x - 20, y - 28, 40, 16, WOOD.line, '#94683a', '#b98a55');
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) p.r(x - 17 + i * 4, y - 25 + j * 4, 1, 1, '#6d4a26');
    p.r(x - 15, y - 25, 1, 8, '#2b333d');
    p.r(x - 17, y - 25, 5, 3, '#d3dde6');
    p.r(x - 8, y - 25, 2, 6, '#d3dde6');
    p.r(x - 8, y - 19, 2, 3, '#c8452c');
    p.r(x - 1, y - 24, 6, 2, '#d3dde6');
    p.r(x - 1, y - 22, 2, 4, '#e2a92c');
    p.box(x + 9, y - 25, 7, 7, '#2b333d', '#94683a');
    desk(p, x, y, 44, 12, WOOD, 11);
    p.box(x - 19, y - 16, 8, 5, STEEL.line, STEEL.fill, STEEL.hi);
    p.r(x - 17, y - 18, 4, 2, STEEL.line);
    p.box(x - 2, y - 18, 12, 7, CARD.line, CARD.fill, CARD.hi);
    p.r(x - 4, y - 19, 5, 2, CARD.lo);
    p.r(x + 8, y - 19, 5, 2, CARD.lo);
    if (busy) p.r(x + 2, y - 20, 4, 2, '#fff3c4');
  },
  // The inspection arch: parcels go under it, and its lamp says how they did.
  checking(p, x, y, t, busy) {
    p.box(x - 18, y - 27, 36, 6, BLUE.line, BLUE.fill, BLUE.hi, BLUE.lo);
    for (const lx of [x - 18, x + 13]) {
      p.box(lx, y - 22, 5, 22, BLUE.line, BLUE.fill, undefined, BLUE.lo);
      tape(p, lx + 1, y - 6, 3, 5);
    }
    p.r(x - 13, y - 21, 26, 14, '#0f1a26', 0.32);
    p.box(x - 16, y - 7, 32, 7, STEEL.line, STEEL.fill, STEEL.hi);
    parcel(p, x - 6, y - 7, 12, 9);
    const sweep = busy ? Math.round(6 + 6 * Math.sin(t * 3)) : 4;
    p.r(x - 13, y - 20 + sweep, 26, 1, busy ? '#ff5a3c' : '#7c3a30');
    if (busy) p.r(x - 13, y - 21 + sweep, 26, 3, '#ff5a3c', 0.22);
    p.r(x - 11, y - 25, 3, 2, busy ? '#5fe08a' : '#2f6b45');
    p.r(x - 6, y - 25, 3, 2, busy ? '#ffd45e' : '#7a6428');
    for (let i = 0; i < 4; i++) p.r(x + 2 + i * 3, y - 25, 2, 2, '#cfe6fb', busy && Math.floor(t * 3) % 4 === i ? 1 : 0.35);
  },
  // Your desk: the chair is empty until you sit down, and the bell is for you.
  you(p, x, y, t, busy) {
    p.box(x - 5, y - 27, 11, 15, '#3b1d16', '#a5452d', '#d06c4c');
    p.r(x - 3, y - 24, 7, 9, '#8b3622');
    desk(p, x, y, 42, 12, WOOD, 11);
    screen(p, x - 19, y - 24, 13, 11, '#1d2a38', '#10202e', ['#7fd0ff', '#cfe6fb'], t, false);
    p.r(x - 14, y - 13, 3, 1, '#1d2a38');
    p.box(x + 6, y - 15, 5, 4, '#8b8f98', '#ffffff');
    p.r(x + 11, y - 14, 1, 2, '#8b8f98');
    const ring = busy && t % 2.4 < 0.5 ? Math.floor(t * 16) % 2 : 0;
    p.r(x + 14 + ring, y - 17, 3, 1, '#7a5510');
    p.box(x + 12 + ring, y - 16, 7, 4, '#7a5510', busy ? '#ffd23f' : '#d8a93a', '#fff0b0');
    p.r(x + 11, y - 12, 9, 1, '#7a5510');
  },
  // The loading door, half up, with the finished parcels on a pallet in front.
  finished(p, x, y, _t, busy, scheme) {
    p.box(x - 21, y - 28, 42, 28, STEEL.line, '#7f95a8', '#b6c7d6');
    p.r(x - 18, y - 25, 36, 25, scheme === 'dark' ? '#1a2c4a' : '#a9dcf7');
    if (scheme === 'dark') for (let i = 0; i < 6; i++) p.r(x - 16 + Math.floor(noise(i, 2) * 32), y - 14 + Math.floor(noise(2, i) * 6), 1, 1, '#dbe9ff');
    else {
      p.r(x - 12, y - 13, 9, 2, '#ffffff');
      p.r(x + 4, y - 11, 8, 2, '#ffffff');
    }
    for (let i = 0; i < 5; i++) {
      p.r(x - 18, y - 25 + i * 2, 36, 1, '#dfe8ef');
      p.r(x - 18, y - 24 + i * 2, 36, 1, '#93a7b8');
    }
    tape(p, x - 18, y - 15, 36, 2);
    p.r(x - 18, y - 5, 36, 5, scheme === 'dark' ? '#2b3a33' : '#8fb58a');
    p.box(x - 14, y - 3, 28, 3, WOOD.line, WOOD.fill);
    parcel(p, x - 12, y - 3, 11, 9);
    parcel(p, x + 1, y - 3, 11, 9);
    if (busy) parcel(p, x - 5, y - 12, 10, 7);
  },
};

export const crate: ThemeArt = {
  worker: {
    body: [
      '......ddddd.....',
      '....ddAaaAAdd...',
      '...dAAaaAAAAAd..',
      '...dAaaAAAAAAd..',
      '..dddddddddddddd',
      '..obbhhhhhhhbbo.',
      '..obwwwwwwwwwbo.',
      '..obwwwkwwwkwbo.',
      '..obwwwkwwwkwbo.',
      '..obwwwwwkwwwbo.',
      '..obwwwwwwwwwbo.',
      '..ozzxxzzxxzzxo.',
      '..olllllllllllo.',
      '..ooooooooooooo.',
    ],
    blink: [
      '......ddddd.....',
      '....ddAaaAAdd...',
      '...dAAaaAAAAAd..',
      '...dAaaAAAAAAd..',
      '..dddddddddddddd',
      '..obbhhhhhhhbbo.',
      '..obwwwwwwwwwbo.',
      '..obwwwwwwwwwbo.',
      '..obwwkkkwkkkbo.',
      '..obwwwwwkwwwbo.',
      '..obwwwwwwwwwbo.',
      '..ozzxxzzxxzzxo.',
      '..olllllllllllo.',
      '..ooooooooooooo.',
    ],
    legs: {
      stand: ['....oo....oo....', '....oo....oo....', '....ookk..ookk..', '....kkkk..kkkk..'],
      stepA: ['...oo......oo...', '..oo.......oo...', '..ookk......ookk', '..kkkk......kkkk'],
      stepB: ['.....oo..oo.....', '.....oo..oo.....', '....kkk..ookk...', '.........kkkk...'],
    },
    palette: { o: '#1c3a57', b: '#5b93c6', h: '#a5cdf0', l: '#3b6c99', w: '#f1f6fb', k: '#141b24', z: '#f2b62a', x: '#20252c' },
    hand: '#20364c',
  },
  items: {
    TODO: ['............', '.oooooooooo.', 'ohhhhtthhhho', 'offffttffffo', 'offffttffffo', 'offffttffffo', 'offffffffffo', 'ofwwwffffffo', 'ofwwwffffffo', 'olllllllllLo', '.oooooooooo.'],
    IN_PROGRESS: ['.o........o.', 'oho.oooo.oho', 'ofhoppppohfo', '.offppppffo.', '.oooooooooo.', '.offffffffo.', '.offffffffo.', '.ofwwwffffo.', '.ofwwwffffo.', '.ollllllllo.', '.oooooooooo.'],
    DONE: ['............', '.oooooooooo.', 'oHHHHHHHHHHo', 'oggggggggwgo', 'ogggggggwwgo', 'ogwwgggwwggo', 'oggwwgwwgggo', 'ogggwwwggggo', 'oggggwgggggo', 'olllllllllLo', '.oooooooooo.'],
    UNKNOWN: ['............', '.oooooooooo.', 'ouuuuuuuuuuo', 'ouuukkkkuuuo', 'ouukkuukkuuo', 'ouuuuukkuuuo', 'ouuuukkuuuuo', 'ouuuuuuuuuuo', 'ouuuukkuuuuo', 'ouuuuuuuuuuo', '.oooooooooo.'],
  },
  itemPalette: (s) => ({ o: s === 'dark' ? '#2c1c0c' : '#4a3219', f: '#c8975a', h: '#e6bd85', l: '#9c6f3b', L: '#9c6f3b', t: '#f0dcb8', w: '#ffffff', p: '#7fb4e2', g: '#2f9e5b', H: '#6fd096', u: '#a4adb7', k: '#39424d' }),
  gap: { light: '#4d5b69', dark: '#8b94a5' },
  back(p, l, scheme) {
    const c = FLOOR[scheme];
    p.r(0, 0, l.w, l.floor, c.wall);
    racks(p, l, { shelf: scheme === 'dark' ? { ...BLUE, fill: '#2f5a83', hi: '#5488b8' } : BLUE, post: { ...BLUE, lo: '#e2b03a' }, back: c.back, foot: c.foot });
    tiles(p, l, 24, c.a, c.b, c.seam);
    grounds(p, l, (s, x, y, w, h) => {
      // Each place is marked on the floor, as a depot's are: a painted box with its corners picked out.
      p.r(x, y, w, h, c.mat);
      for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]] as const) {
        for (let i = 0; i < 6; i++) {
          p.r(cx + dx * i, cy, 1, 1, c.edge);
          p.r(cx, cy + dy * i, 1, 1, c.edge);
        }
      }
      if (s.place === 'you') for (const ty of [y + 4, y + h - 2]) tape(p, x + 8, ty, w - 16, 2, '#f2b62a', scheme === 'dark' ? '#20252c' : '#4a4436');
    });
  },
  station: (p, s, { t, busy, scheme }) => stations[s.place](p, s.stand.x, s.stand.y, t, busy, scheme),
  tool(p, place, x, y, beat, left) {
    if (place === 'reading') {
      // The manifest, on a clipboard.
      const bx = left ? x - 6 : x;
      p.box(bx, y - 3, 7, 8, '#5b3b1c', '#ffffff');
      p.r(bx + 2, y - 4, 3, 2, '#8b98a5');
      p.r(bx + 2, y - 1, 3, 1, '#7b8896');
      p.r(bx + 2, y + 1 + beat, beat ? 2 : 3, 1, '#7b8896');
    } else if (place === 'building') {
      // A hammer, up and down.
      const d = left ? -1 : 1;
      if (beat) {
        p.r(x, y - 5, 1, 7, '#7a4d22');
        p.r(x - 2, y - 7, 5, 3, '#c3cfda');
        p.r(x - 2, y - 5, 5, 1, '#66798b');
      }
      else {
        p.r(left ? x - 4 : x, y, 6, 1, '#7a4d22');
        p.r(x + d * 5 - 1, y - 2, 3, 5, '#c3cfda');
        p.r(x + d * 5 - 1, y + 2, 3, 1, '#66798b');
      }
    } else {
      // A scanner with its beam.
      const bx = left ? x - 4 : x;
      p.box(bx, y - 1, 5, 4, '#20252c', '#5b93c6');
      if (beat) p.r(left ? bx - 6 : bx + 5, y, 6, 1, '#ff5a3c', 0.85);
    }
  },
  glow: '#ffdf94',
  spark: '#ffd45e',
};

