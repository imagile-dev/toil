/**
 * Where Toil UI opens (#342): every toil project toil can see (`toil projects
 * list`), one picture card each (#697): the theme's truck, as full as the
 * sprint's points are done, the name, the Summary's own word on how it is going
 * (src/model/home-answer.ts), and only the counts that need a person. The whole
 * card opens the toil project. The rest (its description, every count, the
 * burn-up, the past week's trends, the people, the sources and what changed
 * since this browser last looked) is one press in, under the card's chevron, and
 * never dropped (principle 11). A read that failed stays on the card (principle
 * 4). Each card reads the same data its dashboard does (src/load.ts), which the
 * local app answers from the cache, so opening the page asks no tracker
 * anything, and a dashboard opened from here is already loaded.
 * The toil project opened most recently, or else the one with the most in motion,
 * comes first. Name and description are edited in place, through `toil projects
 * describe`. A toil project is one body of work, so this is the list of things
 * someone might be asked about in a meeting, which is a shorter list than the
 * org chart, and has better trucks.
 */

import { useId, useState, type ReactNode } from 'react';
import { EditDetails, MiniBurnup, Trend, type Described } from '../components/toil-project-head.tsx';
import { ArchiveNoticeLine, ArchivedDisclosure, type ArchiveNotice } from '../components/archive.tsx';
import { CardMenu, type CardMenuItem } from '../components/card-menu.tsx';
import { CrewGreeter } from '../components/crew.tsx';
import { useTheme } from '../theme-context.ts';
import { DockPicture } from '../components/dock.tsx';
import { RideDialog, ridesIn } from '../components/ride-picker.tsx';
import { ChevronDownIcon } from '../components/icons.tsx';
import { Shape } from '../components/summary.tsx';
import { Figure } from '../components/unread.tsx';
import { applyOrder, moveBy, readOrder, writeOrder } from '../project-order.ts';
import { Sources } from '../components/panel.tsx';
import { Help } from '../components/help.tsx';
import { FirstRun, firstRunShows } from '../components/first-run.tsx';
import type { ConfigApi } from '../config.ts';
import { dateTime, relativeTime, sourceLabel, toilProjectEditHref, toilProjectHref } from '../format.ts';
import type { ArchivedToilProject, ToilProjectData, ToilProjectSummary } from '../load.ts';
import { lastOpened, lookedSince } from '../looked.ts';
import { drillClick } from '../motion.ts';
import { homeAnswerOf, type HomeAnswer } from '../model/home-answer.ts';
import { previewOf, type ToilProjectPreview } from '../model/preview.ts';
import { useSkins, useWords } from '../skins.tsx';
import type { Call } from '../toil.ts';
import './toil-projects.css';

/** A toil project's last sync, as the sync panel has it. */
export interface SyncedAt {
  at: string;
  status: 'ok' | 'partial' | 'failed';
  /** The last sync that saved data, which is what the views show; null when every sync failed and nothing was read. */
  savedAt?: string | null;
}

type Loaded = { ok: true; value: ToilProjectData } | { ok: false; message: string };

export interface ToilProjectsProps {
  toilProjects: ToilProjectSummary[];
  calls: Call[];
  /** Each toil project's data as its dashboard loads it, filled in as each one arrives. */
  loaded: Record<string, Loaded | undefined>;
  now: string;
  /** Each toil project's last sync, from the sync panel; null where there is no sync (the preview). */
  synced: Record<string, SyncedAt> | null;
  config: ConfigApi | null;
  onDescribed: (d: Described) => void;
  /** Starts a sync, where Toil UI keeps a cache (#416): the first-run checklist's last step. */
  onSync?: (() => void) | undefined;
  /** The archived Toil projects (#561); null when they could not be read, which draws nothing. */
  archived?: ArchivedToilProject[] | null;
  /** Archives or unarchives one, where the page may change things; absent in the preview. */
  onArchive?: ((name: string, archive: boolean) => void) | undefined;
  /** What the last archive did, with the undo beside it. */
  notice?: ArchiveNotice | null;
  onDismissNotice?: (() => void) | undefined;
}

/** The card that leads: the only one, else the toil project opened most recently here, else the one with the most in motion. */
export function leadOf(names: string[], previews: Map<string, ToilProjectPreview>, settled: boolean): string | null {
  if (names.length === 1) return names[0]!;
  const opened = lastOpened(names);
  if (opened) return opened;
  // Chosen once every card has its figures, so the lead doesn't change places as they arrive.
  if (!settled) return null;
  const ranked = names.filter((n) => previews.has(n)).sort((a, b) => previews.get(b)!.motion - previews.get(a)!.motion);
  return ranked[0] && previews.get(ranked[0])!.motion > 0 ? ranked[0] : null;
}

export function ToilProjects({ toilProjects, calls, loaded, now, synced, config, onDescribed, onSync, archived = null, onArchive, notice = null, onDismissNotice }: ToilProjectsProps) {
  const words = useWords();
  const previews = new Map<string, ToilProjectPreview>();
  for (const d of toilProjects) {
    const l = loaded[d.name];
    if (l?.ok) previews.set(d.name, previewOf(l.value, now, lookedSince(d.name)));
  }
  // The person's own order wins once they have moved a card; until then the one opened last, or with the most in motion, leads.
  const [saved, setSaved] = useState(readOrder);
  const lead = saved.length === 0 ? leadOf(toilProjects.map((d) => d.name), previews, toilProjects.every((d) => loaded[d.name] !== undefined)) : null;
  const byLead = lead ? [...toilProjects.filter((d) => d.name === lead), ...toilProjects.filter((d) => d.name !== lead)] : toilProjects;
  const names = applyOrder(byLead.map((d) => d.name), saved);
  const ordered = names.map((n) => toilProjects.find((d) => d.name === n)!);
  const move = (name: string, by: number) => {
    const next = moveBy(names, name, by);
    setSaved(next);
    writeOrder(next);
  };
  return (
    <>
      <div className="view-head">
        <div className="view-head__row">
          <div className="crew-line" data-crew-host="">
            <CrewGreeter />
            <h1 tabIndex={-1}>Toil projects</h1>
          </div>
          {/* Into the short wizard that creates a Toil project (#561). */}
          <a className="btn btn--accent" href="#/new-project" data-new-toil-project="">
            New Toil project
          </a>
        </div>
        <p className="lede">
          {words('toilProjects.lede')} <Help topic="toilProjects" />
        </p>
      </div>
      {/* The first run (#416), in place of the empty state, whose one line it keeps above the steps that fill the page. */}
      {firstRunShows(toilProjects.length, synced, Boolean(onSync)) && <FirstRun toilProjects={toilProjects.length} synced={synced} config={config} onSync={onSync} {...(toilProjects.length === 0 ? { lede: words('empty.toilProjects') } : {})} />}
      {notice && onArchive && <ArchiveNoticeLine notice={notice} onUndo={onArchive} onDismiss={() => onDismissNotice?.()} />}
      {toilProjects.length === 0 ? null : (
        <div className="project-cards" data-size={ordered.length === 1 ? 'one' : ordered.length > MANY ? 'many' : 'few'}>
          <ul className="project-cards__list" data-count={ordered.length}>
            {ordered.map((d, i) => (
              <li key={d.name}>
                <ToilProjectCard summary={d} loaded={loaded[d.name]} preview={previews.get(d.name) ?? null} synced={synced ? (synced[d.name] ?? null) : undefined} now={now} lead={d.name === lead} config={config} onDescribed={onDescribed} place={{ index: i, count: ordered.length, move: (by) => move(d.name, by) }} {...(onArchive ? { onArchive: (name: string) => onArchive(name, true) } : {})} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <ArchivedDisclosure archived={archived} onUnarchive={onArchive ? (name) => onArchive(name, false) : null} />
      <Sources calls={calls} />
    </>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** The most avatars a card's details show before they count the rest. */
export const MAX_AVATARS = 6;
/** More Toil projects than this get smaller cards, so the page can still be taken in at a glance. */
export const MANY = 8;

/** The work's three counts, each null where nobody has read it (principle 12). */
interface Counts {
  inProgress: number | null;
  blocked: number | null;
  reviews: number | null;
}

/** A count of none is a zero only when everything it counts was read; otherwise it is unknown. */
const countsOf = (p: ToilProjectPreview, partial: HomeAnswer['partial']): Counts => ({
  inProgress: p.inProgress || (partial.work ? null : 0),
  blocked: p.blocked || (partial.work ? null : 0),
  reviews: p.awaitingReview || (partial.reviews ? null : 0),
});

const reviewsWord = (n: number | null) => (n === 1 ? 'code review waiting' : 'code reviews waiting');

function ToilProjectCard({
  summary: d,
  loaded,
  preview,
  synced,
  now,
  lead,
  config,
  onDescribed,
  onArchive,
  place,
}: {
  place: { index: number; count: number; move: (by: number) => void };
  summary: ToilProjectSummary;
  loaded: Loaded | undefined;
  preview: ToilProjectPreview | null;
  /** undefined: nothing syncs here; null: never synced. */
  synced: SyncedAt | null | undefined;
  now: string;
  lead: boolean;
  config: ConfigApi | null;
  onDescribed: (d: Described) => void;
  onArchive?: ((name: string) => void) | undefined;
}) {
  const words = useWords();
  const ids = useId();
  const heading = `toil-project-${d.name}`;
  const detailsId = `${ids}-details`;
  // Has anything been read for this Toil project? Never synced, or never with anything saved, means its figures are unknown, not zero. Sample data (undefined) counts as read.
  const read = synced === undefined || (synced !== null && synced.savedAt !== null);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const hasRides = ridesIn(useTheme()).length > 1;
  const mayEdit = Boolean(config && !config.disabled);
  const items: CardMenuItem[] = [
    ...(mayEdit
      ? [
          { id: 'edit', label: 'Edit' },
          { id: 'edit-sources', label: 'Edit sources', href: toilProjectEditHref(d.name, 'sources') },
        ]
      : []),
    ...(hasRides ? [{ id: 'picture', label: 'Change picture' }] : []),
    ...(place.count > 1 ? [{ id: 'earlier', label: 'Move earlier', disabled: place.index === 0, separated: mayEdit || hasRides }, { id: 'later', label: 'Move later', disabled: place.index === place.count - 1 }] : []),
    ...(onArchive ? [{ id: 'archive', label: 'Archive', separated: true }] : []),
  ];
  const act = (id: string) => {
    if (id === 'edit') setEditing(true);
    else if (id === 'picture') setPicking(true);
    else if (id === 'earlier') place.move(-1);
    else if (id === 'later') place.move(1);
    else if (id === 'archive') onArchive?.(d.name);
  };
  const answer = read && loaded?.ok ? homeAnswerOf(loaded.value, now) : null;
  const counts = answer && preview ? countsOf(preview, answer.partial) : null;
  let line: ReactNode;
  if (!loaded) {
    line = (
      <span className="note" role="status" data-row-loading="">
        {words('loading.card')}
      </span>
    );
  } else if (!loaded.ok) line = <span className="failure">Its work couldn't be read: {loaded.message}</span>;
  else if (!answer) {
    line = (
      <span className="note" data-not-read="">
        <span aria-hidden="true">–</span> Not read yet
      </span>
    );
  } else {
    line = (
      <>
        {answer.word && (
          <strong className="project-card__word">
            <Shape tone={answer.status} />
            {answer.word}:
          </strong>
        )}{' '}
        {answer.line}
        {answer.time && (
          <>
            , <span className="project-card__time">{answer.time}</span>
          </>
        )}
      </>
    );
  }
  return (
    <article className="project-card" aria-labelledby={heading} data-card="" data-crew-host="" data-status={answer?.status} data-lead={lead || undefined} data-toil-project-row={d.name} data-open={open || undefined}>
      {/* Its room is kept while the work is read, so nothing on the page moves when the truck pulls in. With nothing read there is no truck, only someone waiting to load one. */}
      <div className="project-card__art">{loaded && <DockPicture of={d.name} status={answer?.status ?? 'none'} points={answer?.points ?? null} />}</div>
      <div className="project-card__foot">
        {editing ? (
          <>
            <h2 id={heading} className="sr-only">
              {d.name}
            </h2>
            <EditDetails toilProject={d.name} name={d.name} description={d.description} config={config} onSaved={onDescribed} onClose={() => setEditing(false)} />
          </>
        ) : (
          // The link holds the name alone, so its name is the text it shows; it still covers the card (its ::after).
          <a className="project-card__open" href={toilProjectHref(d.name)} onClick={drillClick}>
            <h2 id={heading} className="project-card__name">
              {d.name}
            </h2>
          </a>
        )}
        <div className="project-card__menu">
          <CardMenu name={d.name} items={items} onAction={act} />
        </div>
        <p className="project-card__line">{line}</p>
        {counts && (counts.blocked !== 0 || counts.reviews !== 0) && (
          <ul className="project-card__needs" aria-label="Needs someone">
            {counts.blocked !== 0 && (
              <li className="chip project-card__chip--blocked">
                <Figure value={counts.blocked} /> blocked
              </li>
            )}
            {counts.reviews !== 0 && (
              <li className="chip chip--todo">
                <Figure value={counts.reviews} /> {reviewsWord(counts.reviews)}
              </li>
            )}
          </ul>
        )}
        <div className="project-card__end">
          <ReadWhen synced={synced} now={now} failed={answer?.failed ?? []} />
          <button type="button" className="project-card__toggle" aria-expanded={open} aria-controls={detailsId} aria-label={`Details for ${d.name}`} onClick={() => setOpen(!open)} data-row-details-toggle="">
            <ChevronDownIcon size={18} />
          </button>
        </div>
      </div>
      <div id={detailsId} className="project-card__details" hidden={!open}>
        {open && <CardDetails summary={d} preview={read ? preview : null} counts={counts} />}
      </div>
      {picking && <RideDialog project={d.name} onClose={() => setPicking(false)} />}
    </article>
  );
}

/** When the card's data was read, the exact time on hover, and what went wrong reading it, which never leaves the card (principle 4). */
function ReadWhen({ synced, now, failed }: { synced: SyncedAt | null | undefined; now: string; failed: string[] }) {
  // The views show the last sync that saved data; a later one that failed is said beside it. Sample data has no sync: it was read at the app's own clock.
  const at = synced === undefined ? now : synced === null ? null : synced.savedAt === undefined ? synced.at : synced.savedAt;
  const wrong = synced?.status === 'failed' ? 'the last update failed' : failed.length ? `${failed.join(' and ')} not read` : synced?.status === 'partial' ? 'some sources failed' : null;
  // Never read is what the card's own line says; only a failure adds to it.
  const when = at === null ? null : synced === undefined ? 'Sample data' : `Read ${relativeTime(at, now)}`;
  return (
    <p className="project-card__read" {...(at === null ? {} : { title: `Read ${dateTime(at)}` })}>
      {when}
      {wrong && <span className={synced?.status === 'failed' ? 'project-card__wrong--danger' : 'project-card__wrong'}>{when ? `, ${wrong}` : wrong.charAt(0).toUpperCase() + wrong.slice(1)}</span>}
    </p>
  );
}

/** One press in: what it is, every count, the burn-up, the past week, the people, the sources and what changed since this browser last looked. */
function CardDetails({ summary: d, preview, counts }: { summary: ToilProjectSummary; /** null where nothing was read. */ preview: ToilProjectPreview | null; counts: Counts | null }) {
  const { Avatar } = useSkins();
  const shown = preview?.people.slice(0, MAX_AVATARS) ?? [];
  const more = (preview?.people.length ?? 0) - shown.length;
  const sprint = preview?.sprint ?? null;
  return (
    <div className="project-card__more">
      {d.description && <p className="project-card__desc">{d.description}</p>}
      <ul className="project-card__counts" aria-label="Counts">
        <li>
          <Figure value={counts?.inProgress ?? null} /> in progress
        </li>
        <li>
          <Figure value={counts?.blocked ?? null} /> blocked
        </li>
        <li>
          <Figure value={counts?.reviews ?? null} /> {reviewsWord(counts?.reviews ?? null)}
        </li>
      </ul>
      {sprint && (
        <section className="project-card__part" aria-label="Sprint">
          <p className="project-card__part-text">
            {sprint.name}: {plural(sprint.daysLeft, 'working day')} left of {sprint.daysTotal}, {sprint.scope === null ? 'no points read' : `${sprint.done} of ${plural(sprint.scope, 'point')} done`}
          </p>
          <MiniBurnup sprint={sprint} />
        </section>
      )}
      {preview && (
        <ul className="trends project-card__part" aria-label="The past 7 days">
          <Trend label="Items done, past 7 days" days={preview.trend.closed} undated={preview.trend.undated.closed} noun="done items" />
          <Trend label="Code reviews merged, past 7 days" days={preview.trend.merged} undated={preview.trend.undated.merged} noun="merged code reviews" />
        </ul>
      )}
      <div className="project-card__part project-card__facts">
        {shown.length > 0 && (
          <ul className="avatars" aria-label={`People: ${preview!.people.map((p) => p.name).join(', ')}`}>
            {shown.map((p) => (
              <li key={p.key}>
                <Avatar person={{ id: p.key, name: p.name, email: null }} labelled />
              </li>
            ))}
            {more > 0 && (
              <li className="avatars__more" aria-hidden="true">
                +{more}
              </li>
            )}
          </ul>
        )}
        {d.sources.length ? (
          // Plain grey words, not tags: a source is an attribute, and chips are kept for status (ui/DESIGN.md).
          <ul className="project-card__sources" aria-label="Sources">
            {d.sources.map((src) => (
              <li key={src.area} title={src.connection ? `${sourceLabel(src.area)}, through your connection ${src.connection}` : `${sourceLabel(src.area)}, your default connection`}>
                {sourceLabel(src.area)}
                {src.connection && <span className="sr-only">, through {src.connection}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <span className="note">No sources linked yet.</span>
        )}
        {preview && preview.changedSince !== null && <span className="note">{preview.changedSince ? `${plural(preview.changedSince, 'change')} since you last looked.` : 'Nothing changed since you last looked.'}</span>}
      </div>
    </div>
  );
}
