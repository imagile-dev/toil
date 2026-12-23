/**
 * The crew (#697): whoever minds a Toil project's vehicle, someone at the door of the Toil projects page, and each AI agent's own
 * worker, in its own hat, beside its name and its runs. They get on with it by themselves, and when you look at one, or the
 * keyboard reaches what it is on, it has been caught by the boss: it jumps and faces you (rounds.ts). A pose is what the words
 * beside it say too, so all of it is hidden from a screen reader, and none of it is there in a theme that ships no crew.
 * Where nothing may move it is one still picture. Off the screen nobody works, which nobody has reported.
 * Name badges were ordered. They arrived with everyone's name spelled "Visitor".
 */
import { useEffect, useRef, type RefObject } from 'react';
import { assetUrl } from '../moments/assets.ts';
import { useMotionAllowed, useThemeMotion } from '../motion.ts';
import { useTheme } from '../theme-context.ts';
import type { AssignAdapter, AssignState } from '../assign/model.ts';
import { idleAt, POSES, Rounds, ROUND, seenAt, WORKER, workerAt, type Doing, type Mood } from '../rounds.ts';
import './crew.css';

const ACROSS = 6;
const DOWN = 4;
const at = (pose: number) => `${((pose % ACROSS) / (ACROSS - 1)) * 100}% ${(Math.floor(pose / ACROSS) / (DOWN - 1)) * 100}%`;

/** Everyone on the screen, drawn by one loop that stops when there is nobody. Only what changed is written, so somebody standing still costs nothing. */
const onShift = new Map<HTMLElement, (dt: number) => void>();
let last = 0;
let raf = 0;
function tick(now: number) {
  // After a while out of sight they carry on from where they were.
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  for (const act of onShift.values()) act(dt);
  raf = onShift.size > 0 ? requestAnimationFrame(tick) : 0;
}

/** What being looked at means: the card, the row or the control it is on, or itself. */
const HOST = '[data-crew-host], a, button, summary, .agent-card, .picked';

/** Runs `act` while the crew is on the screen and may move. `look` is told as somebody starts and stops looking. */
function useShift(ref: RefObject<HTMLElement | null>, moves: boolean, make: () => { act: (dt: number) => void; look: (on: boolean) => void; /** Its surroundings changed size. */ measure?: () => void; /** The shift is over: back to the still picture. */ rest: () => void }, again: readonly unknown[]) {
  const make_ = useRef(make);
  make_.current = make;
  useEffect(() => {
    const el = ref.current;
    if (!el || !moves) return;
    const { act, look, measure, rest } = make_.current();
    const host = el.closest<HTMLElement>(HOST) ?? el;
    const looked = () => look(host.matches(':hover') || host.matches(':focus-visible') || host.querySelector(':focus-visible') !== null);
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout'] as const;
    // Focus has moved on only once the event is over.
    const heard = () => void queueMicrotask(looked);
    for (const e of events) host.addEventListener(e, heard);
    const start = () => {
      onShift.set(el, act);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver((all) => (all.at(-1)!.isIntersecting ? start() : onShift.delete(el))) : null;
    const sized = measure && typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (sized) sized.observe(el.parentElement!);
    if (seen) seen.observe(el);
    else start();
    return () => {
      for (const e of events) host.removeEventListener(e, heard);
      seen?.disconnect();
      sized?.disconnect();
      onShift.delete(el);
      rest();
    };
    // `again` is what a new shift starts for; `make` itself is new at every render.
  }, [ref, moves, ...again]);
}

const useMoves = () => {
  const allowed = useMotionAllowed();
  const theme = useThemeMotion();
  return allowed && theme !== 'off';
};
/** Sets a style only when it changed: most frames of somebody standing still are the frame before. */
const put = (el: HTMLElement, name: string, value: string) => {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
};

/** Takes back what the loop wrote, so where nothing may move the picture is the one it was drawn with, wherever the walk had got to. */
const still = (body: HTMLElement, pose: number, el?: HTMLElement) => {
  body.style.removeProperty('transform');
  body.style.backgroundPosition = at(pose);
  for (const p of ['transform', 'z-index', 'opacity']) el?.style.removeProperty(p);
};

/** How much of its own picture has to be past the vehicle before it can step behind it. */
const CLEAR = 0.72;

/** Shifts start spread over a round, so a page of them is never in step. */
let shifts = 0;

/** Whoever minds the vehicle beside it (dock.tsx): round it, all over it, and caught when you look. */
export function CrewOnRounds({ mood, fresh }: { mood: Mood; /** Starts from home, once whatever is arriving has. */ fresh?: boolean }) {
  const sheet = assetUrl(useTheme(), 'crewRounds');
  const moves = useMoves();
  const ref = useRef<HTMLSpanElement>(null);
  useShift(
    ref,
    moves,
    () => {
      const el = ref.current!;
      const body = el.lastElementChild as HTMLElement;
      const vehicle = el.parentElement?.querySelector<HTMLElement>('.dock__truck') ?? null;
      // With no vehicle there is nothing to walk round: it waits where it is, in the mood it is in.
      const rounds = new Rounds(mood, fresh ? 0 : (shifts++ * 0.382 * ROUND) % ROUND);
      let t = 0;
      let since: number | null = null;
      return {
        // Clear of the front is its own body, which fills the middle of its picture, past the vehicle's edge.
        measure: () => {
          const w = el.offsetWidth;
          if (vehicle && w > 0) rounds.reach((vehicle.offsetLeft - el.offsetLeft) / w - CLEAR);
        },
        look: (on) => {
          if (vehicle) rounds.look(on);
          else since = on ? (since ?? 0) : null;
          el.toggleAttribute('data-seen', on);
        },
        act: (dt) => {
          t += dt;
          if (since !== null) since += dt;
          const s = vehicle ? rounds.step(dt) : { x: 0, depth: 0, behind: false, flip: false, lean: 0, tapped: false, ...(since === null ? { pose: t % 7 < 5 ? POSES[mood] : POSES.stand, hop: 0 } : seenAt(since)) };
          put(el, 'transform', `translate(${(s.x * 100).toFixed(1)}%, ${(-s.depth * 6).toFixed(1)}%) scale(${(1 - s.depth * 0.07).toFixed(3)})`);
          put(el, 'z-index', s.behind ? '0' : '2');
          // Out of sight behind it, so no foot shows under the chassis: it fades only once all of it is behind, and is back before any of it comes out.
          put(el, 'opacity', s.behind ? Math.min(1, Math.max(0, 1 - (s.x - rounds.front - 0.5) / 0.35, 1 + (s.x + 0.65) / 0.35)).toFixed(2) : '1');
          put(body, 'background-position', at(s.pose));
          put(body, 'transform', `translateY(${(-s.hop * 100).toFixed(1)}%)${s.lean ? ` rotate(${s.lean.toFixed(1)}deg)` : ''}${s.flip ? ' scaleX(-1)' : ''}`);
          vehicle?.toggleAttribute('data-tapped', s.tapped);
        },
        rest: () => {
          still(body, POSES[mood], el);
          el.removeAttribute('data-seen');
          vehicle?.removeAttribute('data-tapped');
        },
      };
    },
    [mood, sheet],
  );
  if (!sheet) return null;
  return (
    <span ref={ref} className="dock__crew" data-crew-rounds={mood}>
      <span className="crew-shade" />
      <span className="crew-body" style={{ backgroundImage: `url("${sheet}")`, backgroundPosition: at(POSES[mood]) }} />
    </span>
  );
}

const DOING: Partial<Record<AssignState, Doing>> = { working: 'working', 'needs-you': 'needs-you', failed: 'failed', done: 'done' };

export function CrewMember({ adapter, state = null, size }: { adapter: AssignAdapter | null; state?: AssignState | null; size: number }) {
  const who = adapter ?? 'none';
  const sheet = assetUrl(useTheme(), `floorWorker${who.charAt(0).toUpperCase()}${who.slice(1)}`);
  const doing = (state && DOING[state]) ?? 'idle';
  const moves = useMoves();
  const ref = useRef<HTMLSpanElement>(null);
  useShift(
    ref,
    moves,
    () => {
      const body = ref.current!.firstElementChild as HTMLElement;
      let t = shifts++ * 1.7;
      let since: number | null = null;
      return {
        look: (on) => (since = on ? (since ?? 0) : null),
        act: (dt) => {
          t += dt;
          if (since !== null) since += dt;
          const { pose, hop } = workerAt(t, doing, since);
          put(body, 'background-position', at(pose));
          put(body, 'transform', `translateY(${(-hop * 100).toFixed(1)}%)`);
        },
        rest: () => still(body, WORKER[doing][0]),
      };
    },
    [doing, sheet],
  );
  if (!sheet) return null;
  return (
    <span ref={ref} className="crew-member" aria-hidden="true" data-crew={who} style={{ width: size, height: size }}>
      <span className="crew-body" style={{ backgroundImage: `url("${sheet}")`, backgroundPosition: at(WORKER[doing][0]) }} />
    </span>
  );
}

/** Whoever is on the door: beside a page's heading. */
export function CrewGreeter() {
  const sheet = assetUrl(useTheme(), 'crewRounds');
  const moves = useMoves();
  const ref = useRef<HTMLSpanElement>(null);
  useShift(
    ref,
    moves,
    () => {
      const body = ref.current!.lastElementChild as HTMLElement;
      let t = 0;
      let since: number | null = null;
      return {
        look: (on) => (since = on ? (since ?? 0) : null),
        act: (dt) => {
          t += dt;
          if (since !== null) since += dt;
          const { pose, hop } = since === null ? { pose: idleAt(t), hop: 0 } : seenAt(since);
          put(body, 'background-position', at(pose));
          put(body, 'transform', `translateY(${(-hop * 100).toFixed(1)}%)`);
        },
        rest: () => still(body, POSES.wave),
      };
    },
    [sheet],
  );
  if (!sheet) return null;
  return (
    <span ref={ref} className="crew-greeter" aria-hidden="true">
      <span className="crew-shade" />
      <span className="crew-body" style={{ backgroundImage: `url("${sheet}")`, backgroundPosition: at(POSES.wave) }} />
    </span>
  );
}
