/**
 * Harvest's farmyard (#697): sky, hills and a fence behind the market shelves, grass under foot and a worn patch of earth at
 * each place, by day or by lantern. It is the backdrop, so everything here is pale by day and low by night, and nothing in it
 * is as bright as a hat. A room with no ceiling, which Facilities has logged as a defect.
 */

import { down, slab } from '../picture.ts';
import type { Box } from '../layout.ts';
import type { Room } from './types.ts';

type G = CanvasRenderingContext2D;

const YARD = {
  light: { far: '#bcd9c0', near: '#a5cb9c', cloud: 'rgb(255 255 255 / 0.75)', rail: '#e2cfa6', railLow: '#cdb688', blade: ['#8fb95c', '#b7d889'], bloom: ['#fffaf0', '#ffd84f', '#f7a3bd'], earth: '#cfa878', earthLow: '#c59c6a', furrow: 'rgb(116 70 28 / 0.15)', grit: 'rgb(116 70 28 / 0.25)', wood: '#c98d50', woodLit: '#e6b77c', woodLow: '#9a6331', flag: ['#d5442f', '#fff5de', '#3d8fd6'], rope: '#8a5a2e' },
  dark: { far: '#1b2d3a', near: '#172a2a', cloud: 'rgb(170 195 235 / 0.05)', rail: '#3b3428', railLow: '#2c271f', blade: ['#1b3425', '#2d4c35'], bloom: ['#6f7a70', '#81733c', '#6f4d5b'], earth: '#403526', earthLow: '#372d20', furrow: 'rgb(0 0 0 / 0.16)', grit: 'rgb(230 200 150 / 0.08)', wood: '#7d5128', woodLit: '#a87440', woodLow: '#523317', flag: ['#d9583f', '#e8d9b5', '#4d93cf'], rope: '#8f6a40' },
} as const;

/** A number from 0 to 1 that belongs to a spot, so the yard is the same yard every time it is painted. */
const at = (x: number, y: number): number => {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
const dot = (g: G, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

/** One line of hills, from two slow waves, filled down to the fence's foot. */
function hills(g: G, w: number, foot: number, high: number, long: number, shift: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, foot);
  for (let x = 0; x <= w + 4; x += 4) g.lineTo(x, foot - high * (0.62 + 0.26 * Math.sin(x / long + shift) + 0.12 * Math.sin(x / (long * 0.43) + shift * 2)));
  g.lineTo(w + 4, foot);
  g.fill();
}

function glow(g: G, x: number, y: number, r: number, color: string, a: number) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgb(${color} / ${a})`);
  f.addColorStop(1, `rgb(${color} / 0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Where things are in a place's picture, from their place in the model (scripts/art/floors/harvest.py) and render.py's camera. */
const seen = (b: Box, x: number, y: number, z: number) => ({ x: b.x + b.w * (0.5 + x / 3), y: b.y + b.h * (0.5 - ((z - 1.05) * 0.951 + (y - 0.3) * 0.309) / 2.55) });

const LAMP = '255 205 100';

export const harvest: Room = {
  colors: {
    light: { wall: '#cfe8f3', wallLow: '#eaf3e2', floor: '#a9cd79', floorLow: '#98c068', joint: 'rgb(0 0 0 / 0)', bay: 'rgb(255 240 205 / 0.16)', bayEdge: '#96693a', post: '#9a6331', postLit: '#e6b77c', shelf: '#c98d50', shelfLit: '#e6b77c', shade: 'rgb(58 60 24 / 0.22)', gap: '#6b4a26', light: '255 226 130', call: '255 205 80' },
    dark: { wall: '#141d36', wallLow: '#22324a', floor: '#22392b', floorLow: '#1a2d22', joint: 'rgb(0 0 0 / 0)', bay: 'rgb(255 220 160 / 0.03)', bayEdge: '#7a6240', post: '#523317', postLit: '#a87440', shelf: '#7d5128', shelfLit: '#a87440', shade: 'rgb(0 0 0 / 0.42)', gap: '#c9a878', light: '255 196 96', call: '255 176 58' },
  },

  wall(g, l, scheme) {
    const c = YARD[scheme];
    const foot = l.floor;
    if (scheme === 'dark') {
      for (let i = 0; i < l.w / 7; i++) {
        g.fillStyle = `rgb(225 232 255 / ${0.25 + at(i, 3) * 0.4})`;
        dot(g, at(i, 1) * l.w, at(1, i) * foot * 0.62, 0.25 + at(i, 9) * 0.25);
      }
      const x = l.w * 0.93;
      glow(g, x, 9, 20, '214 226 255', 0.16);
      g.fillStyle = '#dfe6f5';
      dot(g, x, 9, 4.2);
      g.fillStyle = 'rgb(150 165 200 / 0.35)';
      dot(g, x - 1.3, 8.2, 0.9);
      dot(g, x + 1.2, 10.4, 0.7);
    }
    g.fillStyle = c.cloud;
    for (let i = 0; i * 74 < l.w; i++) {
      const x = i * 74 + 18 + at(i, 5) * 30;
      const y = 7 + at(5, i) * foot * 0.3;
      g.beginPath();
      g.roundRect(x, y, 19, 3.6, 1.8);
      g.roundRect(x + 4, y - 2.4, 9, 5, 2.5);
      g.fill();
    }
    const high = Math.min(22, foot * 0.5);
    hills(g, l.w, foot, high, 31, 1, c.far);
    hills(g, l.w, foot, high * 0.66, 23, 3.4, c.near);
    // The fence at the foot of it all: rails and few posts, tall enough to be seen over the lowest shelf.
    const h = Math.min(13, foot * 0.42);
    for (const y of [foot - h * 0.84, foot - h * 0.5]) slab(g, -2, y, l.w + 4, 1.3, 0.5, down(g, y, 1.3, c.rail, c.railLow));
    for (let x = 12; x < l.w; x += 27) slab(g, x, foot - h, 2.4, h, 0.8, down(g, foot - h, h, c.rail, c.railLow));
  },

  ground(g, l, scheme) {
    const c = YARD[scheme];
    // Grass, in tufts of three blades, and a flower here and there where nobody stands.
    const tall = l.h - l.floor;
    g.lineWidth = 0.6;
    g.lineCap = 'round';
    for (let i = 0; i < (l.w * tall) / 95; i++) {
      const x = at(i, 11) * l.w;
      const y = l.floor + 5 + at(11, i) * (tall - 6);
      g.strokeStyle = c.blade[i % 2]!;
      g.beginPath();
      for (const d of [-1, 0, 1]) {
        g.moveTo(x + d * 0.5, y);
        g.lineTo(x + d * 1.3, y - (d ? 1.6 : 2.3));
      }
      g.stroke();
    }
    for (let i = 0; i < (l.w * tall) / 1500; i++) {
      const x = at(i, 21) * l.w;
      const y = l.floor + 6 + at(21, i) * (tall - 9);
      g.fillStyle = c.bloom[i % 3]!;
      for (let k = 0; k < 5; k++) dot(g, x + Math.cos(k * 1.257) * 0.85, y + Math.sin(k * 1.257) * 0.75, 0.55);
      g.fillStyle = scheme === 'dark' ? '#8a6a2c' : '#f0a92e';
      dot(g, x, y, 0.45);
    }
    // The earth in front of each place, worn by feet: an uneven edge, raked in long lines.
    for (const s of Object.values(l.stations)) {
      const x = s.x + 1.5;
      const y = s.stand.y - 5;
      const w = s.w - 3;
      const h = s.y + s.h - y - 1;
      const edge = (n: number) => (at(n, s.x + s.y) - 0.5) * 2.2;
      g.fillStyle = down(g, y, h, c.earth, c.earthLow);
      const ring: [number, number][] = [];
      const step = 7;
      for (let k = 5; k < w - 5; k += step) ring.push([x + k, y + edge(k)]);
      ring.push([x + w - 1.5, y + 2]);
      for (let k = 7; k < h - 5; k += step) ring.push([x + w + edge(k + 300) * 0.5, y + k]);
      ring.push([x + w - 1.5, y + h - 2]);
      for (let k = w - 5; k > 5; k -= step) ring.push([x + k, y + h + edge(k + 600)]);
      ring.push([x + 1.5, y + h - 2]);
      for (let k = h - 5; k > 7; k -= step) ring.push([x + edge(k + 900) * 0.5, y + k]);
      ring.push([x + 1.5, y + 2]);
      g.beginPath();
      ring.forEach(([px, py], i) => {
        const [nx, ny] = ring[(i + 1) % ring.length]!;
        if (i === 0) g.moveTo((px + nx) / 2, (py + ny) / 2);
        else g.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
      });
      const [ax, ay] = ring[0]!;
      const [bx, by] = ring[1]!;
      g.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
      g.fill();
      g.strokeStyle = c.furrow;
      g.lineWidth = 1.1;
      for (let fy = y + 9; fy < y + h - 5; fy += 6) {
        g.beginPath();
        g.moveTo(x + 6, fy);
        for (let fx = 12; fx <= w - 6; fx += 6) g.lineTo(x + fx, fy + Math.sin(fx / 9 + fy) * 0.5);
        g.stroke();
      }
      g.fillStyle = c.grit;
      for (let i = 0; i < (w * h) / 170; i++) dot(g, x + 5 + at(i, s.x) * (w - 10), y + 5 + at(s.x + 1, i) * (h - 10), 0.35 + at(i, i) * 0.35);
    }
  },

  rack(g, b, shelves, scheme) {
    // A market shelf: planks on two posts, each plank with a lip along its front and a bracket at each end.
    const c = YARD[scheme];
    const { shade } = harvest.colors[scheme];
    const foot = b.y + b.h;
    for (const y of shelves) {
      g.fillStyle = down(g, y + 3.2, 3.4, shade, 'rgb(0 0 0 / 0)');
      g.fillRect(b.x + 4, y + 3.2, b.w - 8, 3.4);
      slab(g, b.x + 1.5, y - 0.2, b.w - 3, 3.5, 0.8, down(g, y, 3.5, c.wood, c.woodLow));
      slab(g, b.x + 1.5, y - 0.2, b.w - 3, 1.1, 0.5, c.woodLit);
      g.fillStyle = c.woodLow;
      g.globalAlpha = 0.45;
      for (let x = b.x + 24 + at(y, b.x) * 14; x < b.x + b.w - 14; x += 38) g.fillRect(x, y + 1.7, 7 + at(x, y) * 8, 0.4);
      g.globalAlpha = 1;
    }
    for (const [x, way] of [[b.x + 1.6, 1], [b.x + b.w - 4.8, -1]] as const) {
      g.fillStyle = c.woodLow;
      for (const y of shelves) {
        if (y + 8 > foot) continue;
        const from = way > 0 ? x + 3 : x;
        g.beginPath();
        g.moveTo(from, y + 3);
        g.lineTo(from + way * 5, y + 3);
        g.quadraticCurveTo(from + way * 0.8, y + 3.8, from, y + 8.4);
        g.fill();
      }
      const post = g.createLinearGradient(x, 0, x + 3.2, 0);
      post.addColorStop(0, c.woodLit);
      post.addColorStop(0.45, c.wood);
      post.addColorStop(1, c.woodLow);
      slab(g, x, b.y - 1, 3.2, foot - b.y + 2.4, 0.8, post);
      g.fillStyle = c.woodLit;
      dot(g, x + 1.6, b.y - 1.2, 2);
      g.fillStyle = c.woodLow;
      for (const y of shelves) dot(g, x + 1.6, y + 1.5, 0.5);
    }
  },

  mark(g, x, y, w, h, scheme) {
    // Bunting, since it is the one place where somebody is glad to see you.
    const c = YARD[scheme];
    const n = Math.max(6, Math.round(w / 5));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = c.flag[i % 3]!;
      g.beginPath();
      g.moveTo(x + i * step + 0.4, y);
      g.lineTo(x + (i + 1) * step - 0.4, y);
      g.lineTo(x + (i + 0.5) * step, y + h * 1.5);
      g.fill();
    }
    slab(g, x - 0.6, y - 0.5, w + 1.2, 0.9, 0.45, c.rope);
  },

  live(g, place, b, t, on, scheme) {
    const night = scheme === 'dark';
    const flame = t ? 0.88 + 0.08 * Math.sin(t * 5.1) + 0.04 * Math.sin(t * 8.3) : 0.9;
    if (place === 'reading') {
      const p = seen(b, 0.9, 0.56, 1.17);
      glow(g, p.x, p.y, b.w * 0.16, LAMP, (night ? 0.5 : 0.16) * (0.6 + 0.4 * on) * flame);
    } else if (place === 'checking') {
      // The needle of the scales settles where it was, and moves when there is somebody weighing.
      const p = seen(b, 0, 0.13, 1.23);
      const a = -0.5 + on * (0.75 + (t ? 0.22 * Math.sin(t * 1.7) : 0));
      g.strokeStyle = '#d5442f';
      g.lineWidth = b.w * 0.012;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(p.x - Math.sin(a) * b.w * 0.014, p.y + Math.cos(a) * b.w * 0.014);
      g.lineTo(p.x + Math.sin(a) * b.w * 0.05, p.y - Math.cos(a) * b.w * 0.05);
      g.stroke();
    } else if (place === 'you') {
      for (const x of [-0.62, 0.62]) {
        const p = seen(b, x, 0.8, 0.74);
        glow(g, p.x, p.y, b.w * 0.13, LAMP, (night ? 0.42 : 0.1) * (0.7 + 0.3 * on) * flame);
      }
      if (on > 0) {
        // The bell, ringing: two short lines at each side of it, coming and going.
        const p = seen(b, 0, 0.14, 1.5);
        const beat = t ? 0.55 + 0.45 * Math.sin(t * 3.2) : 0.8;
        g.lineCap = 'round';
        g.lineWidth = b.w * 0.013;
        for (const [r, a] of [[0.145, 0.95], [0.185, 0.6]] as const) {
          g.strokeStyle = `rgb(255 236 150 / ${on * a * beat})`;
          for (const mid of [0, Math.PI]) {
            g.beginPath();
            g.arc(p.x, p.y, b.w * r, mid - 0.42, mid + 0.42);
            g.stroke();
          }
        }
      }
    } else if (place === 'building') {
      // By day a butterfly about the sunflowers, by night a few fireflies.
      const p = seen(b, 0.42, 0.7, 1.45);
      if (night) {
        for (let i = 0; i < 3; i++) glow(g, p.x + Math.sin(t * 0.4 + i * 2.4) * b.w * 0.2 - i * b.w * 0.14, p.y + Math.cos(t * 0.53 + i * 1.7) * b.h * 0.1, 2.2, '214 255 130', 0.45 + 0.35 * Math.sin(t * 1.3 + i * 2));
      } else {
        const x = p.x + Math.sin(t * 0.7) * b.w * 0.07;
        const y = p.y + Math.sin(t * 1.1) * b.h * 0.05;
        const open = t ? 0.45 + 0.55 * Math.abs(Math.sin(t * 5)) : 0.9;
        g.fillStyle = '#f58bb4';
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(x + s * 1.3 * open, y - 0.7, 1.15 * open, 1.4, s * 0.5, 0, 7);
          g.ellipse(x + s * 0.95 * open, y + 0.95, 0.8 * open, 0.9, -s * 0.4, 0, 7);
          g.fill();
        }
        slab(g, x - 0.18, y - 0.7, 0.36, 1.5, 0.18, '#c4487c');
      }
    } else if (place === 'finished') {
      const p = seen(b, 0, 0.66, 1.35);
      glow(g, p.x, p.y, b.w * 0.1, LAMP, (night ? 0.42 : 0.08) * (0.7 + 0.3 * on) * flame);
    }
  },

  dim: 'rgb(12 20 40 / 0.24)',
  sparks: { spark: ['#8ed65a', '#ffd45c'], dust: ['#b99762'], cheer: ['#ffc928', '#4fae3e', '#ec4430', '#3d8fd6'] },
};
