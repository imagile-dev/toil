/**
 * The setup wizard (#561), for someone new to AI, toil and Toil UI: one
 * question a screen, seven screens, each with Back, Skip and Next and a line
 * saying where you are. The AI agent comes first and is optional: once one is
 * ready, every later step has a guide beside it that explains what the step
 * asks for (src/components/guide-panel.tsx), and with none the wizard is what
 * it always was, plus a small line offering one. It adds nothing of its own to configure. Every change
 * is a command Settings already runs through the server's allowlist:
 * `connections add` (whose masked secret fields go to toil's own login path and
 * the OS credential store, as in Settings, and nowhere else, never to the AI
 * helper), `connections test`, `projects init`, `projects add-repo` and
 * `projects link`, and the helper is the same Install dialog and Save the Agent
 * page has. The guide never sees a secret and runs nothing itself: a command it
 * suggests is run by a person pressing Run this, through the same allowlist.
 * A connection made here starts with writes on (the maintainer's call, 2026-12-14,
 * #697): the wizard says so before Save, and once the link is saved it shows
 * what it may do beside Make read only, one press (`connections writes <name>
 * off`). Its first page says the same in one line, nothing changes without your
 * press and Make read only turns changes off, under a picture of the three things
 * setup does. A choice is a picture card (src/components/picture-choice.tsx): a
 * tile per tool, the shared card for each AI agent, and the same resting worker for
 * every "not now". Progress lives in this component's state only: close the tab and the choices go, the connections
 * already saved stay. The paperwork for a first day, minus the first day's paperwork.
 */

import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AgentSettingsPanelProps } from '../agent-settings.tsx';
import type { Agent } from '../agent.ts';
import { GuidePanel } from '../components/guide-panel.tsx';
import { guideStateOf } from '../guide.ts';
import { InstallDialog, fixText, helperState, needsInstall, statusLines, STATE_WORD } from '../agent-install.tsx';
import { SAMPLE_ADAPTER_STATUS } from '../fixtures/agent-status.ts';
import { envOnly, type AreaInfo, type ConfigApi, type ConnectionRow, type ConnectionsData } from '../config.ts';
import type { AdapterStatus, AgentStatus } from '../server-client.ts';
import { AgentCards } from '../components/agent-card.tsx';
import { CrewMember } from '../components/crew.tsx';
import { InfoTip } from '../components/help.tsx';
import { Card } from '../components/layout.tsx';
import { PictureChoice, PictureToggle, ThemeArt } from '../components/picture-choice.tsx';
import { NotNow, ToolTile, ToolTiles } from '../components/tool-tile.tsx';
import { LiveIcon } from '../live-icons/LiveIcon.tsx';
import { Loader, momentsOf } from '../moments/Moments.tsx';
import { useTheme } from '../theme-context.ts';
import { deploymentOf, freeName, groupAreas, GUIDED_STEPS, locationKind, locationProblems, SETUP_STEPS, STEP_SHORT, STEP_TITLE, toolName, TOKEN_WORD, tokenStateOf, type SetupProgress, type SetupStep } from '../setup.ts';
import { LoginForm, NewConnectionForm, ReadOnlySwitch } from './settings/Connections.tsx';
import { FieldsStep } from './settings/FindFields.tsx';
import { testSentence, type ConnectionTestData } from '../connection-test.ts';
import { ChangeForm, OutcomeLine, ProjectMark, SelectField, TextField, failedOutcome, outcomeOf, type Outcome } from './settings/parts.tsx';
import { addRepos, chooseRules, linkTools, withJiraKey, type RepoResult } from './project-create.ts';
import { RulesPick } from './rules-pick.tsx';
import { RECOMMENDED_STANDARDS } from '../rules.ts';
import { LookAround, OfferSampleContext } from '../sample-mode.tsx';
import { JiraKeyField, NamedJiraLine, useNamedJira } from './jira-key.tsx';
import './setup.css';
import { homeShort } from '../home-path.ts';
import { SummaryChevron } from '../components/disclosure.tsx';

/** Where the wizard lives, and what opens it from the first run, the palette and Settings. */
export const SETUP_HREF = '#/setup';

interface ListedProject {
  name: string;
  description: string | null;
}

/** The AI agent the person saved in the wizard, if any. */
type Chosen = string | null;

export interface SetupProps {
  config: ConfigApi | null;
  /** Toil UI's AI agent settings; absent in the preview, which shows the sample status and installs nothing. */
  agent?: AgentSettingsPanelProps | undefined;
  /** The setup guide's question, when this Toil UI has one: the server's, or the preview's scripted one. Absent: no guide, and no offer of one. */
  guide?: Agent['guide'] | undefined;
  /** The page's memory of where the wizard is, so a remount (a saved helper, a finished sync) doesn't send it back to Welcome. Absent: its own state only. */
  keep?: { value: SetupProgress | null; save(progress: SetupProgress | null): void } | undefined;
  onSync?: (() => void) | undefined;
}

/** Whether the saved choice names a helper that can start now: a chosen one that is installed with its program found. */
const helperReady = (status: AgentStatus | null): boolean => Boolean(status && status.settings.adapter !== 'none' && status.adapters.some((a) => a.name === status.settings.adapter && helperState(a) === 'ready'));

export function Setup({ config, agent, guide, keep, onSync }: SetupProps) {
  const [step, setStep] = useState<SetupStep>(keep?.value?.step ?? 'welcome');
  const [areas, setAreas] = useState<AreaInfo[] | null>(null);
  const [connections, setConnections] = useState<ConnectionsData['connections']>([]);
  /** Whether `connections list` was read: an unreadable list is unknown, not empty. */
  const [listed, setListed] = useState<boolean | null>(null);
  const [projects, setProjects] = useState<ListedProject[]>([]);
  const [picked, setPicked] = useState<string[]>(keep?.value?.picked ?? []);
  const [areaAt, setAreaAt] = useState(keep?.value?.areaAt ?? 0);
  /** Connections saved in this run, by area. */
  const [made, setMade] = useState<Record<string, string>>(keep?.value?.made ?? {});
  const [project, setProject] = useState<string | null>(keep?.value?.project ?? null);
  const [fieldsNamed, setFieldsNamed] = useState(false);
  /** The optional steps answered "Not now". */
  const [skipped, setSkipped] = useState<SetupStep[]>(keep?.value?.skipped ?? []);
  const later = (which: SetupStep, on: boolean) => setSkipped((s) => (on ? (s.includes(which) ? s : [...s, which]) : s.filter((x) => x !== which)));
  /** Whether the page showing now says it is complete (a connection chosen, a Toil project made or chosen), and whether it is still working. Each page reports both, and resets them as it leaves. */
  const [pageDone, setPageDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [helper, setHelper] = useState<Chosen>(keep?.value?.helper ?? null);
  /** The non-secret settings the connection form would send now, for the guide: the form reports them, and holds the secret box to itself. */
  const [draft, setDraft] = useState<Record<string, string>>({});
  /** The step a person left to set up a helper from the offer, so Next takes them back to it. */
  const [returnTo, setReturnTo] = useState<SetupStep | null>(keep?.value?.returnTo ?? null);
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [statusProblem, setStatusProblem] = useState<string | null>(null);
  const client = agent?.client ?? null;
  const readStatus = useCallback(() => {
    client?.status().then(setStatus, (e: unknown) => setStatusProblem(e instanceof Error ? e.message : String(e)));
  }, [client]);
  useEffect(readStatus, [readStatus]);
  const heading = useRef<HTMLHeadingElement>(null);
  const save = keep?.save;
  useEffect(() => save?.({ step, picked, areaAt, made, project, helper, returnTo, skipped }), [save, step, picked, areaAt, made, project, helper, returnTo, skipped]);

  const reload = useCallback(async () => {
    if (!config) return;
    const [list, ps] = await Promise.all([config.run('connections list', {}).catch(() => null), config.run('projects list', {}).catch(() => null)]);
    setListed(Boolean(list?.ok));
    if (list?.ok) {
      setConnections((list.data as ConnectionsData).connections);
    }
    if (ps?.ok) setProjects((ps.data as { toilProjects: ListedProject[] }).toilProjects ?? []);
  }, [config]);
  useEffect(() => {
    if (!config) return;
    config.areas().then(setAreas, () => setAreas([]));
    void reload();
  }, [config, reload]);
  useEffect(() => heading.current?.focus(), [step, areaAt]);
  useEffect(() => setDraft({}), [step, areaAt]);
  // Tools already linked start ticked, once, the first time the list shows: nobody should have to find them again.
  const prefilled = useRef((keep?.value?.picked.length ?? 0) > 0 || (keep?.value?.skipped ?? []).includes('tools'));
  useEffect(() => {
    if (step !== 'tools' || prefilled.current || listed === null || !areas) return;
    prefilled.current = true;
    const linked = areas.map((a) => a.name).filter((n) => connections.some((c) => c.area === n));
    if (linked.length > 0) setPicked((p) => (p.length === 0 ? linked : p));
  }, [step, listed, areas, connections]);

  const jiraConnection = made.jira ?? connections.find((c) => c.area === 'jira')?.name ?? null;
  const canNameFields = Boolean(jiraConnection && project);
  // A step with nothing to ask is left out, of the count too: linking when no tool was picked, and the Jira fields with no Jira or no Toil project to name them in.
  const past = SETUP_STEPS.indexOf(step);
  const noTools = picked.length === 0 && (past > 2 || skipped.includes('tools') || !config);
  const noFields = (past > 2 && !jiraConnection && (past > 3 || !picked.includes('jira'))) || (past > 3 && skipped.includes('project')) || (past > 4 && !project);
  const steps = SETUP_STEPS.filter((s) => s === step || !((s === 'connect' && noTools) || (s === 'fields' && noFields)));
  const index = steps.indexOf(step);
  const after = steps[Math.min(index + 1, steps.length - 1)]!;
  const next = () => {
    if (step === 'helper' && returnTo) {
      setStep(returnTo);
      return setReturnTo(null);
    }
    if (step === 'connect' && areaAt < picked.length - 1) return setAreaAt(areaAt + 1);
    setAreaAt(0);
    setStep(after);
  };
  const back = () => {
    if (step === 'connect' && areaAt > 0) return setAreaAt(areaAt - 1);
    const before = steps[Math.max(index - 1, 0)]!;
    if (before === 'connect') setAreaAt(picked.length - 1);
    setStep(before);
  };

  // Next stays off until the page is completely done, and says what is missing. A page that is optional is done once "Not now" is chosen.
  const savedHelper = client && status && helperReady(status) ? (status.adapters.find((a) => a.name === status.settings.adapter)?.label ?? null) : null;
  const helperLabel = skipped.includes('helper') ? null : (helper ?? savedHelper);
  const stepDone: Record<SetupStep, boolean> = {
    welcome: true,
    helper: skipped.includes('helper') || helperLabel !== null,
    tools: picked.length > 0 || skipped.includes('tools'),
    connect: Boolean(picked[areaAt] && made[picked[areaAt]!]) || pageDone,
    project: pageDone,
    fields: !canNameFields || fieldsNamed || skipped.includes('fields'),
    done: true,
  };
  const WHY: Record<SetupStep, string> = {
    welcome: '',
    helper: 'Pick one, or Not now.',
    tools: 'Pick a tool, or add them later.',
    connect: 'Save the link, or use one you have.',
    project: project ? 'Link the tools to it first.' : 'Pick one, create one, or Not now.',
    fields: 'Name them, or Not now.',
    done: '',
  };
  // With no configuration commands there is nothing to choose on the tools, project and fields pages, which say so; Back and Next still work.
  const canNext = (stepDone[step] || (!config && step !== 'helper')) && !busy;
  const whyNot = busy ? 'Waiting for this to finish…' : WHY[step];
  const leadsTo: SetupStep = step === 'helper' && returnTo ? returnTo : after;
  const nextWord = step === 'connect' && areaAt < picked.length - 1 ? toolName(picked[areaAt + 1]!) : STEP_SHORT[leadsTo];
  const tools = areas ? groupAreas(areas) : null;
  const area = picked[areaAt];
  const title = step === 'connect' && area ? `Link ${toolName(area)}` : STEP_TITLE[step];
  // The preview has no helper to set up, so its scripted guide is ready; anywhere else a helper must be chosen and able to start.
  const ready = client ? helperReady(status) : guide !== undefined;
  const guided = guide !== undefined && GUIDED_STEPS.includes(step);
  return (
    <div className="setup" data-setup={step}>
      <div className="view-head">
        <p className="eyebrow">Setup</p>
        <p className="setup__progress" role="status">
          Step {index + 1} of {steps.length}
          {/* Each tool moves the bar on within its step, so six of them don't read as standing still. */}
          <progress className="setup__bar" value={index + 1 + (step === 'connect' ? areaAt / picked.length : 0)} max={steps.length} aria-label="Setup progress" />
        </p>
      </div>
      <div className="setup__layout" {...(guided && ready ? { 'data-guided': '' } : {})}>
      <Card as="section" className="panel setup__card" aria-labelledby="setup-title">
        <div className="setup__title">
          <h1 id="setup-title" tabIndex={-1} ref={heading} className="focus-quiet">
            {title}
          </h1>
          {step === 'project' && (
            <InfoTip label="Toil projects" tip={PROJECT_IS}>
              <p>{PROJECT_IS}</p>
            </InfoTip>
          )}
          {step === 'connect' && area && picked.length > 1 && (
            <span className="note" data-setup-tool-at="">
              Tool {areaAt + 1} of {picked.length}
            </span>
          )}
        </div>
        {guided && !ready && (
          <p className="note setup__offer" data-setup-guide-offer="">
            Set up an AI agent to get explanations here.
            <button type="button" className="btn btn--small" onClick={() => (setReturnTo(step), setStep('helper'))}>
              Set up an AI agent
            </button>
          </p>
        )}
        {step === 'welcome' && <Welcome />}
        {step === 'tools' && (!config ? <NoConfig /> : !tools ? <Loader size="panel" message="Reading the tools toil knows about…" /> : <Tools tools={tools} connections={connections} picked={picked} onPick={(p) => (setPicked(p), p.length > 0 && later('tools', false))} later={skipped.includes('tools')} onLater={(on) => (later('tools', on), on && setPicked([]))} />)}
        {step === 'connect' && config && area && areas && (
          <ConnectOne key={area} config={config} areas={areas} area={area} rows={connections.filter((c) => c.area === area)} known={listed !== false} allNames={connections.map((c) => c.name)} made={made[area] ?? null} onMade={async (name) => (setMade((m) => ({ ...m, [area]: name })), reload())} reload={reload} onDraft={setDraft} onDone={setPageDone} onBusy={setBusy} />
        )}
        {step === 'project' && (config ? <ProjectStep config={config} projects={projects} made={made} existing={connections} picked={picked} chosen={project} onChosen={setProject} reload={reload} later={skipped.includes('project')} onLater={(on) => later('project', on)} onDone={setPageDone} onBusy={setBusy} /> : <NoConfig />)}
        {step === 'fields' && (config ? <FieldsStep onSaved={() => (setFieldsNamed(true), later('fields', false))} later={skipped.includes('fields')} onLater={(on) => later('fields', on)} onBusy={setBusy} config={config} made={made} existing={connections} project={project} projects={projects.map((p) => p.name)} /> : <NoConfig />)}
        {step === 'helper' && <HelperStep agent={agent} status={status} problem={statusProblem} onStatus={setStatus} refresh={readStatus} chosen={helperLabel} onChosen={setHelper} later={skipped.includes('helper')} onLater={(on) => later('helper', on)} onBusy={setBusy} />}
        {step === 'done' && <Done made={made} picked={picked} connections={connections} project={project} helper={helperLabel} onGo={(to) => (to === 'helper' && setReturnTo('done'), setStep(to))} onSync={onSync} onLeave={() => keep?.save(null)} />}
        <nav className="setup__nav" aria-label="Setup steps">
          {step !== 'welcome' && (
            <button type="button" className="btn" onClick={back} data-setup-back="">
              Back
            </button>
          )}
          {step !== 'done' && !canNext && step !== 'welcome' && (
            <span id="setup-next-why" className="note setup__why" role="status" data-setup-why="">
              {whyNot}
            </span>
          )}
          {step !== 'done' && (
            <button type="button" className="btn btn--accent" onClick={next} disabled={step !== 'welcome' && !canNext} aria-describedby={step !== 'welcome' && !canNext ? 'setup-next-why' : undefined} data-setup-next="">
              {step === 'welcome' ? 'Start' : `Next: ${nextWord}`}
            </button>
          )}
        </nav>
      </Card>
      {guided && ready && guide && <GuidePanel guide={guide} config={config} state={guideStateOf({ step, areas: picked, area: step === 'connect' ? area : undefined, draft, project })} onRan={() => void reload()} />}
      </div>
    </div>
  );
}

/** What a page's heading leaves unsaid, beside it in an (i). */
const PROJECT_IS = 'A Toil project groups the tools and repositories for one body of work.';

const NoConfig = () => <p className="failure">This app can't change settings here, so there is nothing to set up.</p>;

/** The three things setup does, each a picture and a few words. The first run's steps are the same three (components/first-run.tsx). */
function Welcome() {
  const offerSample = useContext(OfferSampleContext);
  const theme = useTheme();
  const scene = theme.assets?.momentSplash ? 'momentSplash' : (momentsOf(theme).splash?.art.art ?? 'crewWave');
  return (
    <div className="welcome">
      <span className="welcome__scene" aria-hidden="true">
        <ThemeArt art={scene} />
      </span>
      <p className="welcome__line">See your Jira, GitHub and Azure DevOps work in one place.</p>
      <ol className="welcome__steps" aria-label="What setup does">
        <WelcomeStep n={1} name="Link your tools" picture={<ToolTiles areas={['jira', 'github', 'ado']} size={40} />} />
        <WelcomeStep n={2} name="Make a Toil project" picture={<ThemeArt art="floorItemOpen" />} />
        <WelcomeStep n={3} name="See your work" picture={<ThemeArt art="floorFinished" />} />
      </ol>
      {/* Principle 2 (#697): the first run says a link made here allows changes and names the switch; the link step shows it beside the button. */}
      <p className="note" data-setup-promise="">
        Toil UI changes your tools only when you press a button. A link you make allows that, and a switch turns it off at any time.
      </p>
      {/* Only where the sample is on offer: already in it, the sentence would end on an empty link. */}
      {offerSample && (
        <p className="note" data-setup-sample="">
          Rather see it first? <LookAround className="" />.
        </p>
      )}
    </div>
  );
}

function WelcomeStep({ n, name, picture }: { n: number; name: string; picture: ReactNode }) {
  return (
    <li>
      <span className="welcome__picture" aria-hidden="true">
        {picture}
      </span>
      <span className="welcome__name">
        <span className="welcome__n" aria-hidden="true">
          {n}
        </span>
        {name}
      </span>
    </li>
  );
}

function Tools({ tools, connections, picked, onPick, later, onLater }: { tools: ReturnType<typeof groupAreas>; connections: ConnectionsData['connections']; picked: string[]; onPick: (a: string[]) => void; later: boolean; onLater: (on: boolean) => void }) {
  // A tool picked in the collapsed list opens it, so nothing chosen is out of sight.
  const [moreOpen] = useState(() => tools.more.some((a) => picked.includes(a.name)));
  const toggle = (name: string) => onPick(picked.includes(name) ? picked.filter((p) => p !== name) : [...picked, name]);
  const tile = (a: AreaInfo) => {
    const have = connections.filter((c) => c.area === a.name).map((c) => c.name);
    return <PictureToggle key={a.name} label={toolName(a.name)} picture={<ToolTile area={a.name} size={48} />} words={['', '']} on={picked.includes(a.name)} onChange={() => toggle(a.name)} line={have.length > 0 ? `Linked: ${have.join(', ')}` : undefined} attrs={{ 'data-setup-tool': a.name, title: a.description || undefined }} />;
  };
  return (
    <fieldset className="setup__tools">
      <legend>Choose every tool you use.</legend>
      <div className="pic-cards pic-cards--small">
        {tools.common.map(tile)}
        <PictureToggle label="I'll add tools later" picture={<NotNow />} words={['', '']} on={later} onChange={onLater} attrs={{ 'data-setup-later': '' }} />
      </div>
      {tools.more.length > 0 && (
        <details className="more" data-setup-more="" open={moreOpen}>
          <summary><SummaryChevron />More tools ({tools.more.length})</summary>
          <div className="pic-cards pic-cards--small">{tools.more.map(tile)}</div>
        </details>
      )}
    </fieldset>
  );
}

type Mode = 'use' | 'replace' | 'add';

/**
 * One tool's step: first what already exists, read from `connections list`
 * (which says where each value lives and never what it is), then one choice.
 * Use what is there, replace its saved token on purpose, or add another under a
 * name nothing has. Saving over a connection by accident is not on the menu:
 * the form refuses a name that is taken, and Replace has its own tick box.
 * `known` is false when the list could not be read, which is not the same as
 * there being none, so the screen says so.
 */
function ConnectOne({ config, areas, area, rows, known, allNames, made, onMade, reload, onDraft, onDone, onBusy }: { config: ConfigApi; areas: AreaInfo[]; area: string; rows: ConnectionRow[]; known: boolean; allNames: string[]; made: string | null; onMade: (name: string) => Promise<void>; /** Reads the connections again, after one was made read only. */ reload: () => Promise<void>; onDraft: (settings: Record<string, string>) => void; onDone: (done: boolean) => void; onBusy: (busy: boolean) => void }) {
  const info = areas.find((a) => a.name === area);
  const secretFields = info?.connection.filter((f) => f.secret) ?? [];
  const states = rows.map((r) => ({ row: r, token: tokenStateOf(info, r) }));
  const good = states.filter((s) => s.token !== 'missing');
  const [target, setTarget] = useState((rows.find((r) => r.isDefault) ?? rows[0])?.name ?? '');
  const [mode, setMode] = useState<Mode | null>(rows.length === 0 ? 'add' : good.length === 1 ? 'use' : null);
  const [tested, setTested] = useState<Outcome | null>(null);
  const [testing, setTesting] = useState(false);
  const current = rows.find((r) => r.name === target) ?? rows[0];
  const name = made ?? (mode === 'use' ? (current?.name ?? null) : null);
  /** Whether toil saved the link made here with writes on, from its own answer, until the list is read again. */
  const [madeWrites, setMadeWrites] = useState<boolean | null>(null);
  const linked = rows.find((r) => r.name === name);
  // Using a connection that is already set up is a complete answer; testing it is optional, but Next waits for a test that is running.
  const usable = name !== null;
  useEffect(() => {
    onDone(usable);
    return () => onDone(false);
  }, [usable, onDone]);
  useEffect(() => {
    onBusy(testing);
    return () => onBusy(false);
  }, [testing, onBusy]);
  const test = async () => {
    if (!name) return;
    setTesting(true);
    setTested(null);
    try {
      const e = await config.run('connections test', { name });
      const d = e.ok ? (e.data as ConnectionTestData) : null;
      setTested(outcomeOf(e, d ? (d.live ? testSentence(d, toolName(area)) : `There is no live check for ${toolName(area)}; the settings are complete.`) : ''));
    } catch (e) {
      setTested(failedOutcome(e));
    } finally {
      setTesting(false);
    }
  };
  const token = states.find((s) => s.row === current)?.token;
  const canReplace = current !== undefined && !envOnly(current) && token !== 'none';
  const modes = [
    ...(current ? [{ id: 'use', label: `Use ${current.name}`, picture: <ToolTile area={area} size={48} /> }] : []),
    ...(canReplace ? [{ id: 'replace', label: 'Replace its login', line: 'You confirm first.', picture: <LiveIcon name="plug" size={60} />, attrs: { 'data-icon-host': '' } }] : []),
    ...(current ? [{ id: 'add', label: 'Add another', picture: <ThemeArt art="floorItemOpen" /> }] : []),
  ];
  return (
    <>
      {config.disabled && (
        <p className="config-off">
          <strong>Changes are turned off.</strong> {config.disabled}
        </p>
      )}
      {!known && (
        <p className="note" data-setup-unknown="">
          <span aria-label="not read yet">–</span> toil couldn't read your existing connections, so this page can't say whether you already have a {toolName(area)} one. A name that is already taken is refused when you save.
        </p>
      )}
      {!made && rows.length > 1 && <SelectField label="Which one" value={current?.name ?? ''} onChange={setTarget} options={rows.map((r) => ({ value: r.name, label: r.name }))} />}
      {!made && current && token && (
        <section aria-label={`Existing ${toolName(area)} connection`} data-setup-existing={current.name}>
          <p>
            Already linked{token === 'missing' ? ', but its login is missing' : ''}. {current.writes ? 'Can make changes.' : 'Can only read.'}
            {envOnly(current) && !current.writes && " Set outside Toil UI, so it can't be changed here."}
          </p>
          <details className="more">
            <summary><SummaryChevron />About {current.name}</summary>
            <dl className="setup__about">
              {current.host && (
                <div>
                  <dt>Address</dt>
                  <dd>{current.host}</dd>
                </div>
              )}
              {info && deploymentOf(info, current) && (
                <div>
                  <dt>Kind</dt>
                  <dd>{deploymentOf(info, current)}</dd>
                </div>
              )}
              <div data-token={token}>
                <dt>Login</dt>
                <dd>{TOKEN_WORD[token]}</dd>
              </div>
              <div>
                <dt>Used by default</dt>
                <dd>{current.isDefault ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
          </details>
        </section>
      )}
      {rows.length > 0 && !made && <PictureChoice small label="What would you like to do?" value={mode} onChange={(k) => (setMode(k as Mode), setTested(null))} options={modes} attrs={{ 'data-field': 'existing-mode' }} />}
      {(name && (mode === 'use' || made)) ? (
        <div data-setup-linked={name}>
          {made && <p>Saved as {made}.</p>}
          <ReadOnlySwitch key={name} said={!made} name={name} area={area} writes={linked?.writes ?? (made ? madeWrites : null)} locked={linked ? envOnly(linked) : false} config={config} onChanged={reload} />
          <div className="setup__actions">
            <button type="button" className="btn" onClick={test} disabled={testing} data-setup-test="">
              {testing ? 'Testing…' : 'Test the link'}
            </button>
          </div>
          <OutcomeLine outcome={tested} />
          {!made && canReplace && (token === 'missing' || tested?.ok === false) && (
            <p className="note setup__login-help" data-setup-login-help="">
              Is its login missing or out of date?
              <button type="button" className="btn btn--small" onClick={() => (setMode('replace'), setTested(null))}>
                Enter the login here
              </button>
            </p>
          )}
        </div>
      ) : mode === 'replace' && current ? (
        <div data-setup-replace={current.name}>
          <p>
            <strong>This replaces the token saved for {current.name}.</strong> The old token can't be recovered from toil.
          </p>
          <LoginForm
            connection={current}
            fields={secretFields}
            config={config}
            confirm={`Yes, replace the saved token for ${current.name}`}
            after={async (e, done) => {
              const o = outcomeOf(e, done);
              if (o.ok) await onMade(current.name);
              return o;
            }}
          />
        </div>
      ) : mode === 'add' ? (
        <>
          <p>Your login goes straight to this computer's secure store, never to the AI agent.</p>
          <h2 className="sr-only">Details for {toolName(area)}</h2>
          <NewConnectionForm areas={areas} config={config} area={area} title={`Link ${toolName(area)}`} quietTitle suggest={{ name: freeName(area, allNames) }} existingNames={allNames} onAdded={async (saved) => (setMadeWrites(saved.writes), onMade(saved.name))} onDraft={onDraft} />
        </>
      ) : null}
    </>
  );
}

/**
 * Makes a Toil project in the person's own home and records where its code
 * lives. `projects init <name>` writes one file, `<home>/.toil/projects/<name>.json`;
 * each `projects add-repo` adds a path inside that file, so toil can tell which
 * Toil project a folder belongs to. Nothing is written in any folder or
 * repository, and the wizard never passes `--shared`: that would write into a
 * repository, and it is a decision for a team, made on the Toil project page.
 */
function NewProject({ config, link, onChosen, reload, onCreated, jiraKey }: { config: ConfigApi; link: (name: string) => Promise<Outcome>; onChosen: (n: string | null) => void; reload: () => Promise<void>; onCreated: () => void; jiraKey: { value: string; onChange: (v: string) => void } | null }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rows, setRows] = useState<string[]>(['']);
  const [results, setResults] = useState<RepoResult[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [rules, setRules] = useState<string[]>([...RECOMMENDED_STANDARDS]);
  const dupes = locationProblems(rows);
  const filled = rows.map((r) => r.trim()).filter((r) => r !== '');
  const retry = async () => {
    const again = await addRepos(config, saved ?? name, results.filter((r) => !r.ok).map((r) => r.location));
    setResults((cur) => cur.map((r) => again.find((a) => a.location === r.location) ?? r));
  };
  return (
    <>
      <h2 className="sr-only">A new Toil project</h2>
      <ChangeForm
        title="Create a Toil project"
        quietTitle
        explain="It links the tools you set up, and any folders you add."
        submit="Create this Toil project"
        disabled={config.disabled}
        blockedBy={name === '' ? 'Name the Toil project first.' : dupes.some(Boolean) ? 'Remove the repeated folder or address first.' : null}
        onSubmit={async () => {
          const e = await config.run('projects init', { name, ...(description ? { description } : {}) });
          const created = outcomeOf(e, `${name} was created.`);
          if (!created.ok) return created;
          setSaved(name);
          const r = await addRepos(config, name, filled);
          setResults(r);
          const l = await link(name);
          const ruled = await chooseRules(config, name, rules);
          onChosen(name);
          await reload();
          if (l.ok) onCreated();
          const bad = r.filter((x) => !x.ok);
          const prefix = `${name} was created.${bad.length ? ` ${bad.length} of ${r.length} folders or addresses were not added, listed below.` : ''}${ruled.ok ? '' : ` Its ticket rules weren't chosen (${ruled.message}); choose them under Settings, Ticket rules.`}`;
          return l.ok ? { ...l, message: `${prefix} ${l.message}` } : { ...l, message: `${prefix} Linking failed: ${l.message}` };
        }}
      >
        <TextField label="Name" value={name} onChange={setName} required hint="Lowercase letters, digits and single hyphens, e.g. payments." />
        <TextField label="What is it? (optional)" value={description} onChange={setDescription} />
        <fieldset className="repo-list" data-setup-repos="">
          <legend>Folders or repository addresses (optional)</legend>
          {rows.map((value, i) => {
            const kind = locationKind(value);
            return (
              <div key={i} className="repo-row">
                <TextField
                  label={`Folder or address ${i + 1}`}
                  value={value}
                  onChange={(v) => setRows((rs) => rs.map((r, j) => (j === i ? v : r)))}
                  hint={dupes[i] ?? (kind === 'empty' ? undefined : kind === 'address' ? 'Read as a repository address.' : 'Read as a folder. This page cannot see your disk, so it is checked when it is used.')}
                />
                {rows.length > 1 && (
                  <button type="button" className="btn btn--small btn--quiet" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove folder or address ${i + 1}`}>
                    Remove
                  </button>
                )}
              </div>
            );
          })}
          <button type="button" className="btn btn--small" onClick={() => setRows((rs) => [...rs, ''])}>
            Add another
          </button>
          <p className="note" data-setup-repos-help="">
            Lets Toil work out which project you are in from the folder you are working in. Nothing is written to that folder.
          </p>
        </fieldset>
        {jiraKey && <JiraKeyField value={jiraKey.value} onChange={jiraKey.onChange} attr="data-setup-jira-key" />}
        <RulesPick value={rules} onChange={setRules} attr="data-setup-rules" />
        <p className="note" data-setup-writes="">
          Creating it saves one small file on this computer, and nothing in the folders or repositories you list.
        </p>
      </ChangeForm>
      {saved && (
        <section data-setup-saved="" aria-label="What was saved">
          <h3>What was saved</h3>
          <ul className="plain">
            <li>{saved} was created.</li>
            <li className="note">Nothing in any repository or folder.</li>
          </ul>
          {results.length > 0 && (
            <ul className="plain" data-setup-repo-results="">
              {results.map((r) => (
                <li key={r.location} className={r.ok ? 'note' : 'failure'}>
                  <code>{homeShort(r.location)}</code>: {r.message}
                </li>
              ))}
            </ul>
          )}
          {results.some((r) => !r.ok) && (
            <button type="button" className="btn btn--small" onClick={retry} data-setup-retry="">
              Retry the ones that failed
            </button>
          )}
        </section>
      )}
    </>
  );
}

function ProjectStep({ config, projects, made, existing, picked, chosen, onChosen, reload, later, onLater, onDone, onBusy }: { config: ConfigApi; projects: ListedProject[]; made: Record<string, string>; existing: ConnectionsData['connections']; picked: string[]; chosen: string | null; onChosen: (n: string | null) => void; reload: () => Promise<void>; later: boolean; onLater: (on: boolean) => void; onDone: (done: boolean) => void; onBusy: (busy: boolean) => void }) {
  const [mode, setMode] = useState<string>(later ? '+later' : projects.length > 0 ? (chosen ?? projects[0]!.name) : '+new');
  const [linked, setLinked] = useState<Outcome | null>(null);
  const [linking, setLinking] = useState(false);
  const [created, setCreated] = useState(false);
  // A Toil project chosen on an earlier visit to this step is already linked as far as this page knows.
  const [before] = useState(chosen);
  const [jiraKey, setJiraKey] = useState('');
  // The connection each picked area would use: the one made here, else the first the person already had.
  const links = picked.flatMap((a) => {
    const c = made[a] ?? existing.find((e) => e.area === a)?.name;
    return c ? [{ area: a, connection: c }] : [];
  });
  const hasJira = links.some((l) => l.area === 'jira');
  // A Toil project that is already there is asked what it names: a key is typed only where it names none (`projects link` refuses a different one without --replace, and the refusal would drop the connection too), and a read that failed sends none.
  const existingMode = mode !== '+new' && mode !== '+later';
  const named = useNamedJira(config, existingMode && hasJira && before !== mode ? mode : null);
  const keyToSend = mode === '+new' ? jiraKey : named?.kind === 'none' ? jiraKey : '';
  const linkAll = (toilProject: string): Promise<Outcome> => linkTools(config, toilProject, withJiraKey(links, keyToSend));
  useEffect(() => {
    if (mode === '+later') onChosen(null);
    else if (mode !== '+new') onChosen(mode);
  }, [mode, onChosen]);
  // The page is done when it has a Toil project that is linked to the tools, or Not now. Where nothing can be saved, linking can't hold it up.
  const done = mode === '+later' || (mode === '+new' ? created : links.length === 0 || config.disabled !== null || linked?.ok === true || before === mode);
  useEffect(() => {
    onDone(done);
    return () => onDone(false);
  }, [done, onDone]);
  useEffect(() => {
    onBusy(linking);
    return () => onBusy(false);
  }, [linking, onBusy]);
  return (
    <>
      {config.disabled && (
        <p className="config-off">
          <strong>Changes are turned off.</strong> {config.disabled}
        </p>
      )}
      <PictureChoice
        small
        label="Which Toil project"
        hideLabel
        value={mode}
        onChange={(v) => (setMode(v), setLinked(null), setCreated(false), onLater(v === '+later'), v === '+new' && onChosen(null))}
        options={[
          ...projects.map((p) => ({ id: p.name, label: `Use ${p.name}`, picture: <ProjectMark name={p.name} />, attrs: { title: p.description ?? undefined } })),
          { id: '+new', label: 'Create a new one', picture: <ThemeArt art="floorItemOpen" /> },
          { id: '+later', label: 'Not now', picture: <NotNow /> },
        ]}
      />
      {mode === '+later' ? null : mode === '+new' ? (
        <NewProject config={config} link={linkAll} onChosen={onChosen} reload={reload} onCreated={() => setCreated(true)} jiraKey={hasJira ? { value: jiraKey, onChange: setJiraKey } : null} />
      ) : (
        <>
          {named?.kind === 'none' && <JiraKeyField value={jiraKey} onChange={(v) => (setJiraKey(v), setLinked(null))} attr="data-setup-jira-key" />}
          {named && <NamedJiraLine named={named} />}
          {links.length > 0 && (
            <div className="setup__link">
              <button type="button" className="btn btn--accent" data-setup-link="" onClick={async () => {
                  setLinking(true);
                  try {
                    setLinked(await linkAll(mode).catch(failedOutcome));
                  } finally {
                    setLinking(false);
                  }
                }} disabled={config.disabled !== null || linking}>
                {linking ? 'Linking…' : `Link ${links.length === 1 ? toolName(links[0]!.area) : `${links.length} tools`}`}
              </button>
              {links.length > 1 && (
                <ul className="plain setup__links" aria-label={`The tools to link to ${mode}`}>
                  {links.map((l) => (
                    <li key={l.area} title={l.connection}>
                      <ToolTile area={l.area} size={26} />
                      {toolName(l.area)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <OutcomeLine outcome={linked} />
        </>
      )}
    </>
  );
}

/** The agent step's (i): true whichever one is chosen, and nothing to act on here. */
const AGENT_FACTS = 'A change it suggests waits for you to press Run this. It uses the subscription you already have, so Toil UI stores no key. Add or change it later in Settings, AI agent.';

/**
 * The AI agent step, first after the welcome so that the guide can explain the
 * rest. For someone who has never used one: what it is, that it only reads and
 * suggests, and that it runs on the subscription they already have, so no key is
 * stored here. The status is the wizard's own (it also decides whether a guide
 * shows), so Install and Save here and the guide beside later steps agree.
 */
function HelperStep({ agent, status, problem: statusProblem, onStatus, refresh, chosen: savedLabel, onChosen, later, onLater, onBusy }: { agent: AgentSettingsPanelProps | undefined; status: AgentStatus | null; problem: string | null; onStatus: (s: AgentStatus) => void; refresh: () => void; chosen: Chosen; onChosen: (c: Chosen) => void; later: boolean; onLater: (on: boolean) => void; onBusy: (busy: boolean) => void }) {
  const [saveProblem, setSaveProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [installing, setInstalling] = useState<AdapterStatus | null>(null);
  /** The preview has nothing to save, so a helper chosen there is only remembered by the page. */
  const [previewPick, setPreviewPick] = useState<string | null>(null);
  const client = agent?.client ?? null;
  const problem = saveProblem ?? statusProblem;
  const adapters = client ? (status?.adapters ?? null) : SAMPLE_ADAPTER_STATUS;
  useEffect(() => {
    onBusy(saving);
    return () => onBusy(false);
  }, [saving, onBusy]);
  // What is selected: Not now, else the helper already saved (so coming back shows what is true), else nothing yet.
  const savedName = client ? (status && status.settings.adapter !== 'none' ? status.settings.adapter : '') : (previewPick ?? '');
  const value = later ? '__later' : savedName;
  const choose = async (name: string) => {
    onLater(false);
    setSaveProblem(null);
    if (!client) {
      setPreviewPick(name);
      return onChosen(SAMPLE_ADAPTER_STATUS.find((a) => a.name === name)?.label ?? name);
    }
    if (!status) return;
    const s = status.settings;
    const picked = name as Exclude<typeof s.adapter, 'none'>;
    // Choosing one is saving it: there is no second press.
    setSaving(true);
    try {
      const next = await client.save({ ...s, adapter: picked, model: s.models[picked] ?? null, cliPath: s.cliPaths[picked] ?? null, endpoint: picked === 'claude' ? s.endpoint : null });
      onStatus(next);
      agent?.onChange?.(next);
      onChosen(next.adapters.find((a) => a.name === picked)?.label ?? picked);
    } catch (e) {
      setSaveProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };
  const notNow = () => {
    onLater(true);
    onChosen(null);
    setPreviewPick(null);
  };
  // Said from what the wizard kept, so it is still there after a saved helper remounts the App.
  const saved = !later && savedLabel ? `Saved: ${savedLabel} will answer your questions, and explain the next steps beside them.` : '';
  const notReady = (adapters ?? []).filter((a) => helperState(a) !== 'ready');
  return (
    <>
      <div className="setup__lead">
        <p>
          <span data-setup-helper-facts="">It explains each step. It only reads and suggests, and never sees your login.</span> <span data-setup-optional="">Everything else works without one.</span>
        </p>
        <InfoTip label="AI agents" tip={AGENT_FACTS}>
          <p>{AGENT_FACTS}</p>
        </InfoTip>
      </div>
      {problem && (
        <p role="alert" className="failure">
          {problem}
        </p>
      )}
      {adapters === null ? (
        !problem && <p className="note">Looking for AI agents on this computer…</p>
      ) : (
        <div className="setup__helpers" data-setup-helpers="">
          <AgentCards
            label="Which AI agent should answer?"
            value={value || null}
            onChange={(v) => (v === '__later' ? notNow() : void choose(v))}
            disabled={saving}
            cards={[
              ...adapters.map((a) => {
                const state = helperState(a);
                return { id: a.name, label: a.label, adapter: a.name, state, line: STATE_WORD[state], ...(state === 'ready' ? {} : { off: STATE_WORD[state] }), ...(needsInstall(a) ? { onInstall: () => setInstalling(a) } : {}), attrs: { 'data-adapter': a.name } };
              }),
              { id: '__later', label: 'Not now', adapter: null },
            ]}
          />
          <p role="status" className="note">
            {saving ? 'Saving your choice…' : saved}
          </p>
          {/* A fix is said in full, on screen; what only whoever sets it up needs is one step in. */}
          {notReady
            .filter((a) => helperState(a) === 'fix')
            .map((a) => (
              <p key={a.name} className="note" data-needs-fix={a.name}>
                <strong>{a.label}</strong>: {fixText(a)}
              </p>
            ))}
          {notReady.length > 0 && (
            <details className="agent-details">
              <summary><SummaryChevron />Details for whoever sets it up</summary>
              {notReady.map((a) => (
                <p key={a.name} className="note">
                  {statusLines(a).join(' ')}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
      {installing && <InstallDialog adapter={installing} plan={installing.install} client={client} onClose={() => setInstalling(null)} onInstalled={() => refresh()} />}
    </>
  );
}

/** What each step that was put off is called on the way back to it. */
const STILL: Array<[SetupStep, string]> = [['tools', 'Link a tool'], ['project', 'Make a Toil project'], ['helper', 'Set up an AI agent']];

/** The end, as big as the start: the crew celebrating, the one place to go next, and one line for whatever was put off. */
function Done({ made, picked, connections, project, helper, onGo, onSync, onLeave }: { made: Record<string, string>; picked: string[]; /** Every connection as last read: what each link may do is read from here, never assumed. */ connections: ConnectionRow[]; project: string | null; helper: Chosen; onGo: (step: SetupStep) => void; onSync: (() => void) | undefined; onLeave: () => void }) {
  // The links this setup is about: the ones made here, and the ones the picked tools already had.
  const names = [...new Set([...picked, ...Object.keys(made)])].flatMap((a) => {
    const n = made[a] ?? (connections.find((c) => c.area === a && c.isDefault) ?? connections.find((c) => c.area === a))?.name;
    return n ? [[a, n] as const] : [];
  });
  const writesOf = (n: string) => connections.find((c) => c.name === n)?.writes;
  // Unknown is said as nothing rather than as read only: a link whose state wasn't read gets no word for it.
  const may = (n: string) => (writesOf(n) === undefined ? '' : writesOf(n) ? ', changes allowed' : ', read only');
  const allow = names.filter(([, n]) => writesOf(n) === true);
  const anyWrites = allow.length > 0;
  const have: Partial<Record<SetupStep, boolean>> = { tools: names.length > 0, project: project !== null, helper: helper !== null };
  const still = STILL.filter(([s]) => !have[s]);
  return (
    <div className="welcome" data-setup-finale="">
      <span className="welcome__scene finale__crew" aria-hidden="true">
        <CrewMember adapter={null} state="done" size={128} />
        <ThemeArt art="crewHappy" />
        <CrewMember adapter={null} state="done" size={128} />
      </span>
      {still.length < STILL.length && (
        <ul className="plain finale__made" aria-label="What was set up">
          {names.length > 0 && (
            <li>
              {names.length < 3
                ? `Linked: ${names.map(([a, n]) => `${toolName(a)} (${n})${may(n)}`).join('; ')}.`
                : `${names.length} tools linked. ${allow.length ? `Changes allowed: ${allow.map(([a]) => toolName(a)).join(', ')}.` : names.every(([, n]) => writesOf(n) === false) ? 'All read only.' : ''}`}
            </li>
          )}
          {project && <li>Toil project: {project}.</li>}
          {helper && <li>AI agent: {helper}.</li>}
        </ul>
      )}
      <p className="note" data-setup-done-writes="">
        {anyWrites
          ? 'Nothing in your tools was changed. Where changes are allowed, each one still waits for your press.'
          : 'Nothing in your tools was changed.'}
      </p>
      <div className="setup__actions finale__go">
        <a className="btn btn--accent" href="#/" onClick={onLeave} data-setup-finish="">
          Open your Toil projects
        </a>
        {onSync && (
          <button type="button" className="btn" onClick={onSync} data-setup-sync="">
            Sync now
          </button>
        )}
      </div>
      {still.length > 0 && (
        <p className="finale__still" data-setup-still="">
          <span>Still to do, whenever you like:</span>
          {still.map(([s, words]) => (
            <button key={s} type="button" className="btn btn--small" onClick={() => onGo(s)} data-setup-go={s}>
              {words}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}
