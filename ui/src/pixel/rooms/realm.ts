/**
 * Realm's great hall for the 3D floor (#697): a stone wall of blind arches, a candle on each pier between the columns, oak shelves
 * hung on iron chains, and a rug on the flagstones for each place, the red one before the throne. Stone and cloth stay within a
 * few shades of each other, so the owls and what they carry are what is seen. The draught is original and therefore listed.
 */

import { down, slab } from '../picture.ts';
import type { Box } from '../layout.ts';
import type { Room } from './types.ts';

type G = CanvasRenderingContext2D;

const HALL = {
  light: {
    course: 'rgb(74 56 32 / 0.10)', recess: 'rgb(74 56 32 / 0.13)', recessLow: 'rgb(74 56 32 / 0.05)', arch: 'rgb(255 248 228 / 0.20)', pier: '#d3c7ae', pierLow: '#b3a68b', pierEdge: 'rgb(74 56 32 / 0.22)',
    flags: ['#cdc2ab', '#c7bba3', '#d2c8b2', '#c9bea8'], joint: '#b1a489', crack: 'rgb(84 66 40 / 0.22)',
    rug: '#8d98a0', rugEdge: '#76828c', red: '#9c3d36', redEdge: '#7c2a26', gold: '#c4983a', weave: 'rgb(255 255 255 / 0.045)', under: 'rgb(56 40 20 / 0.20)',
    chain: '#4d4a46', chainLit: '#8b867c', oak: '#8a5a30', oakLit: '#b98049', oakEnd: '#5f3a1c', iron: '#3f3d3b', halo: 0.34,
  },
  dark: {
    course: 'rgb(0 0 0 / 0.20)', recess: 'rgb(0 0 0 / 0.30)', recessLow: 'rgb(0 0 0 / 0.10)', arch: 'rgb(236 214 170 / 0.055)', pier: '#3a332a', pierLow: '#29231c', pierEdge: 'rgb(0 0 0 / 0.45)',
    flags: ['#27221c', '#2a251f', '#24201a', '#2c2720'], joint: '#1a1612', crack: 'rgb(0 0 0 / 0.35)',
    rug: '#2b333d', rugEdge: '#222830', red: '#561f1d', redEdge: '#3f1514', gold: '#96742c', weave: 'rgb(255 255 255 / 0.022)', under: 'rgb(0 0 0 / 0.45)',
    chain: '#5a554d', chainLit: '#8f8778', oak: '#6b4322', oakLit: '#95653a', oakEnd: '#452a13', iron: '#6a645a', halo: 0.5,
  },
} as const;

/** A number from 0 to 1 that is always the same for the same place, so a repaint never moves a stone. */
const at = (x: number, y: number) => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

function glow(g: G, x: number, y: number, r: number, a: number, tint = '255 172 72') {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgb(${tint} / ${a})`);
  f.addColorStop(0.4, `rgb(${tint} / ${a * 0.42})`);
  f.addColorStop(1, `rgb(${tint} / 0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A flame with its foot at x, y, its tip leaning by `lean`. */
function flame(g: G, x: number, y: number, h: number, lean: number, outer: string, inner: string) {
  for (const [k, color] of [[1, outer], [0.58, inner]] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x + lean * k, y - h * k);
    g.bezierCurveTo(x + h * 0.12 * k + lean * 0.5, y - h * 0.62 * k, x + h * 0.32 * k, y - h * 0.36 * k, x + h * 0.24 * k, y - h * 0.12 * k);
    g.quadraticCurveTo(x, y + h * 0.1 * k, x - h * 0.24 * k, y - h * 0.12 * k);
    g.bezierCurveTo(x - h * 0.32 * k, y - h * 0.36 * k, x - h * 0.12 * k + lean * 0.5, y - h * 0.62 * k, x + lean * k, y - h * k);
    g.fill();
  }
}

/** Where a point of the model is in its picture: the camera of render.py, which looks down 18 degrees at a field 3 wide. */
const seen = (b: Box, x: number, y: number, z: number) => ({ x: b.x + b.w * (0.5 + x / 3), y: b.y + b.h * 0.5 - ((z - 1.05) * 0.951 + (y - 0.3) * 0.309) * (b.w / 3) });
/** A slow waver from -1 to 1, and none at all when nothing may move. */
const waver = (t: number, n: number) => (t ? Math.sin(t * 2.3 + n * 1.9) * 0.6 + Math.sin(t * 5.1 + n * 4.3) * 0.4 : 0);

/** A place's candle: the picture has its flame, and this lets it breathe. */
function lit(g: G, b: Box, x: number, y: number, z: number, t: number, n: number, halo: number, size = 1) {
  const p = seen(b, x, y, z);
  const u = b.w / 3;
  const w = waver(t, n);
  glow(g, p.x, p.y - u * 0.16, u * (0.62 + w * 0.05) * size, halo * (0.8 + w * 0.12));
  flame(g, p.x, p.y, u * (0.36 + w * 0.03) * size, w * u * 0.035, 'rgb(255 140 34 / 0.75)', '#ffe39a');
}

export const realm: Room = {
  colors: {
    light: { wall: '#c9bda4', wallLow: '#b9ac91', floor: '#cdc2ab', floorLow: '#c2b69d', joint: 'rgb(84 66 40 / 0.12)', bay: 'rgb(0 0 0 / 0)', bayEdge: '#dcbb6a', post: '#8a5a30', postLit: '#b98049', shelf: '#8a5a30', shelfLit: '#b98049', shade: 'rgb(56 40 20 / 0.24)', gap: '#4d3b23', light: '255 214 130', call: '255 190 84' },
    dark: { wall: '#2b2620', wallLow: '#201b16', floor: '#28231d', floorLow: '#1e1a15', joint: 'rgb(0 0 0 / 0.3)', bay: 'rgb(0 0 0 / 0)', bayEdge: '#8d7136', post: '#6b4322', postLit: '#95653a', shelf: '#6b4322', shelfLit: '#95653a', shade: 'rgb(0 0 0 / 0.45)', gap: '#ab9b7c', light: '255 176 88', call: '255 160 62' },
  },
  ground(g, l, scheme) {
    const c = HALL[scheme];
    const top = l.floor;
    // Flagstones, laid in courses of one depth, no two the same width.
    g.save();
    g.beginPath();
    g.rect(0, top, l.w, l.h - top);
    g.clip();
    g.globalAlpha = 0.55;
    g.fillStyle = c.joint;
    g.fillRect(0, top, l.w, l.h - top);
    for (let y = top, row = 0; y < l.h; y += 15, row++) {
      for (let x = -8 - at(row, 3) * 18, i = 0; x < l.w; i++) {
        const w = 20 + Math.round(at(i, row) * 14);
        slab(g, x + 0.35, y + 0.35, w - 0.7, 14.3, 1.1, c.flags[Math.floor(at(row + 7, i) * c.flags.length)]!);
        if (at(i * 3 + 1, row * 5) > 0.88) {
          g.strokeStyle = c.crack;
          g.lineWidth = 0.45;
          g.beginPath();
          g.moveTo(x + w * 0.3, y + 0.5);
          g.lineTo(x + w * 0.42, y + 4.5);
          g.lineTo(x + w * 0.36, y + 7);
          g.lineTo(x + w * 0.5, y + 10);
          g.stroke();
        }
        x += w;
      }
    }
    g.globalAlpha = 1;
    // A rug before each place. The plan's own dashes, drawn over it later, are its gold stitching.
    for (const s of Object.values(l.stations)) {
      const throne = s.place === 'you';
      const y = s.stand.y - 4.4;
      const h = s.y + s.h - s.stand.y + 2.8;
      const x = s.x + 1.6;
      const w = s.w - 3.2;
      slab(g, x + 0.6, y + 1.4, w, h, 2.6, c.under);
      g.strokeStyle = c.gold;
      g.lineWidth = 0.55;
      g.beginPath();
      for (let i = 2.4; i < w - 1.6; i += 2.2) {
        g.moveTo(x + i, y + h - 0.4);
        g.lineTo(x + i, y + h + 2);
      }
      g.stroke();
      slab(g, x, y, w, h, 2.6, throne ? c.redEdge : c.rugEdge);
      slab(g, x + 4, y + 4, w - 8, h - 8, 1.4, throne ? c.red : c.rug);
      // The weave: one lozenge in the middle and a quarter of one in each corner, barely there.
      g.save();
      g.beginPath();
      g.rect(x + 4, y + 4, w - 8, h - 8);
      g.clip();
      g.fillStyle = c.weave;
      const [mx, my] = [x + w / 2, y + h / 2];
      for (const [px, py, k] of [[mx, my, 0.4], [mx, my, 0.27], [x + 4, y + 4, 0.2], [x + w - 4, y + 4, 0.2], [x + 4, y + h - 4, 0.2], [x + w - 4, y + h - 4, 0.2]] as const) {
        g.beginPath();
        g.moveTo(px, py - h * k);
        g.lineTo(px + w * k, py);
        g.lineTo(px, py + h * k);
        g.lineTo(px - w * k, py);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  },
  wall(g, l, scheme) {
    const c = HALL[scheme];
    const h = l.floor;
    const bayW = l.bays[0]?.w ?? l.w;
    // Blind arches, a whole number to a column of the board, with the courses of the wall behind them.
    g.fillStyle = c.course;
    for (let y = 7, row = 0; y < h; y += 7, row++) {
      g.fillRect(0, y, l.w, 0.4);
      for (let x = 6 + (row % 2) * 8; x < l.w; x += 16) g.fillRect(x, y - 7, 0.4, 7);
    }
    const n = Math.max(1, Math.round((bayW - 8) / 38));
    for (const b of l.bays) {
      const step = (b.w - 9) / n;
      for (let i = 0; i < n; i++) {
        const x = b.x + 4.5 + step * i + 2;
        const w = step - 4;
        const rise = Math.min(w * 0.42, 11);
        const path = (d: number) => {
          g.beginPath();
          g.moveTo(x - d, h);
          g.lineTo(x - d, 3 + rise);
          g.quadraticCurveTo(x - d, 3 - d, x + w / 2, 2.4 - d);
          g.quadraticCurveTo(x + w + d, 3 - d, x + w + d, 3 + rise);
          g.lineTo(x + w + d, h);
        };
        path(0);
        g.fillStyle = down(g, 0, h, c.recess, c.recessLow);
        g.fill();
        path(0.7);
        g.strokeStyle = c.arch;
        g.lineWidth = 1.3;
        g.stroke();
      }
    }
    // A pier where two columns meet, and at each end of the hall.
    const piers = [...l.bays.map((b) => b.x), l.w];
    for (const x of piers) {
      const lit = g.createLinearGradient(x - 3.6, 0, x + 3.6, 0);
      lit.addColorStop(0, c.pier);
      lit.addColorStop(1, c.pierLow);
      slab(g, x - 3.6 + 1, 0, 7.2, h, 0, c.pierEdge);
      slab(g, x - 3.6, 0, 7.2, h, 0, lit);
      g.fillStyle = c.course;
      for (let y = 6; y < h - 3; y += 7) g.fillRect(x - 3.6, y, 7.2, 0.5);
      slab(g, x - 4.6, h - 3.2, 9.2, 3.2, 0.6, lit);
      slab(g, x - 4.6, h - 3.2, 9.2, 0.6, 0.3, c.arch);
    }
    // A candle on each pier inside the hall. These burn still: only what stands on the floor moves.
    for (const x of piers.slice(1, -1)) {
      const y = Math.min(h * 0.62, 19);
      glow(g, x, y - 7, 17, c.halo * 0.8);
      slab(g, x - 0.6, y, 1.2, 4.4, 0.6, c.iron);
      slab(g, x - 2.6, y - 0.4, 5.2, 1.3, 0.6, c.iron);
      slab(g, x - 1.1, y - 5, 2.2, 4.8, 0.5, '#f4e6bf');
      flame(g, x, y - 4.9, 4.6, 0, '#ff9a2c', '#ffe9a8');
    }
  },
  rack(g, b, shelves, scheme) {
    const c = HALL[scheme];
    const s = realm.colors[scheme].shade;
    const ends = [b.x + 7.6, b.x + b.w - 7.6];
    const low = shelves.at(-1) ?? b.y;
    // The chains the shelves hang on: a link face on, then one edge on.
    for (const x of ends) {
      for (let y = 0.6, i = 0; y < low - 1; y += 1.9, i++) {
        if (i % 2) slab(g, x - 0.35, y - 0.3, 0.7, 2.5, 0.35, c.chainLit);
        else {
          g.strokeStyle = c.chain;
          g.lineWidth = 0.6;
          g.beginPath();
          g.ellipse(x, y + 0.95, 0.85, 1.25, 0, 0, 7);
          g.stroke();
        }
      }
    }
    for (const y of shelves) {
      const x = b.x + 4.6;
      const w = b.w - 9.2;
      g.fillStyle = down(g, y + 2.8, 3, s, 'rgb(0 0 0 / 0)');
      g.fillRect(x + 1, y + 2.8, w - 2, 3);
      slab(g, x, y, w, 3, 0.7, down(g, y, 3, c.oakLit, c.oak));
      // The grain, and the ends of the board.
      g.fillStyle = c.oakEnd;
      g.globalAlpha = 0.35;
      for (let i = x + 9, n = 0; i < x + w - 14; i += 17 + at(n, y) * 12, n++) g.fillRect(i, y + 1.2 + at(y, n) * 1, 7 + at(n, 2) * 6, 0.3);
      g.globalAlpha = 1;
      for (const e of ends) {
        slab(g, e - 1.5, y - 0.35, 3, 3.75, 0.5, c.iron);
        slab(g, e - 1.5, y - 0.35, 3, 0.6, 0.3, c.chainLit);
        slab(g, e - 0.45, y + 1.2, 0.9, 0.9, 0.45, c.chainLit);
      }
    }
  },
  mark(g, x, y, w, h, scheme) {
    // A gold braid at the foot of the throne's rug.
    const gold = scheme === 'dark' ? ['#e0b04a', '#a87a24'] : ['#f0c65c', '#bf8d2a'];
    slab(g, x, y, w, h, h / 2, down(g, y, h, gold[0]!, gold[1]!));
    g.fillStyle = HALL[scheme].redEdge;
    const n = Math.floor((w - 4) / 5);
    for (let i = 0; i < n; i++) {
      const cx = x + w / 2 + (i - (n - 1) / 2) * 5;
      g.beginPath();
      g.moveTo(cx, y + 0.45);
      g.lineTo(cx + 1.3, y + h / 2);
      g.lineTo(cx, y + h - 0.45);
      g.lineTo(cx - 1.3, y + h / 2);
      g.fill();
    }
  },
  live(g, place, b, t, on, scheme) {
    const halo = HALL[scheme].halo;
    const u = b.w / 3;
    if (place === 'queue') lit(g, b, 0.96, 0.42, 0.97, t, 1, halo);
    if (place === 'reading') lit(g, b, 0.97, 0.42, 1.17, t, 2, halo);
    if (place === 'building') {
      // The hearth is banked until somebody works at it.
      const p = seen(b, -0.42, 0.4, 0.5);
      const w = waver(t, 3);
      glow(g, p.x, p.y, u * (0.85 + 0.2 * on + w * 0.04), halo * (0.62 + 0.4 * on + w * 0.1), '255 128 40');
      for (const [i, x, h] of [[0, -0.68, 0.36], [1, -0.42, 0.52], [2, -0.16, 0.4]] as const) {
        const f = seen(b, x, 0.4, 0.42);
        const k = waver(t, i + 4);
        flame(g, f.x, f.y, u * (h + on * 0.06 + k * 0.04), k * u * 0.05, 'rgb(255 122 24 / 0.8)', '#ffdf86');
      }
    }
    if (place === 'checking') {
      lit(g, b, -0.72, 0.4, 0.8, t, 5, halo * 0.7, 0.72);
      // It boils only while somebody is there to write it down.
      if (t && on > 0) {
        for (let i = 0; i < 4; i++) {
          const k = (t * 0.45 + i * 0.27) % 1;
          const p = seen(b, -0.84 + ((i * 7) % 5) * 0.055, 0.17, 1.14 + k * 0.42);
          g.globalAlpha = on * Math.sin(k * Math.PI) * 0.75;
          g.fillStyle = '#d8ffe4';
          g.beginPath();
          g.arc(p.x, p.y, u * (0.026 + 0.01 * (i % 2)), 0, 7);
          g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    if (place === 'you' && on > 0) {
      // The jewel over the throne lights when somebody is waiting under it.
      const p = seen(b, 0, 0.86, 2.02);
      glow(g, p.x, p.y, u * 0.5, on * (0.6 + (t ? Math.sin(t * 2.2) * 0.22 : 0)), '255 86 70');
    }
    if (place === 'finished' && t) {
      // Gold catches the light, one coin at a time.
      const spots = [[-0.12, 0.2, 1.12], [0.24, 0.2, 1.06], [0, 0.1, 0.3], [-0.9, 0.16, 0.05], [0.92, 0.12, 0.05]] as const;
      const k = (t / 1.6) % 1;
      const [x, y, z] = spots[Math.floor(t / 1.6) % spots.length]!;
      const p = seen(b, x, y, z);
      const r = u * 0.13 * Math.sin(k * Math.PI);
      g.fillStyle = '#fffbe6';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const d = i % 2 ? r * 0.18 : r;
        g.lineTo(p.x + Math.sin(a) * d, p.y - Math.cos(a) * d);
      }
      g.fill();
    }
  },
  dim: 'rgb(20 12 6 / 0.2)',
  sparks: { spark: ['#ffcf5a', '#ff8a2b'], dust: ['#b8a98a'], cheer: ['#ffc93c', '#c62d22', '#2f62a8', '#22a35a'] },
};
