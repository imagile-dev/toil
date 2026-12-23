/**
 * A 3D icon that moves when there is a reason to (#697): the pointer or the keyboard reaches the control it is on, or what it
 * stands for has just been chosen. At rest it is a still picture from the theme's strip, so a page of them costs one image;
 * three.js and the models are fetched once the page is quiet, and never where motion is off. A theme without the art gets
 * nothing, so its screens are as they were. Always decoration: the words beside it carry the name.
 * An icon may move without notice, but only in the direction set out in its job description.
 */
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { assetUrl } from '../moments/assets.ts';
import { useMotionAllowed } from '../motion.ts';
import { useTheme } from '../theme-context.ts';
import { COLOURS, PARTS, RIDES, type Look } from '../rides.ts';
import { moveOf } from './move-of.ts';
import { ICONS_3D, type Icon3D } from './moves.ts';
import type { Colours, Studio } from './studio.ts';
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

const warmed = new Set<string>();
function warm(url: string) {
  if (warmed.has(url)) return;
  warmed.add(url);
  const go = () => void playerFor(url);
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 4000 });
  else window.setTimeout(go, 1500);
}

/** The icons moving now. One loop draws them all, and stops when the last one is at rest. */
const moving = new Map<HTMLCanvasElement, { player: Player; name: string; from: number; as: Colours | undefined }>();
let ticking = false;
function tick(now: number) {
  for (const [canvas, m] of moving) {
    const t = (now - m.from) / moveOf(m.name).ms;
    const box = canvas.parentElement;
    if (t >= 1 || !canvas.isConnected) {
      moving.delete(canvas);
      ended.set(canvas, now);
      if (box) delete box.dataset.moving;
      continue;
    }
    m.player.draw(m.name, Math.max(0, t), canvas, m.as);
    if (box) box.dataset.moving = '';
  }
  ticking = moving.size > 0;
  if (ticking) requestAnimationFrame(tick);
}

/** An icon just seen moving has said it: the pointer passing over it again is not news. */
const REST_MS = 600;
const ended = new WeakMap<HTMLCanvasElement, number>();

/** `still` is asked once the models are here: whether there is still a reason to move, after a slow first load. */
function play(url: string, name: string, canvas: HTMLCanvasElement, as: Colours | undefined, still: () => boolean = () => true) {
  if (performance.now() - (ended.get(canvas) ?? -REST_MS) < REST_MS) return;
  void playerFor(url).then((player) => {
    if (!player || !canvas.isConnected || moving.has(canvas) || !still()) return;
    const px = Math.ceil(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1));
    if (!px) return;
    canvas.width = canvas.height = px;
    moving.set(canvas, { player, name, as, from: performance.now() });
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(tick);
    }
  });
}

interface Moving { size?: number; /** Plays it once when it appears, after this many milliseconds. */ greet?: number; /** Plays it each time this turns true. */ on?: boolean; className?: string }
/** Where a set of models and its still pictures are in a theme's `assets`, and the order the pictures sit in. */
const SETS = { icons: { strip: 'icons', models: 'iconModels', order: ICONS_3D as readonly string[] }, rides: { strip: 'rides', models: 'rideModels', order: RIDES as readonly string[] } };

export const LiveIcon = ({ name, ...rest }: { name: Icon3D } & Moving) => <Live set="icons" name={name} {...rest} />;
/** A Toil project's ride in small (rides.ts), beside its name. */
export const RideIcon = ({ look, ...rest }: { look: Look } & Moving) => <Live set="rides" name={look.ride} look={look} {...rest} />;

function Live({ set, name, look, size = 24, greet, on, className }: { set: keyof typeof SETS; name: string; look?: Look } & Moving) {
  const theme = useTheme();
  const strip = assetUrl(theme, SETS[set].strip);
  const models = assetUrl(theme, SETS[set].models);
  const allowed = useMotionAllowed();
  const canvas = useRef<HTMLCanvasElement>(null);
  const was = useRef(on);
  const paint = look?.paint && COLOURS[look.paint];
  const trim = look?.trim && COLOURS[look.trim];
  const as = useMemo(() => (paint || trim ? { paint, trim } : undefined), [paint, trim]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !models || !allowed) return;
    const host = c.closest<HTMLElement>('a, button, summary, [data-icon-host]');
    const go = () => play(models, name, c, as, () => host?.matches(':hover, :focus-visible, :focus-within') ?? false);
    // Fetched once the page is quiet, so the first icon anybody reaches moves at once.
    warm(models);
    host?.addEventListener('pointerenter', go);
    host?.addEventListener('focus', go);
    return () => {
      host?.removeEventListener('pointerenter', go);
      host?.removeEventListener('focus', go);
    };
  }, [models, name, allowed, as]);

  useEffect(() => {
    const c = canvas.current;
    if (greet === undefined || !c || !models || !allowed) return;
    const id = window.setTimeout(() => play(models, name, c, as), greet);
    return () => window.clearTimeout(id);
  }, [greet, models, name, allowed, as]);

  useEffect(() => {
    const c = canvas.current;
    if (on && !was.current && c && models && allowed) play(models, name, c, as);
    was.current = on;
  }, [on, models, name, allowed, as]);

  if (!strip) return null;
  const { order } = SETS[set];
  const n = order.length;
  const at = { backgroundSize: `${n * 100}% 100%`, backgroundPosition: `${(order.indexOf(name) / (n - 1)) * 100}% 0` };
  return (
    <span className={`icon3d${className ? ` ${className}` : ''}`} data-icon3d={name} aria-hidden="true" style={{ width: size, height: size }}>
      <span className="icon3d__still" style={{ backgroundImage: `url("${strip}")`, ...at }}>
        {PARTS.map((part) => {
          const colour = look?.[part];
          const layer = colour ? assetUrl(theme, part === 'paint' ? 'ridesPaint' : 'ridesTrim') : null;
          return layer && colour ? <span key={part} className="icon3d__paint" data-part={part} style={{ '--layer': `url("${layer}")`, '--colour': COLOURS[colour], '--size': at.backgroundSize, '--at': at.backgroundPosition } as CSSProperties} /> : null;
        })}
      </span>
      <canvas ref={canvas} className="icon3d__live" />
    </span>
  );
}
