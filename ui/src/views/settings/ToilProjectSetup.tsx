/**
 * Toil projects (#253, item 4): what `toil projects` builds, from the browser.
 * The list and each toil project's areas come from `projects list` and `toil projects
 * show`; `projects check` checks one without contacting any service. The
 * forms create a toil project and add to one: a repository, an area's connection
 * and keys, a field alias, a person with the identity each system knows them
 * by, and the work-in-progress limit (#292). A toil project holds no secret and can't turn writes
 * on. A link that points a toil project at a connection with writes on is a person's to make, and
 * the person at this page is one: the server passes them to toil as the call's `person` (#697).
 * toil still refuses that link over MCP, and through its API when nobody answers for the call.
 * One Toil project's own page is a tile for each setting with what it is set to now, and a press opens that one alone at
 * its own address (#697). The seven headings it replaced had formed a queue, and nobody had been told what it was for.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { HelpTopicId } from '../../help.ts';
import { Button } from 'react-aria-components';
import { pairs, type AreaInfo, type ConfigApi, type ConnectionsData } from '../../config.ts';
import type { Envelope } from '../../toil.ts';
import { Card, CardGrid, Cluster, DataTable, Stack, Url } from '../../components/layout.tsx';
import { RepoSetup } from './RepoSetup.tsx';
import { AgentTaskSettings } from './AgentTask.tsx';
import type { AssignmentsApi } from '../../assign/model.ts';
import { FindFields } from './FindFields.tsx';
import { ClassificationEditor } from './ClassificationEditor.tsx';
import type { ClassifyApi } from '../../classify-api.ts';
import type { WorkItem } from '../../toil.ts';
import { toilProjectEditHref } from '../../format.ts';
import { areaLabel, toolName } from '../../setup.ts';
import { CardMenu } from '../../components/card-menu.tsx';
import { usePlain } from '../../plain-words.ts';
import { ArchiveNoticeLine, ArchivedDisclosure, type ArchiveNotice } from '../../components/archive.tsx';
import { Help, useLandOn } from '../../components/help.tsx';
import { AreaField, ChangeForm, CheckField, Info, OutcomeLine, ProjectMark, SelectField, TextField, failedOutcome, outcomeOf, type Outcome } from './parts.tsx';
import { Loader } from '../../moments/Moments.tsx';
import { isLensId, lensDef, LENSES, type LensId } from '../../../../src/core/brief/brief.ts';
import { analyzePrompt, AUDIENCES, type Audience, type ToilProjectAnalyze, type FocusSource } from '../../../../src/core/brief/prompt.ts';
import { analyzeSettings } from '../../../../src/core/brief/settings.ts';
import { ArrowLeftIcon, ChevronDownIcon } from '../../components/icons.tsx';
import { PlainAvatar } from '../../components/avatar.tsx';
import { PictureChoice, ThemeArt } from '../../components/picture-choice.tsx';
import { Unread } from '../../components/unread.tsx';
import { RidePicker } from '../../components/ride-picker.tsx';
import { rideName, useLook } from '../../rides.ts';
import { useTheme } from '../../theme-context.ts';
import { LiveIcon } from '../../live-icons/LiveIcon.tsx';
import { drillClick } from '../../motion.ts';
import { defaultScheme } from '../../../../src/core/classify/builtin.ts';
import { SummaryChevron } from '../../components/disclosure.tsx';
import { Empty, Failed } from '../../components/empty.tsx';
import { NavButton } from '../../components/nav-button.tsx';

interface ListedToilProject {
  name: string;
  description: string | null;
  source: string;
  file: string;
  shadowedBy: string | null;
  problems: number;
}

interface Shown {
  name: string;
  file: string;
  areas: Record<string, { connection: { value: string; source: string } | null; writes: boolean | null; env: string | null; inputs: Record<string, string>; error?: { message: string } }>;
  toilProject: { analyze?: ToilProjectAnalyze; classify?: { scheme?: string }; environments?: Record<string, Record<string, unknown>>; repos?: Array<{ name: string; path?: string; remotes: string[] }>; people?: Array<{ name: string; kind?: string; email?: string; ids?: Record<string, string> }>; wipLimit?: number } & Record<string, unknown>;
}

type Loaded<T> = { ok: true; value: T } | { ok: false; message: string };
const fromEnvelope = <T,>(e: Envelope): Loaded<T> => (e.ok ? { ok: true, value: e.data as T } : { ok: false, message: `${e.error.message}${e.error.fix ? ` ${e.error.fix}` : ''}` });

/** An edit link's target (#346): one toil project, and the form for one of its sections. */
export type ToilProjectTarget = { toilProject: string; section: string | null };

/** The address of a Toil project's settings, all of them as tiles; `…/<section>` opens one. */
const settingsHref = (toilProject: string, section?: string) => `#/settings/projects/${encodeURIComponent(toilProject)}${section ? `/${section}` : ''}`;

/** The two edit links that land on a form further down their section; every other one lands on the section's own heading. */
const SECTION_FORM: Record<string, string> = { repos: 'toil-project-form-repos', 'find-fields': 'toil-project-form-find-fields' };

/** One Toil project as `projects show` prints it: null while it is being read, and read again when `version` moves. */
function useShown(config: ConfigApi, name: string, version = 0): Loaded<Shown> | null {
  const [shown, setShown] = useState<Loaded<Shown> | null>(null);
  useEffect(() => {
    let live = true;
    config.run('projects show', { toilProject: name }).then(
      (e) => live && setShown(fromEnvelope<Shown>(e)),
      (e: unknown) => live && setShown({ ok: false, message: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, [config, name, version]);
  return shown;
}

/** "4 tools", "1 tool", "No tools yet": a count somebody read. One nobody has is `<Unread />`, never this (principle 12). */
const count = (n: number, one: string, many = `${one}s`) => (n === 0 ? `No ${many} yet` : `${n} ${n === 1 ? one : many}`);
const toolsOf = (s: Shown) => Object.keys(s.areas);
const peopleOf = (s: Shown) => s.toilProject.people ?? [];

/** `at`: a toil project's section to land on (#346); `toForm`: Create a toil project, which the first-run checklist opens (#416). */
export function ToilProjectSetup({ config, at, toForm = false, classify, loadItems, assignments = null }: { config: ConfigApi; at?: ToilProjectTarget; toForm?: boolean; classify?: ClassifyApi | undefined; loadItems?: ((toilProject: string) => Promise<WorkItem[]>) | undefined; /** Where a toil project's agent settings are read and saved (#697). */ assignments?: AssignmentsApi | null }) {
  const [list, setList] = useState<Loaded<{ toilProjects: ListedToilProject[]; places: { user: string } }> | null>(null);
  // The archived ones (#561): null when they could not be read, which is not none and draws nothing.
  const [archived, setArchived] = useState<Array<{ name: string; description: string | null }> | null>(null);
  const [notice, setNotice] = useState<ArchiveNotice | null>(null);
  const [areas, setAreas] = useState<AreaInfo[]>([]);
  const [connections, setConnections] = useState<ConnectionsData['connections']>([]);
  const reload = useCallback(async () => {
    try {
      setList(fromEnvelope(await config.run('projects list', {})));
    } catch (e) {
      setList({ ok: false, message: e instanceof Error ? e.message : String(e) });
    }
    try {
      const gone = await config.run('projects list', { archived: true });
      setArchived(gone.ok ? (gone.data as { toilProjects: Array<{ name: string; description: string | null }> }).toilProjects.map((d) => ({ name: d.name, description: d.description ?? null })) : null);
    } catch {
      setArchived(null);
    }
  }, [config]);
  /** Archives or unarchives through toil's own command, then reads both lists again. */
  const archive = async (name: string, putAway: boolean) => {
    try {
      const env = await config.run(putAway ? 'projects archive' : 'projects unarchive', { toilProject: name });
      setNotice(env.ok ? { kind: putAway ? 'archived' : 'unarchived', name } : { kind: 'failed', name, message: `${env.error.message}${env.error.fix ? ` ${env.error.fix}` : ''}` });
      if (env.ok) await reload();
    } catch (e) {
      setNotice({ kind: 'failed', name, message: e instanceof Error ? e.message : String(e) });
    }
  };
  useEffect(() => {
    void reload();
    config.areas().then(setAreas, () => setAreas([]));
    config.run('connections list', {}).then(
      (e) => e.ok && setConnections((e.data as ConnectionsData).connections),
      () => {},
    );
  }, [config, reload]);

  // The form takes focus once the list has loaded and the toil project is chosen; with no section, the toil project picker does.
  const found = Boolean(at && list?.ok && list.value.toilProjects.some((d) => d.name === at.toilProject));
  useLandOn(toForm ? 'toil-project-change' : at ? (found ? (SECTION_FORM[at.section ?? ''] ?? 'toil-project-change') : 'toil-project-change') : null, Boolean(list));
  if (!list) return <Loader size="panel" message="Reading your Toil projects…" />;
  if (!list.ok) {
    return (
      <Failed message={<>Your Toil projects didn't load: {list.message}</>} retry={() => (setList(null), void reload())} />
    );
  }
  const toilProjects = list.value.toilProjects;

  // One Toil project's own page: its sources and everything else you can change about it (#561).
  if (at) {
    return <EditToilProject config={config} name={at.toilProject} section={at.section} toilProjects={toilProjects} found={found} areas={areas} connections={connections} classify={classify} loadItems={loadItems} assignments={assignments} />;
  }

  return (
    <>
      <Card as="section" className="panel" aria-labelledby="toil-project-list">
        <div className="view-head__row">
          <h2 id="toil-project-list">
            Your Toil projects <Help topic="toil-project-list" />
          </h2>
          {toilProjects.length > 0 && (
            <a className="btn" href="#/new-project" data-new-toil-project="">
              New Toil project
            </a>
          )}
        </div>
        {notice && <ArchiveNoticeLine notice={notice} onUndo={(name, putAway) => void archive(name, putAway)} onDismiss={() => setNotice(null)} />}
        {toilProjects.length === 0 ? (
          <Empty
            message="No Toil projects yet. One gathers a team's repositories, tools and people."
            action={
              <a className="btn btn--accent" href="#/new-project" data-new-toil-project="">
                New Toil project
              </a>
            }
          />
        ) : (
          <CardGrid min="lg" className="conn-cards">
            {toilProjects.map((d) => (
              <li key={d.file}>
                <ToilProjectCard toilProject={d} config={config} {...(!config.disabled && d.source === 'user' ? { onArchive: (name: string) => void archive(name, true) } : {})} />
              </li>
            ))}
          </CardGrid>
        )}
        <ArchivedDisclosure archived={archived} onUnarchive={config.disabled ? null : (name) => void archive(name, false)} />
      </Card>
      <RepoSetup config={config} areas={areas} onChanged={reload} />
    </>
  );
}

interface Group {
  id: string;
  label: string;
  sections: string[];
  /** The (i) beside its heading, for a section that has no form of its own to explain it. */
  help?: HelpTopicId;
  /** What the tile shows: one of the theme's 3D icons, or a piece of its own art. */
  picture: ReactNode | ((toilProject: string) => ReactNode);
}

const TILE = 76;
const GROUPS: Group[] = [
  // This browser's own choice (rides.ts), so it works for every Toil project, one checked in or on sample data included.
  { id: 'picture', label: 'Picture', sections: ['picture'], picture: (name) => <ProjectMark name={name} /> },
  { id: 'sources', label: 'Sources', sections: ['sources', 'repos'], picture: <LiveIcon name="plug" size={TILE} /> },
  { id: 'people', label: 'People', sections: ['people'], picture: <LiveIcon name="team" size={TILE} /> },
  { id: 'wip', label: 'Work in progress limit', sections: ['wip'], picture: <ThemeArt art="floorQueue" /> },
  { id: 'classification', label: 'Classification', sections: ['classification'], picture: <LiveIcon name="backlog" size={TILE} /> },
  { id: 'analyze', label: 'How Analyze briefs', sections: ['analyze'], picture: <ThemeArt art="crewList" /> },
  // What Toil UI itself keeps for agents working this toil project (#697): where plans go, the sandbox, the project instructions.
  { id: 'agents', label: 'AI agents', help: 'agent-steps', sections: ['agents'], picture: <LiveIcon name="agent" size={TILE} /> },
  { id: 'fields', label: 'Field names', sections: ['fields', 'find-fields'], picture: <ThemeArt art="floorReading" /> },
];

const READER: Record<Audience, string> = { lead: 'For a team lead', engineer: 'For an engineer', stakeholder: 'For someone outside the team' };

/** How many fields the Toil project names, in its tools' sections and its environments' own. */
function fieldCount(s: Shown): number {
  const sections = [...toolsOf(s).map((a) => s.toilProject[a]), ...Object.values(s.toilProject.environments ?? {}).flatMap((e) => Object.values(e))];
  return sections.reduce<number>((n, x) => n + Object.keys((x as { fields?: Record<string, string> } | undefined)?.fields ?? {}).length, 0);
}

/** What each section is set to now, in one line; a section nobody has read, or that failed, is absent and drawn as a dash. */
function linesOf(s: Shown): Record<string, string> {
  const repos = s.toilProject.repos?.length ?? 0;
  return {
    sources: `${count(toolsOf(s).length, 'tool')}${repos ? `, ${count(repos, 'repository', 'repositories')}` : ''}`,
    people: count(peopleOf(s).length, 'person', 'people'),
    wip: s.toilProject.wipLimit === undefined ? 'No limit' : `${s.toilProject.wipLimit} per person`,
    analyze: READER[s.toilProject.analyze?.audience ?? 'lead'],
    fields: count(fieldCount(s), 'field'),
  };
}

/** What a tile says when its read failed, apart from one nobody has read yet; the page it opens says why. */
const UNREADABLE = "Couldn't be read";

/** The names of the categories the Toil project sorts by; null until they are read. */
function useCategories(config: ConfigApi, shown: Loaded<Shown> | null): string | null {
  const [names, setNames] = useState<string | null>(null);
  const named = shown?.ok ? (shown.value.toilProject.classify?.scheme ?? '') : null;
  useEffect(() => {
    if (named === null) return;
    const read = (categories: Array<{ name: string }>) => setNames(categories.map((c) => c.name).join(' / '));
    // One that names none is sorted by the built-in categories, whatever else is on this computer.
    if (!named) return read(defaultScheme().categories);
    let live = true;
    config.run('classify scheme list', {}).then(
      (e) => {
        if (!live) return;
        if (!e.ok) return setNames(UNREADABLE);
        const found = (e.data as { schemes: Array<{ name: string; categories: Array<{ name: string }> }> }).schemes.find((x) => x.name === named);
        // A file beside the Toil project is in no list: that it has its own is all this knows.
        if (found) read(found.categories);
        else setNames('Its own categories');
      },
      () => live && setNames(UNREADABLE),
    );
    return () => {
      live = false;
    };
  }, [config, named]);
  return names;
}

/** Whether agents may build here, from what Toil UI keeps for the Toil project; null until it is read. */
function useAgentLine(api: AssignmentsApi | null, name: string): string | null {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!api || api.disabled) return setLine('Off here');
    let live = true;
    api.list(name).then(
      ({ task }) => live && setLine(task ? (task.sandbox || task.bare ? 'May build and test' : 'Building is off') : null),
      () => live && setLine(UNREADABLE),
    );
    return () => {
      live = false;
    };
  }, [api, name]);
  return line;
}

const groupLabel = (g: Group, pw: (toil: string, plain: string) => string) => (g.id === 'analyze' ? pw(g.label, 'How briefings are made') : g.label);

/** Every setting of one Toil project, a picture each with what it is set to now; a press opens that one at its own address. */
function SettingTiles({ config, name, assignments }: { config: ConfigApi; name: string; assignments: AssignmentsApi | null }) {
  const { pw } = usePlain();
  const shown = useShown(config, name);
  const categories = useCategories(config, shown);
  const agents = useAgentLine(assignments, name);
  const picture = rideName(useLook(name).ride, useTheme().name);
  const lines: Record<string, string | null> = { ...(shown?.ok ? linesOf(shown.value) : {}), classification: categories, agents, picture };
  return (
    <>
      {shown && !shown.ok && (
        <p role="alert" className="failure">
          {name}'s settings couldn't be read: {shown.message}
        </p>
      )}
      <ul className="pic-cards setting-tiles" aria-label={`${name}'s settings`}>
        {GROUPS.map((g) => (
          <li key={g.id}>
            <a className="pic-card setting-tile" href={settingsHref(name, g.id)} onClick={drillClick} data-press="" data-edit-tile={g.id}>
              <span className="pic-card__art" aria-hidden="true">
                {typeof g.picture === 'function' ? g.picture(name) : g.picture}
              </span>
              <span className="pic-card__foot">
                <span className="pic-card__name">{groupLabel(g, pw)}</span>
                <span className="pic-card__line" data-edit-now={g.id}>
                  {lines[g.id] ?? <Unread />}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Who and what a section already holds, above the form that adds one more: tools and repositories by name, people by face. */
function AlreadyThere({ shown, of }: { shown: Loaded<Shown> | null; of: 'sources' | 'people' }) {
  if (!shown) return <p className="note">Reading what is there…</p>;
  if (!shown.ok) {
    return (
      <p role="alert" className="failure">
        Couldn't read what is there: {shown.message}
      </p>
    );
  }
  const repos = shown.value.toilProject.repos ?? [];
  const names = of === 'people' ? peopleOf(shown.value).map((p) => p.name) : toolsOf(shown.value).map(toolName);
  return (
    <div className="already">
      {names.length === 0 ? (
        <p className="note">{of === 'people' ? 'Nobody yet.' : 'No tools yet.'}</p>
      ) : (
        <ul className="already__list" aria-label={of === 'people' ? 'Who is here' : 'Tools linked'} data-already={of}>
          {names.map((n) => (
            <li key={n}>
              {of === 'people' && <PlainAvatar person={{ id: n, name: n, email: null }} />}
              {n}
            </li>
          ))}
        </ul>
      )}
      {of === 'sources' && repos.length > 0 && <p className="note any-break">Repositories: {repos.map((r) => r.name).join(', ')}</p>}
    </div>
  );
}

/** One section on its own, with the way back to the rest above it. */
function EditSection({ group: g, config, name, toilProjects, areas, connections, classify, loadItems, assignments }: { group: Group; config: ConfigApi; name: string; toilProjects: ListedToilProject[]; areas: AreaInfo[]; connections: ConnectionsData['connections']; classify: ClassifyApi | undefined; loadItems: ((toilProject: string) => Promise<WorkItem[]>) | undefined; assignments: AssignmentsApi | null }) {
  // A tool, a repository or a person just added is in the names above its form at once.
  const [version, setVersion] = useState(0);
  const added = () => setVersion((v) => v + 1);
  const shown = useShown(config, name, version);
  return (
    <div className="edit-section" data-edit-group={g.id}>
      {g.id === 'picture' && <RidePicker project={name} hideLabel />}
      {g.id === 'sources' && (
        <>
          <AlreadyThere shown={shown} of="sources" />
          <LinkForm config={config} toilProject={name} areas={areas} connections={connections} onAdded={added} />
          <AddRepoForm config={config} toilProject={name} onAdded={added} />
        </>
      )}
      {g.id === 'fields' && (
        <>
          <FieldForm config={config} toilProject={name} areas={areas} />
          <FindFields config={config} toilProjects={toilProjects.map((d) => d.name)} toilProject={name} connections={connections} titleId="toil-project-form-find-fields" />
        </>
      )}
      {g.id === 'people' && (
        <>
          <AlreadyThere shown={shown} of="people" />
          <PersonForm config={config} toilProject={name} areas={areas} onAdded={added} />
          <PeopleSaveForm config={config} toilProject={name} />
        </>
      )}
      {g.id === 'wip' && <WipLimitForm config={config} toilProject={name} />}
      {g.id === 'analyze' && <AnalyzeForm config={config} toilProject={name} />}
      {g.id === 'classification' && <ClassificationEditor config={config} classify={classify} toilProject={name} loadItems={loadItems} />}
      {g.id === 'agents' && <AgentTaskSettings key={name} assignments={assignments} toilProject={name} config={config} />}
    </div>
  );
}

/** The edit page for one Toil project: its settings as tiles, or the one its address names (principle 11). */
function EditToilProject({ name, section, found, toilProjects, ...rest }: { config: ConfigApi; name: string; section: string | null; toilProjects: ListedToilProject[]; found: boolean; areas: AreaInfo[]; connections: ConnectionsData['connections']; classify: ClassifyApi | undefined; loadItems: ((toilProject: string) => Promise<WorkItem[]>) | undefined; assignments: AssignmentsApi | null }) {
  const { pw } = usePlain();
  const open = found && section ? GROUPS.find((g) => g.sections.includes(section)) : undefined;
  const here = toilProjects.find((d) => d.name === name);
  return (
    <>
      <p className="note">
        <NavButton href={open ? settingsHref(name) : '#/settings/projects'} kind="quiet" size="sm" className="back-link" data-edit-back="">
          <ArrowLeftIcon size={14} className="icon--before" />
          {open ? `All ${name} settings` : 'All Toil projects'}
        </NavButton>
      </p>
      <Card as="section" className="panel" aria-labelledby="toil-project-change">
        <div className="edit-title-row">
          <h2 id="toil-project-change" className="edit-title" tabIndex={-1}>
            {open ? (
              <>
                {groupLabel(open, pw)}
                <span className="sr-only">, {name}</span>
              </>
            ) : (
              `Edit ${name}`
            )}
          </h2>
          {open?.help && <Help topic={open.help} />}
        </div>
        {!found ? (
          <p role="status" className="failure">
            There is no Toil project named {name}. It may have been removed or renamed.{' '}
            <NavButton href="#/new-project" size="sm">
              Create it again
            </NavButton>
          </p>
        ) : open ? (
          <EditSection key={`${name}/${open.id}`} group={open} name={name} toilProjects={toilProjects} {...rest} />
        ) : (
          <>
            {here?.description && <p className="lede">{here.description}</p>}
            <SettingTiles key={name} config={rest.config} name={name} assignments={rest.assignments} />
          </>
        )}
      </Card>
    </>
  );
}

/** Where a Toil project came from, when it isn't the person's own: theirs is the ordinary case and says nothing. */
const FROM: Record<string, string> = { repo: 'From a repository', listed: 'From a shared folder', file: 'From a file' };

function ToilProjectCard({ toilProject: d, config, onArchive }: { toilProject: ListedToilProject; config: ConfigApi; onArchive?: (name: string) => void }) {
  const shown = useShown(config, d.name);
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<Outcome | null>(null);
  const [problems, setProblems] = useState<Array<{ level: string; path: string; message: string }>>([]);
  const titleId = `toil-project-card-${d.name}`;
  const check = async () => {
    setChecked(null);
    try {
      const e = await config.run('projects check', { toilProject: d.name });
      const data = e.ok ? (e.data as { ok: boolean; problems: Array<{ level: string; path: string; message: string }> }) : null;
      setProblems(data?.problems ?? []);
      setChecked(data && !data.ok ? { ok: false, message: `${d.name} has problems toil would refuse it for.`, fix: null } : outcomeOf(e, data?.problems.length ? `${d.name} checks out, with ${data.problems.length} warning${data.problems.length === 1 ? '' : 's'}.` : `${d.name} checks out: no problems.`));
    } catch (e) {
      setChecked(failedOutcome(e));
    }
  };
  const from = d.source === 'user' ? null : (FROM[d.source] ?? d.source);
  return (
    <Card className="conn-card project-set" aria-labelledby={titleId}>
      <CardMenu name={d.name} items={[{ id: 'check', label: 'Check' }, ...(onArchive ? [{ id: 'archive', label: 'Archive', separated: true }] : [])]} onAction={(id) => (id === 'check' ? void check() : id === 'archive' && onArchive?.(d.name))} />
      <div className="project-set__top">
        <ProjectMark name={d.name} />
        <div className="project-set__words">
          <h3 id={titleId}>{d.name}</h3>
          {d.description && <p className="project-set__what">{d.description}</p>}
          <p className="note" data-project-counts="">
            {shown?.ok ? `${count(toolsOf(shown.value).length, 'tool')} · ${count(peopleOf(shown.value).length, 'person', 'people')}` : <Unread label="Tools and people: not read yet" />}
          </p>
        </div>
      </div>
      {(from || d.problems > 0) && (
        <ul className="conn-tags" aria-label="About this Toil project">
          {from && <li className="tag">{from}</li>}
          {d.problems > 0 && <li className="tag tag--warn">{d.problems} problem{d.problems === 1 ? '' : 's'}</li>}
        </ul>
      )}
      {d.shadowedBy && <p className="note">Another Toil project with the same name takes precedence.</p>}
      {shown && !shown.ok && (
        <p role="alert" className="failure">
          {d.name} couldn't be read: {shown.message}
        </p>
      )}
      <Cluster className="conn-actions">
        <a className="btn btn--accent" href={settingsHref(d.name)} data-edit-toil-project="">
          Edit
        </a>
        {shown?.ok && (
          <Button className="btn btn--quiet project-set__more" aria-expanded={open} aria-controls={`${titleId}-more`} onPress={() => setOpen(!open)} data-project-details="">
            Tools and people
            <ChevronDownIcon size={16} />
          </Button>
        )}
      </Cluster>
      <OutcomeLine outcome={checked} />
      {problems.length > 0 && (
        <ul className="plain">
          {problems.map((p, i) => (
            <li key={i} className={p.level === 'error' ? 'failure' : 'note'}>
              {p.level}: <code>{p.path}</code> {p.message}
            </li>
          ))}
        </ul>
      )}
      <div id={`${titleId}-more`} hidden={!open}>
        {open && shown?.ok && <ShownToilProject shown={shown.value} />}
      </div>
    </Card>
  );
}

function ShownToilProject({ shown }: { shown: Shown }) {
  const areas = Object.entries(shown.areas);
  const repos = shown.toilProject.repos ?? [];
  return (
    <Stack className="shown" gap="sm">
      <DataTable
        label={`What ${shown.name} gives each tool`}
        caption={`What ${shown.name} gives each tool`}
        rows={areas}
        rowKey={([area]) => area}
        columns={[
          { header: 'Tool', label: 'Tool', rowHeader: true, cell: ([area]) => toolName(area) },
          { header: 'Connection', label: 'Connection', cell: ([, a]) => (a.error ? <span className="failure">{a.error.message}</span> : a.connection ? `${a.connection.value} (${a.connection.source})` : 'Your default') },
          { header: 'Changes', label: 'Changes', cell: ([, a]) => (a.writes === null ? <Unread /> : a.writes ? 'Allowed' : 'Read only') },
          {
            header: 'Settings',
            label: 'Settings',
            cell: ([, a]) => (
              <>
                {Object.entries(a.inputs)
                  .map(([k, v]) => `${k}=${v}`)
                  .join(', ') || 'None'}
                {a.env && <span className="note"> (environment {a.env})</span>}
              </>
            ),
          },
        ]}
      />
      <h4 className="shown-repos">People</h4>
      {shown.toilProject.people?.length ? (
        <ul className="plain">
          {shown.toilProject.people.map((p) => (
            <li key={p.name} className="any-break">
              {p.name}
              {p.kind === 'agent' && ' (AI agent)'}
              <span className="note">
                {' '}
                {Object.entries(p.ids ?? {})
                  .map(([area, id]) => `${toolName(area)} ${id}`)
                  .join(', ') || 'no accounts yet'}
                {p.email && `; email ${p.email}`}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">None yet.</p>
      )}
      <p className="note">Work-in-progress limit: {shown.toilProject.wipLimit === undefined ? 'none set' : `${shown.toilProject.wipLimit} per person`}.</p>
      <h4 className="shown-repos">Repositories</h4>
      {repos.length ? (
        <ul className="plain">
          {repos.map((r) => (
            <li key={r.name}>
              {r.name}
              {r.remotes[0] && (
                <>
                  {' '}
                  <Url value={r.remotes[0]} what={`${r.name}'s remote URL`} />
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">None yet.</p>
      )}
    </Stack>
  );
}

/** The fields a form works without, one step in. */
function More({ children }: { children: ReactNode }) {
  return (
    <details className="more">
      <summary>
        <SummaryChevron />
        More options
      </summary>
      {children}
    </details>
  );
}

function AddRepoForm({ config, toilProject, onAdded }: { config: ConfigApi; toilProject: string; onAdded: () => void }) {
  const [location, setLocation] = useState('');
  const [name, setName] = useState('');
  const [replace, setReplace] = useState(false);
  return (
    <ChangeForm
      titleId="toil-project-form-repos"
      title={`Add a repository to ${toilProject}`}
      explain={
        <>
          By its web address, or a folder on this computer. <Info label="adding a repository" text="Any password in an address is left out. Toil then uses this Toil project when you work in that repository." />
        </>
      }
      submit="Add repository"
      disabled={config.disabled}
      onSubmit={async () => {
        const e = await config.run('projects add-repo', { toilProject, location, ...(name ? { name } : {}), ...(replace ? { replace } : {}) });
        if (e.ok) onAdded();
        return outcomeOf(e, `The repository was added to ${toilProject}.`);
      }}
    >
      <TextField label="Folder or remote URL" value={location} onChange={setLocation} required hint={<>e.g. <span className="any-break">https://git.imagile.dev/pay/payments-api.git</span></>} />
      <More>
        <TextField label="Name in the Toil project" value={name} onChange={setName} hint="Defaults to the folder's or remote's last part." />
        <CheckField label="Replace a repository of that name" checked={replace} onChange={setReplace} />
      </More>
    </ChangeForm>
  );
}

function LinkForm({ config, toilProject, areas, connections, onAdded }: { config: ConfigApi; toilProject: string; areas: AreaInfo[]; connections: ConnectionsData['connections']; onAdded: () => void }) {
  const [area, setArea] = useState('');
  const [connection, setConnection] = useState('');
  const [set, setSet] = useState('');
  const [add, setAdd] = useState('');
  const [replace, setReplace] = useState(false);
  const names = areas.map((a) => a.name);
  const chosen = names.includes(area) ? area : (names.includes('jira') ? 'jira' : names[0] ?? '');
  const ofArea = connections.filter((c) => c.area === chosen);
  return (
    <ChangeForm
      titleId="toil-project-form-sources"
      title={`Link a tool to ${toilProject}`}
      explain={
        <>
          Pick a tool and the connection to use. <Info label="linking a tool" text="Settings such as project=PAY go with every call this Toil project makes to the tool. Linking changes nothing in the tool: every change still waits for your press." />
        </>
      }
      submit="Link tool"
      disabled={config.disabled}
      onSubmit={async () => {
        const e = await config.run('projects link', { toilProject, area: chosen, ...(connection ? { connection } : {}), ...(pairs(set).length ? { set: pairs(set) } : {}), ...(pairs(add).length ? { add: pairs(add) } : {}), ...(replace ? { replace } : {}) });
        if (e.ok) onAdded();
        return outcomeOf(e, `${toolName(chosen)} was linked to ${toilProject}.`);
      }}
    >
      <SelectField label="Tool" value={chosen} onChange={(v) => (setArea(v), setConnection(''))} options={names.map((n) => ({ value: n, label: areaLabel(n) }))} />
      <SelectField label="Connection" value={connection} onChange={setConnection} options={[{ value: '', label: `Your ${toolName(chosen)} default` }, ...ofArea.map((c) => ({ value: c.name, label: `${c.name}${c.writes ? ' (changes allowed)' : ''}` }))]} />
      <AreaField label="Settings for every call, one key=value per line" value={set} onChange={setSet} hint="e.g. project=PAY for Jira, owner=imagile for GitHub." />
      <More>
        <AreaField label="Values to add to lists, one key=value per line" value={add} onChange={setAdd} hint="e.g. projects=FEES" />
        <CheckField label="Replace values already set" checked={replace} onChange={setReplace} />
      </More>
    </ChangeForm>
  );
}

/** Someone, drawn plainly: the crew are robots in some themes, and an AI agent is the choice beside this one. */
function PersonArt() {
  return (
    <svg viewBox="0 0 60 60" width={58} height={58} aria-hidden="true" focusable="false">
      <circle cx={30} cy={30} r={29} fill="var(--tint-accent)" stroke="var(--edge-strong)" />
      <circle cx={30} cy={23} r={10} fill="var(--accent)" />
      <path d="M11 51.5c2-11 10-16 19-16s17 5 19 16a29 29 0 0 1-38 0z" fill="var(--accent)" />
    </svg>
  );
}

function PersonForm({ config, toilProject, areas, onAdded }: { config: ConfigApi; toilProject: string; areas: AreaInfo[]; onAdded: () => void }) {
  const [name, setName] = useState('');
  const [ids, setIds] = useState('');
  const [kind, setKind] = useState<'human' | 'agent'>('human');
  const [email, setEmail] = useState('');
  const [replace, setReplace] = useState(false);
  const list = pairs(ids);
  return (
    <ChangeForm
      titleId="toil-project-form-people"
      title={`Add a person to ${toilProject}`}
      explain={
        <>
          Say who they are in each tool, and their work shows up in one place. <Info label="adding a person" text="An account is the user name, login or email that tool shows. An AI agent counts as a person too. Toil UI can't remove a person yet." />
        </>
      }
      submit="Add person"
      disabled={config.disabled}
      onSubmit={async () => {
        const outcome = outcomeOf(
          await config.run('projects person', { toilProject, name, ...(list.length ? { id: list } : {}), ...(kind === 'agent' ? { kind } : {}), ...(email ? { email } : {}), ...(replace ? { replace } : {}) }),
          `${name} is in ${toilProject}'s people.`,
        );
        if (outcome.ok) {
          onAdded();
          setName('');
          setIds('');
          setEmail('');
        }
        return outcome;
      }}
    >
      <PictureChoice
        small
        label="Kind"
        value={kind}
        onChange={(v) => setKind(v === 'agent' ? 'agent' : 'human')}
        options={[
          { id: 'human', label: 'Person', picture: <PersonArt /> },
          { id: 'agent', label: 'AI agent', picture: <LiveIcon name="agent" size={60} /> },
        ]}
        className="pair"
        attrs={{ 'data-person-kind': '' }}
      />
      <TextField label="Name" value={name} onChange={setName} required hint="As the team writes it, e.g. Pat Example." />
      <AreaField label="Accounts, one tool=account per line" value={ids} onChange={setIds} hint={<>e.g. jira=pat and github=pat-ex. Tools: {areas.map((a) => a.name).join(', ') || 'the ones you have'}.</>} />
      <More>
        <TextField label="Email" value={email} onChange={setEmail} hint="e.g. you@example.com. Compared only, to suggest matches." />
        <CheckField label="Replace an identity, kind or email already set" checked={replace} onChange={setReplace} />
      </More>
    </ChangeForm>
  );
}

function PeopleSaveForm({ config, toilProject }: { config: ConfigApi; toilProject: string }) {
  const [replace, setReplace] = useState(false);
  return (
    <ChangeForm
      titleId="toil-project-form-people-save"
      title={`Save ${toilProject}'s people to a repository`}
      explain={
        <>
          So teammates share the same list. Nothing is committed. <Info label="saving to the repository" text="It saves names, kinds, emails and each tool's login, never a password, into the Toil project's copy in the repository Toil UI was started in. People only that copy lists are kept, and it goes in with your next change." />
        </>
      }
      submit="Save to this repository"
      disabled={config.disabled}
      onSubmit={async () => {
        const e = await config.run('projects people save', { toilProject, ...(replace ? { replace } : {}) });
        const d = (e.ok ? e.data : null) as { file?: string; created?: boolean; changed?: boolean; added?: string[]; updated?: string[] } | null;
        const said = d?.created ? `Saved ${d.added?.length ?? 0} people to the repository.` : d?.changed === false ? 'The repository already has these people. Nothing changed.' : `Updated the repository's people: ${d?.added?.length ?? 0} added, ${d?.updated?.length ?? 0} changed.`;
        return outcomeOf(e, `${said} Nothing was committed.`);
      }}
    >
      <CheckField label="Take mine where the file lists the same person differently" checked={replace} onChange={setReplace} />
    </ChangeForm>
  );
}

function WipLimitForm({ config, toilProject }: { config: ConfigApi; toilProject: string }) {
  const [limit, setLimit] = useState('');
  const [replace, setReplace] = useState(false);
  const n = Number(limit);
  return (
    <ChangeForm
      titleId="toil-project-form-wip"
      title={`Set ${toilProject}'s work-in-progress limit`}
      explain={
        <>
          How many items one person may have in progress at once. <Info label="the limit" text="The People view counts each person's work in progress against it. Toil UI can't clear a limit yet." />
        </>
      }
      submit="Set limit"
      disabled={config.disabled}
      onSubmit={async () => {
        if (!Number.isInteger(n) || n < 1) return { ok: false, message: 'The limit must be a whole number above 0.', fix: 'Type a number such as 3.' };
        return outcomeOf(await config.run('projects wip-limit', { toilProject, limit: n, ...(replace ? { replace } : {}) }), `${toilProject}'s limit is ${n} per person.`);
      }}
    >
      <TextField label="Limit" value={limit} onChange={setLimit} required hint="A whole number, e.g. 3." />
      <CheckField label="Replace a limit already set" checked={replace} onChange={setReplace} />
    </ChangeForm>
  );
}

/**
 * How Analyze briefs a toil project (#494): its goal, reader, lenses and focus,
 * saved with `toil projects analyze set`, and beside it the prompt as Analyze
 * will send it, composed by toil's own code as you type. Clearing a setting is
 * a delete, made in a terminal.
 */
function AnalyzeForm({ config, toilProject }: { config: ConfigApi; toilProject: string }) {
  type Loaded = { analyze: ToilProjectAnalyze | null; wipLimit: number | null; from: FocusSource; draft: Draft };
  const [shown, setShown] = useState<Loaded | { error: Outcome } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [replace, setReplace] = useState(false);
  const { pw } = usePlain();
  const heading = `${pw('How Analyze briefs', 'How briefings are made for')} ${toilProject}`;
  useEffect(() => {
    let live = true;
    config.run('projects show', { toilProject }).then(
      (e) => {
        if (!live) return;
        if (!e.ok) return setShown({ error: outcomeOf(e, '') });
        const d = e.data as { source: string; file: string; adopted: boolean; repo?: string | null; toilProject: { analyze?: ToilProjectAnalyze; wipLimit?: number } };
        const a = d.toilProject.analyze ?? null;
        const first = draftOf(a, d.toilProject.wipLimit ?? null);
        setShown({ analyze: a, wipLimit: d.toilProject.wipLimit ?? null, from: { toilProject, file: d.file, source: d.source, adopted: d.adopted, repo: d.source === 'repo' ? d.file.replace(/\/\.toil\/projects\/[^/]+$/, '') : null }, draft: first });
        setDraft(first);
      },
      (err: unknown) => live && setShown({ error: failedOutcome(err) }),
    );
    return () => {
      live = false;
    };
  }, [config, toilProject]);
  if (shown && 'error' in shown) {
    return (
      <section aria-labelledby="toil-project-form-analyze" className="change-form">
        <h3 id="toil-project-form-analyze" className="sr-only">{heading}</h3>
        <OutcomeLine outcome={shown.error} />
      </section>
    );
  }
  const d = draft ?? draftOf(null, null);
  const set = (change: Partial<Draft>) => setDraft({ ...d, ...change });
  const ids = d.order.split(',').map((s) => s.trim()).filter(isLensId);
  // Only what changed from the toil project as loaded is sent, so a later save works and anything untouched keeps following the standard.
  const input = shown ? changedInput(toilProject, shown.draft, d, ids, replace) : { toilProject };
  const preview = shown ? analyzePrompt(analyzeSettings(draftAnalyze(d, ids), shown.wipLimit), shown.from, 'toil-ui') : null;
  return (
    <ChangeForm
      titleId="toil-project-form-analyze"
      title={heading}
      quietTitle
      explain={
        <>
          What {pw('Analyze looks for', 'a briefing looks for')}, and what the work is for; anything you leave follows the{' '}
          <span className="nowrap">
            standard. <Help topic="analyze-settings" />
          </span>
        </>
      }
      submit="Save"
      disabled={config.disabled ?? (shown ? null : 'Reading the Toil project…')}
      onSubmit={async () => (Object.keys(input).length <= 1 ? { ok: true, message: 'Nothing changed, so nothing was saved.', warnings: [] } : outcomeOf(await config.run('projects analyze set', input), `How briefings are made for ${toilProject} is saved.`))}
    >
      <TextField label="Goal of this work" value={d.goal} onChange={(goal) => set({ goal })} hint={pw('One line. Analyze weighs everything against it.', 'One line. Everything in a briefing is weighed against it.')} />
      <PictureChoice
        small
        label="Written for"
        value={d.audience}
        onChange={(v) => set({ audience: AUDIENCES.includes(v as Audience) ? (v as Audience) : 'lead' })}
        options={[
          { id: 'lead', label: 'A team lead', picture: <ThemeArt art="crewList" /> },
          { id: 'engineer', label: 'An engineer', picture: <ThemeArt art="floorBuilding" /> },
          { id: 'stakeholder', label: 'Someone outside the team', picture: <ThemeArt art="floorYou" /> },
        ]}
        attrs={{ 'data-written-for': '' }}
      />
      <details className="analyze-lenses">
        <summary>
          <SummaryChevron />
          What it looks for ({ids.filter((id) => !d.off.includes(id)).length} of {ids.length} on)
        </summary>
        {/* The order can only be set here, as names in a line, so the box stays, one step in and plainly labelled. */}
        <TextField label="Order, most important first" value={d.order} onChange={(order) => set({ order })} hint={`Names separated by commas: ${LENSES.map((l) => l.id).join(', ')}.`} />
        {ids.map((id) => {
          const def = lensDef(id);
          return (
            <Cluster key={id}>
              <CheckField label={`${def.label}: ${def.test(Number(d.thresholds[id]) || def.threshold, shown?.wipLimit ?? null)}`} checked={!d.off.includes(id)} onChange={(on) => set({ off: on ? d.off.filter((o) => o !== id) : [...d.off, id] })} />
              {def.unit && <TextField label={`${def.label} after, in ${def.unit}`} value={d.thresholds[id] ?? ''} onChange={(v) => set({ thresholds: { ...d.thresholds, [id]: v } })} />}
            </Cluster>
          );
        })}
      </details>
      <AreaField label="Also watch for" value={d.watchFor} onChange={(watchFor) => set({ watchFor })} rows={2} hint="One line, up to 1000 characters." />
      <AreaField label="Leave out" value={d.leaveOut} onChange={(leaveOut) => set({ leaveOut })} rows={2} hint="One line. The briefing lists what this hid." />
      <CheckField label="Replace settings already there" checked={replace} onChange={setReplace} />
      {preview && (
        <details className="analyze-preview">
          <summary><SummaryChevron />{pw('The prompt Analyze will send', 'The instructions the agent will get')}</summary>
          <pre className="analyze-preview__text" tabIndex={0} aria-label={pw('The prompt Analyze will send', 'The instructions the agent will get')}>
            {preview}
          </pre>
          <p className="note">After toil's rules and before your own instructions and voice from Settings, AI agent.</p>
        </details>
      )}
    </ChangeForm>
  );
}

/** The form's fields, as text: what's loaded, and what's typed. */
interface Draft {
  goal: string;
  audience: Audience;
  order: string;
  off: LensId[];
  thresholds: Record<string, string>;
  watchFor: string;
  leaveOut: string;
}

function draftOf(a: ToilProjectAnalyze | null, wipLimit: number | null): Draft {
  const s = analyzeSettings(a ?? undefined, wipLimit);
  return {
    goal: a?.goal ?? '',
    audience: s.audience,
    order: s.settings.lenses.map((l) => l.id).join(', '),
    off: s.settings.lenses.filter((l) => !l.on).map((l) => l.id),
    thresholds: Object.fromEntries(s.settings.lenses.filter((l) => l.threshold !== null).map((l) => [l.id, String(l.threshold)])),
    watchFor: a?.watchFor ?? '',
    leaveOut: a?.leaveOut ?? '',
  };
}

/** The draft as a toil project would hold it, for the preview. */
function draftAnalyze(d: Draft, ids: LensId[]): ToilProjectAnalyze {
  return {
    ...(d.goal.trim() ? { goal: d.goal.trim() } : {}),
    audience: d.audience,
    lenses: ids.map((id) => ({ id, on: !d.off.includes(id), ...(lensDef(id).unit && Number(d.thresholds[id]) > 0 ? { threshold: Number(d.thresholds[id]) } : {}) })),
    ...(d.watchFor.trim() ? { watchFor: d.watchFor.trim() } : {}),
    ...(d.leaveOut.trim() ? { leaveOut: d.leaveOut.trim() } : {}),
  };
}

/** `projects analyze set`'s input: only what differs from the toil project as loaded. */
function changedInput(toilProject: string, was: Draft, d: Draft, ids: LensId[], replace: boolean): Record<string, unknown> {
  const lensesChanged = was.order !== d.order || was.off.join() !== d.off.join() || JSON.stringify(was.thresholds) !== JSON.stringify(d.thresholds);
  return {
    toilProject,
    ...(d.goal.trim() && d.goal !== was.goal ? { goal: d.goal.trim() } : {}),
    ...(d.audience !== was.audience ? { audience: d.audience } : {}),
    ...(lensesChanged
      ? {
          order: ids.join(','),
          on: ids.filter((id) => !d.off.includes(id) && was.off.includes(id)),
          off: ids.filter((id) => d.off.includes(id) && !was.off.includes(id)),
          threshold: ids.filter((id) => lensDef(id).unit && d.thresholds[id] && d.thresholds[id] !== was.thresholds[id]).map((id) => `${id}=${d.thresholds[id]}`),
        }
      : {}),
    ...(d.watchFor.trim() && d.watchFor !== was.watchFor ? { watchFor: d.watchFor.trim() } : {}),
    ...(d.leaveOut.trim() && d.leaveOut !== was.leaveOut ? { leaveOut: d.leaveOut.trim() } : {}),
    ...(replace ? { replace } : {}),
  };
}

function FieldForm({ config, toilProject, areas }: { config: ConfigApi; toilProject: string; areas: AreaInfo[] }) {
  const [area, setArea] = useState('');
  const [alias, setAlias] = useState('');
  const [id, setId] = useState('');
  const [replace, setReplace] = useState(false);
  const names = areas.map((a) => a.name);
  const chosen = names.includes(area) ? area : (names.includes('jira') ? 'jira' : names[0] ?? '');
  return (
    <ChangeForm
      titleId="toil-project-form-fields"
      title={`Name a field in ${toilProject}`}
      explain={
        <>
          Gives a tool's field a friendly name in this Toil project.{' '}
          <span className="nowrap">
            <Info label="naming a field" text="For example, call the field customfield_10002 storyPoints. Work items use the name. Estimate, priority, type, team and due date are pointed at your team's own field the same way. A name is one word, in camelCase." />
          </span>{' '}
          Don't know the id?{' '}
          <NavButton href={toilProjectEditHref(toilProject, 'find-fields')} size="sm">
            Find the fields
          </NavButton>
        </>
      }
      submit="Name field"
      disabled={config.disabled}
      onSubmit={async () => outcomeOf(await config.run('projects field', { toilProject, area: chosen, alias, id, ...(replace ? { replace } : {}) }), `${alias} now names ${id} in ${toilProject}.`)}
    >
      <SelectField label="Tool" value={chosen} onChange={setArea} options={names.map((n) => ({ value: n, label: areaLabel(n) }))} />
      <TextField label="Name" value={alias} onChange={setAlias} required hint="One word, e.g. storyPoints." />
      <TextField label="Field id" value={id} onChange={setId} required hint="The tool's own id, e.g. customfield_10002." />
      <CheckField label="Point an existing alias at this field" checked={replace} onChange={setReplace} />
    </ChangeForm>
  );
}
