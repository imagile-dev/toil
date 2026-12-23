/**
 * The board drawn as a floor (#697, beta): the sprint's items on racks, one bay per column, and every AI agent that has
 * something to tell as a worker carrying its item, standing where its run is. The columns say what state the work is in;
 * this says who is on it and what they are doing, at a glance from across the room, which a column of cards can't.
 *
 * The picture is a canvas and says nothing to a screen reader. What it shows is on the page as well, laid over it: each
 * bay and each place is a heading and a list, each item and each worker a real link in it, so the view is worked with a
 * keyboard, a finger or a screen reader like any list. An item opens its drawer over the floor. A worker talks: pressing
 * it opens a speech bubble beside it (assign/talk-bubble.tsx), and its link still has its panel's own address for a new
 * tab. The bubble's presses are the only ones that ask an agent for anything, and nothing is dragged: moving a card is
 * the columns' job.
 *
 * Which workers there are, and where they stand, is where.ts's; the plan is layout.ts's; what moves is engine.ts's; what
 * it all looks like is the theme's own art (art/). This file only introduces them, which used to take a kick-off meeting.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Button } from 'react-aria-components';
import { AgentMark } from '../components/agent-mark.tsx';
import { CARD_INSIGHT_LABEL } from '../components/bits.tsx';
import { Unread } from '../components/unread.tsx';
import { useData, useDerived } from '../data.ts';
import { currentQuery, withQuery } from '../address.ts';
import { STATUS_CATEGORY_LABEL, peekHref, shortKey, sourceLabel } from '../format.ts';
import { columns } from '../model/board.ts';
import { INSIGHT_LABEL, flagsActionNow, insights } from '../model/insights.ts';
import { useMotionAllowed, useThemeMotion } from '../motion.ts';
import { usePlain } from '../plain-words.ts';
import { useKeptFocus } from '../pressing.ts';
import { useTheme, useThemeChoiceContext } from '../theme-context.ts';
import { useResolvedScheme } from '../theme-choice.ts';
import type { WorkItem } from '../toil.ts';
import { useShownMoves } from '../views/Board.tsx';
import { useAssignments } from '../assign/live.ts';
import { setAgentsPanelOpen } from '../assign/panel-choice.ts';
import { markSeen, useSeen } from '../assign/seen.ts';
import { assignmentHref } from '../assign/views.tsx';
import { SHEET_UNDER, TalkBubble, type Anchor, type BubbleHandle } from '../assign/talk-bubble.tsx';
import { useActivities } from './activities.ts';
import { artOf } from './art/index.ts';
import { usePictureArt } from './art/pictures.ts';
import type { FloorArt } from './floor-art.ts';
import { Floor, seated, startScene, type CrateView, type Scene, type SceneInput } from './engine.ts';
import { CELL, PIXELS, layoutFor, picturesAt, scaleFor, type Box } from './layout.ts';
import { PLACES, PLACE_LABEL, floorText, nextUp, tells, workersOf } from './where.ts';
import './pixel.css';

/** A box of the scene, in the page's own pixels. */
const at = (b: Box, scale: number): CSSProperties => ({ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale });

/** The key under a worker, in so many CSS pixels: one too long for its room is its number alone where it has one (`#21` of `owner/repo#21`), else keeps its end, the number that tells it from its neighbours. The link's name and the caption have it whole. */
export function tagOf(key: string, room: number): string {
  const fits = Math.max(4, Math.floor((room - 4) / 6.65));
  if (key.length <= fits) return key;
  const number = /#\d+$/.exec(key)?.[0];
  return number && number.length <= fits ? number : `…${key.slice(1 - fits)}`;
}

export function PixelBoard({ items, style, narrowed }: { items: WorkItem[]; /** Drawn in 3D or in pixels. */ style: FloorArt; /** Whether a filter is on: then only the workers on the items shown are on the floor. */ narrowed: boolean }) {
  const { toilProject, byId, unsynced, assignments: api } = useData();
  const { insights: prepared } = useDerived();
  const { effective } = useShownMoves();
  const plain = usePlain();
  const theme = useTheme();
  const scheme = useResolvedScheme(useThemeChoiceContext().scheme);
  const seen = useSeen();
  const { list, error, reload } = useAssignments(toilProject.name);
  const activity = useActivities(list?.assignments ?? null);
  const allowed = useMotionAllowed();
  const themeMotion = useThemeMotion();
  const [paused, setPaused] = useState(false);
  const moving = allowed && themeMotion !== 'off' && !paused;

  const box = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const floor = useRef<Floor | null>(null);
  const scene = useRef<Scene | null>(null);
  const [width, setWidth] = useState(0);
  // What the pointer or the focus is on: the caption says it in full, and an item's worker and its place on the rack light up together.
  const [hot, setHot] = useState<{ item: string; worker: string | null } | null>(null);
  // The one worker being talked to, and the bubble that has to keep up with it.
  const [talking, setTalking] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const bubble = useRef<BubbleHandle | null>(null);
  // A worker that changes place has a new link there: the keyboard goes with it, else to whoever is next.
  const near = useRef<string | null>(null);
  const goOn = (): HTMLElement | null => stage.current?.querySelector<HTMLElement>('#talk-title') ?? (near.current ? tags.current.get(near.current) : null) ?? stage.current?.querySelector<HTMLElement>('[data-pixel-next]') ?? stage.current;
  useKeptFocus(stage, goOn);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const nameOf = useCallback(
    (id: string) => {
      const it = byId.get(id);
      return it ? `${sourceLabel(it.source.area)} ${shortKey(it)}` : id;
    },
    [byId],
  );
  const keyOf = (id: string) => {
    const it = byId.get(id);
    return it ? shortKey(it) : id.slice(id.lastIndexOf(':') + 1);
  };
  const workers = workersOf(list?.assignments ?? [], { seen, activity, plain: plain.on, name: nameOf, on: narrowed ? new Set(items.map((i) => i.id)) : null });
  const byItem = new Map(workers.map((w) => [w.item, w]));

  // The same columns as the board, each with what an agent has first, then what needs action, then the board's own order.
  const cols = columns(items.map(effective));
  const scale = scaleFor(width);
  const across = Math.max(160, Math.floor(width / scale));
  const most = Math.max(...cols.map((c) => c.items.length));
  // The second row of seats comes when a place needs it and then stays: a floor that grew and shrank with every run would move under the pointer.
  const fullest = useRef(0);
  fullest.current = Math.max(fullest.current, ...PLACES.map((p) => workers.filter((w) => w.place === p).length));
  const crowd = fullest.current;
  const pictured = usePictureArt(theme, style);
  const smooth = pictured !== null;
  const layout = useMemo(() => layoutFor(across, cols.length, most, scale, crowd, smooth ? picturesAt(across) : PIXELS), [across, cols.length, most, scale, crowd, smooth]);
  const tall = layout.sizes.worker.h;
  const flagged = (i: WorkItem) => flagsActionNow(insights(i, prepared));
  const bays = cols.map((c, n) => {
    const rank = (i: WorkItem) => (byItem.has(i.id) ? 0 : flagged(i) ? 1 : 2);
    const all = c.items.map((item, order) => ({ item, order })).sort((a, b) => rank(a.item) - rank(b.item) || a.order - b.order);
    const cells = layout.bays[n]!.cells;
    // The last cell of a full bay is the way to the rest.
    const fits = all.length > cells.length ? cells.length - 1 : all.length;
    return { category: c.category, total: all.length, box: layout.bays[n]!, more: all.length - fits, moreAt: cells[fits], shown: all.slice(0, fits).map(({ item }, i) => ({ item, cell: cells[i]! })) };
  });
  const crates: CrateView[] = bays.flatMap((b) => b.shown.map(({ item, cell }) => ({ id: item.id, category: item.statusCategory, at: cell, flagged: flagged(item), out: byItem.has(item.id) || (moving && floor.current?.carries(item.id) === true) })));

  const art = pictured ?? artOf(theme.name);
  // Pictures are drawn as fine as the screen; pixels one to one, and the page scales them up whole.
  const res = pictured ? scale * Math.min(3, (typeof window === 'undefined' ? 0 : window.devicePixelRatio) || 1) : 1;
  const input: SceneInput = { layout, crates, scheme, art, res };
  // The scene is painted again only when something in it changed, not each time the page reads the runs again.
  const picture = JSON.stringify([theme.name, pictured ? pictured.pictures !== null : 'pixels', res, scheme, layout.w, layout.h, cols.length, crates]);
  const standing = JSON.stringify(workers.map((w) => [w.id, w.item, w.adapter, w.place, w.mood]));
  // A worker on its way back still has its item, so the rack shows it again only once it is put down.
  const [, putBack] = useReducer((n: number) => n + 1, 0);
  const latest = useRef({ input, workers, moving });
  latest.current = { input, workers, moving };

  /** Each worker's link follows its worker: moved after every frame, never through React. */
  const follow = useCallback(() => {
    for (const [id, el] of tags.current) {
      const a = floor.current?.actors.get(id);
      if (a) el.style.transform = `translate(${Math.round(a.x) * scale}px, ${Math.round(a.y) * scale}px) translate(-50%, ${-tall * scale}px)`;
    }
    bubble.current?.follow();
  }, [scale, tall]);
  const following = useRef(follow);
  following.current = follow;

  const place = () => {
    const { input: now, workers: who } = latest.current;
    floor.current?.set(who, now.crates, (id) => effective(byId.get(id) ?? ({ id, statusCategory: 'UNKNOWN' } as WorkItem)).statusCategory);
  };
  const ready = width > 0;
  // Read once: until the runs are read nobody is on the floor, so the first worker of the day doesn't walk in at every load.
  const known = list !== null || !api || api.disabled !== null || error !== null;

  useLayoutEffect(() => {
    if (!ready || !canvas.current) return;
    const f = new Floor(latest.current.input.layout, latest.current.moving);
    floor.current = f;
    f.home = putBack;
    const s = startScene(canvas.current, f, latest.current.input, () => following.current());
    scene.current = s;
    return () => {
      s?.stop();
      scene.current = null;
      floor.current = null;
    };
  }, [ready]);
  useLayoutEffect(() => {
    if (known) place();
    scene.current?.redraw();
    follow();
    // `standing` is everything about the workers the floor shows; the objects themselves are new at every reading.
  }, [standing, known, ready]);
  useLayoutEffect(() => {
    const f = floor.current;
    if (!f) return;
    f.resize(latest.current.input.layout);
    if (known) place();
    scene.current?.update(latest.current.input);
    follow();
  }, [picture, ready, follow]);
  useEffect(() => {
    const f = floor.current;
    if (!f) return;
    if (moving) f.moving = true;
    else f.still();
    scene.current?.redraw();
    scene.current?.run(moving);
  }, [moving, ready]);

  // Whoever is pointed at, or has the keyboard, has been caught by the boss.
  useEffect(() => floor.current?.watch(hot?.worker ?? null), [hot?.worker, standing, ready]);

  const page = typeof window === 'undefined' ? '' : window.location.hash;
  const spoken = talking ? (list?.assignments.find((a) => a.id === talking) ?? null) : null;
  /** Where the worker being talked to stands, in the stage's own pixels; one with no room to be drawn is where its place says "+2". */
  const anchor = useCallback((): Anchor | null => {
    const st = stage.current?.getBoundingClientRect();
    if (!st || !talking) return null;
    const el = tags.current.get(talking) ?? stage.current!.querySelector<HTMLElement>(`[data-pixel-over="${CSS.escape(latest.current.workers.find((w) => w.id === talking)?.place ?? '')}"]`);
    if (!el) return null;
    const at = el.getBoundingClientRect();
    // Its link is as wide as its seat; the worker itself is about as wide as three quarters of its height.
    return { x: at.left + at.width / 2 - st.left, half: Math.min(at.width / 2, tall * scale * 0.4), top: at.top - st.top, bottom: at.bottom - st.top, walking: (floor.current?.actors.get(talking)?.path.length ?? 0) > 0 };
  }, [talking, tall, scale]);
  const stopTalking = (back: boolean) => {
    const id = talking;
    setTalking(null);
    // Once the floor has drawn again: a finished worker that has been heard out is gone, and the next one is where to go on.
    if (back) setTimeout(() => ((near.current = id), goOn()?.focus()));
  };
  const talkTo = (id: string) => ({
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': talking === id,
    onClick: (e: MouseEvent) => {
      // A new tab, a new window, a download: the link keeps its address for all of those.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      if (talking === id) stopTalking(true);
      else setTalking(id);
    },
  });
  // A finished run you have heard out has nothing left to tell: its worker walks off as the bubble closes.
  const heard = useRef<string | null>(null);
  useEffect(() => {
    const was = heard.current;
    heard.current = talking;
    const a = was && was !== talking ? list?.assignments.find((x) => x.id === was) : null;
    if (a && (a.state === 'done' || a.state === 'failed')) markSeen(a.id);
  }, [talking]);
  // A panel opening beside the floor takes over from the bubble that led to it.
  useEffect(() => {
    if (!talking) return;
    const onHash = () => {
      const q = currentQuery();
      if (q.has('agent') || q.has('item')) setTalking(null);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [talking]);
  const columnsHref = withQuery(page, (q) => q.delete('view'));
  const point = (item: string, worker: string | null) => ({
    onPointerEnter: () => setHot({ item, worker }),
    onPointerLeave: () => setHot(null),
    onFocus: () => setHot({ item, worker }),
    onBlur: () => setHot(null),
  });
  const hotItem = hot && byId.get(hot.item);
  const hotWorker = hot && byItem.get(hot.item);
  const next = nextUp(workers);
  // The board's own words for them: the same item says the same thing in either view.
  const why = (i: WorkItem) => insights(i, prepared).filter((x) => x.weight >= 3).map((x) => CARD_INSIGHT_LABEL[x.code] ?? INSIGHT_LABEL[x.code]);

  return (
    <div
      className="pixel-stage"
      ref={stage}
      tabIndex={-1}
      onFocus={(e) => (near.current = (e.target as Element).closest<HTMLElement>('[data-pixel-worker]')?.dataset.pixelWorker ?? near.current)}
      onPointerDown={(e) => {
        // A press on the floor itself ends the talk; one on another worker, or on Next, moves it there.
        if (talking && (e.target as Element).closest('.pixel') && !(e.target as Element).closest('[data-pixel-worker], [data-pixel-next]')) stopTalking(false);
      }}
    >
    <div className="pixel" data-pixel-board="" data-moving={moving ? '' : undefined}>
      {error && (
        <p className="error" role="alert">
          The AI agents' work could not be read. {error}
        </p>
      )}
      <div className="pixel__room" ref={box}>
        {ready && (
          <div className="pixel__scene" data-drawing={(pictured !== null && pictured.pictures === null) || undefined} style={{ width: layout.w * scale, height: layout.h * scale }}>
            <canvas ref={canvas} className={pictured ? 'pixel__canvas pixel__canvas--smooth' : 'pixel__canvas'} aria-hidden="true" style={{ width: layout.w * scale, height: layout.h * scale }} />
            {bays.map((b) => (
              <section key={b.category} className="pixel__area" aria-label={STATUS_CATEGORY_LABEL[b.category]} data-pixel-bay={b.category}>
                <h3 className="pixel__sign" style={{ left: b.box.x * scale, top: 0, width: b.box.w * scale }}>
                  <span className="pixel__plate">
                    {STATUS_CATEGORY_LABEL[b.category]} {unsynced ? <Unread className="pixel__count" titled /> : <span className="pixel__count">{b.total}</span>}
                  </span>
                </h3>
                <ul>
                  {b.shown.map(({ item, cell }) => {
                    const w = byItem.get(item.id);
                    const reasons = why(item);
                    return (
                      <li key={item.id}>
                        <a
                          className="pixel__item"
                          href={peekHref(page, item.id)}
                          style={at({ x: cell.x - 1, y: cell.y - 2, w: CELL.w, h: CELL.h }, scale)}
                          data-pixel-item={item.id}
                          data-lit={hot?.item === item.id ? '' : undefined}
                          {...point(item.id, null)}
                        >
                          <span className="sr-only">
                            {shortKey(item)} {item.title}
                            {reasons.length > 0 && `. ${reasons.join(', ')}`}
                            {w && `. ${w.agent} has it`}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                  {b.more > 0 && b.moreAt && (
                    <li>
                      <a className="pixel__more" href={columnsHref} style={at({ x: b.moreAt.x - 1, y: b.moreAt.y - 2, w: CELL.w, h: CELL.h }, scale)} data-pixel-more={b.category}>
                        <span aria-hidden="true">+{b.more}</span>
                        <span className="sr-only">
                          {b.more} more in {STATUS_CATEGORY_LABEL[b.category]}. Show the columns
                        </span>
                      </a>
                    </li>
                  )}
                </ul>
              </section>
            ))}
            {PLACES.map((p) => {
              const st = layout.stations[p];
              const here = workers.filter((w) => w.place === p);
              const drawn = seated(workers, layout, p);
              const over = here.length - drawn.length;
              const last = st.seats[st.seats.length - 1]!;
              // One worker alone has the whole place for its key; neighbours share it.
              const room = (drawn.length === 1 ? st.w - 4 : layout.room) * scale;
              return (
                <section key={p} className="pixel__area" aria-label={PLACE_LABEL[p]} data-pixel-place={p}>
                  <h3 className="pixel__sign" style={{ left: st.x * scale, top: st.y * scale, width: st.w * scale }}>
                    <span className={`pixel__plate${p === 'you' && here.length > 0 ? ' pixel__plate--you' : ''}`}>
                      {PLACE_LABEL[p]}
                      {here.length > 0 && <span className="pixel__count"> {here.length}</span>}
                    </span>
                  </h3>
                  <ul>
                    {drawn.map((w) => (
                      <li key={w.id}>
                        <a
                          className="pixel__worker"
                          href={assignmentHref(toilProject.name, w.id)}
                          ref={(el) => {
                            if (el) tags.current.set(w.id, el);
                            else tags.current.delete(w.id);
                          }}
                          style={{ width: room, paddingTop: (tall + (smooth ? 2 : 1)) * scale }}
                          data-pixel-worker={w.id}
                          data-lit={hot?.item === w.item || talking === w.id ? '' : undefined}
                          {...point(w.item, w.id)}
                          {...talkTo(w.id)}
                        >
                          <span className="pixel__key" aria-hidden="true">
                            {tagOf(keyOf(w.item), room)}
                          </span>
                          <span className="sr-only">
                            {keyOf(w.item)}. {tells(w)}
                          </span>
                        </a>
                      </li>
                    ))}
                    {over > 0 && (
                      <li>
                        <Button className="pixel__more" style={at({ x: last.x - 10, y: last.y - tall, w: 20, h: tall }, scale)} onPress={() => setAgentsPanelOpen(true)} data-pixel-over={p}>
                          <span aria-hidden="true">+{over}</span>
                          <span className="sr-only">
                            {over} more at {PLACE_LABEL[p]}. Open the AI agents panel
                          </span>
                        </Button>
                      </li>
                    )}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
      <div className="pixel__caption" data-pixel-caption="">
        {hotItem || hotWorker ? (
          // What the link under the pointer already says to a screen reader, for everybody else.
          <p className="pixel__says pixel__says--hot" aria-hidden="true">
            <span className="pixel__what">
              <strong className="pixel__says-key">{keyOf(hot!.item)}</strong> <span className="pixel__title">{hotItem?.title}</span>
              {hotItem && why(hotItem).length > 0 && <span className="pixel__why"> {why(hotItem).join(', ')}</span>}
            </span>
            {hotWorker && (
              <span className="pixel__tells">
                {' '}
                <AgentMark /> <span>{tells(hotWorker)}</span>
              </span>
            )}
          </p>
        ) : (
          <p className="pixel__says" data-pixel-floor="">
            {known && !error ? `${floorText(workers)}${workers.length === 0 && api && !api.disabled && items.length > 0 ? ' Open an item to start one.' : ''}` : <Unread label="AI agents not read yet" titled />}
          </p>
        )}
        {next && (
          // The floor says how many need you; this is the way to the one that has waited longest. Pointing at it lights it up on the floor.
          <a className="btn btn--sm" href={assignmentHref(toilProject.name, next.id)} data-pixel-next={next.id} {...point(next.item, next.id)} {...talkTo(next.id)}>
            Next: {keyOf(next.item)}
            <span className="sr-only">. {tells(next)}</span>
          </a>
        )}
        {allowed && themeMotion !== 'off' && (
          <Button className="btn btn--quiet btn--sm" onPress={() => setPaused((x) => !x)} data-pixel-pause="">
            {paused ? 'Play' : 'Pause'}
          </Button>
        )}
      </div>
    </div>
      {spoken && ready && (
        <TalkBubble
          key={spoken.id}
          a={spoken}
          anchor={anchor}
          frame={stage}
          sheet={width < SHEET_UNDER}
          handle={bubble}
          onStarted={(a) => {
            reload();
            setTalking(a.id);
          }}
          onClose={stopTalking}
        />
      )}
    </div>
  );
}
