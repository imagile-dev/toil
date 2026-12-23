/**
 * The Backlog tab (#307's Command Center, #657's Tickets): every open item, and
 * the three things a team does to its backlog before work starts, as four
 * sections behind one segmented control, each with its own address and a count:
 *
 * - **Ready check** (`…/command-center`): every item not started yet with its
 *   readiness verdict (the started ones one press away, `?show=started`) and, for
 *   each one that isn't ready, the first check it misses, the rest one press in; the filter bar and a one-line tally of the verdicts sit with the
 *   table they filter. Every verdict is src/model/readiness.ts over the cached
 *   OWI records, with no model call and no live read. Only `ready` items not yet
 *   started (status category To do) are slated, in the toil project's own order,
 *   and starting them is assign-to-agent's (#293): `startReady` on the view's
 *   data asks an agent for a plan of each (#697). Where there are no
 *   assignments it says so and shows the plan it would start.
 * - **Categories** (`…/command-center/sort`): sorting the items into categories
 *   (views/Classify.tsx, #566), whose old addresses redirect here.
 * - **Rules** (`…/command-center/rules`): the team's ticket rules (#657), one
 *   line a standard with a bar of how many open items the person's AI agent
 *   judged to miss them and to meet them, how many it was unsure of and how many
 *   aren't judged yet, with "Check with AI agent" (never on load). Each line opens the Ready check filtered to
 *   its items (`?rule=<standard>/<rule>`, or `?rule=<standard>` for any rule of
 *   one with several), where the rule's line leads each item's "Why not ready".
 * - **Hidden blockers** (`…/command-center/hidden-blockers`): "Find hidden
 *   blockers" and what it suggested (components/hidden-blockers.tsx, #666); the
 *   timeline that previews them as dotted arrows stays on What blocks what, one
 *   press away.
 *
 * A section's count is a real count, or a dash where nothing has been read
 * (principle 12). The sprint board is a drill-in, "Open the board", a quiet
 * button on the heading row. Four drawers in one cabinet, each labelled, which
 * is three fewer cabinets than the filing policy asked for.
 */

import { Rearrange } from '../rearrange.tsx';
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import { ChevronRightIcon } from '../components/icons.tsx';
import { SummaryChevron } from '../components/disclosure.tsx';
import { DataTable, type Column } from '../components/layout.tsx';
import { Help, InfoTip } from '../components/help.tsx';
import { FilterBar } from '../components/filter-bar.tsx';
import { checkName, VerdictText, WhyNot, whyRows } from '../components/readiness.tsx';
import { HiddenBlockersPanel, usePendingBlockers } from '../components/hidden-blockers.tsx';
import { useClassify } from '../classify-state.tsx';
import { useData } from '../data.ts';
import { asMapped } from '../model/people.ts';
import { NO_FILTERS, toWhere, writeFilters } from '../filters.ts';
import { useAddress, useWorkInsights } from '../insights-data.ts';
import { joinHash, splitHash } from '../address.ts';
import { backlogHref, boardHref, dateTime, dependenciesHref, itemHref, personText, shortKey, sourceLabel, type BacklogSection } from '../format.ts';
import { NavButton } from '../components/nav-button.tsx';
import { drillClick, motionWelcome, usePressedTab, useFocusArrival, usePageArrival, useTabInk } from '../motion.ts';
import { usePlain } from '../plain-words.ts';
import { BLOCKED_WHY, notStarted, readinessAll, tally, THIN_WHY, VERDICT_PLAIN, VERDICTS, withRules, type Readiness, type ReadinessSettings, type Row, type RulesReading, type Verdict } from '../model/readiness.ts';
import { lineWhat, matchesRef, missing, ruleLines, ruleName, unjudged } from '../rules.ts';
import { BacklogLead, LeadMenu, LeadPicture, type LeadMenuItem } from '../components/backlog-lead.tsx';
import { FindButton, FindStatus, useFindToRefine, type FoundSaid } from '../components/find-to-refine.tsx';
import { backlogNext, type BacklogStep } from '../model/backlog-next.ts';
import { RuleBar, RuleBarKey, ruleBarWords } from '../components/rule-bar.tsx';
import { LiveIcon } from '../live-icons/LiveIcon.tsx';
import type { Icon3D } from '../live-icons/moves.ts';
import { Unread } from '../components/unread.tsx';
import { Empty, EmptyLink } from '../components/empty.tsx';
import type { Person, WorkItem } from '../toil.ts';
import { AgentMark } from '../components/agent-mark.tsx';
import { Classify } from './Classify.tsx';
import { RecommendRules } from './recommend-rules.tsx';
import { OpenPanel, StatusChip, mixedTrackers } from '../components/bits.tsx';
import { BulkResultLine, LabelDialog, LabelSettingDialog, PickBox, PickBoxOff, PickedBar, RefinePickedButton, saidOf, useRefineLabel, useRefinePicked, type Said } from '../components/refine-funnel.tsx';
import { useAssignments } from '../assign/live.ts';
import { assignmentHref } from '../assign/views.tsx';
import { REFINE_WAIT_WORDS, refineWaits, standsOf, type RefineWait } from '../assign/start.ts';
import { STAND_MARK, STAND_ORDER, standCount, type Stand, type StandKind } from '../assign/journey.ts';
import { WORDS } from '../assign/card.ts';
import { asWritten, useCarries } from '../labelled.ts';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

interface Line {
  item: WorkItem;
  readiness: Readiness;
  /** The assignee as the toil project's people map them, so one person with two accounts is one name in the column and the filter. */
  assignee: Person | null;
}

/** A short id for a plan, from what is in it: the items, in order, and the state each was read in. */
export function planId(items: WorkItem[]): string {
  let h = 0x811c9dc5;
  for (const c of items.map((i) => `${i.id}@${i.updated ?? ''}@${i.status ?? ''}`).join('\n')) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * The item a row is about (#709's review), as the row's quiet button to its page in Toil UI: it doesn't leave the app,
 * so it isn't drawn as a link (principle 11). Its tracker is named only where the list mixes trackers; one tracker is
 * named once, in the list's own "From" line (principle 4). The title is the row's own words, at the row's size in ink, the
 * key muted before it; the chevron that says the row opens is at the row's trailing edge (`OpenChevron`), not here.
 */
function BacklogItem({ item, tracker }: { item: WorkItem; tracker: boolean }) {
  const { toilProject } = useData();
  return (
    <NavButton href={itemHref(toilProject.name, item.id)} kind="quiet" size="sm" className="btn--row item-row backlog-item" data-item-row={item.id}>
      <span className="btn__text">
        <span className="key">
          {tracker && (
            <>
              <span className="source">{sourceLabel(item.source.area)}</span>{' '}
            </>
          )}
          {shortKey(item)}
        </span>{' '}
        <span className="title">{item.title}</span>
      </span>
    </NavButton>
  );
}

/**
 * The row's chevron, at its trailing edge on every width: the same step as the item's own button, for a pointer that
 * lands at the row's end. The item's button carries the name, so this one is hidden from screen readers and the tab order.
 */
function OpenChevron({ item }: { item: WorkItem }) {
  const { toilProject } = useData();
  return (
    <NavButton href={itemHref(toilProject.name, item.id)} kind="quiet" size="sm" className="backlog-open" aria-hidden="true" tabIndex={-1} data-item-open={item.id}>
      <ChevronRightIcon size={16} />
    </NavButton>
  );
}

/** The Backlog's sections, in the order its segmented control shows them. A label is the section's one name (#709); only Rules has a longer one, Ticket rules, one hover away. */
export const BACKLOG_SECTIONS: ReadonlyArray<{ id: BacklogSection; label: string; icon: Icon3D; precise?: string }> = [
  { id: 'ready', label: 'Ready check', icon: 'ready' },
  { id: 'sort', label: 'Categories', icon: 'projects' },
  { id: 'rules', label: 'Rules', icon: 'rules', precise: 'Ticket rules' },
  { id: 'hidden-blockers', label: 'Hidden blockers', icon: 'blocked' },
];

/** The Ready check's picture for what its sentence says. "Nothing" is the pile itself: a cup would call an empty filter a win. */
const STEP_PICTURE: Record<BacklogStep, Icon3D> = {
  find: 'rules',
  answers: 'review',
  changes: 'review',
  refine: 'risk',
  detail: 'risk',
  working: 'agent',
  plan: 'ready',
  further: 'ready',
  blocked: 'blocked',
  unsure: 'rules',
  'runs-unread': 'backlog',
  nothing: 'backlog',
};

/** What a section's count counts, its tab's hover: four bare figures side by side are four different questions. Null is a figure nobody has read, and says so. */
export function countNote(id: BacklogSection, n: number | null | undefined): string {
  const items = n === 1 ? '1 item' : `${n} items`;
  switch (id) {
    case 'ready':
      return `${items} not started yet`;
    case 'sort':
      return n === null ? 'Items that need a category: not read yet' : `${items} ${n === 1 ? 'needs' : 'need'} you to pick or confirm a category`;
    case 'rules':
      return n === undefined ? 'No ticket rules yet' : n === null ? 'Items that miss a ticket rule: not read yet' : `${items} ${n === 1 ? 'misses' : 'miss'} a ticket rule`;
    case 'hidden-blockers':
      return n === null ? 'Possible hidden blockers: nobody has looked yet' : `${n} possible hidden ${n === 1 ? 'blocker' : 'blockers'} to review`;
  }
}

const isRule = (r: Row) => r.check === 'rules' || r.check.startsWith('rule:');

/**
 * "Why not ready" in one cell (CV-3): closed, the first check it misses and how many more ("Acceptance criteria, +2");
 * open, one short line each, the whole reason a hover away and on the item's page. The verdict beside it is said once,
 * so this never repeats it. A ticket rule is an AI agent's reading, not a check worked out by code, so where the list
 * isn't filtered to a rule a code check leads, and a rule leads only when nothing else is missed.
 */
function WhyCell({ readiness, ruleRef }: { readiness: Readiness; ruleRef: string | null }) {
  if (!readiness.why.length) return <span className="note">None</span>;
  const first = ruleRef ? (r: Row) => Boolean(r.rule && matchesRef(ruleRef, r.rule)) : (r: Row) => !isRule(r);
  const rows = whyRows(readiness, first);
  const lead = rows[0]!;
  return (
    <details className="cell-more cell-more--block" data-why-cell="">
      {/* Plain words that open the rest, so a disclosure's chevron and no link underline: it moves nothing, it opens (principle 11). */}
      <summary>
        <SummaryChevron />
        <span>
          {checkName(lead)}
          {rows.length > 1 && <span className="note">, +{rows.length - 1}</span>}
          {/* A ticket rule leading the cell is an AI agent's reading, and says so where it is named (principle 4). */}
          {isRule(lead) && (
            <>
              {' '}
              <span className="rule-badge" data-why-rules="">
                AI agent's reading
              </span>
            </>
          )}
        </span>
      </summary>
      <WhyNot readiness={readiness} first={first} />
    </details>
  );
}

/** How a state with an AI agent is drawn: failed in red, waiting on the person in amber, under way in blue, done in green. */
type Tone = 'needs-you' | 'working' | 'failed' | 'done';
const TONE: Record<StandKind, Tone> = {
  'to-start': 'needs-you',
  refining: 'working',
  answers: 'needs-you',
  rewrite: 'needs-you',
  planning: 'working',
  'plan-waits': 'needs-you',
  planned: 'done',
  building: 'working',
  'build-waits': 'needs-you',
  'build-failed': 'failed',
  built: 'done',
  verifying: 'working',
  'verify-waits': 'needs-you',
  'verify-failed': 'failed',
  verified: 'done',
  'to-commit': 'needs-you',
  'to-push': 'needs-you',
  pushed: 'done',
};
const WAIT_TONE: Record<RefineWait['kind'], Tone> = { working: 'working', answers: 'needs-you', rewrite: 'needs-you' };

/** Where an item stands with an AI agent, as the status chip the AI agents panel draws, pressed to open that run. */
function StateButton({ href, tone, item, children, ...rest }: { href: string; tone: Tone; item: WorkItem; children: string } & Record<`data-${string}`, string>) {
  return (
    <a href={href} className={`assign-state assign-state--${tone} state-button`} data-press="" onClick={drillClick} {...rest}>
      {children}
      <span className="sr-only"> for {shortKey(item)}</span>
    </a>
  );
}

/**
 * The list's columns; with a ticket rule filtered on, its line leads each item's "Why not ready". `pick` is the
 * checkbox column, first, where the list holds items that need more detail; `handedOff` says which items carry the
 * refinement label, which the verdict's cell says under the verdict, as the item's place in the funnel.
 */
const columnsFor = (ruleRef: string | null, tracker: boolean, handedOff: (l: Line) => boolean, waitOf: (l: Line) => (RefineWait & { href: string }) | null, standAt: (l: Line) => (Stand & { href: string }) | null, pick: Column<Line> | null): Array<Column<Line>> => [
  ...(pick ? [pick] : []),
  { header: 'Item', label: 'Item', rowHeader: true, className: 'col-item', cell: (l) => <BacklogItem item={l.item} tracker={tracker} /> },
  {
    header: 'Verdict',
    label: 'Verdict',
    className: 'col-verdict',
    cell: (l) => {
      const wait = waitOf(l);
      const stand = wait ? null : standAt(l);
      return (
        <span className="verdict-cell">
          <VerdictText verdict={l.readiness.verdict} />
          {/* Its Refine waits on the person, or an AI agent took it further: said where it is, as the button that opens
              that run, the route the AI agents panel takes (principle 11). */}
          {wait ? (
            <StateButton href={wait.href} tone={WAIT_TONE[wait.kind]} item={l.item} data-refine-wait={wait.kind}>
              {REFINE_WAIT_WORDS[wait.kind]}
            </StateButton>
          ) : stand ? (
            <StateButton href={stand.href} tone={TONE[stand.kind]} item={l.item} data-agent-stand={stand.kind}>
              {STAND_MARK[stand.kind]}
            </StateButton>
          ) : (
            handedOff(l) && (
              <span className="handed-off" data-handed-off={l.readiness.verdict === 'ready' ? 'ready' : 'waiting'}>
                {l.readiness.verdict === 'ready' ? 'Still labelled to refine' : 'Labelled to refine'}
              </span>
            )
          )}
        </span>
      );
    },
  },
  { header: 'Why not ready', label: 'Why not ready', className: 'col-why', cell: (l) => <WhyCell readiness={l.readiness} ruleRef={ruleRef} /> },
  { header: 'Assignee', label: 'Assignee', className: 'col-assignee', cell: (l) => personText(l.assignee) },
  // The board's own chip, so a state looks the same on both: the tracker's one word, its category the chip's colour.
  { header: 'Status', label: 'Status', className: 'col-status', cell: (l) => <StatusChip category={l.item.statusCategory} status={l.item.status} /> },
  { header: 'Open', label: 'Open', actions: true, cell: (l) => <OpenChevron item={l.item} /> },
];

/** What each verdict in the tally means, its button's hover. Ready claims every check only for the items that pass every one: one whose rules weren't read is its own (principle 12). */
const TALLY_NOTE: Record<Verdict, string> = {
  ready: 'Every check passes.',
  thin: THIN_WHY,
  blocked: BLOCKED_WHY,
  unread: 'Nothing fails, but a ticket rule is not judged yet, or the AI agent was unsure.',
};

/** Whether the team has ticket rules and not one of these items is known to be checked against them. */
const noneChecked = (lines: Line[], settings: ReadinessSettings, reading: RulesReading | null): boolean =>
  lines.length > 0 && (settings.standards.length > 0 || (reading?.standards.length ?? 0) > 0) && (reading === null || lines.every((l) => unjudged(reading, l.item.id) > 0));

export function CommandCenter({ section = 'ready' }: { section?: BacklogSection }) {
  const { toilProject, now, rules, classification } = useData();
  const plain = usePlain();
  const settings = useMemo(() => withRules(toilProject.readiness, rules?.reading), [toilProject, rules]);
  // The shared filter bar (#567), the Board's own: "Fix version: 2.4" narrows this list, its tally and its plan alike.
  const ins = useWorkInsights();
  const { filters, query } = useAddress();
  const lines = useMemo<Line[]>(() => {
    const all = readinessAll(toilProject.items, settings);
    const where = toWhere(filters);
    const allowed = where.length === 0 ? null : new Set(ins.narrow(where).items.map((i) => i.id));
    return toilProject.items.flatMap((item, i) => (allowed && !allowed.has(item.id) ? [] : [{ item, readiness: all[i]!, assignee: asMapped(toilProject.people ?? [], item.source.area, item.assignee) }]));
  }, [toilProject, settings, ins, filters]);
  const open = useMemo(() => lines.filter((l) => l.item.statusCategory !== 'DONE'), [lines]);
  const reading = rules?.reading.state === 'read' ? rules.reading : null;

  // Each section's count: what it holds, or a dash where nothing has been read yet (principle 12).
  const sorting = useClassify();
  const blockers = usePendingBlockers();
  const counts: Record<BacklogSection, number | null | undefined> = {
    // The Ready check opens on the items not started yet, so its count is theirs, the list it shows first.
    ready: open.filter((l) => notStarted(l.item)).length,
    sort: classification?.view ? sorting.needs.length : null,
    // With no ticket rules there is nothing to miss, so there is no figure at all: neither a zero nor a dash.
    rules: reading?.standards.length === 0 ? undefined : reading ? open.filter((l) => (reading.byItem.get(l.item.id) ?? []).some((v) => v.verdict === 'missed')).length : null,
    'hidden-blockers': blockers,
  };
  // A section's address keeps the filter bar's filters, which Categories reads too, and drops what only the Ready check's list reads.
  const sectionHref = (id: BacklogSection) => {
    const q = new URLSearchParams(query);
    q.delete('verdict');
    q.delete('rule');
    q.delete('show');
    return joinHash(splitHash(backlogHref(toilProject.name, id)).path, q);
  };

  // A section takes the last one's place, as a tab's page does: the marker slides to it, and nothing is drilled into.
  const strip = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLDivElement>(null);
  // The one pressed is the chosen one from the press on, as a tab is, while what it holds is still being drawn.
  const [chosen, press] = usePressedTab(section, section);
  useTabInk(strip, `${chosen}:${Object.values(counts).join()}`);
  usePageArrival(shown, section, 'below');

  // The board shares the filter bar, so it opens on the items this page is narrowed to.
  const boardAt = () => {
    const q = new URLSearchParams();
    writeFilters(q, filters);
    q.set('from', 'backlog');
    return joinHash(boardHref(toilProject.name), q);
  };

  return (
    <div className="backlog-frame">
      <div className="backlog-page">
        <div className="view-head">
          <div className="view-head__row">
            {/* Backlog is the tab's only name: Command Center was a screen, not one of toil's terms, so no hover names it. */}
            <h1 tabIndex={-1}>Backlog</h1>
            {/* The lede was an explanation, so it is the heading's (i) (#657); when the records were read stays as the source. */}
            <p className="note backlog-source">
              From the records read {dateTime(now)}. <Help topic="readiness" />
            </p>
            <NavButton href={boardAt()} kind="secondary" size="sm" data-open-board="">
              Open the board
            </NavButton>
          </div>
          {settings.notes.map((n, i) => (
            <p key={i} role="note" className="failure">
              {n}
            </p>
          ))}
        </div>

        {/* The sections as one segmented control, like Team's (#657): each a step to its own address, with what it holds counted. */}
        <div className="segmented backlog-sections" role="group" aria-label="Backlog" ref={strip} data-tab-ink="" data-backlog-sections="">
          {BACKLOG_SECTIONS.map((s) => {
            const n = counts[s.id];
            return (
              <NavButton key={s.id} href={sectionHref(s.id)} {...press(s.id)} kind="quiet" size="sm" className="segmented__item" aria-current={s.id === chosen ? 'page' : undefined} title={[countNote(s.id, n), s.precise ? plain.title(s.precise) : null].filter(Boolean).join('. ')} data-backlog-section={s.id}>
                <LiveIcon name={s.icon} size={24} on={s.id === chosen} />
                {s.label}{' '}
                {n === null ? <Unread className="segmented__count" /> : n !== undefined && <span className="segmented__count">{n}</span>}
              </NavButton>
            );
          })}
        </div>

        {/* A plain box, not a landmark: the section bar names what is shown, and each section's own panels are its regions. */}
        <div className="backlog-section" data-backlog-shown={section} ref={shown}>
          {section === 'ready' ? (
            <ReadyCheck lines={lines} open={open} settings={settings} />
          ) : section === 'sort' ? (
            <LeadPicture value="projects">
              <Classify />
            </LeadPicture>
          ) : section === 'rules' ? (
            <RulesSection open={open.map((l) => l.item)} settings={settings} reading={reading} />
          ) : (
            <HiddenBlockersSection />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The Ready check: one sentence saying where the items not started stand and the one next step it calls for
 * (src/model/backlog-next.ts), every other step in the menu beside it, then the list itself (principle 11). A verdict
 * pressed above the list narrows the list and the sentence alike. The list's own checkboxes pick rows, and while any is
 * picked the bar at the foot of the window is the only place with actions.
 */
function ReadyCheck({ lines, open, settings }: { lines: Line[]; open: Line[]; settings: ReadinessSettings }) {
  const { toilProject, startReady, rules, assignments: agentsApi } = useData();
  const plain = usePlain();
  // What the last press for many items came to (Plan N, or Refine with AI agent from the picked bar): one place, in the flow.
  const [said, setSaid] = useState<Said | null>(null);
  const [starting, setStarting] = useState(false);
  // The Toil project's runs, for the items whose Refine waits on the person, and the agent Plan N would ask.
  const { list: assigned, error: assignedError } = useAssignments(toilProject.name);
  const waits = useMemo(() => (assigned ? refineWaits(assigned.assignments) : new Map<string, RefineWait>()), [assigned]);
  // Where each open item stands with the AI agents (./assign/journey.ts): planned, built, a change to commit, pushed. Until
  // the runs are read nobody knows, so no item is claimed ready to start (principle 12); with no agent runs at all, none has one.
  const agentsOn = Boolean(agentsApi && !agentsApi.disabled);
  const runsRead = !agentsOn || assigned !== null;
  const stands = useMemo(() => {
    if (!assigned) return new Map<string, Stand>();
    const verdicts = new Map(open.map((l) => [l.item.id, l.readiness.verdict]));
    return standsOf(assigned.assignments, open.map((l) => l.item.id), (id) => verdicts.get(id) === 'ready');
  }, [assigned, open]);
  const planner = assigned ? (assigned.adapters.find((a) => a.name === assigned.preferred && !a.problem)?.label ?? null) : null;
  // "Asked Codex to refine one item" is news until the person has dealt with what came back; after that it would only be stale.
  const heard = useRef(false);
  useEffect(() => {
    if (!said || !assigned) return void (heard.current = false);
    if ('error' in said || said.tone !== 'ok' || !said.started.length || said.skipped.length) return;
    const open = said.started.some((id) => waits.has(id) && waits.get(id)!.kind !== 'rewrite');
    if (open) heard.current = true;
    else if (heard.current) setSaid(null);
  }, [said, assigned, waits]);
  const { filters, query, hrefWith } = useAddress();
  // A ticket rule's line drills here: the list keeps only the items that miss it.
  const ruleRef = query.get('rule');
  const reading = rules?.reading.state === 'read' ? rules.reading : null;
  const missingRule = ruleRef && reading ? missing(reading, ruleRef) : null;
  // One way to filter (#657): the shared filter bar for every dimension, and the verdicts on the tally line, each a button
  // that keeps only its verdict. Both live in the address, so Back undoes either and a copied link opens the same list.
  const verdictKey = query.get('verdict');
  const verdict: Verdict | null = verdictKey && (VERDICTS as readonly string[]).includes(verdictKey) ? (verdictKey as Verdict) : null;
  // "Ready to start?" is asked of work not started yet, so the list opens on those; the started ones are one press away
  // (`show=started` in the address, since `started` alone is the start-date filter), and a status category filter on the
  // filter bar decides on its own, done items included.
  const byStatus = filters.where.some((w) => w.dimension === 'statusCategory');
  const withStarted = !byStatus && query.get('show') === 'started';
  const inScope = (l: Line) => (byStatus ? true : withStarted ? l.item.statusCategory !== 'DONE' : notStarted(l.item));
  // The verdicts count what the list holds before a verdict narrows it, so each figure is the rows its button keeps.
  const totals = tally(lines.filter((l) => inScope(l) && l.item.statusCategory !== 'DONE').map((l) => l.readiness));
  // Ready to start means not started yet: an item already in progress is ready, but there is nothing to start (#721).
  const readyTodo = open.filter((l) => l.readiness.verdict === 'ready' && l.item.statusCategory === 'TODO');
  // Ready to start means no AI agent has work on it yet either; the rest are further along, said on a line of their own.
  const slated = runsRead ? readyTodo.filter((l) => !stands.has(l.item.id)) : [];
  const further = readyTodo.filter((l) => stands.has(l.item.id));
  const furtherBy = STAND_ORDER.flatMap((k): Array<[StandKind, Stand[]]> => {
    const at = further.map((l) => stands.get(l.item.id)!).filter((s) => s.kind === k);
    return at.length ? [[k, at]] : [];
  });
  const plan = { id: planId(slated.map((l) => l.item)), items: slated.map((l) => l.item.id) };
  const narrowed = (l: Line) => (!verdict || l.readiness.verdict === verdict) && (!ruleRef || !missingRule || missingRule.has(l.item.id));
  const shown = lines.filter((l) => inScope(l) && narrowed(l));
  // The started items the toggle adds or takes away, under the same verdict and rule, so its figure is the rows it moves.
  const startedCount = byStatus ? 0 : open.filter((l) => !notStarted(l.item) && narrowed(l)).length;
  const startedHref = hrefWith((q) => (withStarted ? q.delete('show') : q.set('show', 'started')));
  const verdictHref = (v: Verdict | null) => hrefWith((q) => (v ? q.set('verdict', v) : q.delete('verdict')));
  const everything = hrefWith((q) => {
    q.delete('verdict');
    q.delete('rule');
    writeFilters(q, NO_FILTERS);
    q.set('show', 'started');
  });
  // Opened from a rule's line or the Summary's Ticket rules card, the filter it set is brought into view and ringed (src/motion.ts).
  useFocusArrival(ruleRef ? `rule:${ruleRef}` : null);
  const withRule = (ref: string | null) => hrefWith((q) => (ref ? q.set('rule', ref) : q.delete('rule')));
  const calls = [...toilProject.calls.toilProject, ...toilProject.calls.work];
  // The items not started yet that the filter bar keeps, whatever verdict or rule narrows the
  // rows, with the refinement label. It is the Toil project's, and an item carries it by its last sync or by
  // what toil wrote this session (src/labelled.ts).
  const { label } = useRefineLabel();
  const handedOff = useCarries(toilProject.name, label);
  const scope = lines.filter((l) => l.item.statusCategory !== 'DONE' && notStarted(l.item));
  const rulesNamed = settings.standards.length > 0 || (reading?.standards.length ?? 0) > 0;
  // Checked means every rule the Toil project names was judged on it: unknown until the rules are read, never zero (principle 12).
  const unchecked = rulesNamed && reading ? scope.filter((l) => unjudged(reading, l.item.id) > 0) : [];
  const checked = !rulesNamed ? scope.length : reading ? scope.length - unchecked.length : null;
  // Needs more detail (#709's follow-up): every item not started that reads thin, the figure the list's own tally gives; of
  // those, the ones nobody has started on: no Refine under way or waiting, and no label.
  const thin = scope.filter((l) => l.readiness.verdict === 'thin');
  const waitingOn = (l: Line) => waits.get(l.item.id) ?? null;
  /** Whether an AI agent took the item past Refine: planned, built and on. A bulk Refine leaves those alone, so nothing here offers one. */
  const taken = (l: Line) => { const st = stands.get(l.item.id); return st !== undefined && st.kind !== 'to-start'; };
  const toRefine = thin.filter((l) => !waitingOn(l) && !handedOff(l.item) && !taken(l));
  const handed = scope.filter((l) => handedOff(l.item));
  const readyHanded = handed.filter((l) => l.readiness.verdict === 'ready');
  const [removing, setRemoving] = useState<WorkItem[] | null>(null);
  const [relabel, setRelabel] = useState(false);
  // What Find items to refine came to, kept here so it stays once nothing is left to check.
  const [found, setFound] = useState<FoundSaid | null>(null);
  // Label to refine for all of them: every item that needs more detail and isn't waiting or labelled yet.
  const [labellingAll, setLabellingAll] = useState<WorkItem[] | null>(null);
  // Picking: a checkbox on each row that needs more detail, and one bar for what the picked ones get (principle 11).
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const now = (l: Line) => asWritten(toilProject.name, label, l.item);
  // An item whose Refine waits is opened, not refined or labelled again, so it has no checkbox.
  const pickable = shown.filter((l) => l.readiness.verdict === 'thin' && l.item.statusCategory !== 'DONE' && !waitingOn(l) && !taken(l));
  // Only what the list shows can be acted on: a pick the filters have since hidden is left out of the bar.
  const pickedLines = pickable.filter((l) => picked.has(l.item.id));
  // Refine with AI agent for the picked items or from the sentence's own button: one press either way.
  const refining = useRefinePicked(setSaid, () => setPicked(new Set()));
  const pickOne = (id: string, on: boolean) =>
    setPicked((p) => {
      const next = new Set(p);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  /** Why a row has no box to tick, in the words its own cells use. */
  const whyNotPicked = (l: Line): string => {
    const w = waitingOn(l);
    const st = stands.get(l.item.id);
    if (w) return `An AI agent has it already: ${REFINE_WAIT_WORDS[w.kind].toLowerCase()}.`;
    if (st && st.kind !== 'to-start') return `An AI agent has it already: ${STAND_MARK[st.kind].toLowerCase()}.`;
    if (l.readiness.verdict === 'ready') return 'It is ready, so there is nothing to refine.';
    if (l.readiness.verdict === 'blocked') return 'It is blocked, so clear what blocks it first.';
    return 'Its ticket rules are not settled yet, so nobody knows what it is missing.';
  };
  const all = pickable.length > 0 && pickedLines.length === pickable.length;
  // The column stays while anything listed needs more detail, so refining the last one moves no row sideways.
  const pickColumn: Column<Line> | null = shown.some((l) => l.readiness.verdict === 'thin' && l.item.statusCategory !== 'DONE')
    ? {
        header: pickable.length === 0 ? <PickBoxOff name="Every item" why="An AI agent has each item that needs more detail already." data-pick-all-off="" /> : <PickBox isSelected={all} isIndeterminate={pickedLines.length > 0 && !all} onChange={(on) => setPicked(on ? new Set(pickable.map((l) => l.item.id)) : new Set())} label={`Pick all ${count(pickable.length, 'item')} that need more detail`} data-pick-all="" />,
        label: 'Pick',
        className: 'pick-cell',
        cell: (l) =>
          pickable.includes(l) ? (
            <PickBox isSelected={picked.has(l.item.id)} onChange={(on) => pickOne(l.item.id, on)} label={`Pick ${shortKey(l.item)}`} data-pick={l.item.id} />
          ) : (
            <PickBoxOff name={shortKey(l.item)} why={whyNotPicked(l)} data-pick-off={l.item.id} />
          ),
      }
    : null;

  // Pick items to refine filters it to the items that need more detail, then brings the list into view and focus.
  const [toList, setToList] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!toList || verdict !== 'thin' || !list.current) return;
    // The top of the list, not its middle: the first row to pick is the one to read first.
    list.current.scrollIntoView?.({ block: 'start', behavior: motionWelcome() ? 'smooth' : 'auto' });
    list.current.focus({ preventScroll: true });
    setToList(0);
  }, [toList, verdict]);
  const planTip = `Asks ${planner ?? 'the AI agent this Toil project starts on'} for a plan of each of the ${count(slated.length, 'ready item')}, in the Toil project's order. Nothing is built or changed in the tracker: each plan waits on its card, and the build is yours to start.`;
  const startPlans = async () => {
    if (!startReady) return;
    setStarting(true);
    setSaid(null);
    try {
      const r = await startReady(plan);
      setSaid(typeof r === 'string' ? { line: r, tone: 'ok', started: plan.items, failed: [], skipped: [], ready: [], fix: null } : r);
    } catch (e) {
      setSaid(saidOf(e));
    } finally {
      setStarting(false);
    }
  };

  // Where the backlog stands and what comes next, as one sentence and one step.
  const find = useFindToRefine(unchecked.map((l) => l.item.id), found, setFound);
  const waitingFor = (kind: RefineWait['kind'], from: Line[] = thin) => from.filter((l) => waitingOn(l)?.kind === kind);
  const next = backlogNext(
    {
      scope: scope.length,
      ruled: rulesNamed,
      unchecked: !rulesNamed ? 0 : reading ? unchecked.length : null,
      thin: thin.length,
      answers: waitingFor('answers').length,
      changes: waitingFor('rewrite').length,
      working: waitingFor('working').length,
      toRefine: toRefine.length,
      toStart: runsRead ? slated.length : null,
      further: further.length,
      blocked: scope.filter((l) => l.readiness.verdict === 'blocked').length,
      unsure: scope.filter((l) => l.readiness.verdict === 'unread').length,
    },
    verdict,
    filters.where.length > 0,
  );
  const runHref = (l: Line) => assignmentHref(toilProject.name, waitingOn(l)!.assignment);
  // A blocked item's Refine can wait on the person too, so the menu looks past the items that need more detail.
  const onYou = (kind: 'answers' | 'rewrite') => {
    for (const l of scope) {
      const w = waitingOn(l);
      const st = stands.get(l.item.id);
      const run = w?.kind === kind ? w.assignment : !w && st?.kind === kind ? st.run.id : null;
      if (run) return { item: l.item, href: assignmentHref(toilProject.name, run) };
    }
    return null;
  };
  const toAnswer = onYou('answers');
  const toReview = onYou('rewrite');
  const rulesHref = `#/settings/rules/${encodeURIComponent(toilProject.name)}`;
  const toTheList = () => setToList((n) => n + 1);

  const action = ((): ReactNode => {
    switch (next.step) {
      case 'find':
        return find ? <FindButton find={find} accent /> : null;
      case 'answers':
        return (
          <NavButton href={runHref(waitingFor('answers')[0]!)} kind="primary" data-open-waiting="answers">
            {WORDS.answer}
          </NavButton>
        );
      case 'changes':
        return (
          <NavButton href={runHref(waitingFor('rewrite')[0]!)} kind="primary" data-open-waiting="rewrite">
            {WORDS.review}
          </NavButton>
        );
      case 'refine':
        if (!refining.offered)
          return (
            <Button className="btn btn--accent" onPress={() => setLabellingAll(toRefine.map(now))} data-label-all="">
              Label to refine
            </Button>
          );
        // One item is refined where it stands. Several are picked first: each asks the person questions, so how many is theirs to say.
        return toRefine.length === 1 ? (
          <RefinePickedButton picked={toRefine.map(now)} refining={refining} lead />
        ) : (
          <NavButton href={verdictHref('thin')} kind="primary" onClick={(e) => (toTheList(), drillClick(e))} data-show-thin="">
            Pick items to refine
          </NavButton>
        );
      case 'working':
        return (
          <NavButton href={runHref(waitingFor('working')[0]!)} data-open-waiting="working">
            See how it is going
          </NavButton>
        );
      case 'plan':
        return (
          // It plans each ready item, so it says Plan (#709's follow-up); the agent it asks is named in its tooltip.
          <TooltipTrigger delay={300} closeDelay={150}>
            <Button className="btn btn--accent" isDisabled={!startReady || starting} onPress={() => void startPlans()} aria-label={`Plan ${count(slated.length, 'ready item')} with AI agent`} {...(startReady ? {} : { 'aria-describedby': 'slate-note' })} data-start-ready="" data-plan-id={plan.id}>
              <AgentMark />
              {starting ? 'Starting…' : `Plan ${slated.length} with AI agent`}
            </Button>
            <Tooltip className="help-tooltip" offset={6} data-plan-tip="">
              {planTip}
            </Tooltip>
          </TooltipTrigger>
        );
      case 'detail':
        // Nobody new to ask: each is with its owner by the label, or planned already. The item itself is where to look next.
        return thin.length === 1 ? (
          <NavButton href={itemHref(toilProject.name, thin[0]!.item.id)} kind="primary" data-open-thin="">
            Open {shortKey(thin[0]!.item)}
          </NavButton>
        ) : verdict === 'thin' ? null : (
          <NavButton href={verdictHref('thin')} kind="primary">
            Show them
          </NavButton>
        );
      case 'blocked':
        return (
          <NavButton href={dependenciesHref(toilProject.name)} kind="primary" data-open-dependencies="">
            See what blocks what
          </NavButton>
        );
      case 'unsure':
        return verdict === 'unread' ? null : (
          <NavButton href={verdictHref('unread')} kind="primary">
            Show {scope.length === 1 ? 'it' : 'them'}
          </NavButton>
        );
      case 'nothing':
        return !rulesNamed && scope.length > 0 ? (
          <NavButton href={rulesHref} kind="primary" data-choose-rules="">
            Choose ticket rules
          </NavButton>
        ) : null;
      default:
        return null;
    }
  })();

  // Everything else the backlog can do, one press in: the sentence's own step is never offered twice.
  const more: LeadMenuItem[] = [
    ...(toAnswer && next.step !== 'answers' ? [{ id: 'answer', label: WORDS.answer, detail: `${shortKey(toAnswer.item)} is waiting on you.`, href: toAnswer.href }] : []),
    ...(toReview && next.step !== 'changes' ? [{ id: 'review', label: WORDS.review, detail: `On ${shortKey(toReview.item)}. Nothing is written yet.`, href: toReview.href }] : []),
    ...(find && unchecked.length > 0 && next.step !== 'find' ? [{ id: 'find', label: 'Find items to refine', detail: `Checks the ${count(unchecked.length, 'item')} not checked yet. Changes nothing.`, agent: true, disabled: find.disabled }] : []),
    ...(toRefine.length > 0 && refining.offered && next.step !== 'refine' ? [{ id: 'pick', label: 'Pick items to refine', detail: `${count(toRefine.length, 'item')} to choose from.` }] : []),
    ...(toRefine.length > 1 && refining.offered ? [{ id: 'refine-all', label: `Refine all ${toRefine.length} with AI agent`, detail: 'Each one asks you up to five questions.', agent: true, disabled: refining.disabled }] : []),
    ...(slated.length > 0 && next.step !== 'plan' ? [{ id: 'plan', label: `Plan ${slated.length} with AI agent`, detail: 'A plan of each ready item. Nothing is built.', agent: true, disabled: !startReady || starting }] : []),
    ...(toRefine.length > 0 && !(next.step === 'refine' && !refining.offered) ? [{ id: 'label-all', label: 'Label to refine', detail: `Puts ${label} on ${count(toRefine.length, 'item')} in the tracker. You see it first.` }] : []),
    ...(readyHanded.length > 0 ? [{ id: 'remove-label', label: 'Remove the label', detail: `Takes ${label} off ${count(readyHanded.length, 'item')} that ${readyHanded.length === 1 ? 'reads' : 'read'} Ready now.` }] : []),
    { id: 'change-label', label: 'Change the label…', detail: `It is ${label} now.` },
    ...(!rulesNamed && next.step !== 'nothing' ? [{ id: 'rules', label: 'Choose ticket rules', detail: 'What every item has to say before work starts.', href: rulesHref }] : []),
  ];
  const onMore = (id: string) => {
    if (id === 'find') void find?.press();
    else if (id === 'pick') {
      toTheList();
      window.location.hash = verdictHref('thin');
    } else if (id === 'refine-all') void refining.refine(toRefine.map(now));
    else if (id === 'plan') void startPlans();
    else if (id === 'label-all') setLabellingAll(toRefine.map(now));
    else if (id === 'remove-label') setRemoving(readyHanded.map(now));
    else if (id === 'change-label') setRelabel(true);
  };

  // At most a line under the sentence: what isn't known yet, and the label where an item carries it.
  const notes: ReactNode[] = [];
  if (checked === null)
    notes.push(
      <span data-checked="unread" className={rules?.reading.state === 'failed' ? 'failure' : undefined}>
        <Unread /> of {scope.length} checked against the ticket rules{rules?.reading.state === 'failed' ? `: couldn't read them, ${rules.reading.message ?? 'no reason was given'}` : ', not read yet'}.
      </span>,
    );
  else if (!rulesNamed && scope.length > 0) notes.push(<span data-checked={checked}>No ticket rules yet, so only the built-in checks are used.</span>);
  else if (unchecked.length > 0 && next.step !== 'find') notes.push(<span data-checked={checked}>{unchecked.length} not checked against your ticket rules yet.</span>);
  if (!runsRead && (next.step !== 'runs-unread' || assignedError))
    notes.push(
      <span className={assignedError ? 'failure' : undefined} data-slate="unread">
        <Unread /> ready to start{assignedError ? `: couldn't read the AI agents' work, ${assignedError}` : ": the AI agents' work isn't read yet"}.
      </span>,
    );
  if (handed.length > 0)
    notes.push(
      <span data-handed={handed.length}>
        <code className="label-chip">{label}</code> is on {count(handed.length, 'item')}
        {readyHanded.length > 0 && `; ${readyHanded.length === 1 ? '1 of them reads' : `${readyHanded.length} of them read`} Ready now`}.
      </span>,
    );

  // What the list holds, in figures that add up to every item the filters keep.
  const narrowedByFilter = Boolean(verdict || ruleRef || filters.where.length);
  const rowsNarrowed = Boolean(verdict || ruleRef || byStatus);
  const countWords = `${rowsNarrowed ? `Showing ${shown.length}. ` : ''}${scope.length} not started, ${open.length - scope.length} started, ${lines.length - open.length} done`;

  return (
    <>
      <BacklogLead
        label="Where the backlog stands"
        picture={STEP_PICTURE[next.step]}
        line={next.line}
        help={<Help topic="ready-funnel" />}
        note={
          notes.length
            ? notes.map((n, i) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  {n}
                </Fragment>
              ))
            : undefined
        }
        action={action}
        menu={<LeadMenu name="the backlog" items={more} onAction={onMore} />}
        held={pickedLines.length > 0}
      >
        {find && (next.step === 'find' || find.busy || found) && (find.status || !find.agentReady) && (
          <p className="find-refine" data-find-refine="">
            <FindStatus find={find} />
          </p>
        )}
        {/* The ready items an agent already has, by where each stands; each part opens the next such item (#709). */}
        {furtherBy.length > 0 && (next.step === 'further' || verdict === 'ready') && (
          <p className="backlog-lead__further" data-further="">
            {furtherBy.map(([k, at]) => (
              <a key={k} href={assignmentHref(toilProject.name, at[0]!.run.id)} className={`assign-state assign-state--${TONE[k]} state-button`} data-press="" onClick={drillClick} data-further-open={k}>
                {standCount(k, at.length)}
              </a>
            ))}
          </p>
        )}
        {!startReady && next.step === 'plan' && (
          <p id="slate-note" className="note">
            {plain.text('This view has no agent runs, so it shows the plan it would start.')}
          </p>
        )}
        <BulkResultLine said={said} />
      </BacklogLead>
      <LabelDialog action="remove" items={removing ?? []} isOpen={removing !== null} onOpenChange={(o) => !o && setRemoving(null)} />
      <LabelDialog action="add" items={labellingAll ?? []} isOpen={labellingAll !== null} onOpenChange={(o) => !o && setLabellingAll(null)} />
      <LabelSettingDialog isOpen={relabel} onOpenChange={setRelabel} />

      {/* No box around the table: its rows are the structure (ui/DESIGN.md), and a phone gets the width back. */}
      <OpenPanel id="cc-items" title="Items" calls={calls}>
        {/* The count, the filter bar and the verdicts share one row above the table (#709): the count on the left, what
            narrows it on the right, wrapping under the count where the page is narrow. */}
        <div className="backlog-toolbar" data-backlog-toolbar="">
          <p className="note backlog-toolbar__count" aria-live="polite" data-showing="">
            {countWords}
          </p>
          <div className="backlog-toolbar__controls">
            <FilterBar period={false} />
            {/* The verdicts on one line (UI-11), each a button that keeps only its items, pressed again shows them all. What each
                means is its hover and the (i), never a caption pushing the table down. */}
            <div className="readiness-tally-line" role="group" aria-label="Open items by verdict" data-tally={withStarted ? 'started' : 'same'}>
              {VERDICTS.filter((v) => v !== 'unread' || totals.unread > 0).map((v) => (
                <NavButton key={v} href={verdictHref(verdict === v ? null : v)} kind="quiet" size="sm" className="readiness-tally-line__item" aria-current={verdict === v ? 'true' : undefined} title={TALLY_NOTE[v]} data-verdict-tile={v}>
                  <VerdictText verdict={v} /> {(v === 'ready' || v === 'thin') && totals[v] === 0 && noneChecked(scope, settings, reading) ? <Unread className="readiness-tally-line__n" titled /> : <span className="readiness-tally-line__n">{totals[v]}</span>}
                </NavButton>
              ))}
              <InfoTip label="the verdicts" tip={VERDICTS.map((v) => `${VERDICT_PLAIN[v]}: ${TALLY_NOTE[v]}`).join(' ')}>
                <ul className="plain">
                  {VERDICTS.map((v) => (
                    <li key={v}>
                      <strong>{VERDICT_PLAIN[v]}:</strong> {TALLY_NOTE[v]}
                    </li>
                  ))}
                </ul>
              </InfoTip>
            </div>
          </div>
        </div>
        <Rearrange on={`${verdict} ${ruleRef} ${shown.map((l) => l.item.id).join()}`} within="[data-panel-open]:has([data-backlog-toolbar])" items=".readiness-rule-filter, [data-backlog-list], .backlog-started" leaves={false} />
        {verdict && (
          <p className="readiness-rule-filter" data-verdict-filter={verdict}>
            <span>
              Verdict: <strong>{VERDICT_PLAIN[verdict]}</strong>
            </span>
            <NavButton href={verdictHref(null)} size="sm">
              Clear<span className="sr-only"> the verdict filter</span>
            </NavButton>
          </p>
        )}
        {ruleRef && (
          <p className="readiness-rule-filter" data-rule-filter={ruleRef} data-focus-id={`rule:${ruleRef}`}>
            <span>
              Missing: <strong>{(reading && ruleName(reading, ruleRef)) ?? ruleRef}</strong>
              {reading && !missingRule && <span className="note"> (not one of this Toil project's rules)</span>}
            </span>
            <NavButton href={withRule(null)} size="sm">
              Clear<span className="sr-only"> the ticket rule filter</span>
            </NavButton>
          </p>
        )}
        {shown.length ? (
          // The list as one place to land on, for Pick from the list: brought into view and focused, its rows next in the tab order.
          <div ref={list} tabIndex={-1} className="backlog-list" data-backlog-list="">
            <DataTable
              label="Items and their readiness"
              caption={`${toilProject.name}'s items and their readiness`}
              columns={columnsFor(ruleRef, mixedTrackers(toilProject.items), (l) => handedOff(l.item), (l) => {
                const w = waitingOn(l);
                return w && l.readiness.verdict === 'thin' ? { ...w, href: assignmentHref(toilProject.name, w.assignment) } : null;
              }, (l) => {
                const st = stands.get(l.item.id);
                return st ? { ...st, href: assignmentHref(toilProject.name, st.run.id) } : null;
              }, pickColumn)}
              rows={shown}
              rowKey={(l) => l.item.id}
              className={pickColumn ? 'readiness-list readiness-list--pick' : 'readiness-list'}
            />
          </div>
        ) : (
          <Empty message={narrowedByFilter ? 'No item matches these filters.' : 'Nothing is waiting to start.'} action={<EmptyLink href={everything}>Show every item</EmptyLink>} />
        )}
        {/* The started items, one quiet press under the list rather than mixed into it (principle 11). */}
        {startedCount > 0 && (
          <p className="backlog-started">
            <NavButton href={startedHref} kind="quiet" size="sm" data-show-started={withStarted ? 'shown' : 'hidden'}>
              {withStarted ? `Hide the ${startedCount} already started` : `Show the ${startedCount} already started`}
            </NavButton>
          </p>
        )}
        {/* What the picked items get, from one bar under the list (principle 11), never a button on every row. */}
        <PickedBar picked={pickedLines.map(now)} onClear={() => setPicked(new Set())} refining={refining} />
      </OpenPanel>
    </>
  );
}

/**
 * The Rules section: the Ticket rules card (#657), one line a standard, each a button to the Ready check filtered to
 * the items that miss it, and "Find items to refine" to check the open items not checked yet. Where the Toil project names no rules,
 * the way to choose some.
 */
function RulesSection({ open, settings, reading }: { open: WorkItem[]; settings: ReadinessSettings; reading: RulesReading | null }) {
  const { toilProject, rules } = useData();
  const { query } = useAddress();
  const ruleRef = query.get('rule');
  const showRules = settings.standards.length > 0 || (reading?.standards.length ?? 0) > 0;
  const linesOfRules = reading ? ruleLines(reading, open) : [];
  const missed = linesOfRules.filter((r) => r.miss > 0 || r.unsure > 0 || r.unjudged > 0);
  const met = linesOfRules.filter((r) => r.miss === 0 && r.unsure === 0 && r.unjudged === 0).reduce((n, r) => n + r.rules.length, 0);
  // A line opens the Ready check filtered to the items behind its figure, so the figure and the items are one press apart.
  const withRule = (ref: string) => `${backlogHref(toilProject.name)}?rule=${encodeURIComponent(ref)}`;
  const find = useFindToRefine(open.map((i) => i.id));
  if (!showRules && rules?.reading.state !== 'failed') {
    return <RecommendRules />;
  }
  const misses = reading ? open.filter((i) => (reading.byItem.get(i.id) ?? []).some((v) => v.verdict === 'missed')).length : null;
  const unjudgedItems = reading ? open.filter((i) => unjudged(reading, i.id) > 0).length : 0;
  const line =
    rules?.reading.state === 'failed'
      ? "The ticket rules couldn't be read."
      : misses === null
        ? 'The ticket rules are not read yet.'
        : linesOfRules.length === 0
          ? 'This Toil project names no ticket rules.'
          : misses > 0
            ? `${misses} of ${count(open.length, 'open item')} ${misses === 1 ? 'misses' : 'miss'} a ticket rule.`
            : unjudgedItems === open.length && open.length > 0
              ? 'No item is checked against your ticket rules yet.'
              : unjudgedItems > 0
                ? 'No checked item misses a ticket rule.'
                : 'No open item misses a ticket rule.';
  return (
    <section className="readiness-rules" aria-labelledby="ticket-rules" data-ticket-rules="">
      <h2 id="ticket-rules" className="sr-only">
        Ticket rules
      </h2>
      <BacklogLead
        label="Where the ticket rules stand"
        picture={misses === 0 && unjudgedItems === 0 && open.length > 0 && linesOfRules.length > 0 ? 'clear' : 'rules'}
        line={line}
        help={<Help topic="ticket-rules" note="Each item's page says which AI agent judged it, and when." />}
        note={
          <>
            <span className="rule-badge readiness-rules__by" data-rules-by="">
              AI agent's reading
            </span>
            {unjudgedItems > 0 && unjudgedItems < open.length && ` ${unjudgedItems} not checked yet.`}
          </>
        }
        action={
          <>
            {find && find.waiting.length > 0 && <FindButton find={find} accent />}
            <NavButton href={`#/settings/rules/${encodeURIComponent(toilProject.name)}`} data-change-rules="">
              Change the rules
            </NavButton>
          </>
        }
      >
        {find && find.status && (
          <p className="find-refine" data-find-refine="">
            <FindStatus find={find} />
          </p>
        )}
      </BacklogLead>
      {/* What toil skipped or ignored reading the rules is said in its own words and always shown (principle 4). */}
      {(rules?.reading.warnings.length ?? 0) > 0 && (
        <ul className="plain readiness-rules__warnings" data-rules-warnings="">
          {rules!.reading.warnings.map((w) => (
            <li key={w} role="note" className="warning-line">
              {w}
            </li>
          ))}
        </ul>
      )}
      {rules?.reading.state === 'failed' ? (
        <p role="alert" className="failure">
          Couldn't read the ticket rules: {rules.reading.message}
        </p>
      ) : !reading ? (
        <p>
          <Unread /> <span aria-hidden="true">not read yet</span>
        </p>
      ) : linesOfRules.length === 0 ? (
        <p>This Toil project names no ticket rules.</p>
      ) : (
        <>
          {missed.length > 0 && (
            <RuleBarKey lines={missed} />
          )}
          {missed.length > 0 && (
            <ul className="plain readiness-rules__lines">
              {missed.map((r) => (
                <li key={r.ref}>
                  {r.miss > 0 ? (
                    <NavButton href={withRule(r.ref)} kind="quiet" row aria-current={ruleRef === r.ref ? 'true' : undefined} data-rule-line={r.ref}>
                      <span className="rule-line__name">{lineWhat(r)}</span> <span className="sr-only">{ruleBarWords(r)}</span>
                      <RuleBar line={r} />
                    </NavButton>
                  ) : (
                    <p className="readiness-rules__quiet" data-rule-line={r.ref}>
                      <span className="rule-line__name">{lineWhat(r)}</span> <span className="sr-only">{ruleBarWords(r)}</span>
                      <RuleBar line={r} />
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          {met > 0 && <p className="note">{missed.length === 0 ? `Your AI agent judged every open item to meet all ${count(met, 'rule')}, or that they don't apply.` : `Every open item meets the other ${count(met, 'rule')}, or they don't apply.`}</p>}
        </>
      )}
    </section>
  );
}

/**
 * The Hidden blockers section (#666): "Find hidden blockers" and what it suggested, each to link on the tracker or
 * dismiss. The timeline that previews the suggestions as dotted arrows stays on What blocks what, one press away.
 */
function HiddenBlockersSection() {
  const { toilProject } = useData();
  const pending = usePendingBlockers();
  return (
    <HiddenBlockersPanel
      also={
        <NavButton href={dependenciesHref(toilProject.name)} data-open-dependencies="">
          {pending ? 'See them on the blocker timeline' : 'Open the blocker timeline'}
        </NavButton>
      }
      fallback={<Empty message="This view can't run an AI agent, so it can't look for hidden blockers." action={<EmptyLink href={dependenciesHref(toilProject.name)}>See what blocks what</EmptyLink>} help="hidden-blockers" />}
    />
  );
}
