/**
 * Puts a 3D scene over a still picture and plays it when asked (#697). Pages import this file, which is small; three.js and
 * the models sit behind one dynamic import in studio.ts, made only once gate.ts says yes, and once for the whole page.
 * It draws only while something moves: a scene at rest costs nothing, off the screen or in a hidden tab it stops, and any
 * failure leaves the still where it was. The still is the permanent employee; this is the contractor.
 */
import type { Nudge } from '../../../../ui/src/live-icons/moves.ts';
import { url } from '../../lib/url.ts';
import { allowed, clears } from './gate.ts';
import type { Built, Rig, Studio } from './studio.ts';

export type { Built, Nudge };

export interface Player {
  /** Plays a move; `t` runs from 0 to 1. Ends on the pose at 1 and keeps it. Resolves when it is over or cut short. */
  play(ms: number, at: (t: number) => Record<string, Nudge>): Promise<void>;
  /** Draws one pose and keeps it. */
  pose(nudges: Record<string, Nudge>): void;
  /** Ends a move where it is. */
  stop(): void;
  /** Where a point of the scene lands on the figure, in CSS pixels from its top left. */
  where(x: number, y: number, z: number): { x: number; y: number };
  /** How a part was modelled, for a move that is worked out rather than written down. Null for a part the scene has not got. */
  built(part: string): Built | null;
}

export interface MountOptions {
  /** How much bigger the canvas is than the figure, each way from its centre, so a move has somewhere to go. */
  room?: number;
}

let studio: Promise<Studio | null> | undefined;
/** The page's one renderer and its models. Null when either is missing: the stills are already on screen. */
function open(): Promise<Studio | null> {
  studio ??= Promise.all([import('./studio.ts'), fetch(url('/3d/kit.bin')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))])
    .then(([{ openStudio }, file]) => openStudio(file))
    .catch(() => null);
  return studio;
}

interface Move { ms: number; at: (t: number) => Record<string, Nudge>; from: number; done: () => void }
/** What is moving now. One loop draws it all and stops with the last of it. */
const moving = new Map<object, (now: number) => void>();
let frame = 0;
function tick(now: number) {
  for (const step of [...moving.values()]) step(now);
  frame = moving.size ? requestAnimationFrame(tick) : 0;
}

/** Null when the piece should stay a still picture. Never throws. */
export async function mount(figure: HTMLElement, scene: string, opts: MountOptions = {}): Promise<Player | null> {
  try {
    if (!(await clears(figure))) return null;
    const s = await open();
    // Asked again: the models can take a while, and the reader may have changed their mind in it.
    const rig = allowed() ? s?.rig(scene) : null;
    return s && rig ? start(figure, s, rig, opts.room ?? 1) : null;
  } catch {
    return null;
  }
}

function start(figure: HTMLElement, studio: Studio, rig: Rig, room: number): Player {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'stage__live';
  canvas.style.cssText = `position:absolute;left:${(1 - room) * 50}%;top:${(1 - room) * 50}%;width:${room * 100}%;height:${room * 100}%;pointer-events:none`;
  const over = figure.querySelector<HTMLElement>('[data-stage-art]') ?? figure;
  over.append(canvas);

  let nudges: Record<string, Nudge> = {};
  let move: Move | null = null;
  let onScreen = true;
  let stale = false;

  function draw() {
    const w = over.clientWidth * room;
    const h = over.clientHeight * room;
    if (!w || !h) return;
    if (!onScreen) {
      stale = true;
      return;
    }
    stale = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) Object.assign(canvas, { width: pw, height: ph });
    if (studio.draw(rig, nudges, canvas, room)) figure.dataset.live = '';
    else delete figure.dataset.live;
  }

  function step(now: number) {
    if (!move) return;
    if (!canvas.isConnected) return end();
    const t = Math.min(1, Math.max(0, (now - move.from) / move.ms));
    nudges = move.at(t);
    draw();
    if (t >= 1) end();
  }
  function end() {
    const m = move;
    move = null;
    moving.delete(canvas);
    m?.done();
  }

  new ResizeObserver(draw).observe(over);
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries) => {
      onScreen = entries.at(-1)?.isIntersecting ?? true;
      if (onScreen && stale) draw();
    }, { rootMargin: '40px' }).observe(canvas);
  }
  // A graphics card can be taken away mid-shift. The still comes back until it does.
  studio.onLost((lost) => {
    if (lost) delete figure.dataset.live;
    else draw();
  });
  draw();

  return {
    play(ms, at) {
      end();
      if (!allowed()) {
        nudges = at(1);
        draw();
        return Promise.resolve();
      }
      return new Promise((done) => {
        move = { ms, at, from: performance.now(), done };
        moving.set(canvas, step);
        frame ||= requestAnimationFrame(tick);
      });
    },
    pose(next) {
      end();
      nudges = next;
      draw();
    },
    stop: end,
    built: (part) => studio.built(rig, part),
    where(x, y, z) {
      const w = over.clientWidth;
      const h = over.clientHeight;
      const p = studio.where(rig, x, y, z, w / h, room);
      return { x: (p.x * room + (1 - room) / 2) * w, y: (p.y * room + (1 - room) / 2) * h };
    },
  };
}
