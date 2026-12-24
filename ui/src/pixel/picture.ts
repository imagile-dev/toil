/**
 * The floor drawn with pictures instead of pixels (#697): a theme's workers, places and items are 3D models photographed once
 * (scripts/art/), and this stands them on the same plan (layout.ts), moved by the same rules (engine.ts). The room itself,
 * its wall, racks and marked bays, is drawn here, since it is as wide as the window: in the theme's own colours, with
 * whatever the theme draws its own way (rooms/). Everything is in the plan's own units;
 * the canvas is as fine as the screen, so nothing is ever scaled up. The photographer was asked for one size and sent 45.
 */

import type { AssignAdapter } from '../assign/model.ts';
import type { StatusCategory } from '../toil.ts';
import type { PictureArt, Scheme } from './art/types.ts';
import type { Room } from './rooms/types.ts';
import { beatOf, calls, held, startled, type Actor, type Floor, type SceneInput } from './engine.ts';
import { CELL, CRATE } from './layout.ts';
import { PLACES, type Place } from './where.ts';

/** The pictures a floor needs, by what they are of. */
export interface Pictures {
  workers: Record<AssignAdapter | 'none', CanvasImageSource>;
  stations: Record<Place, CanvasImageSource>;
  items: Record<'shut' | 'open' | 'done', CanvasImageSource>;
}

/** The sheet of a worker's poses, six across (scripts/art/render.py, FRAMES), in pictures of this many pixels. */
const FRAME = 144;
const ACROSS = 6;
const POSE = { idle: [0, 1], blink: 2, walk: 3, reading: [11, 12], building: [13, 14], checking: [15, 16], asks: [17, 18], failed: [19, 20], done: [21, 22], startled: 23 } as const;
/** How big each picture stands: a worker's for each unit of its height, the rest in the plan's units; and how far down it the floor line is: both follow from the camera in render.py. */
const WORKER_SIZE = 1.44;
/** How far one of the eight walking pictures carries a worker: its feet stay where they are put. */
const STRIDE = 2.6;
const WORKER_FEET = 0.8;
const STATION = { wide: 1.28, tall: 0.85, feet: 0.927 } as const;
const ITEM = { shut: { size: 16, feet: 0.985 }, open: { size: 21.6, feet: 0.86 }, done: { size: 16, feet: 0.985 } } as const;
const LOOK: Record<StatusCategory, keyof typeof ITEM> = { TODO: 'shut', IN_PROGRESS: 'open', DONE: 'done', UNKNOWN: 'shut' };

const HAZARD = ['#1b222c', '#ffc62e'] as const;

type G = CanvasRenderingContext2D;
export const slab = (g: G, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
export const down = (g: G, y: number, h: number, top: string, low: string) => {
  const f = g.createLinearGradient(0, y, 0, y + h);
  f.addColorStop(0, top);
  f.addColorStop(1, low);
  return f;
};
/** A strip of black and yellow, cut on the slant and held to its own box. */
function tape(g: G, x: number, y: number, w: number, h: number) {
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.clip();
  g.fillStyle = HAZARD[0];
  g.fillRect(x, y, w, h);
  g.fillStyle = HAZARD[1];
  for (let i = x - h; i < x + w; i += 6) {
    g.beginPath();
    g.moveTo(i, y + h);
    g.lineTo(i + 3, y + h);
    g.lineTo(i + 3 + h, y);
    g.lineTo(i + h, y);
    g.fill();
  }
  g.restore();
}

/** An item on its feet at the middle of its cell's floor. */
function item(g: G, pics: Pictures, category: StatusCategory, x: number, y: number) {
  const look = LOOK[category];
  const { size, feet } = ITEM[look];
  g.drawImage(pics.items[look], x - size / 2, y - size * feet, size, size);
}

/** The room and what stands on its racks: painted once for each change. */
export function paintRoom(g: G, s: SceneInput, art: PictureArt) {
  const { layout: l, scheme } = s;
  const { room, pictures: pics } = art;
  const c = room.colors[scheme];
  g.fillStyle = down(g, 0, l.floor, c.wall, c.wallLow);
  g.fillRect(0, 0, l.w, l.floor);
  g.fillStyle = down(g, l.floor, l.h - l.floor, c.floor, c.floorLow);
  g.fillRect(0, l.floor, l.w, l.h - l.floor);
  if (room.ground) room.ground(g, l, scheme);
  else {
    // Poured in slabs.
    g.fillStyle = c.joint;
    for (let x = 40; x < l.w; x += 40) g.fillRect(x, l.floor, 0.6, l.h - l.floor);
    for (let y = l.floor + 24; y < l.h; y += 40) g.fillRect(0, y, l.w, 0.6);
  }
  room.wall?.(g, l, scheme);
  // The wall's foot and its shadow on the floor.
  g.fillStyle = down(g, l.floor, 9, c.shade, 'rgb(0 0 0 / 0)');
  g.fillRect(0, l.floor, l.w, 9);

  for (const b of l.bays) {
    const shelves = [...new Set(b.cells.map((p) => p.y))].map((y) => y + CRATE.h + 0.5);
    const top = (shelves[0] ?? 0) - CELL.h + 1;
    if (room.rack) {
      room.rack(g, { x: b.x, y: top, w: b.w, h: l.floor - top }, shelves, scheme);
      continue;
    }
    for (const y of shelves) {
      g.fillStyle = down(g, y + 2.6, 3, c.shade, 'rgb(0 0 0 / 0)');
      g.fillRect(b.x + 3, y + 2.6, b.w - 6, 3);
      slab(g, b.x + 2, y, b.w - 4, 2.8, 0.9, down(g, y, 2.8, c.shelfLit, c.shelf));
    }
    for (const x of [b.x + 1.4, b.x + b.w - 4.4]) {
      const post = g.createLinearGradient(x, 0, x + 3, 0);
      post.addColorStop(0, c.postLit);
      post.addColorStop(1, c.post);
      slab(g, x, top, 3, l.floor - top + 1.5, 1, post);
      g.fillStyle = 'rgb(0 0 0 / 0.28)';
      for (let y = top + 3; y < l.floor - 2; y += 4) {
        g.beginPath();
        g.arc(x + 1.5, y, 0.5, 0, 7);
        g.fill();
      }
    }
  }

  for (const place of PLACES) {
    const st = l.stations[place];
    const y = st.stand.y - 3;
    const h = st.y + st.h - y - 3;
    slab(g, st.x + 3, y, st.w - 6, h, 4, c.bay);
    g.strokeStyle = c.bayEdge;
    g.lineWidth = 0.7;
    g.setLineDash([5, 3]);
    g.beginPath();
    g.roundRect(st.x + 3, y, st.w - 6, h, 4);
    g.stroke();
    g.setLineDash([]);
    if (place === 'you') (room.mark ?? tape)(g, st.x + 6, y + h - 1.3, st.w - 12, 2.6, scheme);
  }

  for (const k of s.crates) {
    const x = k.at.x + CRATE.w / 2;
    const y = k.at.y + CRATE.h + 0.7;
    if (k.out) {
      // Checked out: a dashed outline where it goes back.
      g.strokeStyle = c.gap;
      g.lineWidth = 0.7;
      g.setLineDash([2, 1.5]);
      g.beginPath();
      g.roundRect(k.at.x + 0.2, k.at.y - 2.4, CRATE.w - 0.4, CRATE.h + 2.5, 1.6);
      g.stroke();
      g.setLineDash([]);
      continue;
    }
    if (!pics) continue;
    item(g, pics, k.category, x, y);
    if (k.flagged) badge(g, k.at.x + CRATE.w - 1.4, k.at.y + 0.8, 2.9, '#d9341f', '!');
  }
}

/** A round badge with a mark: an item that needs action now. */
function badge(g: G, x: number, y: number, r: number, color: string, mark: '!') {
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y, r + 0.6, 0, 7);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  if (mark === '!') {
    g.fillStyle = '#fff';
    slab(g, x - 0.5, y - r * 0.62, 1, r * 0.8, 0.5, '#fff');
    g.beginPath();
    g.arc(x, y + r * 0.55, 0.6, 0, 7);
    g.fill();
  }
}

const SAYS = { asks: '#1b56b8', reviews: '#7a3aa8', failed: '#c4301a', done: '#1a7f45', dots: '#4a5160' } as const;
/** What a worker has over its head: a question, a page to review, a cross, a tick, or waiting. */
function bubble(g: G, kind: keyof typeof SAYS, x: number, y: number, dark: boolean) {
  const w = 12;
  const h = 9.4;
  g.save();
  g.shadowColor = dark ? 'rgb(0 0 0 / 0.5)' : 'rgb(40 48 66 / 0.28)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  g.fillStyle = dark ? '#e6ebf3' : '#fff';
  g.beginPath();
  // The tail runs the same way round as the box, so where they overlap is filled and not a hole.
  g.moveTo(x + 1.8, y - 3);
  g.lineTo(x, y);
  g.lineTo(x - 1.8, y - 3);
  g.closePath();
  g.roundRect(x - w / 2, y - h - 1.8, w, h, 3.2);
  g.fill();
  g.restore();
  const cy = y - 1.8 - h / 2;
  g.strokeStyle = SAYS[kind];
  g.fillStyle = SAYS[kind];
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (kind === 'done') {
    g.moveTo(x - 2.4, cy + 0.2);
    g.lineTo(x - 0.7, cy + 1.9);
    g.lineTo(x + 2.6, cy - 1.9);
    g.stroke();
  } else if (kind === 'failed') {
    g.moveTo(x - 1.9, cy - 1.9);
    g.lineTo(x + 1.9, cy + 1.9);
    g.moveTo(x + 1.9, cy - 1.9);
    g.lineTo(x - 1.9, cy + 1.9);
    g.stroke();
  } else if (kind === 'reviews') {
    // A page with its corner cut and two lines on it.
    g.lineWidth = 0.9;
    g.moveTo(x + 0.8, cy - 3.1);
    g.lineTo(x - 2.4, cy - 3.1);
    g.lineTo(x - 2.4, cy + 3.1);
    g.lineTo(x + 2.4, cy + 3.1);
    g.lineTo(x + 2.4, cy - 1.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = dark ? '#e6ebf3' : '#fff';
    g.beginPath();
    g.moveTo(x - 1.3, cy - 0.2);
    g.lineTo(x + 1.3, cy - 0.2);
    g.moveTo(x - 1.3, cy + 1.6);
    g.lineTo(x + 1.3, cy + 1.6);
    g.stroke();
  } else if (kind === 'dots') {
    for (const d of [-2.9, 0, 2.9]) {
      g.moveTo(x + d, cy);
      g.arc(x + d, cy, 0.9, 0, 7);
    }
    g.fill();
  } else {
    g.arc(x, cy - 1.7, 1.6, Math.PI, Math.PI * 2.35);
    g.quadraticCurveTo(x, cy - 0.1, x, cy + 0.6);
    g.stroke();
    g.beginPath();
    g.arc(x, cy + 2.8, 0.85, 0, 7);
    g.fill();
  }
}

/** The picture of a worker for what it is doing now. */
export function poseOf(a: Actor, moving: boolean): number {
  if (moving && startled(a) && !(a.path.length && !held(a))) return POSE.startled;
  if (moving && held(a)) return (a.age + a.beat * 5) % 4.2 < 0.13 ? POSE.blink : POSE.idle[beatOf(a, 0.9)];
  if (a.path.length) return POSE.walk + (Math.floor(a.walked / STRIDE) % 8);
  const beat = moving ? beatOf(a, 1.7) : 0;
  if (!a.leaving) {
    if (a.mood === 'failed') return POSE.failed[beat];
    if (calls(a.mood)) return POSE.asks[beat];
    if (a.mood === 'done') return a.since < 2.4 || !moving ? POSE.done[beat] : POSE.idle[beatOf(a, 0.9)];
    if (a.place === 'reading' || a.place === 'building' || a.place === 'checking') return POSE[a.place][beat];
  }
  if (moving && (a.age + a.beat * 5) % 4.2 < 0.13) return POSE.blink;
  return POSE.idle[moving ? beatOf(a, 0.9) : 0];
}

function worker(g: G, pics: Pictures, a: Actor, scheme: Scheme, moving: boolean, tall: number) {
  const alpha = Math.max(0, Math.min(1, a.leaving ? 1 - a.gone / 0.35 : a.age / 0.35));
  const n = poseOf(a, moving);
  const s = WORKER_SIZE * tall;
  g.save();
  g.globalAlpha = alpha;
  // Soft, and falling a little to the right, as the furniture's own does.
  g.translate(a.x + s * 0.05, a.y - s * 0.012);
  g.scale(1, 0.27);
  const shade = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.31);
  const ink = scheme === 'dark' ? '0 0 0' : '40 48 66';
  shade.addColorStop(0, `rgb(${ink} / ${scheme === 'dark' ? 0.6 : 0.42})`);
  shade.addColorStop(0.55, `rgb(${ink} / ${scheme === 'dark' ? 0.42 : 0.26})`);
  shade.addColorStop(1, `rgb(${ink} / 0)`);
  g.fillStyle = shade;
  g.fillRect(-s * 0.31, -s * 0.31, s * 0.62, s * 0.62);
  g.scale(1, 1 / 0.27);
  g.translate(-s * 0.05, s * 0.012);
  // One whose face says something faces you, whichever side of the desk it is on.
  if (a.left && (a.path.length || a.mood === 'none') && a.watched === null) g.scale(-1, 1);
  g.drawImage(pics.workers[a.adapter ?? 'none'], (n % ACROSS) * FRAME, Math.floor(n / ACROSS) * FRAME, FRAME, FRAME, -s / 2, -s * WORKER_FEET - (moving && startled(a) ? Math.sin((a.watched! / 0.42) * Math.PI) * s * 0.12 : 0), s, s);
  g.restore();
  if (a.path.length || a.leaving) return;
  const says = a.mood === 'none' ? (a.place === 'queue' ? 'dots' : null) : a.mood;
  if (!says) return;
  g.globalAlpha = alpha;
  bubble(g, says, a.x, a.y - s * 0.735 + (says !== 'dots' && calls(says) && moving ? Math.sin((a.age + a.beat * 6) * 4) * 0.7 : 0), scheme === 'dark');
  g.globalAlpha = 1;
}

const SPARK: Room['sparks'] = { spark: ['#ffd45c', '#ff9c3a'], dust: ['#b9ad9b'], smoke: ['#7c7c86'], cheer: ['#ffc62e', '#2fb36a', '#4fa3f7', '#f27a34'] };

/** A piece of furniture with the lights down, so in dark the crew is brighter than what it stands by. Made once. */
const dim = new WeakMap<object, HTMLCanvasElement>();
function dimmed(pic: CanvasImageSource, shade: string): CanvasImageSource {
  const had = dim.get(pic);
  if (had) return had;
  const { naturalWidth: w, naturalHeight: h } = pic as HTMLImageElement;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return pic;
  g.drawImage(pic, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  dim.set(pic, c);
  return c;
}

/** One frame over the painted room, in the plan's units. */
export function drawPictures(g: G, floor: Floor, s: SceneInput, art: PictureArt, /** Seconds the scene has run; 0 when nothing may move. */ t: number) {
  const { room, pictures: pics } = art;
  if (!pics) return;
  const { layout: l, scheme } = s;
  const c = room.colors[scheme];
  const sparks = { ...SPARK, ...room.sparks };
  const actors = [...floor.actors.values()].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const place of PLACES) {
    const st = l.stations[place];
    const on = floor.moving ? (floor.lamps.get(place) ?? 0) : floor.busy(place) ? 1 : 0;
    if (on > 0) {
      // Someone is there, so the light over it is on, and brightest where somebody waits on you.
      const mid = (st.stand.y + st.y + st.h) / 2;
      const r = st.w / 2 - 4;
      const light = g.createRadialGradient(st.stand.x, mid, 0, st.stand.x, mid, r);
      const a = place === 'you' ? (scheme === 'dark' ? 0.4 : 0.5) : scheme === 'dark' ? 0.2 : 0.24;
      const tint = place === 'you' ? c.call : c.light;
      light.addColorStop(0, `rgb(${tint} / ${a * on})`);
      light.addColorStop(1, `rgb(${tint} / 0)`);
      g.fillStyle = light;
      g.fillRect(st.stand.x - r, st.stand.y - 2, r * 2, st.y + st.h - st.stand.y);
    }
    const w = Math.min(l.sizes.furniture * STATION.wide, st.w - 4);
    const h = w * STATION.tall;
    const y = st.stand.y - h * STATION.feet;
    g.drawImage(scheme === 'dark' ? dimmed(pics.stations[place], room.dim ?? 'rgb(12 18 30 / 0.2)') : pics.stations[place], st.stand.x - w / 2, y, w, h);
    if (room.live) {
      g.save();
      room.live(g, place, { x: st.stand.x - w / 2, y, w, h }, t, on, scheme);
      g.restore();
    }
  }
  for (const a of actors) worker(g, pics, a, scheme, floor.moving, l.sizes.worker.h);
  for (const k of floor.sparks) {
    const colors = sparks[k.color]!;
    g.globalAlpha = Math.min(1, k.life * 4);
    g.fillStyle = colors[Math.abs(Math.round(k.vx)) % colors.length]!;
    g.beginPath();
    g.arc(k.x, k.y, k.color === 'smoke' ? 1.4 : 0.8, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}
