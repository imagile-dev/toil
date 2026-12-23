/**
 * A 3D icon that moves when there is a reason to (#697): the pointer or the keyboard reaches the control it is on, or what it
 * stands for has just been chosen. At rest it is a still picture from the theme's strip, so a page of them costs one image;
 * three.js and the models are fetched once the page is quiet, and never where motion is off. A theme without the art gets
 * nothing, so its screens are as they were. Always decoration: the words beside it carry the name.
 * An icon may move without notice, but only in the direction set out in its job description.
 */
import { useEffect, useRef } from 'react';
import { assetUrl } from '../moments/assets.ts';
import { useMotionAllowed } from '../motion.ts';
import { useTheme } from '../theme-context.ts';
import { ICONS_3D, MOVES, type Icon3D } from './moves.ts';
import type { Studio } from './studio.ts';
import './live-icons.css';

type Player = Studio & { room: number };
const players = new Map<string, Promise<Player | null>>();

/** The one renderer for a theme's models. A failed fetch or no WebGL is null: the still pictures are already on screen. */
function playerFor(url: string): Promise<Player | null> {
  let p = players.get(url);
  if (!p) {
    p = Promise.all([import('./studio.ts'), import('./model.ts'), fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))])
      .then(async ([{ openStudio, ROOM }, { readModels }, file]) => {
        const s = openStudio(readModels(file));
        // Until every icon is ready the still pictures stand: an icon that waits is not noticed, and a page that waits is.
        await s?.ready();
        return s && { ...s, room: ROOM };
      })
      .catch(() => null);
    players.set(url, p);
  }
  return p;
}

let warmed = false;
function warm(url: string) {
  if (warmed) return;
  warmed = true;
  const go = () => void playerFor(url);
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 4000 });
  else window.setTimeout(go, 1500);
}

/** The icons moving now. One loop draws them all, and stops when the last one is at rest. */
const moving = new Map<HTMLCanvasElement, { player: Player; name: Icon3D; from: number }>();
let ticking = false;
function tick(now: number) {
  for (const [canvas, m] of moving) {
    const t = (now - m.from) / MOVES[m.name].ms;
    const box = canvas.parentElement;
    if (t >= 1 || !canvas.isConnected) {
      moving.delete(canvas);
      ended.set(canvas, now);
      if (box) delete box.dataset.moving;
      continue;
    }
    m.player.draw(m.name, Math.max(0, t), canvas);
    if (box) box.dataset.moving = '';
  }
  ticking = moving.size > 0;
  if (ticking) requestAnimationFrame(tick);
}

/** An icon just seen moving has said it: the pointer passing over it again is not news. */
const REST_MS = 600;
const ended = new WeakMap<HTMLCanvasElement, number>();

/** `still` is asked once the models are here: whether there is still a reason to move, after a slow first load. */
function play(url: string, name: Icon3D, canvas: HTMLCanvasElement, still: () => boolean = () => true) {
  if (performance.now() - (ended.get(canvas) ?? -REST_MS) < REST_MS) return;
  void playerFor(url).then((player) => {
    if (!player || !canvas.isConnected || moving.has(canvas) || !still()) return;
    const px = Math.ceil(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1));
    if (!px) return;
    canvas.width = canvas.height = px;
    moving.set(canvas, { player, name, from: performance.now() });
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(tick);
    }
  });
}

/** `greet` plays it once when it appears, after that many milliseconds; `on` plays it each time it turns true. */
export function LiveIcon({ name, size = 24, greet, on, className }: { name: Icon3D; size?: number; greet?: number; on?: boolean; className?: string }) {
  const theme = useTheme();
  const strip = assetUrl(theme, 'icons');
  const models = assetUrl(theme, 'iconModels');
  const allowed = useMotionAllowed();
  const canvas = useRef<HTMLCanvasElement>(null);
  const was = useRef(on);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !models || !allowed) return;
    const host = c.closest<HTMLElement>('a, button, summary, [data-icon-host]');
    const go = () => play(models, name, c, () => host?.matches(':hover, :focus-visible, :focus-within') ?? false);
    // Fetched once the page is quiet, so the first icon anybody reaches moves at once.
    warm(models);
    host?.addEventListener('pointerenter', go);
    host?.addEventListener('focus', go);
    return () => {
      host?.removeEventListener('pointerenter', go);
      host?.removeEventListener('focus', go);
    };
  }, [models, name, allowed]);

  useEffect(() => {
    const c = canvas.current;
    if (greet === undefined || !c || !models || !allowed) return;
    const id = window.setTimeout(() => play(models, name, c), greet);
    return () => window.clearTimeout(id);
  }, [greet, models, name, allowed]);

  useEffect(() => {
    const c = canvas.current;
    if (on && !was.current && c && models && allowed) play(models, name, c);
    was.current = on;
  }, [on, models, name, allowed]);

  if (!strip) return null;
  const n = ICONS_3D.length;
  return (
    <span className={`icon3d${className ? ` ${className}` : ''}`} data-icon3d={name} aria-hidden="true" style={{ width: size, height: size }}>
      <span className="icon3d__still" style={{ backgroundImage: `url("${strip}")`, backgroundSize: `${n * 100}% 100%`, backgroundPosition: `${(ICONS_3D.indexOf(name) / (n - 1)) * 100}% 0` }} />
      <canvas ref={canvas} className="icon3d__live" />
    </span>
  );
}
