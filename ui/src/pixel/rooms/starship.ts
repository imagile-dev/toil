/**
 * Starship's working deck (#697): a pale hull with one long window in it, so the items stand against the stars in both schemes,
 * over deck plates with a light in the seam. The view was approved as a wall. Nobody has asked the wall to come in.
 */

import type { Layout } from '../layout.ts';
import type { Scheme } from '../art/types.ts';
import type { Room } from './types.ts';

type G = CanvasRenderingContext2D;

/** What the window, the hull round it and the deck need beyond a room's own colours. */
const HULL = {
  light: { top: '#eef3fc', low: '#cfdaee', seam: 'rgb(58 82 132 / 0.20)', lip: '#ffffff', edge: '#8ea2c9', far: '150 128 255', near: '70 214 255', planet: '#7d9be6', planetLow: '#3f5da6', strip: '#1f9dc4', stripGlow: '31 157 196', plate: 'rgb(255 255 255 / 0.28)', groove: 'rgb(62 86 136 / 0.18)' },
  dark: { top: '#27345a', low: '#18213e', seam: 'rgb(0 4 20 / 0.42)', lip: '#4b5f98', edge: '#0a1024', far: '122 92 240', near: '54 200 240', planet: '#5573c4', planetLow: '#1c2a5c', strip: '#36d6ff', stripGlow: '54 214 255', plate: 'rgb(150 180 255 / 0.045)', groove: 'rgb(0 4 20 / 0.45)' },
} as const;

/** The same scatter for the same place every time, so a repaint moves no star. */
const speck = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const down = (g: G, y: number, h: number, top: string, low: string) => {
  const f = g.createLinearGradient(0, y, 0, y + h);
  f.addColorStop(0, top);
  f.addColorStop(1, low);
  return f;
};
const dot = (g: G, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
/** `rgb` is "r g b": light fades to its own colour with nothing left of it, since a fade to black is a smudge on a pale deck. */
const haze = (g: G, x: number, y: number, r: number, rgb: string, alpha: number) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgb(${rgb} / ${alpha})`);
  f.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Each column's own pane of the window: over its items' heads, and down to the sill they stand on. */
function panes(l: Layout) {
  const y = Math.max(3, (l.bays[0]?.cells[0]?.y ?? 12) - 7);
  return l.bays.map((b) => ({ x: b.x + 3.5, y, w: b.w - 7, h: l.floor - 2.5 - y }));
}

function sky(g: G, l: Layout, scheme: Scheme) {
  const h = HULL[scheme];
  g.save();
  g.beginPath();
  g.rect(0, 0, l.w, l.floor);
  g.clip();
  for (let x = 60, n = 0; x < l.w + 60; x += 150, n++) haze(g, x, l.floor * (n % 2 ? 0.75 : 0.2), 62, n % 2 ? h.near : h.far, n % 2 ? 0.18 : 0.28);
  // One planet, low at the far end, where Done's items leave it clear.
  const [px, py, pr] = [l.w * 0.9, l.floor + 20, Math.min(46, l.w * 0.13)] as const;
  g.fillStyle = down(g, py - pr, pr, h.planet, h.planetLow);
  dot(g, px, py, pr);
  g.fillStyle = '#fff';
  for (let n = 0; n < (l.w * l.floor) / 95; n++) {
    const [x, y] = [speck(n, 3) * l.w, speck(7, n) * l.floor] as const;
    if (Math.hypot(x - px, y - py) < pr + 1) continue;
    g.globalAlpha = 0.3 + speck(n, n) * 0.6;
    dot(g, x, y, n % 9 ? 0.28 : 0.55);
  }
  g.restore();
}

/** Where something of a model stands in its picture: across and up in the model's own units (scripts/art/render.py, `pic`). */
const at = (box: { x: number; y: number; w: number; h: number }) => {
  const u = box.w / 3;
  return { u, x: (v: number) => box.x + box.w / 2 + v * u, y: (z: number, deep = 0.6) => box.y + box.h / 2 - ((z - 1.05) * 0.951 + (deep - 0.3) * 0.309) * u };
};

export const starship: Room = {
  colors: {
    light: { wall: '#1b2a5c', wallLow: '#33508f', floor: '#dfe7f5', floorLow: '#d0daed', joint: HULL.light.groove, bay: 'rgb(255 255 255 / 0.5)', bayEdge: '#7f9bc4', post: '#8ea2c9', postLit: '#dbe5f7', shelf: '#b4c3e0', shelfLit: '#ffffff', shade: 'rgb(38 54 98 / 0.22)', gap: '#b9c9f0', light: '54 190 236', call: '255 176 58' },
    dark: { wall: '#060b1d', wallLow: '#101b3d', floor: '#141c36', floorLow: '#0d1328', joint: HULL.dark.groove, bay: 'rgb(130 170 255 / 0.06)', bayEdge: '#3f5688', post: '#33426b', postLit: '#5d72a8', shelf: '#4a5d92', shelfLit: '#93a8dc', shade: 'rgb(0 2 14 / 0.5)', gap: '#8b9cc9', light: '54 200 250', call: '255 170 56' },
  },

  wall(g, l, scheme) {
    const h = HULL[scheme];
    sky(g, l, scheme);
    const windows = panes(l);
    // The hull is everything but the panes, cut in one piece, so nothing of the sky leaks at a joint.
    g.fillStyle = down(g, 0, l.floor, h.top, h.low);
    g.beginPath();
    g.rect(0, 0, l.w, l.floor);
    for (const p of windows) g.roundRect(p.x, p.y, p.w, p.h, 4.5);
    g.fill('evenodd');
    for (const p of windows) {
      g.lineWidth = 1.1;
      g.strokeStyle = h.edge;
      g.beginPath();
      g.roundRect(p.x, p.y, p.w, p.h, 4.5);
      g.stroke();
      g.lineWidth = 0.5;
      g.strokeStyle = h.lip;
      g.beginPath();
      g.roundRect(p.x - 0.9, p.y - 0.9, p.w + 1.8, p.h + 1.8, 5.4);
      g.stroke();
      // The glass: two slanted panes of light, faint enough to read an item through.
      g.save();
      g.beginPath();
      g.roundRect(p.x, p.y, p.w, p.h, 4.5);
      g.clip();
      g.fillStyle = 'rgb(255 255 255 / 0.05)';
      for (const [from, wide] of [[0.62, 9], [0.7, 3]] as const) {
        const x = p.x + p.w * from;
        g.beginPath();
        g.moveTo(x, p.y);
        g.lineTo(x + wide, p.y);
        g.lineTo(x + wide - p.h * 0.6, p.y + p.h);
        g.lineTo(x - p.h * 0.6, p.y + p.h);
        g.fill();
      }
      g.restore();
    }
    g.fillStyle = h.seam;
    for (let x = 30; x < l.w; x += 60) g.fillRect(x, 0, 0.5, (windows[0]?.y ?? 4) - 1.2);
  },

  ground(g, l, scheme) {
    const h = HULL[scheme];
    const size = 40;
    for (let row = 0, y = l.floor; y < l.h; row++, y += size) {
      for (let x = row % 2 ? -size / 2 : 0; x < l.w; x += size * 2) {
        g.fillStyle = h.plate;
        g.fillRect(x, y, size, size);
      }
      g.fillStyle = h.groove;
      g.fillRect(0, y, l.w, 0.5);
      for (let x = row % 2 ? size / 2 : size; x < l.w; x += size) g.fillRect(x, y, 0.5, size);
    }
    // The light in the seam between the wall and the places, and between one row of places and the next.
    for (const y of new Set(Object.values(l.stations).map((s) => s.y - 2))) {
      g.fillStyle = down(g, y, 7, `rgb(${h.stripGlow} / 0.16)`, `rgb(${h.stripGlow} / 0)`);
      g.fillRect(0, y, l.w, 7);
      g.fillStyle = h.strip;
      g.globalAlpha = 0.75;
      for (let x = 4; x < l.w - 4; x += 40) {
        g.beginPath();
        g.roundRect(x, y - 0.4, Math.min(32, l.w - 4 - x), 0.8, 0.4);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  },

  /** A ledge that holds its pods in a groove, lit from under: the window's own frame is what it hangs from. */
  rack(g, box, shelves, scheme) {
    const c = starship.colors[scheme];
    const h = HULL[scheme];
    for (const y of shelves) {
      const [x, w] = [box.x + 2, box.w - 4] as const;
      g.fillStyle = down(g, y + 2.8, 4, `rgb(${h.stripGlow} / 0.32)`, `rgb(${h.stripGlow} / 0)`);
      g.fillRect(x + 3, y + 2.8, w - 6, 4);
      g.fillStyle = down(g, y, 3, c.shelfLit, c.shelf);
      g.beginPath();
      g.roundRect(x, y, w, 3, 1.5);
      g.fill();
      g.fillStyle = h.strip;
      g.beginPath();
      g.roundRect(x + 4, y + 1.7, w - 8, 0.6, 0.3);
      g.fill();
    }
  },

  /** A row of amber lamps let into the deck. */
  mark(g, x, y, w, h, scheme) {
    g.fillStyle = scheme === 'dark' ? '#2c2440' : '#4a4468';
    g.beginPath();
    g.roundRect(x, y, w, h, h / 2);
    g.fill();
    const n = Math.max(3, Math.round(w / 7));
    const step = (w - 3) / n;
    g.fillStyle = '#ffb347';
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.roundRect(x + 1.5 + i * step + step * 0.14, y + h * 0.26, step * 0.72, h * 0.48, h * 0.24);
      g.fill();
    }
  },

  live(g, place, box, t, on, scheme) {
    const m = at(box);
    const { u } = m;
    const lit = 0.45 + on * 0.55;
    if (place === 'queue') {
      // Motes rising off the pads.
      if (!t) return;
      g.fillStyle = scheme === 'dark' ? '#d8f8ff' : '#fff';
      for (const [i, x] of [-0.74, 0, 0.74].entries())
        for (let k = 0; k < 5; k++) {
          const up = (speck(k, i) + t * (0.07 + speck(i, k) * 0.05) * (0.6 + on)) % 1;
          g.globalAlpha = Math.sin(up * Math.PI) * 0.8 * lit;
          dot(g, m.x(x + (speck(i + 3, k) - 0.5) * 0.36), m.y(0.35 + up * 1.2), u * 0.022);
        }
    } else if (place === 'reading') {
      // A moon nobody has charted, going round between the other two.
      const a = 0.9 + t * 0.22;
      g.fillStyle = '#ff8f6b';
      dot(g, m.x(Math.cos(a) * 0.77), m.y(1.42 + Math.sin(a) * 0.31 + Math.cos(a) * 0.13, 0.85 + Math.sin(a) * 0.73), u * 0.042);
    } else if (place === 'building') {
      // A band of light going up the core.
      const up = t ? (t * (0.16 + on * 0.2)) % 1 : 0.5;
      const [x, y] = [m.x(-0.62), m.y(0.45 + up * 1.1, 0.4)] as const;
      const f = g.createLinearGradient(0, y - u * 0.16, 0, y + u * 0.16);
      f.addColorStop(0, 'rgb(255 255 255 / 0)');
      f.addColorStop(0.5, `rgb(255 255 255 / ${(t ? Math.sin(up * Math.PI) : 0.5) * 0.75 * lit})`);
      f.addColorStop(1, 'rgb(255 255 255 / 0)');
      g.fillStyle = f;
      g.fillRect(x - u * 0.36, y - u * 0.16, u * 0.72, u * 0.32);
    } else if (place === 'checking') {
      // The scan: a line over the pod, with its light trailing.
      const z = 0.98 + (t ? Math.sin(t * (0.6 + on * 0.7)) : 0) * 0.36;
      const y = m.y(z, 0.2);
      const half = u * Math.sqrt(Math.max(0, 0.7 ** 2 - (z - 1.05) ** 2)) * 0.98;
      g.fillStyle = down(g, y - u * 0.12, u * 0.24, 'rgb(77 255 160 / 0)', `rgb(77 255 160 / ${0.42 * lit})`);
      g.fillRect(m.x(0) - half, y - u * 0.12, half * 2, u * 0.12);
      g.globalAlpha = 0.5 + 0.5 * lit;
      g.fillStyle = '#3df094';
      g.beginPath();
      g.roundRect(m.x(0) - half, y - u * 0.018, half * 2, u * 0.036, u * 0.018);
      g.fill();
    } else if (place === 'you') {
      // The screen's sky goes by, clear of the chair, and the beacons breathe while somebody waits.
      if (t) {
        g.fillStyle = '#eaf4ff';
        for (let k = 0; k < 7; k++) {
          const go = (speck(k, 21) + t * (0.012 + speck(21, k) * 0.02)) % 1;
          g.globalAlpha = Math.sin(go * Math.PI) * 0.9;
          dot(g, m.x(-1.08 + go * 0.46), m.y(0.86 + speck(k, 5) * 0.8, 1.1), u * (0.012 + speck(5, k) * 0.012));
        }
        g.globalAlpha = 1;
      }
      const glow = on * (t ? 0.55 + 0.35 * Math.sin(t * 2.4) : 0.6);
      if (glow > 0) for (const x of [-0.96, 0.96]) haze(g, m.x(x), m.y(1.99, 1.2), u * 0.5, '255 176 58', glow);
    } else if (place === 'finished' && on > 0) {
      const glow = on * (t ? 0.3 + 0.12 * Math.sin(t * 1.6) : 0.3);
      haze(g, m.x(0), m.y(2, 0.75), u * 0.42, '77 255 160', glow);
    }
  },
  dim: 'rgb(10 16 44 / 0.16)',
  sparks: { spark: ['#ffd166', '#eafcff'], dust: ['#a9b9dc'], smoke: ['#8095c4'], cheer: ['#36d6ff', '#4dffa0', '#ffb347', '#b3a2ff'] },
};
