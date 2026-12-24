/**
 * Sprawl's back room (#697): server shelving in front of a long window on the city, at dawn in the light scheme and by neon
 * in the dark one, and a floor the rain has got to. Everything that glows sits on something dark, or in the light scheme it
 * would be a pale patch on a pale wall; and what is not random here only looks it, so a repaint changes nothing.
 * The lease is month to month and in somebody else's name.
 */

import type { Scheme } from '../art/types.ts';
import type { Box, Layout } from '../layout.ts';
import type { Place } from '../where.ts';
import type { Room } from './types.ts';

type G = CanvasRenderingContext2D;

const PINK = '255 61 154';
const CYAN = '47 243 255';
const LIME = '125 255 114';
const AMBER = '255 193 77';
const VOID = '#0b0a1e';

const CITY = {
  light: { sky: ['#e2d8ef', '#f3dfe8'], far: '#d6cbe6', near: '#c8bbdd', lit: 'rgb(255 250 240 / 0.75)', frame: '#b3a6cf', frameLit: '#d9cfea', back: 'rgb(226 217 239 / 0.4)' },
  dark: { sky: ['#0b0920', '#24103a'], far: '#1d1642', near: '#0e0b26', lit: '', frame: '#1d1840', frameLit: '#332a66', back: 'rgb(10 8 28 / 0.38)' },
} as const;
const METAL = {
  light: { top: '#7a72ac', low: '#4c4582', post: '#5a5292', postLit: '#8e86c0', cable: '#a093c2', cableLit: 'rgb(255 255 255 / 0.4)' },
  dark: { top: '#4b4488', low: '#2a2458', post: '#332c68', postLit: '#5c54a0', cable: '#221c48', cableLit: 'rgb(150 140 235 / 0.35)' },
} as const;

/** The same number between 0 and 1 for the same place, every time. */
const at = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const rgb = (color: string, a: number) => `rgb(${color} / ${a})`;
function fade(g: G, x0: number, y0: number, x1: number, y1: number, ...stops: string[]) {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s));
  return f;
}
function bar(g: G, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
/** Light in the air round a tube. */
function halo(g: G, x: number, y: number, rx: number, ry: number, color: string, a: number) {
  if (a <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  f.addColorStop(0, rgb(color, a));
  f.addColorStop(0.45, rgb(color, a * 0.4));
  f.addColorStop(1, rgb(color, 0));
  g.fillStyle = f;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

/** One row of towers on the skyline, each as wide and as tall as its place in the row says. */
function towers(g: G, w: number, foot: number, tall: number, seed: number, color: string, lit: (x: number, y: number, n: number) => void) {
  let x = -4;
  for (let i = 0; x < w; i++) {
    const tw = 7 + at(i, seed) * 13;
    const th = tall * (0.35 + at(seed, i) * 0.65);
    g.fillStyle = color;
    g.fillRect(x, foot - th, tw, th);
    if (at(i, seed + 9) > 0.55) g.fillRect(x + tw * 0.4, foot - th - 4, 0.8, 4);
    if (at(i, seed + 5) > 0.6) g.fillRect(x + tw * 0.2, foot - th - 1.6, tw * 0.45, 1.6);
    for (let k = 0; k < 5; k++) lit(x + 1.5 + at(i * 7 + k, seed) * (tw - 3.5), foot - th + 2 + at(k, i + seed) * (th - 4), i * 5 + k);
    x += tw + 0.5 + at(i, seed + 3) * 4;
  }
}

function wall(g: G, l: Layout, scheme: Scheme) {
  const c = CITY[scheme];
  const foot = l.floor - 3.5;
  g.save();
  g.beginPath();
  g.rect(0, 0, l.w, foot);
  g.clip();
  g.fillStyle = fade(g, 0, 0, 0, foot, c.sky[0], c.sky[1]);
  g.fillRect(0, 0, l.w, foot);
  const window = (x: number, y: number, n: number) => {
    const hue = [PINK, CYAN, AMBER, '150 140 255'][n % 4]!;
    g.fillStyle = scheme === 'dark' ? rgb(hue, 0.42) : c.lit;
    g.fillRect(x, y, n % 3 ? 0.7 : 1.6, 0.8);
  };
  towers(g, l.w, foot, foot * 0.86, 3, c.far, () => {});
  towers(g, l.w, foot, foot * 0.6, 11, c.near, window);
  g.restore();
  // The window's sill and its bars: the racks stand in front of them.
  for (let x = 58; x < l.w - 12; x += 58) bar(g, x, 0, 1.3, foot, 0, fade(g, x, 0, x + 1.3, 0, c.frameLit, c.frame));
  bar(g, 0, foot, l.w, 3.5, 0, fade(g, 0, foot, 0, foot + 3.5, c.frameLit, c.frame));
}

function ground(g: G, l: Layout, scheme: Scheme) {
  const dark = scheme === 'dark';
  const deep = l.h - l.floor;
  // Cast slabs, each row half a slab along from the last.
  g.fillStyle = dark ? 'rgb(160 145 255 / 0.055)' : 'rgb(74 60 120 / 0.10)';
  for (let y = l.floor + 26, row = 0; y - 34 < l.h; y += 34, row++) {
    g.fillRect(0, y, l.w, 0.6);
    for (let x = row % 2 ? 26 : 52; x < l.w; x += 52) g.fillRect(x, Math.max(l.floor, y - 34), 0.6, 34);
  }
  // What the wet floor makes of the racks' tubes: long, upright and coming apart as they go.
  for (let i = 0; i < l.w / 9; i++) {
    const x = at(i, 21) * l.w;
    const h = 16 + at(21, i) * Math.min(60, deep * 0.4);
    const color = dark ? rgb(i % 3 ? PINK : CYAN, 0.05 + at(i, 4) * 0.08) : 'rgb(255 255 255 / 0.28)';
    bar(g, x, l.floor + 1, 1.5 + at(i, 8) * 5, h, 1, fade(g, 0, l.floor, 0, l.floor + h, color, 'rgb(255 255 255 / 0)'));
  }
  // Puddles, flat on the floor, with a strip of the city in each.
  for (let i = 0; i < (l.w * deep) / 7600; i++) {
    const x = at(i, 12) * l.w;
    const y = l.floor + 14 + at(12, i) * (deep - 22);
    const r = 9 + at(i, 30) * 14;
    g.save();
    g.beginPath();
    g.ellipse(x, y, r, r * 0.2, 0, 0, 7);
    g.ellipse(x + r * 0.6, y + r * 0.14, r * 0.6, r * 0.13, 0, 0, 7);
    g.clip();
    g.fillStyle = dark ? 'rgb(5 4 16 / 0.55)' : 'rgb(255 255 255 / 0.3)';
    g.fillRect(x - r * 2, y - r, r * 4, r * 2);
    const sheen = dark ? 0.2 : 0.09;
    g.fillStyle = fade(g, x - r, 0, x + r * 1.2, 0, rgb(PINK, 0), rgb(PINK, sheen), rgb('130 110 255', sheen * 0.8), rgb(CYAN, sheen), rgb(CYAN, 0));
    g.fillRect(x - r * 2, y - r, r * 4, r * 2);
    g.restore();
  }
  // Every place along the wall is plugged into it, by a cable nobody has coiled.
  const m = METAL[scheme];
  g.lineCap = 'round';
  for (const [n, st] of Object.values(l.stations).entries()) {
    if (st.y > l.floor + 20) continue;
    const top = l.floor + 1;
    const end = st.stand.y - 7;
    const side = at(n, 2) > 0.5 ? 1 : -1;
    const from = st.stand.x + side * st.w * (0.3 + at(n, 1) * 0.12);
    const swing = side * (5 + at(1, n) * 8);
    for (const [color, w, up] of [[m.cable, 1.2, 0], [m.cableLit, 0.35, -0.35]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(from, top + up);
      g.bezierCurveTo(from - swing * 1.4, top + (end - top) * 0.35 + up, from + swing * 1.6, top + (end - top) * 0.6 + up, from + swing * 0.3, end - 5 + up);
      g.quadraticCurveTo(from - swing * 0.2, end + 1 + up, st.stand.x + side * 9, end + up);
      g.stroke();
    }
  }
}

function rack(g: G, b: Box, shelves: readonly number[], scheme: Scheme) {
  const m = METAL[scheme];
  const dark = scheme === 'dark';
  bar(g, b.x + 2, 0, b.w - 4, b.y + b.h - 3, 0, CITY[scheme].back);
  for (const [n, y] of shelves.entries()) {
    const x = b.x + 3;
    const w = b.w - 6;
    bar(g, x, y + 3.4, w, 3.2, 0, fade(g, 0, y + 3.4, 0, y + 6.6, dark ? rgb(PINK, 0.2) : 'rgb(40 30 80 / 0.2)', 'rgb(0 0 0 / 0)'));
    // A shelf is the lid of a server: its face is dark, with a tube along it and the odd light.
    bar(g, x, y, w, 3.8, 0.7, VOID);
    bar(g, x, y, w, 1.2, 0.6, fade(g, 0, y, 0, y + 1.2, m.top, m.low));
    bar(g, x + 2, y + 1.9, w - 21, 0.9, 0.45, rgb(PINK, dark ? 0.95 : 1));
    for (let i = 0; i < 5; i++) bar(g, x + w - 15.5 + i * 2.7, y + 1.8, 1.4, 1.1, 0.4, at(i + n * 5, b.x + 1) > 0.35 ? rgb([LIME, CYAN, AMBER][(i + n) % 3]!, 1) : '#3a3468');
  }
  for (const x of [b.x + 0.8, b.x + b.w - 4.4]) {
    bar(g, x, 0, 3.6, b.y + b.h + 1.2, 0.8, fade(g, x, 0, x + 3.6, 0, m.postLit, m.post));
    bar(g, x + 1.1, 2, 1.4, b.y + b.h - 4, 0.6, VOID);
    for (let y = 4; y < b.y + b.h - 3; y += 5) bar(g, x + 1.4, y, 0.8, 1.6, 0.4, rgb(CYAN, at(x, y) > 0.4 ? 0.95 : 0.35));
  }
}

function mark(g: G, x: number, y: number, w: number, h: number) {
  bar(g, x, y, w, h, h / 2, VOID);
  const n = Math.max(3, Math.round(w / 7));
  const step = (w - h) / n;
  for (let i = 0; i < n; i++) bar(g, x + h / 2 + i * step + 0.6, y + h * 0.32, step - 1.2, h * 0.36, h * 0.18, rgb(i % 2 ? CYAN : PINK, 1));
}

/** Where a point of a model lands in its picture: the camera of render.py, 18 degrees up and 3 units across. */
function spot(b: Box, x: number, y: number, z: number) {
  const up = (z - 1.05) * 0.951 + (y - 0.3) * 0.309;
  return { x: b.x + b.w * (0.5 + x / 3), y: b.y + b.h * (0.5 - up / 2.55), u: b.w / 3 };
}

function live(g: G, place: Place, b: Box, t: number, on: number, scheme: Scheme) {
  const dark = scheme === 'dark';
  // By day a halo only greys the tube it is round.
  const air = dark ? 1 : 0.15;
  if (dark) g.globalCompositeOperation = 'lighter';
  const moving = t > 0 && on > 0;
  if (place === 'queue') {
    // The board counts up, and starts again.
    const lit = moving ? Math.floor(t * 0.6) % 3 : 0;
    for (let i = 0; i < 3; i++) {
      const p = spot(b, -0.46 + i * 0.46, 0.62, 1.82);
      g.globalCompositeOperation = 'source-over';
      if (i && i <= lit) bar(g, p.x - 0.14 * p.u, p.y - 0.105 * p.u, 0.28 * p.u, 0.21 * p.u, 0.04 * p.u, rgb(AMBER, 0.9 * on));
      if (dark) g.globalCompositeOperation = 'lighter';
      if (i <= lit) halo(g, p.x, p.y, 0.42 * p.u, 0.34 * p.u, AMBER, 0.28 * air);
    }
  } else if (place === 'reading') {
    for (const [x, z, w, h, color, n] of [[-0.62, 1.02, 0.86, 0.5, CYAN, 0], [0.5, 1.05, 0.98, 0.56, CYAN, 1], [-0.42, 1.66, 0.72, 0.4, LIME, 2], [0.52, 1.7, 0.66, 0.36, AMBER, 3]] as const) {
      const p = spot(b, x, 0.55, z);
      halo(g, p.x, p.y, w * 0.8 * p.u, h * 0.9 * p.u, color, (0.16 + (moving ? 0.05 * Math.sin(t * 1.7 + n * 2) : 0)) * air);
      // One pale line down each screen, as an old tube has.
      if (moving) bar(g, p.x - (w / 2) * p.u, p.y - (h / 2 - ((t * 0.22 + n * 0.3) % 1) * h) * p.u, w * p.u, 0.035 * p.u, 0, rgb(color, 0.35 * on));
    }
  } else if (place === 'building') {
    const tip = spot(b, 0.33, 0.4, 1.42);
    const beat = moving ? 0.6 + 0.4 * Math.sin(t * 5) : 0.6;
    halo(g, tip.x, tip.y, 0.34 * tip.u, 0.34 * tip.u, AMBER, 0.6 * beat * (dark ? 1 : 0.6));
    for (const x of [0.12, 0.66]) {
      const p = spot(b, x, 0.2, 0.31);
      halo(g, p.x, p.y, 0.34 * p.u, 0.34 * p.u, CYAN, 0.2 * air);
      if (!moving) continue;
      g.strokeStyle = rgb('226 254 255', 0.7 * on);
      g.lineWidth = 0.05 * p.u;
      for (const k of [0, Math.PI]) {
        g.beginPath();
        g.arc(p.x, p.y, 0.13 * p.u, t * 5 + k, t * 5 + k + 0.9);
        g.stroke();
      }
    }
  } else if (place === 'checking') {
    const mid = spot(b, 0, 0.4, 1.2);
    halo(g, mid.x, mid.y, 0.95 * mid.u, 0.95 * mid.u, CYAN, 0.16 * air);
    if (moving) {
      const z = 1.2 + Math.sin(t * 1.3) * 0.42;
      const p = spot(b, 0, 0.16, z);
      const half = Math.sqrt(0.7 ** 2 - (z - 1.2) ** 2) * p.u;
      bar(g, p.x - half, p.y - 0.09 * p.u, half * 2, 0.18 * p.u, 0.09 * p.u, rgb(PINK, 0.22 * on));
      bar(g, p.x - half, p.y - 0.022 * p.u, half * 2, 0.044 * p.u, 0.02 * p.u, rgb(PINK, on));
    }
  } else if (place === 'you') {
    const eye = spot(b, 0, 0.6, 1.61);
    // The sign has a tired tube: once in a while it dips, and comes back.
    const dip = moving && t % 6.5 < 0.16;
    halo(g, eye.x, eye.y, 1.45 * eye.u, 0.8 * eye.u, PINK, (dip ? 0.08 : 0.3) * air);
    halo(g, eye.x, eye.y, 0.45 * eye.u, 0.45 * eye.u, CYAN, 0.3 * air);
    const bell = spot(b, 0, 0.3, 1.1);
    halo(g, bell.x, bell.y, 0.5 * bell.u, 0.34 * bell.u, AMBER, (0.2 + (moving ? 0.35 * on * (0.5 + 0.5 * Math.sin(t * 3)) : 0.2 * on)) * (dark ? 1 : 0.7));
    if (dip) {
      g.globalCompositeOperation = 'source-over';
      halo(g, eye.x, eye.y, 1.1 * eye.u, 0.5 * eye.u, '11 10 30', 0.5);
    }
  } else {
    const top = spot(b, 0, 0.06, 2.11);
    halo(g, top.x, top.y, 1.3 * top.u, 0.22 * top.u, LIME, 0.25 * air);
    // The full lockers take turns to say so.
    const turn = moving ? Math.floor(t * 0.8) % 9 : -1;
    for (let i = 0; i < 9; i++) {
      if (((i % 3) + Math.floor(i / 3) * 2) % 3 === 1) continue;
      const p = spot(b, -0.8 + (i % 3) * 0.8, 0.15, 0.44 + Math.floor(i / 3) * 0.64);
      halo(g, p.x, p.y, 0.44 * p.u, 0.36 * p.u, LIME, (i === turn ? 0.34 * on : 0.1) * (dark ? 1 : 0.5));
    }
  }
}

export const sprawl: Room = {
  colors: {
    light: { wall: '#e2d8ef', wallLow: '#f3dfe8', floor: '#ddd6e8', floorLow: '#cfc7de', joint: 'rgb(74 60 120 / 0.10)', bay: 'rgb(255 255 255 / 0.36)', bayEdge: '#a89cc9', post: '#5a5292', postLit: '#8e86c0', shelf: '#4c4582', shelfLit: '#7a72ac', shade: 'rgb(44 32 84 / 0.24)', gap: '#54467f', light: '132 104 255', call: PINK },
    dark: { wall: '#0b0920', wallLow: '#24103a', floor: '#131029', floorLow: '#0c0a1c', joint: 'rgb(160 145 255 / 0.05)', bay: 'rgb(140 120 255 / 0.06)', bayEdge: '#51458f', post: '#332c68', postLit: '#5c54a0', shelf: '#2a2458', shelfLit: '#4b4488', shade: 'rgb(0 0 0 / 0.5)', gap: '#9a94d6', light: '70 150 255', call: PINK },
  },
  wall,
  ground,
  rack,
  mark,
  live,
  dim: 'rgb(8 6 26 / 0.18)',
  sparks: { spark: ['#ffc14d', '#2ff3ff'], dust: ['#9a92c0'], smoke: ['#6c668f'], cheer: ['#ff3d9a', '#2ff3ff', '#7dff72', '#ffc14d'] },
};
