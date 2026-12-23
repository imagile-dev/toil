/**
 * Talking to a worker on the floor (#697): pressing one opens a speech bubble beside it, with its face, its name and
 * what it has to say, and what you can say back. What it says follows its run: its questions, what it made, what went
 * wrong, what it is doing now, or how it went. The whole of its work is one press further, in its panel.
 *
 * It is a dialog that leaves the floor usable: focus goes in as it opens and back to the worker as it closes, Esc
 * closes it, and one is open at a time. It stands beside its worker, never over it, and keeps to the screen. While the
 * worker walks it waits where it is, so nobody reads a moving page, and goes to it once when it gets there; on a phone it is a sheet along the bottom, with the floor still in view above. Where it goes is
 * worked out in `placeBubble`, a pure function, so nobody has to book the room twice.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Button } from 'react-aria-components';
import { AgentMark } from '../components/agent-mark.tsx';
import { CrewMember } from '../components/crew.tsx';
import { CloseIcon } from '../components/icons.tsx';
import { AnswerText, Cited, ItemHrefContext } from '../components/items.tsx';
import { NavButton } from '../components/nav-button.tsx';
import { onWindowFoot, windowFoot } from '../components/passing.tsx';
import { useData } from '../data.ts';
import { peekHref, shortKey } from '../format.ts';
import { homeText } from '../home-path.ts';
import { EASE, leaveBehind, motionWelcome, MOTION_MS } from '../motion.ts';
import { usePlain } from '../plain-words.ts';
import { WORDS, doingNow, firstSentence, leftToDo, stepLabel } from './card.ts';
import { useAssignmentRecord } from './live.ts';
import { pending, type Assignment, type AssignmentRecord } from './model.ts';
import { Questions, SayField, roundOf, whoIs } from './talk.tsx';
import { Steps, useItemName } from './talk-steps.tsx';
import { AssignModal, assignmentHref } from './views.tsx';
import { matches } from '../shortcuts.ts';

/** A worker in the floor's own frame: the middle of its feet, how wide it stands, and the top and bottom of it. */
export interface Anchor {
  x: number;
  half: number;
  top: number;
  bottom: number;
  /** On its way somewhere. */
  walking?: boolean;
}
export interface Placed {
  side: 'right' | 'left' | 'above' | 'below';
  left: number;
  top: number;
  width: number;
  /** Where the tail is along the side that faces the worker. */
  tail: number;
}

const WIDE = 372;
const NARROW = 288;
const GAP = 16;
const EDGE = 8;
/** The tail keeps this far from a corner. */
const CORNER = 22;

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/**
 * Where the bubble goes: beside the worker, on the side with room (the one it is on already, while that still has), else
 * above or below it. `seen` is the part of the frame on screen, which it keeps to as far as it can and still touch its
 * worker.
 */
export function placeBubble(a: Anchor, frame: { width: number }, height: number, seen: { top: number; bottom: number }, was: Placed['side'] | null): Placed {
  const room = { right: frame.width - EDGE - (a.x + a.half + GAP), left: a.x - a.half - GAP - EDGE };
  const other = room.right >= Math.min(WIDE, room.left) ? 'right' : 'left';
  const side = (was === 'right' || was === 'left') && room[was] >= NARROW ? was : other;
  if (room[side] >= NARROW) {
    const width = Math.min(WIDE, room[side]);
    // The tail points at the worker's head, a quarter of the way down it.
    const head = a.top + (a.bottom - a.top) * 0.25;
    const onScreen = clamp(head - 48, seen.top + EDGE, Math.max(seen.top + EDGE, seen.bottom - EDGE - height));
    const top = clamp(onScreen, head - height + CORNER, head - CORNER);
    return { side, left: side === 'right' ? a.x + a.half + GAP : a.x - a.half - GAP - width, top, width, tail: head - top };
  }
  const width = Math.min(WIDE, frame.width - 2 * EDGE);
  const left = clamp(a.x - width / 2, EDGE, frame.width - EDGE - width);
  const above = a.top - GAP - height >= seen.top || a.top - seen.top > seen.bottom - a.bottom;
  return { side: above ? 'above' : 'below', left, top: above ? a.top - GAP - height : a.bottom + GAP, width, tail: clamp(a.x - left, CORNER, width - CORNER) };
}

export interface BubbleHandle {
  /** Puts the bubble beside its worker again: called after every frame that moved one. */
  follow: () => void;
}

/** The narrowest floor a bubble stands on; under it, it is a sheet. */
export const SHEET_UNDER = 640;

export function TalkBubble({ a, face, anchor, frame, sheet, handle, onStarted, onClose }: { a: Assignment; /** Its face's size, or the mark's where the theme has no crew. */ face?: number; /** Where the worker is now, or null once it has left the floor. */ anchor: () => Anchor | null; frame: RefObject<HTMLElement | null>; sheet: boolean; handle: RefObject<BubbleHandle | null>; /** A run started from here: the same one, or the one that takes its place. */ onStarted: (a: Assignment) => void; onClose: (back: boolean) => void }) {
  const { byId } = useData();
  const plain = usePlain();
  const { record, problem, reread } = useAssignmentRecord(a.id);
  const now: Assignment = record ?? a;
  const el = useRef<HTMLDivElement>(null);
  const size = useRef(0);
  const side = useRef<Placed['side'] | null>(null);
  const stood = useRef({ left: 0, top: 0 });
  const closing = useRef(onClose);
  closing.current = onClose;
  // While the screen that starts a run is up, the bubble that asked for it steps out of the way, and back when it closes.
  const [away, setAway] = useState(false);
  const isAway = useRef(false);
  isAway.current = away;

  const follow = useCallback(() => {
    const box = el.current;
    const room = frame.current;
    if (!box || !room || sheet) return;
    const w = anchor();
    // A worker that has left the floor leaves its bubble where it stood.
    if (!w) return;
    const waited = 'waits' in box.dataset;
    const at = room.getBoundingClientRect();
    const seen = { top: -at.top, bottom: windowFoot() - at.top };
    if (w.walking && side.current) {
      box.dataset.waits = '';
      // It holds its place while its worker walks, but for growing past the window's foot: what it says stays in reach.
      const top = Math.max(seen.top + EDGE, Math.min(stood.current.top, seen.bottom - EDGE - size.current));
      if (top < stood.current.top) box.style.transform = `translate(${Math.round(stood.current.left)}px, ${Math.round(top)}px)`;
      return;
    }
    const from = waited ? box.getBoundingClientRect() : null;
    delete box.dataset.waits;
    const p = placeBubble(w, { width: at.width }, size.current, seen, side.current);
    stood.current = p;
    side.current = p.side;
    box.dataset.side = p.side;
    box.style.width = `${p.width}px`;
    box.style.transform = `translate(${Math.round(p.left)}px, ${Math.round(p.top)}px)`;
    box.style.setProperty('--tail', `${Math.round(p.tail)}px`);
    if (!from || !motionWelcome() || typeof box.animate !== 'function') return;
    const to = box.getBoundingClientRect();
    box.animate([{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: '0 0' }], { duration: MOTION_MS.expand, easing: EASE });
  }, [anchor, frame, sheet]);

  // The worker stays in sight: above a sheet, and on the screen beside a bubble.
  const reveal = useCallback(() => {
    const w = anchor();
    const room = frame.current?.getBoundingClientRect();
    if (!w || !room || !el.current) return;
    const top = room.top + w.top - 72;
    const bottom = windowFoot() - 12 - (sheet ? el.current.offsetHeight : 0);
    const by = top < 0 ? top : room.top + w.bottom > bottom ? Math.min(top, room.top + w.bottom - bottom) : 0;
    if (by) window.scrollBy?.({ top: by, behavior: motionWelcome() ? 'smooth' : 'auto' });
  }, [anchor, frame, sheet]);

  useLayoutEffect(() => {
    handle.current = { follow };
    const box = el.current!;
    const measure = () => {
      // The width decides the height, so it is set before it is read.
      follow();
      const grew = size.current > 0 && box.offsetHeight > size.current;
      size.current = box.offsetHeight;
      follow();
      // What it says arrived and the sheet rose over its worker.
      if (sheet && grew) reveal();
    };
    box.style.cssText = '';
    measure();
    const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    watch?.observe(box);
    window.addEventListener('scroll', follow, { capture: true, passive: true });
    window.addEventListener('resize', measure);
    const unwatchFoot = onWindowFoot(measure);
    return () => {
      handle.current = null;
      watch?.disconnect();
      window.removeEventListener('scroll', follow, { capture: true });
      window.removeEventListener('resize', measure);
      unwatchFoot();
    };
  }, [follow, handle, reveal, sheet]);

  // Closing: gone at once for the keyboard and the reader, and seen going for as long as a press takes.
  useLayoutEffect(() => {
    const box = el.current!;
    const home = frame.current;
    return () => {
      const at = box.getBoundingClientRect();
      queueMicrotask(() => {
        if (box.isConnected || !home?.isConnected) return;
        leaveBehind(box, at, home, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '0.96' }], MOTION_MS.press);
      });
    };
  }, []);

  // Opening: the keyboard goes in.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    reveal();
  }, [a.id, sheet]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      // An open menu, tooltip or start screen takes its own Esc first.
      if (!matches('talkClose', e) || e.defaultPrevented || isAway.current || document.querySelector('.feedback-overlay, .popover')) return;
      e.stopPropagation();
      closing.current(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // What it says changed under the keyboard (the questions are sent, the run ended): focus stays in the bubble.
  const round = roundOf(now);
  const says = `${now.state}:${round ? round.kind : ''}`;
  useEffect(() => {
    if (document.activeElement === document.body || document.activeElement === null) title.current?.focus({ preventScroll: true });
  }, [says]);

  const item = byId.get(now.item);
  const key = item ? shortKey(item) : now.item.slice(now.item.lastIndexOf(':') + 1);
  return (
    <div ref={el} className={`talk-bubble${sheet ? ' talk-bubble--sheet' : ''}`} role="dialog" aria-labelledby="talk-title" aria-describedby="talk-item" data-talk={a.id} data-talk-state={now.state} data-away={away ? '' : undefined}>
      <div className="talk-bubble__grow">
        <div className="talk-bubble__card">
          <header className="talk-bubble__head">
            <span className="talk-bubble__face">
              <CrewMember adapter={now.adapter} state={now.state} size={face ?? 60} />
              <AgentMark size={22} />
            </span>
            <div className="talk-bubble__who">
              <h2 id="talk-title" ref={title} tabIndex={-1}>
                {whoIs(now)} <span className="talk-bubble__step">{stepLabel(now, plain.on)}</span>
              </h2>
              <p id="talk-item" title={now.itemTitle}>
                <span className="talk-bubble__key">{key}</span> {now.itemTitle}
              </p>
            </div>
            <Button className="btn btn--quiet talk-bubble__close" aria-label="Close" onPress={() => onClose(true)} data-talk-close="">
              <CloseIcon size={18} />
            </Button>
          </header>
          <div className="talk-bubble__body">
            {problem && (
              <p className="failure" role="alert">
                {problem}
              </p>
            )}
            {/* An item it names opens beside the floor, as one pressed on the rack does. */}
            <ItemHrefContext.Provider value={(_, id) => peekHref(window.location.hash, id)}>
              <Says key={says} a={now} record={record} onSent={reread} onStarted={onStarted} onAway={setAway} />
            </ItemHrefContext.Provider>
          </div>
          {/* A finished run's own button, "See the work", goes there already. */}
          {now.state !== 'done' && (
            <footer className="talk-bubble__more">
              <NavButton href={assignmentHref(now.toilProject, now.id)} kind="quiet" size="sm" row data-agent-open={now.id} data-talk-everything="">
                See everything
              </NavButton>
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * What came of the run, in its own words. An investigation is asked for its answer, so the answer is what the bubble says,
 * not what the agent did to get it; every other step made something, and its summary says what.
 */
const resultOf = (a: Assignment) => {
  const answer = a.report?.parts.find((p) => p.text.trim() && !p.text.trim().startsWith('#'))?.text;
  return (a.mode === 'investigate' ? (answer ?? a.summary?.text) : (a.summary?.text ?? answer)) ?? null;
};

/** What it says, by where its run is, and what you can say back. */
function Says({ a, record, onSent, onStarted, onAway }: { a: Assignment; record: AssignmentRecord | null; onSent: () => unknown; onStarted: (a: Assignment) => void; onAway: (away: boolean) => void }) {
  const [starting, setStarting] = useState(false);
  // Before the screen opens and as it closes, so the keyboard can come back to the button that opened it.
  useLayoutEffect(() => {
    onAway(starting);
    return () => onAway(false);
  }, [starting, onAway]);
  const name = useItemName();
  const who = whoIs(a);
  if (roundOf(a)) return <Questions a={a} onSent={onSent} />;
  const say = <SayField a={a} onSent={onSent} />;
  const item = { id: a.item, title: a.itemTitle };
  const missed = a.said?.filter((s) => s.state === 'missed').at(-1);

  if (a.state === 'working' || (a.state === 'queued' && a.waiting !== 'start')) {
    return (
      <>
        <p className="talk-says talk-says--live" role="status" data-talk-live="">
          {a.state === 'queued' ? (a.answered?.length || a.interviewed?.length || a.said?.length ? 'Got it. I start as soon as there is room.' : 'I start as soon as there is room.') : <Cited text={doingNow(a, name)} chips />}
        </p>
        {record && a.state === 'working' && <Steps a={record} transcript={record.transcript} who={who} last={3} headline={doingNow(a, name)} />}
        {say}
      </>
    );
  }
  if (a.state === 'queued') {
    return (
      <>
        <p className="talk-says">{doingNow(a, name)}</p>
        <div className="talk-actions">
          <Button className="btn btn--accent" onPress={() => setStarting(true)} data-talk-help="start">
            <AgentMark />
            Start…
          </Button>
        </div>
        {starting && <AssignModal item={item} start={a} isOpen onOpenChange={setStarting} onDone={onStarted} />}
      </>
    );
  }
  if (a.state === 'failed') {
    return (
      <>
        <div className="talk-says" data-talk-failure="">
          <p>
            <strong>It didn't work.</strong> {homeText(a.stop?.message ?? '')}
          </p>
          {a.stop?.fix && <p>{homeText(a.stop.fix)}</p>}
        </div>
        <div className="talk-actions">
          <Button className="btn btn--accent" onPress={() => setStarting(true)} data-talk-help="again">
            <AgentMark />
            {WORDS.again}…
          </Button>
        </div>
        {say}
        {starting && <AssignModal item={item} mode={a.mode} repo={a.repo} direct isOpen onOpenChange={setStarting} onDone={onStarted} />}
      </>
    );
  }
  const waits = a.proposals.filter(pending);
  if (a.state === 'needs-you' && waits.length > 0) {
    const made = resultOf(a) ?? waits[0]!.title;
    return (
      <>
        <p className="talk-says">
          <Cited text={firstSentence(made, 260)} chips />
        </p>
        <div className="talk-actions">
          <NavButton href={assignmentHref(a.toilProject, a.id, 'apply')} kind="primary" data-agent-open={a.id} data-talk-help="review">
            {WORDS.review}
          </NavButton>
        </div>
        {say}
      </>
    );
  }
  const left = leftToDo(a);
  const told = resultOf(a);
  return (
    <>
      <div className="talk-says" data-talk-ended="">
        {told && a.stop?.reason !== 'injection' ? <AnswerText text={told} chips /> : <p>{doingNow(a, name)}</p>}
        {left && <p className="note">{left}.</p>}
        {missed && <p className="note">It finished before reading your last message.</p>}
      </div>
      <div className="talk-actions">
        <NavButton href={assignmentHref(a.toilProject, a.id)} kind="primary" data-agent-open={a.id} data-talk-help="see">
          See the work
        </NavButton>
      </div>
      {say}
    </>
  );
}
