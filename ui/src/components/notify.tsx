/**
 * Notifications in the page (#306): the provider that listens for agent
 * state changes and turns them into notices, the strip under the header
 * that shows them, and the settings under Settings, General. A change
 * notifies once, when it happens, and only for the states a person switched
 * on: assignments' end states from the server's event stream, a session gone
 * stale (#305) from the chat and from a minute's read of the toil project's
 * assignments. While the tab is hidden the title counts them, and the
 * browser's own notification shows them once a person has turned that on
 * and the browser allowed it. Plain words in every theme. Nothing leaves the
 * machine: the Notification API draws on this computer. A bell, mounted on
 * the inside of the door, rung only for the visitors on the list.
 */

import { Rearrange } from '../rearrange.tsx';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Checkbox, FieldError, Input, Label, TextField } from 'react-aria-components';
import { ADAPTER_NAME, type AssignmentsApi } from '../assign/model.ts';
import { Card } from './layout.tsx';
import { agentHref, boardHref } from '../format.ts';
import { listenToAssignments } from '../assign/live.ts';
import { history } from '../history.ts';
import { Coalescer, HHMM, inQuiet, NOTABLE_LABEL, NOTABLES, parseNotify, settles, summaryOf, transitionOf, type Notable, type NotifySettings, type Transition } from '../notify.ts';
import { DisclosureBody, SummaryChevron } from './disclosure.tsx';
import { Help } from './help.tsx';
import { CheckIcon } from './icons.tsx';
import { NavButton } from './nav-button.tsx';
import { PictureToggle, ThemeArt } from './picture-choice.tsx';
import '../views/settings/look.css';

const SETTINGS_KEY = 'toil-ui.notify';
const MINE_KEY = 'toil-ui.notify.mine';
/** How many assignment ids this browser remembers starting: plenty for "only mine". */
const MAX_MINE = 500;
/** How often the toil project on screen is read for sessions gone stale. */
export const STALE_POLL_MS = 60_000;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A browser that keeps nothing still shows the notices; the settings last for this page.
  }
};

/** One notice in the strip: what one window gathered. */
export interface Notice {
  id: number;
  title: string;
  changes: Transition[];
}

/** Whether the browser can notify, and what it said when asked. */
export type Permission = NotificationPermission | 'unsupported';
const permissionNow = (): Permission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

interface Notify {
  settings: NotifySettings;
  save(next: NotifySettings): void;
  permission: Permission;
  /** Asks the browser, once a person turns browser notifications on. */
  ask(): Promise<Permission>;
  /** A change the page saw itself (a chat gone stale). */
  report(t: Transition, from: string | null): void;
  notices: Notice[];
  dismiss(id: number): void;
}

const NotifyContext = createContext<Notify | null>(null);
export const useNotify = (): Notify | null => useContext(NotifyContext);

/** Wraps an AssignmentsApi so every assignment this browser assigns, starts or renews is remembered as its own ("only mine"). */
export function remembering(api: AssignmentsApi, mark: (id: string) => void): AssignmentsApi {
  return {
    ...api,
    assign: async (r) => {
      const a = await api.assign(r);
      mark(a.id);
      return a;
    },
    start: async (id, adapter, consent, repo) => {
      const a = await api.start(id, adapter, consent, repo);
      mark(a.id);
      return a;
    },
    renew: async (id) => {
      const a = await api.renew(id);
      mark(a.id);
      return a;
    },
  };
}

/** The ids this browser started, kept here only. */
export function useMine(): { mine: () => Set<string>; mark: (id: string) => void } {
  const ref = useRef<Set<string> | null>(null);
  const mine = useCallback(() => {
    if (!ref.current) {
      try {
        const v = JSON.parse(read(MINE_KEY) ?? '[]') as unknown;
        ref.current = new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
      } catch {
        ref.current = new Set();
      }
    }
    return ref.current;
  }, []);
  const mark = useCallback(
    (id: string) => {
      const s = mine();
      s.add(id);
      write(MINE_KEY, JSON.stringify([...s].slice(-MAX_MINE)));
    },
    [mine],
  );
  return { mine, mark };
}

/** The notices without what is about one assignment; the same list when none of them is. */
function without(ns: Notice[], drop: (c: Transition) => boolean): Notice[] {
  if (!ns.some((n) => n.changes.some(drop))) return ns;
  return ns.flatMap((n) => {
    const changes = n.changes.filter((c) => !drop(c));
    return changes.length ? [changes.length === n.changes.length ? n : { ...n, changes, title: summaryOf(changes).title }] : [];
  });
}

export function NotifyProvider({ assignments, toilProject, open = null, mine, children }: { assignments: AssignmentsApi | undefined; toilProject: string | null; /** The assignment on screen in its drawer, whose notice has done its work. */ open?: string | null; mine: () => Set<string>; children: ReactNode }) {
  const [settings, setSettings] = useState<NotifySettings>(() => parseNotify(read(SETTINGS_KEY)));
  const [permission, setPermission] = useState<Permission>(permissionNow);
  const [notices, setNotices] = useState<Notice[]>([]);
  const live = useRef(settings);
  live.current = settings;
  const next = useRef(0);
  const unread = useRef(0);
  const title = useRef<string | null>(null);

  const deliver = useCallback((changes: Transition[]) => {
    const s = live.current;
    const { title: head, lines } = summaryOf(changes);
    // The bell keeps each change (#417), quiet hours included: they hold the notice, not the record of it.
    history.add(changes.map((c) => ({ id: `${c.key}:${c.state}${c.event === undefined ? '' : `:${c.event}`}`, at: new Date().toISOString(), kind: c.notable!, title: summaryOf([c]).title, line: lineOfLink(c), href: c.href })));
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    if (hidden) {
      // The title counts what arrived while the tab was away, quiet hours included.
      if (title.current === null) title.current = document.title;
      unread.current += changes.length;
      document.title = `(${unread.current}) ${title.current}`;
    }
    if (inQuiet(s.quiet, new Date())) return;
    setNotices((ns) => [{ id: next.current++, title: head, changes }, ...ns].slice(0, 3));
    if (hidden && s.browser && permissionNow() === 'granted') {
      try {
        new Notification(head, { body: lines.join('\n'), tag: 'toil-ui' });
      } catch {
        // A browser that refuses the constructor (some mobile ones) still has the notice in the page.
      }
    }
  }, []);

  const coalescer = useMemo(() => new Coalescer(deliver, () => live.current), [deliver]);
  useEffect(() => () => coalescer.stop(), [coalescer]);

  // A notice is there to bring a person to its item, so it goes once that item is open; the bell keeps it.
  useEffect(() => {
    if (open) setNotices((ns) => without(ns, (c) => c.key === `assignment:${open}`));
  }, [open, notices]);

  // Back on the tab: the count is read.
  useEffect(() => {
    const seen = () => {
      if (document.visibilityState !== 'visible' || title.current === null) return;
      document.title = title.current;
      title.current = null;
      unread.current = 0;
    };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, []);

  // Assignments' state changes, from the server's event stream (or the sample's queue), from now on: the one stream the
  // board's cards and the agent drawer listen to as well (src/assign/live.ts), which reconnects for all of them.
  useEffect(
    () =>
      listenToAssignments(assignments, (e) => {
        // A transcript line as it is written (#697) is the drawer's to show; it changes no state, so nothing here notifies or settles on it.
        if (e.kind === 'line') return;
        // An assignment that no longer needs you (its proposal applied, it was marked reviewed): its needs-you notice goes, and the bell stops counting it.
        if (settles(e)) {
          const key = `assignment:${e.id}`;
          history.settle(`${key}:needs-you`);
          setNotices((ns) => without(ns, (c) => c.key === key && c.notable === 'needs-you'));
        }
        const t = transitionOf(e, { mine: mine().has(e.id), href: agentHref(boardHref(e.toilProject), e.id) });
        if (t) coalescer.push(t, e.previous);
      }),
    [assignments, coalescer, mine],
  );

  // Sessions gone stale (#305) on the toil project on screen: those seen stale at the first read are known already, so only a change notifies.
  useEffect(() => {
    if (!assignments || assignments.disabled || !toilProject) return;
    let known: Set<string> | null = null;
    let alive = true;
    const look = () =>
      assignments.list(toilProject).then(
        (l) => {
          if (!alive) return;
          const stale = l.assignments.filter((a) => a.stale);
          if (known) {
            for (const a of stale) {
              if (known.has(a.id)) continue;
              coalescer.push({ key: `stale:${a.id}`, state: 'stale', notable: 'stale', agent: a.adapter ? ADAPTER_NAME[a.adapter] : 'An agent', item: a.item, itemTitle: a.itemTitle, why: a.stale!.text, toilProject: a.toilProject, href: agentHref(boardHref(a.toilProject), a.id), mine: mine().has(a.id) }, 'fresh');
            }
          }
          known = new Set([...(known ?? []), ...stale.map((a) => a.id)]);
        },
        () => undefined,
      );
    void look();
    const t = setInterval(look, STALE_POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [assignments, toilProject, coalescer, mine]);

  const value: Notify = {
    settings,
    save: (s) => {
      setSettings(s);
      write(SETTINGS_KEY, JSON.stringify(s));
    },
    permission,
    ask: async () => {
      if (typeof Notification === 'undefined') return 'unsupported';
      const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      setPermission(p);
      return p;
    },
    report: (t, from) => coalescer.push(t, from),
    notices,
    dismiss: (id) => setNotices((ns) => ns.filter((n) => n.id !== id)),
  };
  return <NotifyContext value={value}>{children}</NotifyContext>;
}

/** The most lines the bar holds: past these, it says how many more and the bell has them all. */
const LINES = 2;

/**
 * The notices, under the header: one bar however many came, since a stack of them pushed the page away. It says how
 * many agents did what, with a button to each item and one Dismiss. Nothing is drawn while there are none.
 */
export function Notices() {
  const n = useNotify();
  const notices = n?.notices ?? [];
  const changes = notices.flatMap((x) => x.changes);
  const title = notices.length === 1 ? notices[0]!.title : changes.length ? summaryOf(changes).title : '';
  const more = changes.length - LINES;
  return (
    <div className="notices" role="status" aria-label="Notifications" data-notices="">
      <Rearrange on={changes.length > 0} within=".passing" items=".notice" moves={false} />
      {changes.length > 0 && (
        <div className="notice">
          <p className="notice__title">
            <strong>{title}</strong>
          </p>
          <ul className="notice__lines">
            {changes.slice(0, LINES).map((c) => (
              <li key={`${c.key}:${c.state}`}>
                <NavButton href={c.href} kind="quiet" size="sm" row>
                  {lineOfLink(c)}
                </NavButton>
              </li>
            ))}
            {more > 0 && <li className="notice__more">and {more} more in Notifications</li>}
          </ul>
          <Button className="btn btn--small" onPress={() => notices.forEach((x) => n!.dismiss(x.id))}>
            Dismiss <span className="sr-only">{title}</span>
          </Button>
        </div>
      )}
    </div>
  );
}

/** The item as people say it, "PAY-103" or "web#12", without its service and owner: the bell keeps the full name. */
const shortName = (name: string) => name.slice(Math.max(name.lastIndexOf(' '), name.lastIndexOf('/'), name.lastIndexOf(':')) + 1);
const lineOfLink = (c: Transition) => `${c.item ? `${shortName(c.itemName ?? c.item)}${c.itemTitle ? ` ${c.itemTitle}` : ''}` : c.toilProject}: ${c.why}`;

/** One checkbox in the settings, drawn as Settings, General draws its others. */
function Check({ on, set, children }: { on: boolean; set: (on: boolean) => void; children: ReactNode }) {
  return (
    <Checkbox className="check" isSelected={on} onChange={set}>
      <span className="box" aria-hidden="true">
        {on ? <CheckIcon size={14} /> : null}
      </span>
      {children}
    </Checkbox>
  );
}

/**
 * One end of the quiet hours: saved only once it reads as a time, and
 * saying so plainly until it does, so a typo never turns quiet hours off
 * without a word.
 */
function QuietTime({ label, value, save }: { label: string; value: string; save: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const bad = !HHMM.test(draft);
  return (
    <TextField
      className="field-text"
      value={draft}
      onChange={(v) => {
        setDraft(v);
        if (HHMM.test(v)) save(v);
      }}
      isInvalid={bad}
    >
      <Label>{label}</Label>
      <Input inputMode="numeric" />
      <FieldError className="failure">Use HH:MM, like 22:00. Until then the quiet hours keep {value}.</FieldError>
    </TextField>
  );
}

/** The crew in the mood each kind of news puts it in. */
const MOOD: Record<Notable, string> = { 'needs-you': 'crewWave', failed: 'crewWorry', done: 'crewHappy', stale: 'crewList' };
const NOTIFY_NOTE = "Agents you started are the ones started in this browser. Your browser asks before it shows any of its own, and draws them on this computer.";

/** Settings, General: which changes notify, only mine, quiet hours, and the browser's own notifications. */
export function NotifySetting() {
  const n = useNotify();
  const [problem, setProblem] = useState<string | null>(null);
  const [more, setMore] = useState(() => Boolean(n && (n.settings.mine || n.settings.quiet || n.settings.browser)));
  if (!n) return null;
  const s = n.settings;
  const set = (patch: Partial<NotifySettings>) => n.save({ ...s, ...patch });
  const turnBrowser = async (on: boolean) => {
    setProblem(null);
    if (!on) return set({ browser: false });
    // Asked only now, after a person turned it on; never assumed.
    const p = await n.ask();
    if (p === 'granted') return set({ browser: true });
    set({ browser: false });
    setProblem(p === 'unsupported' ? 'This browser has no notifications, so Toil UI shows its notices in the page only.' : "The browser didn't allow notifications for this page, so Toil UI shows its notices in the page only. Allow them in the browser's settings for this site, then turn this on again.");
  };
  return (
    <Card as="section" className="panel notify-setting" aria-labelledby="notify-title">
      <div className="edit-head">
        <h2 id="notify-title">Notifications</h2>
        <Help topic="notifications" note={NOTIFY_NOTE} />
      </div>
      <fieldset className="notify-states">
        <legend>When an AI agent…</legend>
        <div className="pic-cards look-two">
          {NOTABLES.map((k) => (
            <PictureToggle key={k} label={NOTABLE_LABEL[k]} on={s.states[k]} onChange={(on) => set({ states: { ...s.states, [k]: on } })} picture={<ThemeArt art={MOOD[k]} />} attrs={{ 'data-notify-kind': k }} />
          ))}
        </div>
      </fieldset>
      {/* Who, when and where: one press in, and open where any of them is set, so a rule at work is never out of sight. */}
      <details className="more" data-notify-more="" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
        <summary>
          <SummaryChevron />
          More options
        </summary>
        <DisclosureBody className="look-rows">
      <Check on={s.mine} set={(on) => set({ mine: on })}>
        Only for agents I started
      </Check>
      <Check on={s.quiet !== null} set={(on) => set({ quiet: on ? { from: '22:00', to: '07:00' } : null })}>
        Quiet hours
      </Check>
      {s.quiet && (
        <div className="notify-quiet">
          <QuietTime label="From (HH:MM, this computer's time)" value={s.quiet.from} save={(from) => set({ quiet: { ...s.quiet!, from } })} />
          <QuietTime label="To (HH:MM)" value={s.quiet.to} save={(to) => set({ quiet: { ...s.quiet!, to } })} />
        </div>
      )}
      <Check on={s.browser} set={(on) => void turnBrowser(on)}>
        Browser notifications while this tab is hidden
      </Check>
        </DisclosureBody>
      </details>
      {/* Kept while empty, so a screen reader hears the refusal arrive. */}
      <div role="status">{problem && <p className="note">{problem}</p>}</div>
    </Card>
  );
}
