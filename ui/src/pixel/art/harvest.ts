/**
 * Harvest's floor (#697): a farm, by day or by lantern light. The worker is the theme's own scarecrow in a hat the
 * colour of its agent, straw at the band, and work grows: a sack of seed, then a pot in leaf, then a basket brought in.
 * Productivity here is measured in turnips, a unit finance has yet to dispute.
 */

import type { Painter } from '../paint.ts';
import type { Station } from '../layout.ts';
import { boards, books, desk, grounds, noise, racks, specks, type Stuff } from './kit.ts';
import type { Scheme, ThemeArt } from './types.ts';

const WOOD: Stuff = { line: '#4a2a12', fill: '#b36f36', hi: '#dd9c58', lo: '#87501f' };
const BARN: Stuff = { line: '#4f1c12', fill: '#b5452f', hi: '#db6e52', lo: '#86301f' };
const STRAW: Stuff = { line: '#7a5411', fill: '#e2b548', hi: '#f8dc86', lo: '#b98a2b' };
const STONE: Stuff = { line: '#3f434b', fill: '#9298a2', hi: '#bfc5ce', lo: '#6d737e' };

const GROUND = {
  light: { grass: '#8cc152', blade: ['#6da53b', '#a5d66c', '#79b244'], path: '#d9b982', grit: '#c3a068', edge: '#5f9434', sky: '#9fdcf5', back: '#8a5a2e', soil: '#7d4f2a' },
  dark: { grass: '#24432f', blade: ['#1b3425', '#30573b', '#294b34'], path: '#54462f', grit: '#463a26', edge: '#1a3022', sky: '#16254a', back: '#3a2616', soil: '#3b2717' },
} as const;

/** A crop in a row, a stage of growth from 0 to 3. */
function crop(p: Painter, x: number, y: number, stage: number, fruit: string) {
  p.r(x - 1, y - 1, 3, 1, '#4f3018');
  if (stage > 0) p.r(x, y - 2 - stage, 1, 1 + stage, '#3f8f35');
  if (stage > 1) {
    p.r(x - 2, y - 3 - stage, 2, 2, '#5cb648');
    p.r(x + 1, y - 2 - stage, 2, 2, '#5cb648');
  }
  if (stage > 2) {
    p.r(x - 1, y - 8, 3, 3, fruit);
    p.r(x, y - 9, 1, 1, '#3f8f35');
  }
}

const stations: Record<Station['place'], (p: Painter, x: number, y: number, t: number, busy: boolean, scheme: Scheme) => void> = {
  // A handcart of seed sacks by the gate.
  queue(p, x, y) {
    for (const fx of [x - 21, x - 10, x + 1, x + 12]) (p.box(fx, y - 21, 3, 18, WOOD.line, WOOD.fill, WOOD.hi));
    for (const fy of [18, 11]) p.box(x - 22, y - fy, 40, 3, WOOD.line, WOOD.hi);
    p.box(x - 16, y - 12, 27, 7, WOOD.line, WOOD.fill, WOOD.hi, WOOD.lo);
    p.r(x + 11, y - 10, 9, 2, WOOD.line);
    for (const [sx, h] of [[x - 14, 9], [x - 5, 11], [x + 3, 8]] as const) {
      p.box(sx, y - 11 - h + 2, 8, h, '#6b5126', '#dcc48c', '#f3e3b8');
      p.r(sx + 2, y - 10 - h, 4, 2, '#a8894c');
      p.r(sx + 3, y - 6 - Math.floor(h / 2), 2, 2, '#6da53b');
    }
    p.box(x - 11, y - 8, 8, 8, '#2f1a0a', WOOD.lo);
    p.r(x - 8, y - 5, 2, 2, STRAW.fill);
    p.box(x + 5, y - 4, 3, 4, WOOD.line, WOOD.fill);
  },
  // The almanac: shelves of it under a little roof, with a lantern.
  reading(p, x, y, _t, busy) {
    p.box(x - 17, y - 21, 34, 21, WOOD.line, WOOD.fill, WOOD.hi);
    for (const sy of [12, 3]) {
      p.r(x - 15, y - sy - 7, 30, 7, '#4b2d15');
      books(p, x - 14, y - sy, 28, 7, ['#c0392b', '#2e7dc0', '#e2b548', '#5a9e3d', '#8b5bb0', '#f1e2bd']);
      p.r(x - 16, y - sy, 32, 1, WOOD.hi);
    }
    for (let i = 0; i < 6; i++) p.r(x - 21 + i * 2, y - 23 - i, 42 - i * 4, 1, i % 2 ? BARN.fill : BARN.hi);
    p.r(x - 21, y - 22, 42, 1, BARN.line);
    p.r(x + 19, y - 21, 1, 3, '#3a2a18');
    p.box(x + 17, y - 18, 5, 6, '#3a2a18', busy ? '#ffe27a' : '#a88b42');
  },
  // The field itself: four rows, the crop further on where somebody is working it.
  building(p, x, y, t, busy, scheme) {
    const c = GROUND[scheme];
    for (let i = 0; i < 3; i++) {
      const ry = y - i * 8;
      p.r(x - 21, ry - 4, 42, 5, c.soil);
      p.r(x - 21, ry - 4, 42, 1, '#a06a3c', 0.5);
      for (let n = 0; n < 6; n++) {
        const grown = busy ? Math.min(3, Math.floor((t * 0.5 + noise(n, i) * 4) % 4.6)) : 1 + Math.floor(noise(n, i) * 2);
        crop(p, x - 17 + n * 7, ry - 1, grown, i === 1 ? '#e5482f' : i ? '#f08c2e' : '#f4d13c');
      }
    }
  },
  // The market stall and its scales: nothing goes in the bin unweighed.
  checking(p, x, y, t, busy) {
    for (const px of [x - 19, x + 17]) p.r(px, y - 22, 2, 22, WOOD.line);
    for (let i = 0; i < 10; i++) {
      p.r(x - 21 + i * 4 + (i > 4 ? 1 : 0), y - 28, 4, 7, i % 2 ? '#ffffff' : BARN.fill);
      p.r(x - 21 + i * 4 + (i > 4 ? 1 : 0), y - 21, 3, 1, i % 2 ? '#d8d2c6' : BARN.lo);
    }
    desk(p, x, y, 38, 10, WOOD);
    const tip = busy ? Math.round(Math.sin(t * 2.4) * 1.4) : 1;
    p.r(x - 1, y - 19, 2, 9, STONE.line);
    p.r(x - 9, y - 19 + (tip > 0 ? 1 : 0), 9, 1, STONE.line);
    p.r(x, y - 19 + (tip < 0 ? 1 : 0), 9, 1, STONE.line);
    p.box(x - 12, y - 16 + tip, 8, 3, STONE.line, STONE.hi);
    p.box(x + 4, y - 16 - tip, 8, 3, STONE.line, STONE.hi);
    p.r(x - 10, y - 18 + tip, 4, 2, '#e5482f');
    p.r(x + 6, y - 18 - tip, 4, 2, STONE.lo);
    p.box(x + 11, y - 15, 7, 5, WOOD.line, WOOD.lo);
    for (const [ox, col] of [[12, '#f08c2e'], [14, '#f4d13c'], [16, '#f08c2e']] as const) p.r(x + ox, y - 16, 2, 2, col);
  },
  // The farmhouse porch: your door, with the lamp lit when somebody is on the step.
  you(p, x, y, _t, busy, scheme) {
    p.box(x - 20, y - 20, 40, 20, '#5d4a35', '#f0dfb6', '#fff5d8');
    for (let i = 1; i < 5; i++) p.r(x - 19, y - 20 + i * 4, 38, 1, '#d6c08d');
    for (let i = 0; i < 8; i++) p.r(x - 23 + i * 2, y - 21 - i, 46 - i * 4, 1, i % 2 ? '#3f6f9c' : '#5a90c2');
    p.r(x - 23, y - 20, 46, 1, '#23435f');
    p.box(x - 6, y - 16, 11, 16, WOOD.line, BARN.fill, BARN.hi);
    p.r(x + 2, y - 8, 1, 2, '#ffd23f');
    for (const wx of [x - 17, x + 9]) {
      p.box(wx, y - 15, 8, 8, WOOD.line, busy || scheme === 'dark' ? '#ffe27a' : '#9fdcf5');
      p.r(wx + 4, y - 14, 1, 6, WOOD.line);
      p.r(wx + 1, y - 11, 6, 1, WOOD.line);
    }
    p.box(x - 10, y - 17, 3, 4, '#3a2a18', busy ? '#ffe27a' : '#a88b42');
    p.box(x - 10, y - 2, 19, 3, STONE.line, STONE.hi);
  },
  // The barn, doors open on the hay.
  finished(p, x, y, _t, busy) {
    p.box(x - 19, y - 19, 38, 19, BARN.line, BARN.fill, BARN.hi);
    for (let i = 0; i < 9; i++) p.r(x - 19 + i * 2, y - 20 - i, 38 - i * 4, 1, BARN.fill);
    for (let i = 0; i < 10; i++) {
      p.r(x - 21 + i * 2, y - 19 - i, 3, 1, '#f6ead0');
      p.r(x + 18 - i * 2, y - 19 - i, 3, 1, '#f6ead0');
    }
    p.box(x - 3, y - 25, 6, 5, '#f6ead0', '#3a1810');
    p.box(x - 11, y - 14, 22, 14, '#f6ead0', '#35170e');
    p.box(x - 9, y - 7, 9, 7, STRAW.line, STRAW.fill, STRAW.hi);
    p.box(x, y - 7, 9, 7, STRAW.line, STRAW.fill, STRAW.hi);
    p.box(x - 5, y - 13, 9, 7, STRAW.line, STRAW.fill, STRAW.hi);
    if (busy) (p.r(x - 2, y - 24, 4, 3, '#ffe27a'));
  },
};

const HAT = ['.....ddddd......', '.....dAAadd.....', '....dAAaAAd.....', '....dhhHhhd.....', '.dddAAAAaAAddd..', '..ddddddddddd...'] as const;
const SHIRT = ['...dyyrrryyd....', '..orrRrrRrrro...', '..orruuuuurro...', '...ouuuUuuo.....'] as const;

export const harvest: ThemeArt = {
  worker: {
    body: [...HAT, '....osssssso....', '....osksskso....', '....osksskso....', '....ossssmso....', ...SHIRT],
    blink: [...HAT, '....osssssso....', '....osssssso....', '....okksskko....', '....ossssmso....', ...SHIRT],
    legs: {
      stand: ['....ouuouuo.....', '....ouo.ouo.....', '....ouo.ouo.....', '....oooooooo....'],
      stepA: ['....ouuouuo.....', '...ouo...ouo....', '..ouo....ouo....', '..ooo....oooo...'],
      stepB: ['....ouuuuo......', '.....ouuo.......', '.....ouuo.......', '....oooooo......'],
    },
    palette: { o: '#4a2a12', h: '#e8bd50', H: '#fbe28e', s: '#e6cb95', k: '#2c1808', m: '#9c5a34', y: '#f2c94c', r: '#c8472f', R: '#f0d9a8', u: '#3f6f9c', U: '#ffd23f' },
    hand: '#f2c94c',
  },
  items: {
    TODO: ['...oooooo...', '....otto....', '...osssso...', '..oshhssso..', '.oshhsssslo.', '.osssggssso.', '.osssgggslo.', '.ossggssslo.', '.osssssssllo', '.oslllllllo.', '..oooooooo..'],
    IN_PROGRESS: ['..gg....gg..', '.gGGg..gGGg.', '..gGGggGGg..', '...ggGGgg...', '.....gg.....', '..oooooooo..', '..opppppPo..', '..oPPPPPPo..', '...oppppo...', '...oppPPo...', '...oooooo...'],
    DONE: ['...oooooo...', '..o.rr..Go..', '.oorRrGrrOo.', '.orRrryyrRro', '.orrryYyrrro', 'oooooooooooo', 'obBbBbBbBbBo', 'oBbBbBbBbBbo', 'obBbBbBbBbBo', '.oBbBbBbBbo.', '..oooooooo..'],
    UNKNOWN: ['...oooooo...', '....otto....', '...ouuuuo...', '..oukkkkuo..', '.oukkuukkuo.', '.ouuuuukkuo.', '.ouuuukkuuo.', '.ouuuuuuuuo.', '.ouuuukkuuo.', '.ouuuuuuuuo.', '..oooooooo..'],
  },
  itemPalette: () => ({ o: '#4a2a12', s: '#dcc48c', h: '#f7ebc8', l: '#b59657', t: '#8a6a33', g: '#3f8f35', G: '#7ccf57', p: '#c96a3a', P: '#a34e26', r: '#d63c2a', R: '#ff8a6b', y: '#f4b62c', Y: '#ffe27a', O: '#f08c2e', b: '#c98a45', B: '#9c6227', u: '#b7b2a6', k: '#403a30' }),
  gap: { light: '#f3d9a4', dark: '#c9a878' },
  back(p, l, scheme) {
    const c = GROUND[scheme];
    p.r(0, 0, l.w, l.floor, c.sky);
    racks(p, l, { shelf: scheme === 'dark' ? { ...WOOD, fill: '#7a4b24', hi: '#a56c38' } : WOOD, post: { ...WOOD, lo: '#4a2a12' }, back: c.back, foot: WOOD.line });
    boards(p, l, 200, c.grass, c.grass, c.edge);
    p.r(0, l.floor, l.w, l.h - l.floor, c.grass);
    specks(p, l, 6, 0.42, c.blade, 2);
    for (let i = 0; i < l.w / 9; i++) {
      // Flowers, where nobody walks.
      const fx = Math.floor(noise(i, 1) * l.w);
      const fy = l.floor + 5 + Math.floor(noise(1, i) * (l.h - l.floor - 8));
      p.r(fx, fy, 1, 1, '#fff6d8', scheme === 'dark' ? 0.5 : 1);
      p.r(fx - 1, fy + 1, 3, 1, ['#ff8fb1', '#ffd23f', '#ffffff'][i % 3]!, scheme === 'dark' ? 0.45 : 1);
    }
    p.r(0, l.floor + 1, l.w, 2, '#000000', 0.2);
    grounds(p, l, (s, x, y, w, h) => {
      // A worn patch of earth in front of each place, its edges eaten by the grass.
      p.r(x + 1, y + 2, w - 2, h - 4, c.path);
      p.r(x + 3, y, w - 6, h, c.path);
      for (let i = 0; i < w; i += 3) {
        if (noise(x + i, y) > 0.5) p.r(x + i, y, 2, 2, c.grass);
        if (noise(y, x + i) > 0.5) p.r(x + i, y + h - 2, 2, 2, c.grass);
      }
      for (let gy = y + 4; gy < y + h - 3; gy += 5) for (let gx = x + 4; gx < x + w - 4; gx += 6) if (noise(gx, gy) > 0.6) p.r(gx + Math.floor(noise(gy, gx) * 4), gy, 2, 1, c.grit);
      // Yours is roped off, in red.
      if (s.place === 'you') {
        const rope = scheme === 'dark' ? '#d9634a' : '#b5381f';
        for (let i = 3; i < w - 4; i += 4) {
          p.r(x + i, y + 2, 2, 1, rope);
          p.r(x + i, y + h - 3, 2, 1, rope);
        }
        for (let i = 3; i < h - 4; i += 4) {
          p.r(x + 2, y + i, 1, 2, rope);
          p.r(x + w - 3, y + i, 1, 2, rope);
        }
      }
    });
  },
  station: (p, s, { t, busy, scheme }) => stations[s.place](p, s.stand.x, s.stand.y, t, busy, scheme),
  tool(p, place, x, y, beat, left) {
    const d = left ? -1 : 1;
    if (place === 'reading') {
      const bx = left ? x - 7 : x;
      p.box(bx, y - 2, 8, 6, '#6b1f14', '#fff5d8');
      p.r(bx + 4, y - 2, 1, 6, '#6b1f14');
      p.r(bx + (beat ? 2 : 5), y, 1, 2, '#a8895a');
    } else if (place === 'building') {
      // A hoe: up, and into the soil.
      if (beat) {
        p.r(x, y - 8, 1, 11, '#7a4d22');
        p.r(left ? x - 4 : x, y - 9, 5, 2, '#c3cfda');
      }
      else {
        for (let i = 0; i < 7; i++) p.r(x + d * i, y - 1 + Math.floor(i * 0.9), 1, 1, '#7a4d22');
        p.r(x + d * 7 - (left ? 0 : 1), y + 4, 2, 4, '#c3cfda');
      }
    } else {
      // Something from the basket, turned in the light.
      const bx = left ? x - 4 : x;
      p.box(bx, y - 2 - beat, 5, 5, '#6b1f14', '#e5482f', '#ff9c80');
      p.r(bx + 2, y - 4 - beat, 1, 2, '#3f8f35');
    }
  },
  glow: '#ffe08a',
  spark: '#8ed65a',
};
