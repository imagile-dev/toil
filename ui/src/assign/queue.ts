/**
 * The assignment queue (#293): every assignment's state machine, in one
 * place the server and the preview both run. It knows nothing about SDKs,
 * files or HTTP: a `Runner` does the agent's work, a `Keeper` stores the
 * records, and `apply` runs a proposal's toil command. What it owns:
 *
 * - **States.** `queued` (waiting for a person to press Start, which a renewed
 *   step that runs code does, or for a free slot), `working`, `needs-you` (proposals or questions to review, a question the
 *   run stopped on with its `ask` tool (#697), or its `interview` (Refine), or an assignment kept from before
 *   #666 that stopped on a possible injection), `done` and `failed`.
 * - **A question stops the run.** The agent's `ask` ends it at needs-you with
 *   the question on the card; a person's answer queues the same assignment
 *   again, with the question and the answer in its prompt.
 * - **A person may write to an agent** (`say`). A working one gets the message through its `Inbox` and the message is
 *   marked read once it has it; a finished one, or one whose proposals wait, runs again to make the change, its new
 *   proposals in place of the ones nobody applied; a failed one tries again. What the run ended without reading is
 *   marked missed, and said.
 * - **One at a time by default.** Queued assignments start in order as
 *   slots free up (`concurrent` in the settings).
 * - **A time limit per run.** At the limit the run is aborted and the
 *   assignment fails saying so.
 * - **Only a person starts a step.** Every assignment comes from a press in
 *   Toil UI (principle 2); nothing on the tracker queues one.
 * - **One press may start several.** The person can have a run go straight on to the steps after it (`then`), with one
 *   yes that covers them all. Each is a run of its own, made when the one before it ends well (`goOn`), and it stops for
 *   the person instead when there is a question, a failure, or nothing for the next step to work from. What a run
 *   proposed waits for them all the same: going on skips the wait, never the press that writes. A Refine is the exception:
 *   its story is approved first (`approve`), and Plan starts from that. A yes at the start may cover that approval, and
 *   the commit of a verified change, where its screen said so (`Consent.covers`).
 * - **Events.** Every change is an event with a sequence number, kept for a
 *   while and handed to subscribers: the page's live view and, later, #306's
 *   notifications.
 *
 * A dispatcher with one desk, one stamp, and a firm policy on walk-ins.
 */

import type { AnswerUsage } from '../model-usage.ts';
import type { Proposal } from '../proposal.ts';
import type { Envelope, WorkItem } from '../toil.ts';
import {
  ADAPTERS,
  ADAPTER_NAME,
  awaitsApproval,
  storyApproved,
  byHand,
  commitMessage,
  evidenceOf,
  type Approval,
  rulesCheckTally,
  MAX_REBUILDS,
  isStory,
  MODES,
  modeOf,
  stepWord,
  STEPS,
  answerWords,
  MAX_INTERVIEW_ANSWER,
  pending,
  writesPlan,
  proposalDiff,
  proposalGaps,
  rewriteOf,
  renewRefusal,
  runMs,
  settledState,
  trackerName,
  type Consent,
  type AssignedProposal,
  type AdapterChoice,
  type AssignAdapter,
  type AssignedRule,
  type AssignRequest,
  type AssignSettings,
  type Assignment,
  type AssignmentEvent,
  type AssignmentList,
  type AssignmentRecord,
  type AssignMode,
  type AssignState,
  type Said,
  MAX_SAID,
  MAX_WAITING_SAID,
  sayTo,
  type Branch,
  type Finding,
  type InterviewAnswer,
  type InterviewQuestion,
  type Plan,
  type PlanStorage,
  type RepoChoice,
  type Summary,
  type TaskSettings,
  type TaskWorktree,
  worksInCode,
  type Report,
  type RulesCheck,
  type StartedOn,
  type Step,
  stepAfter,
  stepsNamed,
  type Stop,
  type TranscriptEntry,
} from './model.ts';
import { staleness, type Fingerprint, type Staleness } from '../fingerprint.ts';
import { sourceLabel } from '../format.ts';
import { RULE_REF, rewrittenItem, type RewriteJudgement, type RuleFound, type RulesHeld, type RuleVerdict } from '../rules.ts';
import { stepFindings } from './checks.ts';
import { Inbox, type InboxReader } from './inbox.ts';

/** The most rules of one standard one fix may name: more than any built-in standard has, few enough to read in one prompt. */
const MAX_FIX_RULES = 12;

/**
 * The rule ids a fix request names (#657): `rule` for one, `rules` for several
 * of the same standard, each held to toil's own name form and listed once.
 * Null when the shape is wrong, so the caller can say how to send it.
 */
function ruleIds(v: unknown): string[] | null {
  if (typeof v !== 'object' || v === null) return null;
  const { standard, rule, rules } = v as { standard?: unknown; rule?: unknown; rules?: unknown };
  if (typeof standard !== 'string' || !RULE_REF.test(standard)) return null;
  const ids = rules !== undefined ? rules : rule !== undefined ? [rule] : null;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_FIX_RULES || (rule !== undefined && rules !== undefined)) return null;
  if (!ids.every((id): id is string => typeof id === 'string' && RULE_REF.test(id))) return null;
  return new Set(ids).size === ids.length ? ids : null;
}

/** Rules in a sentence: the ticket rule "A", or the ticket rules "A", "B" and "C". */
export function rulesNamed(rules: ReadonlyArray<Pick<AssignedRule, 'name'>>): string {
  const q = rules.map((r) => `"${r.name}"`);
  return q.length === 1 ? `the ticket rule ${q[0]}` : `the ticket rules ${q.slice(0, -1).join(', ')} and ${q.at(-1)}`;
}

/** The fix for an agent that has no sandbox here while the Toil project's own switch for working without one is off (#730). */
export const bareFix = (agent: string, toilProject: string) => `Turn on "Let ${agent} build and test without a sandbox" for ${toilProject} under Settings, Toil projects, AI agents, then start the step again.`;

/** A refusal or a failure the page shows as it is: what went wrong, and what to do. */
export class AssignError extends Error {
  constructor(
    message: string,
    readonly fix: string,
    /** The HTTP status the server answers with. */
    readonly status = 400,
  ) {
    super(message);
  }
}

/** Thrown by a runner that stopped short, failing. */
export class RunStopped extends Error {
  constructor(
    readonly reason: Stop['reason'],
    message: string,
    readonly fix: string | null,
    readonly usage: AnswerUsage | null = null,
  ) {
    super(message);
  }
}

/** What a runner is handed for one run. */
export interface RunContext {
  assignment: Assignment;
  item: WorkItem;
  signal: AbortSignal;
  /** Adds a line to the transcript as the run goes. */
  record(entry: Omit<TranscriptEntry, 'at'>): void;
  /**
   * Keeps what the run started on as soon as it is known (#305), so a run
   * that then fails or is stopped still has its fingerprint, and can go
   * stale and be renewed.
   */
  started?(on: StartedOn): void;
  /** The agent's `progress` tool (#697): what it is doing now, for the card's live line. */
  progress?(line: string): void;
  /** What Toil UI found before the run, as the run itself saw it. */
  found?(findings: Finding[]): void;
  /** The task's worktree, kept as soon as it is made, so a run that then fails still shows where its work is. */
  worktree?(w: TaskWorktree): void;
  /** Plan: the rewrite the newest Refine of the item proposed, so the plan builds on it instead of drafting criteria again. */
  refined?: string | null;
  /** Implement and verify, gone straight on to: the plan the run before them wrote or was given, which may not be where plans are kept yet. */
  planned?: Plan | null;
  /** What the last Verify found wrong, for the Implement that comes after it. */
  faults?: string | null;
  /** What the person writes to the agent while it works; what already waits is what this run was started to do. */
  inbox?: InboxReader;
}

/** What a finished run hands back. */
export interface RunResult {
  report: Report | null;
  proposals: Proposal[];
  questions: string[];
  usage: AnswerUsage | null;
  startedOn: StartedOn;
  branch: Branch | null;
  /** The agent's `ask` tool (#697): the run stopped on this question, and waits for the person's answer. */
  ask?: { question: string; options: string[] } | null;
  /** Refine's `interview` tool: the run stopped on these questions, and waits for the person's answers. */
  interview?: InterviewQuestion[] | null;
  /** The agent's `finish` tool: how it says the run went. */
  summary?: Omit<Summary, 'at'> | null;
  /** Plan: the plan it wrote. Implement and verify: the plan it was given. */
  plan?: Plan | null;
  /** Why the plan couldn't be read, where a read failed: not the same thing as there being none (principle 12). */
  planUnread?: string | null;
  /** The adapter's own session, where it can pick one up again after an answer. */
  session?: string | null;
  /** The run had answered, then went on to a person's message and stopped short on it, for this reason: everything else here is from before. */
  undone?: Stop | null;
}

/** Why a newer run stopped this one: the reason it is aborted with, in the words its card says. */
class Replaced {
  constructor(readonly why: string) {}
}

export interface Runner {
  adapters(): AdapterChoice[];
  /** The adapter chosen in Settings, which the dialog offers first. */
  /** The agent an assignment in this Toil project starts on unless the person picks another; null, and they pick. */
  preferred(toilProject: string): AssignAdapter | null;
  run(ctx: RunContext): Promise<RunResult>;
}

/** Where records live: files under the cache for the server, memory for the preview and the tests. */
export interface Keeper {
  load(): AssignmentRecord[];
  save(record: AssignmentRecord): void;
}

export interface QueueOptions {
  keeper: Keeper;
  runner: Runner;
  /** The toil project's synced items, or null when it has never synced. */
  items(toilProject: string): WorkItem[] | null;
  /** Reads the item back from its tracker first where Toil UI changed it since the last sync; false when it couldn't be. */
  readBack?(toilProject: string, item: string): Promise<boolean>;
  /** The toil project's repositories with a local path, for implement mode. */
  repos(toilProject: string): Promise<RepoChoice[]>;
  /**
   * Runs one proposal's toil command through the write gate, for this
   * assignment, with --if-unchanged-since set to its basedOn where the command
   * takes it (#667).
   */
  apply(assignment: Assignment, proposal: AssignedProposal): Promise<Envelope>;
  /**
   * Reads one item afresh from its tracker, as Toil UI maps items, after toil
   * refused a proposal because the item changed (#667); null when it couldn't
   * be read. Absent (the sample), a refused proposal stays refused.
   */
  reread?(toilProject: string, item: string): Promise<WorkItem | null>;
  /**
   * Whether the toil this server runs takes --if-unchanged-since on a command
   * (#667). A proposal with no basedOn for such a command is read again
   * before anything is sent, so nothing goes unchecked without a person seeing
   * the item as it is. Absent (the sample, or a toil from before #667), it is
   * sent as it always was.
   */
  takes?(command: string): boolean;
  /**
   * One ticket rule on one item, with the AI agent's verdict on it now (#657):
   * what "Fix with AI agent" is held to before it queues. Null when the toil
   * project doesn't name the rule. Absent, a fix is refused.
   */
  ruleFor?(toilProject: string, item: string, standard: string, rule: string): Promise<RuleFound | null>;
  /**
   * Judges a Refine's rewrite, laid over its item (`rewrittenItem`), against the toil project's ticket rules: a
   * separate call to the person's AI agent, the Ready check's judging on the proposed text. Throws, in words a card
   * shows, when it can't. Absent, a rewrite is never checked, and its card says so.
   */
  checkRewrite?(toilProject: string, item: WorkItem, signal?: AbortSignal): Promise<RewriteJudgement>;
  /** Whether an item meets the toil project's ticket rules, judging it first where nobody has. Absent, nothing is held to any. */
  rulesHeld?(toilProject: string, item: string, known?: readonly RuleVerdict[]): Promise<RulesHeld>;
  settings(): AssignSettings;
  /**
   * The fingerprint an assignment of this toil project and mode would start on
   * now, with the builds on disk (#305): what each read holds a run's
   * fingerprint to. Absent, nothing is ever stale.
   */
  current?(toilProject: string, mode: AssignMode): Promise<Fingerprint> | Fingerprint;
  /** What Toil UI keeps for a toil project's agent work, with where its plans go (#697). Absent, nothing runs in a sandbox. */
  task?(toilProject: string): Promise<TaskSettings & { storage: PlanStorage }>;
  /**
   * What Toil UI finds before a run of this step on this item starts (#697): a blocker that isn't done, another agent on
   * a related item or in the same repository, no clone, an item too big for one go, no plan. `others` are the toil
   * project's assignments that are queued, working or waiting on a person, without the one being started.
   */
  findings?(request: { toilProject: string; item: WorkItem; mode: AssignMode; repo: string | null; others: Assignment[] }): Promise<Finding[]>;
  /** Commits what the agent changed in the task's worktree, on a person's press; the branch as it then stands. */
  commit?(assignment: Assignment, item: WorkItem): Promise<Branch>;
  /** Pushes the task's branch to the remote its card shows, on a person's press. */
  push?(assignment: Assignment): Promise<Branch>;
  /** The task's folder read again, after a change to the code stopped part way: what it holds now, or null when it can't be read. */
  branch?(assignment: Assignment): Promise<Branch | null>;
  /** The sample's seeded working run: plays its agent hearing from the person, since no runner is behind it. */
  played?(ctx: Pick<RunContext, 'assignment' | 'record' | 'progress'> & { inbox: InboxReader }): void;
  /** Keeps a plan privately, in Toil UI's own data folder, on a person's press. */
  keepPlan?(assignment: Assignment, item: WorkItem): Promise<Plan>;
  /** Why renewing can't help now (the server itself is out of date, #305), with the restart command; null when it can. */
  restartNeeded?(): string | null;
  now(): string;
  /** The account on this computer, for the record of who approved a story. */
  person?(): string | null;
  newId(): string;
  /**
   * Sample data: an assignment saved as working stays working, holding its
   * slot, so the sample shows the state; anywhere else one is a run Toil UI
   * lost when it stopped.
   */
  sample?: boolean;
  /** Timers, so the tests can run the clock. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/** How many events are kept for a page that reads them from a sequence number. */
export const KEEP_EVENTS = 500;
/** The most a transcript keeps; older lines are dropped and the transcript says so. */
export const MAX_TRANSCRIPT = 2000;

const strip = ({ transcript: _, ...rest }: AssignmentRecord): Assignment => rest;

export class AssignmentQueue {
  private readonly records = new Map<string, AssignmentRecord>();
  private readonly running = new Map<string, AbortController>();
  /** Each working run's inbox: what a person writes to its agent goes in here. */
  private readonly inboxes = new Map<string, Inbox>();
  private readonly listeners = new Set<(e: AssignmentEvent) => void>();
  private readonly events: AssignmentEvent[] = [];
  private seq = 0;
  /** The sample's seeded working assignments: they hold a slot and never run. */
  private readonly held = new Set<string>();
  /** Proposals being applied now, so a second Apply (another tab, a retry, #307) can't write twice. */
  private readonly applying = new Set<string>();

  constructor(private readonly o: QueueOptions) {
    for (const r of o.keeper.load()) {
      // A record from before Refine's id was refine says clarify (model.ts, modeOf).
      r.mode = modeOf(r.mode) ?? r.mode;
      // A request the tracker queued, from when a label could ask for a step, starts nothing now: only a press does.
      if (r.state === 'queued' && (r as { origin?: unknown }).origin === 'tracker') {
        r.state = 'failed';
        r.waiting = null;
        r.endedAt = o.now();
        r.stop = { reason: 'cancelled', message: 'Asked for on the tracker, which no longer starts a step. Start it from the board or the item page.', fix: null };
        o.keeper.save(r);
      }
      // A run that was going when Toil UI stopped didn't finish, and nothing resumes it on its own.
      if (r.state === 'working' && o.sample) {
        this.held.add(r.id);
        this.running.set(r.id, new AbortController());
      } else if (r.state === 'working') {
        this.missed(r);
        this.stopped(r, { reason: 'interrupted', message: 'Toil UI stopped while this run was under way, so it never finished.', fix: 'Send the item to an agent again.' }, true);
        r.endedAt = o.now();
        o.keeper.save(r);
      } else if (r.state === 'queued' && r.mode === 'refine' && r.withPlan) {
        // Queued by a Toil UI whose Refine wrote the plan in the same run: the plan is a step of its own now, after the approval.
        delete r.withPlan;
        r.then = ['plan', ...(r.then ?? [])];
        o.keeper.save(r);
      } else if (r.state === 'needs-you' && settledState(r) !== 'needs-you') {
        // Saved before an applied proposal settled its questions too (#657, round 4): it settles as it would today.
        r.state = settledState(r);
        o.keeper.save(r);
      }
      // A run that ended just as Toil UI stopped never went on; it says so instead of looking as if it still might.
      if (r.then?.length && !awaitsApproval(r) && (r.state === 'done' || (r.state === 'needs-you' && !(r.ask && !r.ask.answer) && !(r.interview && !r.interview.answers)))) {
        r.held = { step: r.then[0]!, why: 'Toil UI stopped before it could go on.', at: o.now() };
        delete r.then;
        o.keeper.save(r);
      }
      // A step that was next in line, never started: the person who chose it isn't there to see it begin, so it waits for a new start.
      if (r.state === 'queued' && r.follows && !r.startedAt) {
        this.stopped(r, { reason: 'interrupted', message: 'Toil UI stopped before this step could start.', fix: 'Start the step again when you are ready.' }, false);
        r.endedAt = o.now();
        o.keeper.save(r);
      }
      // A rules check that was under way when Toil UI stopped never came back: it says so, and can be asked for again.
      if (r.rulesCheck?.state === 'checking') {
        r.rulesCheck = { ...r.rulesCheck, state: 'failed', message: 'Toil UI stopped while the rewrite was being checked, so the check never came back.' };
        o.keeper.save(r);
      }
      this.records.set(r.id, r);
      if (this.held.has(r.id)) o.played?.({ assignment: this.summary(r), inbox: this.inboxFor(r), record: (e) => this.note(r, e.kind, e.title, e.detail), progress: (line) => this.live(r, line) });
    }
    queueMicrotask(() => this.pump());
  }

  /** What a run's change rests on, worked out as it is read, so the card and the commit say the same. */
  private restsOn(r: AssignmentRecord): Pick<Assignment, 'evidence'> {
    const evidence = r.branch ? evidenceOf(this.runsOf(r.toilProject, r.item)) : [];
    return evidence.length ? { evidence } : {};
  }

  private runsOf(toilProject: string, item: string): AssignmentRecord[] {
    return [...this.records.values()].filter((x) => x.toilProject === toilProject && x.item === item);
  }

  /** An assignment without its transcript, with how long it has run by the queue's own clock. */
  private summary(r: AssignmentRecord): Assignment {
    return { ...strip(r), ranMs: runMs(r, this.o.now()), ...this.restsOn(r) };
  }

  /** Starts whatever the limits now allow: after the settings change. */
  wake() {
    this.pump();
  }

  /** Whether any assignment is running now. */
  get busy(): boolean {
    return this.running.size > 0;
  }

  /** Forgets every assignment, after the cache that held them was wiped. Refused while one runs. */
  wipe() {
    if (this.busy) throw new AssignError('An agent run is under way, so the cache stays until it ends.', 'Stop it from its card on the board, or wait for it to finish, then wipe.', 409);
    this.records.clear();
    this.events.length = 0;
  }

  /** Whether an assignment of this toil project is running now: a rename waits for it (#342). */
  runningIn(toilProject: string): boolean {
    return [...this.running.keys()].some((id) => this.records.get(id)?.toilProject === toilProject);
  }

  /**
   * A toil project toil renamed (#342): its assignments follow it, each saved again
   * and saying so in its transcript, so its lane, its page and the People view
   * still find them. What it started on keeps the old name, which is what it
   * was. Refused while one of them runs, since the run reads its items by name. `path` says how
   * a path under the toil project's code reads after the server moved it.
   */
  renameToilProject(from: string, to: string, path?: (old: string) => string): number {
    if (this.runningIn(from)) throw new AssignError(`An agent run of ${from} is under way, so it can't be renamed yet.`, 'Wait for it to finish, or stop it from its card on the board, then rename the Toil project.', 409);
    let moved = 0;
    for (const r of this.records.values()) {
      if (r.toilProject !== from) continue;
      r.toilProject = to;
      // Its task's folder moved with the toil project's code (#697): the record follows, or Commit would look where nothing is.
      if (path) {
        if (r.worktree) r.worktree = { ...r.worktree, folder: path(r.worktree.folder), ...(r.worktree.gitDir ? { gitDir: path(r.worktree.gitDir) } : {}), ...(r.worktree.clone ? { clone: path(r.worktree.clone) } : {}) };
        if (r.branch) r.branch = { ...r.branch, folder: path(r.branch.folder) };
      }
      this.note(r, 'note', `The Toil project was renamed from ${from} to ${to}.`);
      this.save(r, 'renamed', r.state, `Toil project renamed to ${to}.`);
      moved++;
    }
    return moved;
  }

  /**
   * Whether a run's fingerprint still holds (#305): null when it does, and
   * for one that is done (closed), renewed, or recorded none. The current
   * fingerprint is worked out once per toil project and mode per read.
   */
  private async staleOf(r: AssignmentRecord, seen = new Map<string, Promise<Fingerprint>>()): Promise<Staleness | null> {
    const origin = r.startedOn?.fingerprint;
    if (!this.o.current || !origin || r.state === 'done' || r.renewedBy) return null;
    const key = `${r.toilProject}/${r.mode}`;
    let current = seen.get(key);
    if (!current) seen.set(key, (current = Promise.resolve(this.o.current(r.toilProject, r.mode))));
    try {
      const stale = staleness(origin, await current);
      return stale ? { ...stale, restart: this.o.restartNeeded?.() ?? null } : null;
    } catch {
      // A fingerprint that can't be worked out says nothing either way; the badge waits for the next read.
      return null;
    }
  }

  /** Every assignment for a toil project, newest first, each checked for staleness (#305). */
  async list(toilProject: string): Promise<AssignmentList> {
    const repos = await this.o.repos(toilProject).catch((): RepoChoice[] => []);
    // A settings read that failed is said beside the settings, never shown as the defaults (principle 4).
    let taskProblem: string | null = null;
    const task = this.o.task ? await this.o.task(toilProject).catch((e: unknown) => ((taskProblem = e instanceof AssignError ? `${e.message} ${e.fix}`.trim() : e instanceof Error ? e.message : String(e)), null)) : null;
    const seen = new Map<string, Promise<Fingerprint>>();
    const mine = [...this.records.values()].filter((r) => r.toilProject === toilProject).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      assignments: await Promise.all(mine.map(async (r) => ({ ...this.summary(r), stale: await this.staleOf(r, seen) }))),
      settings: this.o.settings(),
      adapters: this.o.runner.adapters(),
      repos,
      preferred: this.o.runner.preferred(toilProject),
      ...(task ? { task } : {}),
      ...(taskProblem ? { taskProblem } : {}),
    };
  }

  /** What Toil UI finds before a run of this step on this item would start (#697): the Assign form shows it first. */
  async findings(request: Pick<AssignRequest, 'toilProject' | 'item' | 'mode' | 'repo' | 'then'>, except?: string): Promise<Finding[]> {
    const mode = MODES.includes(request?.mode) ? request.mode : null;
    if (typeof request?.toilProject !== 'string' || typeof request.item !== 'string' || !mode) throw new AssignError('Name the Toil project, the item and the step.', 'Send { "toilProject": "<name>", "item": "<owi id>", "mode": "plan" }.');
    const item = this.item(request.toilProject, request.item);
    const repo = typeof request.repo === 'string' ? request.repo : null;
    const then = this.later(request);
    return [...(await this.found(request.toilProject, item, mode, repo, except, then)), ...(await this.ahead(request.toilProject, item, mode, then, repo, except))];
  }

  /** The steps a request goes straight on to, held to their order: each follows the one before it, and none is left out. */
  private later(request: Partial<AssignRequest>): Step[] {
    if (request.then === undefined) return [];
    let last: AssignMode = request.mode!;
    const wrong = () => new AssignError('then lists the steps to go straight on to, in order, with none left out.', 'Send "then": ["implement", "verify"] with mode plan, for example.');
    if (!Array.isArray(request.then) || (request.then.length > 0 && request.standard !== undefined)) throw wrong();
    for (const s of request.then) {
      if (s !== stepAfter(last)) throw wrong();
      last = s;
    }
    return [...request.then];
  }

  /**
   * What would stop the first later step that works in the code, said before the first step starts: a switch that is off or
   * a repository nobody copied is known now, and finding out an hour in helps nobody. Only what stops it: a warning about
   * a plan that isn't written yet would be about the step that is going to write it.
   */
  private async ahead(toilProject: string, item: WorkItem, mode: AssignMode, then: readonly Step[], repo: string | null, except?: string): Promise<Finding[]> {
    const code = worksInCode(mode) ? undefined : then.find(worksInCode);
    return code ? (await this.found(toilProject, item, code, repo, except)).filter((f) => f.level === 'stop' && !(mode === 'refine' && f.kind === 'unapplied')) : [];
  }

  private async found(toilProject: string, item: WorkItem, mode: AssignMode, repo: string | null, except?: string, then: readonly Step[] = []): Promise<Finding[]> {
    const out: Finding[] = [];
    if (worksInCode(mode)) {
      const task = await this.o.task?.(toilProject);
      if (!task?.sandbox) out.push({ kind: 'sandbox-off', level: 'stop', text: `${stepWord(mode)} runs the project's own commands, and that is off for ${toilProject}.`, fix: `Turn on "Let an agent build and test in a sandbox" for ${toilProject} under Settings, Toil projects, AI agents, then start it again.` });
    }
    // The item's own runs, finished ones too: a Refine this one replaces, a plan already written, a change not committed.
    const runs = [...this.records.values()].filter((r) => r.toilProject === toilProject && r.item === item.id && r.id !== except).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => this.summary(r));
    const own = stepFindings({ item, mode, runs, now: this.o.now(), then });
    if (!this.o.findings) return [...out, ...own];
    // A run one of those findings is about is said there, so it isn't said again as "an agent on this item".
    const about = new Set(own.flatMap((f) => (f.run ? [f.run] : [])));
    const others = [...this.records.values()].filter((r) => r.toilProject === toilProject && r.id !== except && !about.has(r.id) && (r.state === 'queued' || r.state === 'working' || r.state === 'needs-you')).map((r) => this.summary(r));
    return [...out, ...own, ...(await this.o.findings({ toilProject, item, mode, repo, others }))];
  }

  /**
   * Closes a run a newer one took the place of: nothing it proposed can be applied any more, a message nobody read is
   * missed, and a change it was asked for is not coming. One that had made something is done; one that hadn't was stopped.
   */
  private replaced(x: AssignmentRecord, why: string) {
    this.missed(x);
    for (const p of x.proposals) if (pending(p)) p.status = 'dismissed';
    const made = x.state === 'needs-you' || (x.changing !== undefined && x.changing !== null && x.changing.from !== 'failed');
    const previous = x.state;
    x.changing = null;
    // The yes it was started on goes with it: a story nobody will read isn't approved by a check that comes back later.
    this.noFurther(x);
    x.waiting = null;
    x.endedAt ??= this.o.now();
    x.stop = made ? null : { reason: 'cancelled', message: why, fix: null };
    x.state = made ? 'done' : 'failed';
    this.note(x, 'note', why);
    this.save(x, 'state', previous, why);
  }

  /**
   * What starting a step does to the item's other runs, said in each one's history: a new Refine replaces one that
   * still waits (taken off the queue, stopped, or closed with its rewrite dismissed), and an Implement takes up the plan
   * of a Refine or Plan that waits on nothing but its leftover questions, so neither is left saying "Needs you".
   */
  private supersede(r: AssignmentRecord) {
    const mine = [...this.records.values()].filter((x) => x.toilProject === r.toilProject && x.item === r.item && x.id !== r.id && !x.renewedBy);
    if (r.mode === 'refine' && !r.rules?.length) {
      for (const x of mine.filter((m) => m.mode === 'refine' && !m.rules?.length)) {
        const why = `Replaced by a newer Refine, ${r.id}.`;
        if (x.state === 'working') this.running.get(x.id)?.abort(new Replaced(why));
        else if (x.state === 'queued' || x.state === 'needs-you') this.replaced(x, why);
      }
    }
    if (r.mode === 'implement') {
      for (const x of mine.filter((m) => (m.mode === 'refine' || m.mode === 'plan') && m.state === 'needs-you' && !m.proposals.some(pending) && !(m.ask && !m.ask.answer) && !(m.interview && !m.interview.answers) && m.stop?.reason !== 'injection')) {
        const why = `Its plan was taken up by Implement, ${r.id}.`;
        this.note(x, 'note', why);
        x.state = 'done';
        this.save(x, 'state', 'needs-you', why);
      }
    }
  }

  /** Every assignment, in every toil project: the People view and #307 read this. */
  all(): Assignment[] {
    return [...this.records.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => this.summary(r));
  }

  get(id: string): AssignmentRecord {
    const r = this.records.get(id);
    if (!r) throw new AssignError(`There is no agent run ${id}.`, 'Open the AI agents panel on the Toil project to see its runs.', 404);
    return { ...structuredClone(r), ranMs: runMs(r, this.o.now()), ...this.restsOn(r) };
  }

  /** One assignment with its transcript, checked for staleness (#305): what the board's drawer reads. */
  async read(id: string): Promise<AssignmentRecord> {
    const r = this.get(id);
    return { ...r, stale: await this.staleOf(this.records.get(id)!) };
  }

  /**
   * Renews a stale, idle assignment (#305): a new assignment with the same
   * item, mode, adapter and repository, queued as any other, whose prompt
   * carries what the old run left. The old one stays, with its transcript,
   * marked as renewed. Only a person presses it; it never interrupts a run
   * and skips one waiting on a person (renewRefusal).
   */
  async renew(id: string): Promise<Assignment> {
    const old = this.mutable(id);
    const stale = await this.staleOf(old);
    const refused = renewRefusal({ ...old, stale });
    if (refused) throw new AssignError(refused, 'Renew covers stale runs that have stopped and wait on nobody.', 409);
    if (!old.adapter) throw new AssignError('That run has no agent to renew on.', 'Send the item to an agent again, choosing one.');
    this.usable(old.adapter, old.mode);
    // A step that runs the project's commands needs its own press on the consent screen, which Renew isn't: its renewal waits for Start.
    const code = worksInCode(old.mode);
    const item = this.item(old.toilProject, old.item);
    const record = this.create({ toilProject: old.toilProject, item, mode: old.mode, adapter: old.adapter, waiting: code ? 'start' : 'slot', repo: old.repo, renews: old.id, history: historyOf(old, stale!), ...(old.rules?.length ? { rules: old.rules } : {}), ...(old.withPlan ? { then: ['plan' as const] } : {}) });
    old.renewedBy = record.id;
    this.note(old, 'note', `Renewed by a person in Toil UI as ${record.id}, on today's instructions (${stale!.text}).`);
    this.save(old, 'renewed', old.state, `Renewed as ${record.id}.`);
    this.pump();
    return this.summary(this.records.get(record.id)!);
  }

  /** Listens to every event from now on; returns the way to stop. */
  subscribe(listener: (e: AssignmentEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The last event's sequence number: where a listener that wants only what happens next starts (#306). */
  get latest(): number {
    return this.seq;
  }

  /** The events after a sequence number that are still kept. */
  since(seq: number): AssignmentEvent[] {
    return this.events.filter((e) => e.seq > seq);
  }

  /**
   * Assigns an item to an agent and queues the run: the server function the
   * Assign dialog and the Command Center (#307) call. It starts as soon as a
   * slot is free.
   */
  async assign(request: AssignRequest): Promise<Assignment> {
    const req = this.check(request);
    const item = this.item(req.toilProject, req.item);
    const rules = req.standard ? await this.rulesToFix(req.toilProject, item, req.standard) : null;
    // Plan follows a Refine once its story is approved, where nobody said otherwise.
    const then = req.then === undefined && req.mode === 'refine' && !rules ? (['plan'] as Step[]) : this.later(req);
    const code = [req.mode, ...then].some(worksInCode);
    // What the screen they pressed Start on said it would do without asking again.
    const covers: NonNullable<Consent['covers']> = [...(req.autoApprove === true && then[0] === 'plan' && req.mode === 'refine' ? (['story'] as const) : []), ...(req.consent === true && then.includes('verify') ? (['rebuild', 'commit'] as const) : [])];
    if (req.autoApprove === true && req.consent !== true) throw new AssignError('Writing the refined story without showing it first needs your yes.', 'Start it from the board, which says so before it starts.', 409);
    // A run that goes on into the code names the repository now, since nobody is asked again on the way.
    const repo = await this.repoOf(req.toilProject, code ? 'implement' : req.mode, req.repo, Boolean(rules));
    for (const s of then) this.usable(req.adapter, s);
    if (code && !worksInCode(req.mode)) await this.allowed(req.toilProject, then.find(worksInCode)!, req.consent === true, req.adapter);
    const blocked = (await this.ahead(req.toilProject, item, req.mode, then, repo))[0];
    if (blocked) throw new AssignError(blocked.text, blocked.fix ?? 'Settle it, then start the step again.', 409);
    const findings = await this.ready(req.toilProject, item, req.mode, repo, req.consent === true, undefined, then, req.adapter);
    this.folderFree({ id: '', toilProject: req.toilProject, item: item.id, mode: req.mode }, 'start this step');
    // Nothing is planned or built from a story nobody agreed to: one approved before, or by this press, which said so.
    const approves = (req.mode === 'plan' || req.mode === 'implement') && !storyApproved(this.runsOf(req.toilProject, item.id));
    if (approves && req.storyApproved !== true) throw new AssignError(`The story of ${item.source.key} isn't approved yet, so ${stepWord(req.mode)} can't start.`, 'Refine it and approve what comes back, or start it from the board, where the press approves the story as it stands.', 409);
    const record = this.create({ toilProject: req.toilProject, item, mode: req.mode, adapter: req.adapter, waiting: 'slot', repo, ...(rules ? { rules } : {}), findings, ...(approves ? { approved: this.approval('read') } : {}), ...(code || covers.length ? { consent: { at: this.o.now(), ...(covers.length ? { covers } : {}) } } : {}), ...(then.length ? { then } : {}) });
    this.supersede(this.records.get(record.id)!);
    this.pump();
    return this.summary(this.records.get(record.id)!);
  }

  /**
   * The repository a step works in: implement and verify need one; a Plan takes one only when the toil project keeps
   * plans in its repository.
   */
  private async repoOf(toilProject: string, mode: AssignMode, name: string | undefined, fix: boolean): Promise<string | null> {
    if (worksInCode(mode)) return (await this.repoFor(toilProject, name)).name;
    if (fix || mode !== 'plan') return null;
    const task = this.o.task ? await this.o.task(toilProject).catch(() => null) : null;
    if (task?.storage !== 'repo') return null;
    // No repository to keep it in isn't a refusal: the run says the plan is waiting, and offers to keep it privately.
    return this.repoFor(toilProject, name).then((r) => r.name, () => null);
  }

  /** The findings a run starts with; refused when one of them stops it, or when a step that runs commands has no yes for this run. */
  private async ready(toilProject: string, item: WorkItem, mode: AssignMode, repo: string | null, consent: boolean, except?: string, then: readonly Step[] = [], adapter?: AssignAdapter | null): Promise<Finding[]> {
    if (worksInCode(mode) && adapter) await this.allowed(toilProject, mode, true, adapter);
    const findings = await this.found(toilProject, item, mode, repo, except, then);
    const stop = findings.find((f) => f.level === 'stop');
    if (stop) throw new AssignError(stop.text, stop.fix ?? 'Settle it, then start the step again.', 409);
    if (worksInCode(mode) && !consent) await this.allowed(toilProject, mode, false, null);
    return mode === 'plan' || mode === 'implement' ? [...findings, ...(await this.standards(toilProject, item, mode)).findings] : findings;
  }

  /**
   * Refuses a plan or a build of a story that misses one of the toil project's ticket rules (the maintainer's call,
   * 2026-12-23), whoever or whatever starts it. A rule the AI agent couldn't tell about is said and doesn't stop it: no
   * edit to the story could be sure to settle it, and a gate nobody can open is only a wall with a sign on it.
   */
  private async standards(toilProject: string, item: WorkItem, mode: AssignMode): Promise<{ findings: Finding[]; stood?: NonNullable<Assignment['standards']> }> {
    if (!this.o.rulesHeld) return { findings: [] };
    const key = item.source.key;
    let held: RulesHeld;
    try {
      held = await this.o.rulesHeld(toilProject, item.id, await this.judgedRewrite(toilProject, item));
    } catch (e) {
      const fix = (e as { fix?: string }).fix;
      throw new AssignError(`${key} couldn't be checked against ${toilProject}'s ticket rules, so ${stepWord(mode)} didn't start. ${e instanceof Error ? e.message : String(e)}`, fix ?? 'Try again, or sync the Toil project first.', 409);
    }
    const names = (v: readonly RuleVerdict[]) => v.map((x) => `"${x.name}"`).join(', ');
    if (held.missed.length) throw new AssignError(`${key} doesn't meet ${held.missed.length === 1 ? 'a ticket rule' : `${held.missed.length} ticket rules`} yet, so ${stepWord(mode)} can't start: ${names(held.missed)}.`, `Refine it: ${stepWord('refine')} asks for what is missing and writes it in.`, 409);
    return {
      findings: held.unsure.length ? [{ kind: 'rules', level: 'warn', text: `It isn't clear whether ${key} meets ${names(held.unsure)}.`, items: [item.id] }] : [],
      ...(held.rules ? { stood: { rules: held.rules, unsure: held.unsure.map((v) => v.name), at: this.o.now() } } : {}),
    };
  }

  /**
   * What the check of a rewrite said, where that rewrite is the item's text now: applied, and nothing newer read from
   * the tracker since. Without it a story approved a moment ago would be judged on its old text, or not at all.
   */
  private async judgedRewrite(toilProject: string, item: WorkItem): Promise<readonly RuleVerdict[] | undefined> {
    const r = [...this.records.values()].filter((x) => x.toilProject === toilProject && x.item === item.id && x.mode === 'refine' && rewriteOf(x)?.status === 'applied').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const p = r && rewriteOf(r);
    if (!r || !p?.outcome) return undefined;
    await this.judging.get(r.id);
    if (r.rulesCheck?.state !== 'read' || r.rulesCheck.proposal !== p.id) return undefined;
    const stands = !item.updated || Date.parse(item.updated) <= Date.parse(p.outcome.at) || JSON.stringify(rewrittenItem(item, p.diff)) === JSON.stringify(item);
    return stands ? r.rulesCheck.verdicts : undefined;
  }

  /** Whether a step that runs commands may: the person's yes, and the toil project's own switch for an agent with no sandbox here. */
  private async allowed(toilProject: string, mode: AssignMode, consent: boolean, adapter: AssignAdapter | null): Promise<void> {
    const choice = adapter ? this.o.runner.adapters().find((a) => a.name === adapter) : undefined;
    if (choice?.implement && choice.bare != null && !(await this.o.task?.(toilProject))?.bare) throw new AssignError(`${choice.label} has no sandbox on this computer, and working without one is off for ${toilProject}.`, bareFix(choice.label, toilProject), 409);
    if (!consent) throw new AssignError(`${stepWord(mode)} runs commands on this computer, and it needs your yes first.`, 'Start it from the board, which shows what the agent can and cannot reach before it starts.', 409);
  }

  /** Has a run stop for the person when its step ends. Only ever takes steps off: adding one takes the yes a start does. */
  hold(id: string): Assignment {
    const r = this.mutable(id);
    if (!r.then?.length) throw new AssignError(`Run ${id} already stops after this step.`, 'Start the next step yourself when you are ready.', 409);
    this.note(r, 'note', `A person had it stop after this step, before ${stepsNamed(r.then)}.`);
    this.noFurther(r);
    this.settle(r, 'It stops after this step now.');
    return this.summary(r);
  }

  /**
   * Goes straight on to the next step the person chose, once a run ends well: a new run of that step, on the same agent and
   * in the same repository, with the steps left after it and the yes they gave at the start. Checked again as any start is,
   * so a switch turned off since stops it. A question keeps the choice, since its answer runs this step again; anything
   * else in the way ends it, and the card says what. Nothing here applies a proposal: those wait for a press as ever.
   * A Refine stops for its story to be approved, and the approval calls this again; where the person agreed at the start to
   * skip that, it is approved here. A Verify that ends such a run commits what it checked, where they agreed to that too.
   */
  private async goOn(r: AssignmentRecord): Promise<void> {
    const [step, ...rest] = r.then ?? [];
    if ((r.ask && !r.ask.answer) || (r.interview && !r.interview.answers)) return;
    if (awaitsApproval(r)) return r.consent?.covers?.includes('story') ? this.approveForThem(r) : undefined;
    if (!step) return r.mode === 'verify' ? this.verified(r) : undefined;
    const story = r.mode === 'refine';
    const stop = (why: string) => this.heldAt(r, step, why);
    if (r.stop && (!story || r.stop.reason === 'injection')) return stop(r.stop.message);
    // How a Refine went, and what it couldn't settle, was in front of the person who approved its story.
    if (!story && r.summary && r.summary.outcome !== 'done') return stop(`The agent said ${stepWord(r.mode)} ${r.summary.outcome === 'partial' ? 'is only partly done' : 'could not finish'}.`);
    if (!story && r.questions.length) return stop(`It left ${r.questions.length === 1 ? 'a question' : `${r.questions.length} questions`} for you.`);
    if (step === 'implement' && !r.plan?.text) return stop('No plan was written to build from.');
    if (step === 'verify' && !r.branch?.files.length && !r.branch?.commits?.length) return stop(`${stepWord(r.mode)} changed no file, so there is nothing to verify.`);
    // A rebuild that left the change as Verify saw it would only be sent back again.
    if (step === 'verify' && r.round && r.branch?.diff === this.records.get(r.follows!)?.branch?.diff) return stop('It changed nothing for what Verify found.');
    try {
      const adapter = r.adapter!;
      this.usable(adapter, step);
      const item = this.item(r.toilProject, r.item);
      // A Refine works in no repository, so a Plan after it takes the one any Plan would.
      const repo = r.repo ?? (await this.repoOf(r.toilProject, step, undefined, false));
      const findings = await this.ready(r.toilProject, item, step, repo, Boolean(r.consent), r.id, undefined, adapter);
      // Held, or asked for a change, while that was checked: the person got there first.
      if (r.then?.[0] !== step || r.state === 'queued' || r.state === 'working') return;
      // Looked at again with nothing awaited after it: a person may have started a step in this folder meanwhile.
      this.folderFree({ id: r.id, toilProject: r.toilProject, item: r.item, mode: step }, 'start this step');
      delete r.then;
      const next = this.create({ toilProject: r.toilProject, item, mode: step, adapter, waiting: 'slot', repo, findings, follows: r.id, ...(r.round ? { round: r.round } : {}), ...(r.consent ? { consent: r.consent } : {}), ...(rest.length ? { then: rest } : {}) });
      this.note(r, 'note', story ? `${stepWord(step)} started from the approved story, ${next.id}.` : `Went straight on to ${stepWord(step)}, ${next.id}, as the person chose when they started it.`);
      this.save(r, 'proposal', r.state, story ? `${stepWord(step)} started from the approved story.` : `Went straight on to ${stepWord(step)}.`);
      this.supersede(next);
    } catch (e) {
      stop(e instanceof AssignError ? `${e.message} ${e.fix}` : e instanceof Error ? e.message : String(e));
    }
  }

  /** Nothing more happens without a press: no later step, and nothing the yes at the start had covered. */
  private noFurther(r: AssignmentRecord) {
    delete r.then;
    if (r.consent?.covers) r.consent = { at: r.consent.at };
  }

  /**
   * Approves a story on the yes given at the start. Anything that would have made a person look twice hands it back to
   * them: a Refine that didn't get there, a gap left in the text, a write toil refused, or an item that changed meanwhile.
   */
  private async approveForThem(r: AssignmentRecord) {
    let why = r.stop?.message ?? (r.summary && r.summary.outcome !== 'done' && r.summary.outcome !== 'partial' ? 'The agent said it could not finish.' : null);
    if (!why) {
      // Judged before it is written: a story that falls short is never put on the ticket unseen.
      await this.judging.get(r.id);
      const c = r.rulesCheck;
      const missed = c?.state === 'read' ? rulesCheckTally(c).missed : [];
      if (c?.state === 'failed') why = `It couldn't be checked against the ticket rules. ${c.message ?? ''}`.trim();
      else if (missed.length) why = `It misses ${missed.length === 1 ? 'a ticket rule' : `${missed.length} ticket rules`}: ${missed.map((v) => `"${v.name}"`).join(', ')}.`;
    }
    // Approving now would agree to the old text, with the new one nowhere but here.
    if (!why && !rewriteOf(r) && r.proposals.some((p) => p.item === r.item && pending(p) && byHand(p))) why = `The agent gave no toil command for this change, so it is yours to put in ${trackerName(this.item(r.toilProject, r.item).source.area)}.`;
    // Someone changed it, stopped it or approved it while it was checked: that press decides.
    if (r.approved || r.state === 'queued' || r.state === 'working' || !r.consent?.covers?.includes('story')) return;
    if (!why) {
      try {
        this.unread.add(r.id);
        await this.approve(r.id).finally(() => this.unread.delete(r.id));
        if (!r.approved) why = rewriteOf(r)?.outcome?.message ?? 'The story could not be written.';
      } catch (e) {
        why = e instanceof AssignError ? `${e.message} ${e.fix}` : e instanceof Error ? e.message : String(e);
      }
    }
    if (!why) return;
    if (r.consent) r.consent = { ...r.consent, covers: r.consent.covers?.filter((c) => c !== 'story') ?? [] };
    r.held = { step: 'plan', why: `the story needs you. ${why}`, at: this.o.now() };
    this.note(r, 'note', `The story wasn't approved on the yes given at the start: ${why}`);
    this.settle(r, 'The story waits for you.');
  }

  /** What a Verify leads to on the yes given at the start: a passing one is committed, and one that found something goes back to be built again. */
  private async verified(r: AssignmentRecord) {
    const covers = r.consent?.covers ?? [];
    if (r.stop || r.questions.length || !r.summary) return;
    if (r.summary.outcome === 'done') return covers.includes('commit') ? this.commitForThem(r) : undefined;
    if (r.summary.outcome !== 'partial' || !covers.includes('rebuild')) return;
    const round = (r.round ?? 0) + 1;
    if (round > MAX_REBUILDS) return this.heldAt(r, 'implement', `Verify still finds something after ${MAX_REBUILDS} rebuilds.`);
    try {
      this.usable(r.adapter!, 'implement');
      const item = this.item(r.toilProject, r.item);
      const findings = await this.ready(r.toilProject, item, 'implement', r.repo, true, r.id, undefined, r.adapter);
      // Asked for a change, or closed, while that was checked: the person got there first, and closing took the yes away.
      if (r.state === 'queued' || r.state === 'working' || !r.consent?.covers?.includes('rebuild')) return;
      this.folderFree({ id: r.id, toilProject: r.toilProject, item: r.item, mode: 'implement' }, 'start this step');
      const next = this.create({ toilProject: r.toilProject, item, mode: 'implement', adapter: r.adapter, waiting: 'slot', repo: r.repo, findings, follows: r.id, round, consent: r.consent!, then: ['verify'] });
      this.note(r, 'note', `Sent what it found back to ${stepWord('implement')}, ${next.id} (${round} of at most ${MAX_REBUILDS}).`);
      this.save(r, 'proposal', r.state, `Sent back to ${stepWord('implement')}.`);
      this.supersede(next);
    } catch (e) {
      this.heldAt(r, 'implement', e instanceof AssignError ? `${e.message} ${e.fix}` : e instanceof Error ? e.message : String(e));
    }
  }

  /** What the item's last Verify found, for an Implement that comes after it: null where it passed, or nothing was verified since the last build. */
  private foundText(r: AssignmentRecord): string | null {
    const last = [...this.records.values()].filter((o) => o.id !== r.id && o.toilProject === r.toilProject && o.item === r.item && o.createdAt <= r.createdAt && (o.mode === 'verify' || o.mode === 'implement') && o.state !== 'failed').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (last?.mode !== 'verify' || !last.summary || last.summary.outcome === 'done') return null;
    return [last.summary.text, ...(last.report?.parts.map((p) => p.text) ?? [])].filter(Boolean).join('\n\n') || null;
  }

  /** Commits a change that Verify passed, on the yes given at the start: only one whose every line the card shows, as a press would. */
  private async commitForThem(r: AssignmentRecord) {
    if (!r.branch?.files.length) return;
    try {
      await this.commitChange(r, 'Committed on the yes given at the start');
    } catch (e) {
      const why = e instanceof AssignError ? `${e.message} ${e.fix}` : e instanceof Error ? e.message : String(e);
      r.held = { step: 'commit', why, at: this.o.now() };
      this.note(r, 'error', `Not committed: ${why}`);
      this.save(r, 'proposal', r.state, 'The change waits for you to commit it.');
    }
  }

  /** The plan a run that went straight on works from, unless a newer one has been written since. */
  private plannedFor(r: AssignmentRecord): Plan | null {
    const newer = [...this.records.values()].some((x) => x.toilProject === r.toilProject && x.item === r.item && writesPlan(x) && x.plan?.text && x.createdAt > r.createdAt);
    return newer ? null : (this.records.get(r.follows!)?.plan ?? null);
  }

  /** Ends a straight run short of a step, keeping why, so its card says it rather than just not going on. */
  private heldAt(r: AssignmentRecord, step: Step, why: string) {
    this.noFurther(r);
    r.held = { step, why, at: this.o.now() };
    this.note(r, 'note', `Stopped before ${stepWord(step)}: ${why}`);
    this.save(r, 'proposal', r.state, `Stopped before ${stepWord(step)}.`);
  }

  /** Starts an assignment that waits for this: a renewed step that runs code, which needs its own yes to the sandbox. */
  async start(id: string, adapter?: AssignAdapter, consent?: boolean, repo?: string, approves = false): Promise<Assignment> {
    const r = this.mutable(id);
    if (r.state !== 'queued' || r.waiting !== 'start') throw new AssignError(`Run ${id} isn't waiting for Start: it is ${r.state}.`, 'Only a renewed run of a step that runs code waits for a person to start it.', 409);
    const chosen = adapter ?? r.adapter;
    if (!chosen) throw new AssignError('Choose an agent to start this run.', 'Pick Claude, Copilot or Codex in the dialog, then press Start.');
    if (!ADAPTERS.includes(chosen)) throw new AssignError(`${String(chosen)} isn't an adapter.`, 'Choose claude, copilot or codex.');
    this.usable(chosen, r.mode);
    // The repository the person picked on the Start form, where the run named none.
    r.repo = await this.repoOf(r.toilProject, r.mode, r.repo ?? repo, Boolean(r.rules?.length));
    r.findings = await this.ready(r.toilProject, this.item(r.toilProject, r.item), r.mode, r.repo, consent === true, r.id, r.then, chosen);
    this.folderFree(r, 'press Start again');
    // The Start form says so where nobody has approved the story yet, as a first start's does.
    if (approves && r.mode === 'implement' && !storyApproved(this.runsOf(r.toilProject, r.item))) r.approved = this.approval('read');
    this.agreed(r);
    if (worksInCode(r.mode)) r.consent = { at: this.o.now() };
    r.adapter = chosen;
    r.waiting = 'slot';
    this.note(r, 'note', `Started by a person in Toil UI, on ${ADAPTER_NAME[chosen]}.`);
    this.supersede(r);
    this.save(r, 'state', r.state, 'Started by a person; waiting for a free slot.');
    this.pump();
    return this.summary(r);
  }

  /**
   * Answers the question a run stopped on (#697): the same assignment queues again, with the question and the answer in
   * its prompt (or in the adapter's own session, where it keeps one). The press that sends the answer is the press that
   * starts the run again, sandbox included, and the card says so beside it.
   */
  answer(id: string, text: unknown): Assignment {
    const r = this.mutable(id);
    if (!r.ask || r.ask.answer) throw new AssignError(`Run ${id} isn't waiting on an answer.`, 'Only a run that stopped on a question takes one.', 409);
    if (typeof text !== 'string' || !text.trim()) throw new AssignError('Write an answer first.', 'Send { "id": "<assignment id>", "text": "<your answer>" }.');
    if (text.length > MAX_ANSWER) throw new AssignError(`An answer is at most ${MAX_ANSWER} characters.`, 'Shorten it; the agent can ask again.');
    if (!r.adapter) throw new AssignError('That run has no agent to start again on.', 'Send the item to an agent again, choosing one.');
    this.usable(r.adapter, r.mode);
    this.folderFree(r, 'send your answer');
    const at = this.o.now();
    r.answered = [...(r.answered ?? []), { ...r.ask, answer: { text: text.trim(), at } }];
    r.ask = null;
    const previous = r.state;
    r.state = 'queued';
    r.waiting = 'slot';
    r.endedAt = null;
    r.live = null;
    r.runs = (r.runs ?? 1) + 1;
    this.note(r, 'note', 'A person answered the question in Toil UI, and the run starts again with the answer.', text.trim());
    this.save(r, 'state', previous, 'Answered; waiting for a free slot.');
    this.pump();
    return this.summary(r);
  }

  /**
   * Answers a Refine's interview, one answer a question: the suggestion as it was, the person's own words, or "I don't
   * know". The same assignment queues again with every answer in its prompt, fenced as the person's own words. One press,
   * one form: an answer left out is "I don't know", never a refusal.
   */
  interview(id: string, answers: unknown): Assignment {
    const r = this.mutable(id);
    if (!r.interview || r.interview.answers) throw new AssignError(`Run ${id} isn't waiting on an interview.`, 'Only a Refine run that stopped on its questions takes answers.', 409);
    if (!Array.isArray(answers)) throw new AssignError('Send one answer a question.', 'Send { "id": "<assignment id>", "answers": [{ "kind": "accept" | "edit" | "unknown", "text": "…" }, …] }.');
    const items: InterviewAnswer[] = r.interview.questions.map((q, i) => {
      const a = answers[i] as Partial<InterviewAnswer> | undefined;
      const kind = a?.kind === 'accept' || a?.kind === 'edit' ? a.kind : 'unknown';
      const text = typeof a?.text === 'string' ? a.text.trim() : '';
      if (text.length > MAX_INTERVIEW_ANSWER) throw new AssignError(`An answer is at most ${MAX_INTERVIEW_ANSWER} characters.`, 'Shorten it; the agent can ask again.');
      // Accepting a suggestion that isn't there, or editing to nothing, is "I don't know": the agent is never handed an empty answer as settled.
      if (kind === 'accept') return q.suggestion ? { kind, text: q.suggestion } : { kind: 'unknown', text: '' };
      if (kind === 'edit') return text ? { kind, text } : { kind: 'unknown', text: '' };
      return { kind: 'unknown', text: '' };
    });
    if (!r.adapter) throw new AssignError('That run has no agent to start again on.', 'Send the item to an agent again, choosing one.');
    this.usable(r.adapter, r.mode);
    const at = this.o.now();
    const round = { ...r.interview, answers: { items, at } };
    r.interviewed = [...(r.interviewed ?? []), round];
    r.interview = null;
    const previous = r.state;
    r.state = 'queued';
    r.waiting = 'slot';
    r.endedAt = null;
    r.live = null;
    r.runs = (r.runs ?? 1) + 1;
    this.note(r, 'note', 'A person answered the interview in Toil UI, and the run starts again with the answers.', round.questions.map((q, i) => `${i + 1}. ${q.question}\n   ${answerWords(q, items[i]!)}`).join('\n'));
    this.save(r, 'state', previous, 'Answered; waiting for a free slot.');
    this.pump();
    return this.summary(r);
  }

  /**
   * Writes to a run's agent (`sayTo` says what that does, or why not). While it works, the message goes into its inbox
   * and waits there until the agent has it. Otherwise the same assignment queues again to do what the message asks,
   * with what it made before in its prompt. The press that sends it is the press that starts the run again, sandbox
   * included, as an answer's is. Everything here happens at once, so a message sent as a run ends finds it either
   * still working (and is then read, or marked missed) or ended (and then starts it again), never in between.
   */
  say(id: string, text: unknown): Assignment {
    const r = this.mutable(id);
    if (typeof text !== 'string' || !text.trim()) throw new AssignError('Write a message first.', 'Send { "id": "<assignment id>", "text": "<your message>" }.');
    if (text.trim().length > MAX_SAID) throw new AssignError(`A message is at most ${MAX_SAID} characters.`, 'Shorten it, or send it in parts.');
    const to = sayTo(r);
    if ('refused' in to) throw new AssignError(to.refused, to.fix, 409);
    if ((r.said ?? []).filter((s) => s.state === 'waiting').length >= MAX_WAITING_SAID) throw new AssignError(`${MAX_WAITING_SAID} messages already wait for this agent.`, 'Wait until it has read them, then write again.', 409);
    if (to.does !== 'now') this.reopen(r);
    const said: Said = { id: this.o.newId(), at: this.o.now(), text: text.trim(), state: 'waiting' };
    r.said = [...(r.said ?? []), said];
    this.note(r, 'you', said.text);
    this.inboxes.get(r.id)?.put({ id: said.id, text: said.text });
    if (to.does === 'now') {
      this.save(r, 'said', r.state, 'A person wrote to the agent.');
      return this.summary(r);
    }
    this.note(r, 'note', to.does === 'retry' ? 'The run tries again with that message.' : 'The run starts again to make that change.');
    const previous = r.state;
    r.changing = { from: previous as 'needs-you' | 'done' | 'failed', ...(to.does === 'retry' && r.stop ? { why: r.stop.message } : {}) };
    r.state = 'queued';
    r.waiting = 'slot';
    r.endedAt = null;
    r.stop = null;
    r.live = null;
    r.runs = (r.runs ?? 1) + 1;
    this.save(r, 'state', previous, to.does === 'retry' ? 'Trying again with your message; waiting for a free slot.' : 'Asked for a change; waiting for a free slot.');
    this.pump();
    return this.summary(r);
  }

  /** One agent at a time in a task's folder: two would write over each other. */
  private folderFree(r: Pick<AssignmentRecord, 'id' | 'toilProject' | 'item' | 'mode'>, then: string) {
    if (!worksInCode(r.mode)) return;
    const other = [...this.records.values()].find((x) => x.id !== r.id && x.toilProject === r.toilProject && x.item === r.item && worksInCode(x.mode) && (x.state === 'working' || x.state === 'queued'));
    if (other) throw new AssignError(`An agent is already working in this item's folder (${stepWord(other.mode)}).`, `Wait for it to finish, or stop it from its card, then ${then}.`, 409);
  }

  /** What only the queue can see before a finished or failed run starts again on a message; refused where it can't. */
  private reopen(r: AssignmentRecord) {
    if (!r.adapter) throw new AssignError('That run has no agent to start again on.', 'Send the item to an agent again, choosing one.');
    this.usable(r.adapter, r.mode);
    if ([...this.applying].some((k) => k.startsWith(`${r.id}/`))) throw new AssignError('Something on this card is being applied now.', 'Wait for it to finish, then send your message.', 409);
    const word = stepWord(r.mode);
    const others = [...this.records.values()].filter((x) => x.id !== r.id && x.toilProject === r.toilProject && x.item === r.item);
    const newer = others.find((x) => x.mode === r.mode && Boolean(x.rules?.length) === Boolean(r.rules?.length) && x.createdAt > r.createdAt);
    if (newer) throw new AssignError(`A newer ${word} of this item took this one's place.`, `Open the newer ${word} and write to its agent.`, 409);
    this.folderFree(r, 'send your message');
    this.item(r.toilProject, r.item);
  }

  /** A run's inbox, holding what already waits; each message is marked read once, when the agent has it. */
  private inboxFor(r: AssignmentRecord): Inbox {
    const inbox = new Inbox((id) => {
      const s = r.said?.find((x) => x.id === id);
      if (s?.state !== 'waiting') return;
      s.state = 'read';
      this.save(r, 'said', r.state, 'The agent has your message.');
    });
    for (const s of r.said ?? []) if (s.state === 'waiting') inbox.put({ id: s.id, text: s.text });
    this.inboxes.set(r.id, inbox);
    return inbox;
  }

  /** Closes a run's inbox as it ends: what the agent never read is missed, and its card says so. */
  private missed(r: AssignmentRecord) {
    this.inboxes.get(r.id)?.close();
    this.inboxes.delete(r.id);
    const lost = (r.said ?? []).filter((s) => s.state === 'waiting');
    for (const s of lost) s.state = 'missed';
    if (lost.length) this.note(r, 'note', `The run ended before the agent read ${lost.length === 1 ? 'your last message' : `your last ${lost.length} messages`}. Send ${lost.length === 1 ? 'it' : 'them'} again if you still want it done.`);
  }

  /**
   * How a run that stopped short leaves its record. One that was making a change a person asked for goes back to where it
   * stood, with what it had made and why the change wasn't: a change that failed is no reason to lose the first answer.
   * A change to the code that had started is left failed, since its folder may hold half of it.
   */
  private stopped(r: AssignmentRecord, stop: Stop, started: boolean) {
    // A run that failed goes no further, on a retry either: that starts this step alone, as a stop does.
    if (r.then?.length) this.note(r, 'note', `It won't go on to ${stepsNamed(r.then)}: this run stopped short.`);
    this.noFurther(r);
    const from = r.changing?.from;
    r.changing = null;
    r.waiting = null;
    if (from && from !== 'failed' && !(started && worksInCode(r.mode))) {
      r.stop = { ...stop, message: `The change wasn't made. ${stop.message} What the agent made before is still here.` };
      r.state = settledState({ ...r, stop: null });
      return;
    }
    r.stop = stop;
    r.state = stop.reason === 'injection' ? 'needs-you' : 'failed';
  }

  /** The agent's live line, as the card shows it. */
  private live(r: AssignmentRecord, line: string) {
    r.live = line.replace(/\s+/g, ' ').trim().slice(0, MAX_LIVE) || null;
    if (r.live) this.note(r, 'activity', `Now: ${r.live}`);
  }

  /**
   * The rewrite the newest Refine of an item proposed, as text, for a Plan of the same item: the plan builds on it rather
   * than drafting acceptance criteria again. A dismissed rewrite was turned down, so it counts for nothing.
   */
  private refinedText(r: AssignmentRecord): string | null {
    const last = [...this.records.values()]
      .filter((o) => o.id !== r.id && o.toilProject === r.toilProject && o.item === r.item && o.mode === 'refine' && !o.rules?.length)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .find((o) => o.proposals.some((p) => p.item === r.item && p.status !== 'dismissed' && !p.id.endsWith(PLAN_PROPOSAL)));
    const p = last?.proposals.find((x) => x.item === r.item && x.status !== 'dismissed' && !x.id.endsWith(PLAN_PROPOSAL));
    if (!p) return null;
    const fields = Object.entries(p.input ?? {})
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}:\n${typeof v === 'string' ? v : JSON.stringify(v, null, 2)}`);
    if (!fields.length && p.note) fields.push(p.note);
    return [`${p.status === 'applied' ? 'Applied' : 'Proposed, not applied yet'}: ${p.title}`, ...fields].join('\n\n');
  }

  /** A step's work, idle: what commit, push and keeping a plan all need. */
  private idle(id: string, what: string): AssignmentRecord {
    const r = this.mutable(id);
    if (this.running.has(id) || r.state === 'queued') throw new AssignError(`Run ${id} is ${r.state}, so there is nothing to ${what} yet.`, 'Wait for the run to finish, or stop it.', 409);
    return r;
  }

  /** Commits what the agent changed in the task's worktree, exactly as the diff shows it: on a person's press (#697), or their yes at the start (`commitForThem`). */
  async commit(id: string, message?: string): Promise<Assignment> {
    const r = this.idle(id, 'commit');
    if (message !== undefined && message !== commitMessage(this.item(r.toilProject, r.item), this.restsOn(r).evidence)) throw new AssignError('What the commit would say has changed since the card showed it.', 'Read the message on the card again, then press Commit.', 409);
    return this.commitChange(r, 'A person committed the change');
  }

  private async commitChange(r: AssignmentRecord, who: string): Promise<Assignment> {
    if (!this.o.commit) throw new AssignError("This Toil UI can't commit: it has no copy of the code.", 'Start toil-ui with its cache.', 404);
    if (!r.branch?.files.length) throw new AssignError('That run changed no file, so there is nothing to commit.', 'Read its summary for what it did instead.', 409);
    if (r.branch.cut || r.branch.hidden.length || r.branch.diff === null) throw new AssignError("Part of the change isn't shown here, so Toil UI won't commit it unread.", `Look at the folder yourself (${r.branch.folder}) and commit there with your own git.`, 409);
    r.branch = await this.act(r, 'commit', () => this.o.commit!(this.summary(r), this.item(r.toilProject, r.item)));
    this.note(r, 'note', `${who}, on ${r.branch.name} in Toil UI.`, r.branch.commits?.at(-1)?.commit ?? undefined);
    if (r.held?.step === 'commit') r.held = null;
    this.save(r, 'proposal', r.state, `Committed on ${r.branch.name}.`);
    this.shareBranch(r);
    return this.summary(r);
  }

  /** Pushes the task's branch to the remote its card shows: only on a person's press, with the person's own git (#697). */
  async push(id: string): Promise<Assignment> {
    const r = this.idle(id, 'push');
    if (!this.o.push) throw new AssignError("This Toil UI can't push: it has no copy of the code.", 'Start toil-ui with its cache.', 404);
    if (!r.branch?.commits?.length) throw new AssignError('Nothing is committed on that branch yet.', 'Press Commit first, once you have read the change.', 409);
    if (r.branch.files.length) throw new AssignError("The folder holds changes that aren't committed, so the push would leave them behind.", 'Press Commit first, or look at the folder yourself.', 409);
    const before = r.branch.pushed?.at ?? null;
    r.branch = await this.act(r, 'push', () => this.o.push!(this.summary(r)));
    if ((r.branch.pushed?.at ?? null) === before) {
      // Nothing was pushed: where it would go wasn't what the card showed. The card shows it now, and the press is asked again.
      this.save(r, 'proposal', r.state, 'Where the branch would be pushed is on the card now.');
      throw new AssignError(`Nothing was pushed yet: the card hadn't shown where ${r.branch.name} would go.`, `It would go to ${r.branch.remote ?? 'an address Toil UI could not read'}. Read the address on the card, then press Push again.`, 409);
    }
    this.note(r, 'note', `A person pushed ${r.branch.name} in Toil UI.`, r.branch.pushed?.remote);
    this.save(r, 'proposal', r.state, `Pushed ${r.branch.name}.`);
    this.shareBranch(r);
    return this.summary(r);
  }

  /**
   * A task's steps share one folder and one branch, so a commit or a push pressed on one step's card is true of the
   * others too: each takes the branch as it now stands (found on a live run, #697: Implement's card still said "not pushed"
   * after Verify's card pushed, and refused to open the pull request).
   */
  private shareBranch(r: AssignmentRecord): void {
    if (!r.branch) return;
    for (const x of this.records.values()) {
      if (x.id === r.id || x.toilProject !== r.toilProject || x.item !== r.item || !x.branch || x.branch.name !== r.branch.name || x.branch.folder !== r.branch.folder) continue;
      x.branch = { ...r.branch };
      this.save(x, 'proposal', x.state, `${r.branch.name} changed from another step's card.`);
    }
  }

  /**
   * A run's branch, with what the task's other steps already know of it: a run only sees that the branch is ahead, not
   * when a person committed it or where they pushed it, and another step's card recorded both.
   */
  private knownBranch(r: AssignmentRecord, branch: Branch | null): Branch | null {
    const head = branch?.commits?.at(-1)?.commit;
    if (!branch || !head) return branch;
    for (const x of this.records.values()) {
      if (x.id === r.id || x.toilProject !== r.toilProject || x.item !== r.item || !x.branch || x.branch.name !== branch.name || x.branch.folder !== branch.folder) continue;
      if (x.branch.commits?.at(-1)?.commit === head) return { ...branch, commits: x.branch.commits, pushed: branch.pushed ?? x.branch.pushed };
    }
    return branch;
  }

  /** Keeps a plan that isn't where the toil project keeps plans privately instead: only on this press, never quietly (#697). */
  async keepPlan(id: string): Promise<Assignment> {
    const r = this.idle(id, 'keep');
    if (!this.o.keepPlan) throw new AssignError("This Toil UI keeps no plans of its own.", 'Start toil-ui with its cache.', 404);
    if (!r.plan?.text) throw new AssignError('That run wrote no plan.', 'Send the item for its Plan step again.', 409);
    r.plan = await this.act(r, 'keep', () => this.o.keepPlan!(this.summary(r), this.item(r.toilProject, r.item)));
    // The proposal that would have put it on the work item is settled by this choice.
    for (const p of r.proposals) if (p.id.endsWith(PLAN_PROPOSAL) && pending(p)) p.status = 'dismissed';
    this.note(r, 'note', `A person kept the plan privately in Toil UI (${r.plan.name}).`);
    this.settle(r, 'Plan kept privately.');
    return this.summary(r);
  }

  /** One press at a time per assignment and action, so a second tab can't commit or push twice. */
  private async act<T>(r: AssignmentRecord, what: string, run: () => Promise<T>): Promise<T> {
    const key = `${r.id}/${what}`;
    if (this.applying.has(key)) throw new AssignError(`That ${what} is running now.`, 'Wait for it to finish; the card says what came of it.', 409);
    this.applying.add(key);
    try {
      return await run();
    } finally {
      this.applying.delete(key);
    }
  }

  /** Stops a run, or takes a queued assignment off the queue. */
  cancel(id: string): Assignment {
    const r = this.mutable(id);
    const run = this.running.get(id);
    // Stop means all of it: a retry later is a new decision about this step alone.
    if (run || r.state === 'queued') this.noFurther(r);
    if (run && this.held.delete(id)) {
      this.running.delete(id);
      this.missed(r);
      this.end(r, 'failed', { reason: 'cancelled', message: 'Stopped by a person in Toil UI.', fix: null });
      this.pump();
      return this.summary(r);
    }
    if (run) {
      run.abort('cancelled');
      return this.summary(r);
    }
    if (r.state !== 'queued') throw new AssignError(`Run ${id} is ${r.state}, so there is nothing to stop.`, 'Only a queued or working run can be stopped.', 409);
    this.missed(r);
    this.halt(r, { reason: 'cancelled', message: 'Taken off the queue by a person before it started.', fix: null }, false);
    return this.summary(r);
  }

  /** Runs one pending proposal through toil's write gate and records what came of it. */
  async apply(id: string, proposalId: string): Promise<Assignment> {
    const r = this.mutable(id);
    const p = r.proposals.find((x) => x.id === proposalId);
    if (!p) throw new AssignError(`Run ${id} has no proposal ${proposalId}.`, 'Reload it; its proposals are listed in its drawer on the board.', 404);
    this.settledFor(r, 'apply');
    if (p.status === 'applied') throw new AssignError(`That proposal was applied ${p.outcome?.at ?? 'already'}.`, 'Nothing to do: it is in the tracker.', 409);
    if (p.status === 'dismissed') throw new AssignError('That proposal was dismissed.', 'Send the item to an agent again for a fresh proposal.', 409);
    if (!p.command || !p.input) throw new AssignError("toil has no command for this proposal, so there is nothing to apply here.", p.note ?? 'Make the change by hand.');
    // A rewrite that still holds a placeholder would write it into the item; the card says so, and this holds to it.
    // A pull request for a branch nobody pushed would be refused by the host, less plainly than this.
    if (r.branch && !r.branch.pushed && /\bpr create$|\bpull-request create$/.test(p.command)) throw new AssignError(`${r.branch.name} isn't pushed yet, so there is nothing to open a code review from.`, 'Commit and push the branch from this card first.', 409);
    const gaps = proposalGaps(p);
    if (gaps.length) throw new AssignError(`That rewrite still has ${gaps.length === 1 ? 'a gap' : `${gaps.length} gaps`} to fill (${gaps.join('; ')}), so it isn't applied.`, 'Answer the questions in the tracker and ask for a new rewrite, or dismiss this one.', 409);
    if (!p.basedOn && this.o.takes?.(p.command)) return this.changed(r, p, this.o.now(), true);
    const key = `${id}/${proposalId}`;
    if (this.applying.has(key)) throw new AssignError('That proposal is being applied now.', 'Wait for it to finish; its card says what came of it.', 409);
    this.applying.add(key);
    let envelope: Envelope;
    try {
      envelope = await this.o.apply(this.summary(r), p);
    } finally {
      this.applying.delete(key);
    }
    const at = this.o.now();
    if (!envelope.ok && envelope.error.code === 'CHANGED_SINCE_READ') return this.changed(r, p, at);
    p.status = envelope.ok ? 'applied' : 'failed';
    delete p.changed;
    p.outcome = envelope.ok
      ? { at, ok: true, message: `Applied with toil ${p.command}.` }
      : { at, ok: false, message: `${envelope.error.message}${envelope.error.fix ? ` ${envelope.error.fix}` : ''}`, code: envelope.error.code };
    // The plan's own proposal (#697): applied, the plan is where the toil project keeps plans; refused, the card says why and offers to keep it privately.
    if (p.id.endsWith(PLAN_PROPOSAL) && r.plan) r.plan = { ...r.plan, waiting: envelope.ok ? null : `The plan isn't on the work item: ${p.outcome.message}` };
    this.note(r, 'proposal', `${envelope.ok ? 'Applied' : 'Tried to apply'}: ${p.title}`, p.outcome.message);
    const story = envelope.ok && isStory(r) && rewriteOf(r)?.id === p.id;
    if (story) this.approved(r);
    this.settle(r, `${envelope.ok ? 'Applied' : 'Apply failed'}: ${p.title}`);
    if (story) await this.afterApproval(r);
    return this.summary(r);
  }

  /**
   * A person approves a refined story (the maintainer's call, 2026-12-23): the one point where it is agreed, so whoever
   * plans it knows it is settled. Where the Refine rewrote it, applying the rewrite is the approval, through toil's write
   * gate as ever, and a refused one approves nothing. Where it changed nothing, or its rewrite was dismissed, this
   * approves the story as the tracker has it. Plan starts from here when the person chose that, and never before.
   */
  async approve(id: string): Promise<Assignment> {
    const r = this.mutable(id);
    if (!isStory(r)) throw new AssignError(`Run ${id} didn't refine a story, so there is none to approve.`, 'Only a Refine ends in a story to approve.', 409);
    this.settledFor(r, 'approve');
    if (r.approved) throw new AssignError(`That story was approved ${r.approved.at}.`, 'Nothing to do: it is ready to plan.', 409);
    if ((r.ask && !r.ask.answer) || (r.interview && !r.interview.answers)) throw new AssignError('The agent still has questions about this story.', 'Answer them first; the story to approve comes back after that.', 409);
    if (r.state === 'failed') throw new AssignError('That Refine failed, so there is no story to approve.', 'Run it again, or start Plan yourself.', 409);
    const rewrite = rewriteOf(r);
    if (rewrite && (pending(rewrite) || rewrite.status === 'failed')) return this.apply(id, rewrite.id);
    this.approved(r);
    this.settle(r, 'Story approved.');
    await this.afterApproval(r);
    return this.summary(r);
  }

  /** The stories being approved now on a yes given before anyone could read them. */
  private readonly unread = new Set<string>();

  private approval(how: Approval['how']): Approval {
    const by = this.o.person?.();
    return { at: this.o.now(), ...(by ? { by } : {}), how };
  }

  private approved(r: AssignmentRecord) {
    const auto = this.unread.has(r.id);
    r.approved = this.approval(auto ? 'ahead' : 'read');
    if (r.held?.step === 'plan') r.held = null;
    this.note(r, 'note', auto ? `Story approved on the yes ${r.approved.by ?? 'a person'} gave at the start: ready to plan.` : `Story approved by ${r.approved.by ?? 'a person'}: ready to plan.`);
  }

  /** The step the person chose to follow the approval, if any; the Refine gave its slot up long ago, so the queue is asked for one. */
  private async afterApproval(r: AssignmentRecord) {
    await this.goOn(r);
    this.pump();
  }

  /**
   * toil refused the proposal because the item changed in the tracker after
   * the agent read it, and wrote nothing (#667). The item is read again, so
   * the card shows what it holds now beside what the proposal sets, and the
   * proposal waits for a person again, based on that read: the next Apply is
   * theirs, made knowing what changed. Nothing is applied on its own. When the
   * item can't be read, the proposal keeps its old basedOn, so an Apply is
   * refused again rather than laid over a copy nobody has seen. `unbased`:
   * nothing was sent at all, because the proposal had no time to check
   * against, and the same read gives it one.
   */
  private async changed(r: AssignmentRecord, p: AssignedProposal, at: string, unbased = false): Promise<Assignment> {
    const tracker = trackerName(this.o.items(r.toilProject)?.find((i) => i.id === p.item)?.source.area ?? p.item.split(':')[0]);
    let fresh: WorkItem | null = null;
    let why = '';
    try {
      fresh = this.o.reread ? await this.o.reread(r.toilProject, p.item) : null;
    } catch (e) {
      why = ` ${e instanceof Error ? e.message : String(e)}`;
    }
    // A copy with no updated time can't be checked against, so it counts as not read: the old basis stays, and Apply stays refused.
    if (fresh && !fresh.updated) {
      fresh = null;
      why = ` It came back with no time it was last changed.`;
    }
    p.changed = { at, tracker, reread: fresh !== null, ...(unbased ? { unbased: true as const } : {}) };
    const first = unbased ? `Nothing was applied: Toil UI had no time to check it against ${tracker} for newer changes.` : 'Nothing was applied.';
    if (fresh) {
      p.status = 'pending';
      p.diff = proposalDiff(p, fresh);
      p.basedOn = fresh.updated;
      p.outcome = { at, ok: false, message: `${first} The table shows what ${tracker} holds now.` };
    } else {
      p.status = 'failed';
      p.outcome = { at, ok: false, message: `${first.slice(0, -1)}, and Toil UI couldn't read it again.${why} Apply again reads it first; nothing is written until it is read.` };
    }
    this.note(r, 'proposal', `${unbased ? 'Not checked yet' : 'Changed since the agent read it'}: ${p.title}`, p.outcome.message);
    this.settle(r, `${unbased ? `Not checked against ${tracker}` : `Changed in ${tracker}`}: ${p.title}`);
    return this.summary(r);
  }

  /** A proposal of a run that is under way again is about to be replaced, so nobody applies or dismisses it meanwhile. */
  private settledFor(r: AssignmentRecord, what: string) {
    if (r.state === 'working' || r.state === 'queued') throw new AssignError('The agent is working on this again now.', `Wait for it to finish, then ${what} what it comes back with; or stop it first.`, 409);
  }

  dismiss(id: string, proposalId: string): Assignment {
    const r = this.mutable(id);
    const p = r.proposals.find((x) => x.id === proposalId);
    if (!p) throw new AssignError(`Run ${id} has no proposal ${proposalId}.`, 'Reload it; its proposals are listed in its drawer on the board.', 404);
    this.settledFor(r, 'dismiss');
    if (!pending(p) && p.status !== 'failed') throw new AssignError(`That proposal is ${p.status}.`, 'Only a proposal still waiting can be dismissed.', 409);
    p.status = 'dismissed';
    // The story the next step was to follow is one they said no to: it goes no further, and the item is as it was before.
    if (p === rewriteOf(r)) this.noFurther(r);
    this.note(r, 'proposal', `Dismissed: ${p.title}`);
    this.settle(r, `Dismissed: ${p.title}`);
    return this.summary(r);
  }

  /**
   * Checks a Refine's rewrite against the ticket rules again, on a person's press: after a check failed, or the rules
   * changed since. Refused while one is running, or when there is no rewrite to check.
   */
  checkRewrite(id: string): Assignment {
    const r = this.mutable(id);
    if (!rewriteOf(r)) throw new AssignError(`Run ${id} has no rewrite of its item to check.`, 'Only a Refine that proposed a rewrite can be checked against the ticket rules.', 409);
    if (!this.o.checkRewrite) throw new AssignError("This Toil UI can't check a rewrite against the ticket rules.", 'Read the rewrite against them yourself before you apply it.', 404);
    if (r.rulesCheck?.state === 'checking') throw new AssignError('The rewrite is being checked against the ticket rules now.', 'Wait for it; the card says what came of it.', 409);
    void this.checkRules(r);
    return this.summary(r);
  }

  /** The rewrites being judged now, so a step that has to know the outcome waits for it instead of asking twice. */
  private readonly judging = new Map<string, Promise<void>>();

  private checkRules(r: AssignmentRecord): Promise<void> {
    const p = this.judgeRewrite(r).finally(() => this.judging.get(r.id) === p && this.judging.delete(r.id));
    this.judging.set(r.id, p);
    return p;
  }

  /** Judges the rewrite now on the item as last synced, keeping each step on the record so the card can say where it is. */
  private async judgeRewrite(r: AssignmentRecord): Promise<void> {
    const p = rewriteOf(r);
    if (!p || !this.o.checkRewrite) return;
    const item = this.o.items(r.toilProject)?.find((i) => i.id === r.item);
    const at = this.o.now();
    const set = (c: RulesCheck, message: string) => {
      // The rewrite was replaced while it was judged (a change a person asked for): the verdict is about text nobody has any more.
      if (rewriteOf(r) !== p) return;
      r.rulesCheck = c;
      this.save(r, 'proposal', r.state, message);
    };
    if (!item) return set({ proposal: p.id, state: 'failed', rules: 0, verdicts: [], by: null, at, message: `${r.item} isn't in Toil UI's last sync, so there was no item to lay the rewrite over.` }, 'The rewrite could not be checked.');
    set({ proposal: p.id, state: 'checking', rules: 0, verdicts: [], by: null, at, message: null }, 'Checking the rewrite against the ticket rules.');
    try {
      const j = await this.o.checkRewrite(r.toilProject, rewrittenItem(item, p.diff));
      if (rewriteOf(r) !== p) return;
      const notes = j.notes.length ? j.notes.join(' ') : null;
      this.note(r, 'note', j.rules === 0 ? 'The Toil project names no ticket rules, so the rewrite was not checked against any.' : `The rewrite was checked against ${j.rules === 1 ? 'the ticket rule' : `${j.rules} ticket rules`} by ${j.by}`, notes ?? undefined);
      set(j.rules === 0 ? { proposal: p.id, state: 'none', rules: 0, verdicts: [], by: null, at: j.at, message: null } : { proposal: p.id, state: 'read', rules: j.rules, verdicts: j.verdicts, by: j.by, at: j.at, message: notes }, 'The rewrite was checked against the ticket rules.');
    } catch (e) {
      const message = e instanceof Error ? `${e.message}${(e as { fix?: string }).fix ? ` ${(e as { fix?: string }).fix}` : ''}` : String(e);
      this.note(r, 'error', 'The rewrite could not be checked against the ticket rules', message);
      set({ proposal: p.id, state: 'failed', rules: 0, verdicts: [], by: null, at: this.o.now(), message }, 'The rewrite could not be checked.');
    }
  }

  /** A person has read the questions and the report: done, with any proposal left dismissed. */
  finish(id: string): Assignment {
    const r = this.mutable(id);
    if (r.state !== 'needs-you') throw new AssignError(`Run ${id} is ${r.state}, not waiting on you.`, 'Only a run that needs you can be marked reviewed.', 409);
    for (const p of r.proposals) if (pending(p)) p.status = 'dismissed';
    r.questions = [];
    this.noFurther(r);
    this.note(r, 'note', 'Marked reviewed by a person.');
    const previous = r.state;
    r.state = 'done';
    this.save(r, 'state', previous, 'Marked reviewed.');
    return this.summary(r);
  }

  // ---------------------------------------------------------------- inside

  private check(input: AssignRequest): AssignRequest {
    const r = (typeof input === 'object' && input !== null ? input : {}) as Partial<AssignRequest>;
    const shape = 'Send { "toilProject": "<name>", "item": "<owi id>", "mode": "refine", "adapter": "codex" }, with "repo" and "consent": true for implement and verify.';
    if (typeof r.toilProject !== 'string' || !r.toilProject) throw new AssignError('An assignment needs a Toil project.', shape);
    if (typeof r.item !== 'string' || !r.item) throw new AssignError('An assignment needs the OWI id of a work item.', shape);
    if (!MODES.includes(r.mode as never)) throw new AssignError(`${JSON.stringify(r.mode)} isn't a step.`, `Choose ${STEPS.map((s) => stepWord(s).toLowerCase()).join(', ')} or investigate.`);
    if (!ADAPTERS.includes(r.adapter as never)) throw new AssignError(`${JSON.stringify(r.adapter)} isn't an adapter.`, 'Choose claude, copilot or codex.');
    if (r.repo !== undefined && (typeof r.repo !== 'string' || !r.repo)) throw new AssignError('repo names one of the Toil project\'s repositories.', shape);
    if (r.standard !== undefined) {
      const ruleShape = 'Send "standard": { "standard": "<name>", "rule": "<id>" } for one ticket rule, or "rules": ["<id>", …] for several of one standard, with mode refine.';
      if (!ruleIds(r.standard)) throw new AssignError('standard names ticket rules by their standard and rule ids.', ruleShape);
      if (r.mode !== 'refine') throw new AssignError('Fixing an item to meet a ticket rule is a Refine.', ruleShape);
    }
    this.usable(r.adapter!, r.mode!);
    return r as AssignRequest;
  }

  /**
   * The ticket rules a fix is asked to meet (#657), as the AI agent judged them on the item's current text. One rule is
   * refused unless it was judged missed, since otherwise there is nothing known to fix: met, doesn't apply, unsure, or
   * not judged yet. Of several, the ones judged missed are kept, and the request is refused only when none is left.
   */
  private async rulesToFix(toilProject: string, item: WorkItem, ref: NonNullable<AssignRequest['standard']>): Promise<AssignedRule[]> {
    const ids = ruleIds(ref)!;
    if (!this.o.ruleFor) throw new AssignError("This Toil UI can't read ticket rules, so it can't ask for a fix to one.", 'Start toil-ui with its cache, or with --sample for the sample.', 404);
    const found = await Promise.all(ids.map((id) => this.o.ruleFor!(toilProject, item.id, ref.standard, id)));
    const missed = found.filter((f): f is RuleFound & { verdict: NonNullable<RuleFound['verdict']> } => f !== null && f.verdict?.verdict === 'missed');
    if (missed.length > 0) return missed.map((f) => ({ standard: f.standard, rule: f.rule, name: f.name, text: f.text, reason: f.verdict.reason, quote: f.verdict.quote, by: f.verdict.by }));
    const judgeFirst = 'Press Refine with AI agent on the item instead: it checks the ticket rules first, and only a rule judged missed on its current text can be fixed on its own.';
    if (ids.length > 1) throw new AssignError(`None of those ${ids.length} ticket rules of ${ref.standard} is judged missed on ${item.source.key}'s current text, so there is nothing known to fix.`, judgeFirst, 409);
    const one = found[0];
    if (!one) throw new AssignError(`${ref.standard}/${ids[0]} isn't one of this Toil project's ticket rules, so there is nothing to fix.`, 'Open the item again: its rows list the rules the Toil project names.', 409);
    if (!one.verdict) throw new AssignError(`"${one.name}" isn't judged on ${item.source.key}'s current text yet, so nothing is known to be missing.`, judgeFirst, 409);
    if (one.verdict.verdict === 'met') throw new AssignError(`${one.verdict.by} judged that ${item.source.key} already meets "${one.name}", so there is nothing to fix.`, 'Sync again if the item changed, then press Refine with AI agent, which checks it against the ticket rules again.', 409);
    if (one.verdict.verdict === 'na') throw new AssignError(`${one.verdict.by} judged that "${one.name}" doesn't apply to ${item.source.key}, so there is nothing to fix.`, 'Edit the rule under Settings, Ticket rules if it should apply.', 409);
    throw new AssignError(`${one.verdict.by} was unsure whether ${item.source.key} meets "${one.name}": ${one.verdict.reason}`, 'Only a rule judged missed can be fixed: read the item and the rule, and edit either if it is unclear.', 409);
  }

  /** Refuses an adapter that can't run here, or can't take this mode. */
  private usable(adapter: AssignAdapter, mode: Assignment['mode']) {
    const choice = this.o.runner.adapters().find((a) => a.name === adapter);
    if (choice?.problem) throw new AssignError(choice.problem, 'Set the adapter up under Settings, AI agent, or choose another.');
    // An agent with no sandbox here passes when it can work without one; the run is held to the Toil project's switch for that in `ready` and where it starts.
    if (worksInCode(mode) && choice?.implement && choice.bare == null) throw new AssignError(choice.implement, 'Choose an agent the dialog offers for this step, or plan or investigate instead.');
  }

  /** "Jira PAY-103" for an event, from the last sync; nothing where the sync doesn't hold the item, and the notice falls back to its id. */
  private itemName(r: Pick<AssignmentRecord, 'toilProject' | 'item'>): { itemName?: string } {
    const item = this.o.items(r.toilProject)?.find((i) => i.id === r.item);
    return item ? { itemName: `${sourceLabel(item.source.area)} ${item.source.key}` } : {};
  }

  private item(toilProject: string, id: string): WorkItem {
    const items = this.o.items(toilProject);
    if (!items) throw new AssignError(`Toil UI hasn't synced ${toilProject} yet, so the agent has no item to work on.`, 'Press Sync now in the Sync panel, then send it to an agent again.', 409);
    const item = items.find((i) => i.id === id);
    if (!item) throw new AssignError(`${toilProject} has no item ${id} in Toil UI's last sync.`, 'Sync the Toil project, or pick an item its board shows.', 404);
    return item;
  }

  private async repoFor(toilProject: string, name: string | undefined): Promise<RepoChoice> {
    const repos = await this.o.repos(toilProject);
    if (!repos.length) throw new AssignError(`${toilProject} lists no repository Toil UI can copy, so there is no code to work in.`, `Add one under Settings, Toil projects, then send it to an agent again.`);
    if (name === undefined) {
      if (repos.length === 1) return repos[0]!;
      throw new AssignError(`${toilProject} lists ${repos.length} repositories; say which one to work in.`, `Choose one of ${repos.map((r) => r.name).join(', ')}.`);
    }
    const hit = repos.find((r) => r.name === name);
    if (!hit) throw new AssignError(`${toilProject} has no repository ${name} Toil UI can copy.`, `Choose one of ${repos.map((r) => r.name).join(', ')}.`);
    return hit;
  }

  private create(o: Pick<Assignment, 'toilProject' | 'mode' | 'adapter' | 'waiting' | 'repo'> & Pick<Partial<Assignment>, 'renews' | 'history' | 'rules' | 'findings' | 'consent' | 'then' | 'follows' | 'round' | 'approved'> & { item: WorkItem }): AssignmentRecord {
    const at = this.o.now();
    const record: AssignmentRecord = {
      id: this.o.newId(),
      toilProject: o.toilProject,
      item: o.item.id,
      itemTitle: o.item.title,
      mode: o.mode,
      adapter: o.adapter,
      state: 'queued',
      waiting: o.waiting,
      repo: o.repo,
      createdAt: at,
      startedAt: null,
      endedAt: null,
      stop: null,
      report: null,
      questions: [],
      proposals: [],
      usage: null,
      startedOn: null,
      branch: null,
      ...(o.renews ? { renews: o.renews, history: o.history ?? null } : {}),
      ...(o.rules?.length ? { rules: o.rules } : {}),
      ...(o.findings?.length ? { findings: o.findings } : {}),
      ...(o.consent ? { consent: o.consent } : {}),
      ...(o.then?.length ? { then: o.then } : {}),
      ...(o.follows ? { follows: o.follows } : {}),
      ...(o.round ? { round: o.round } : {}),
      ...(o.approved ? { approved: o.approved } : {}),
      transcript: [],
    };
    const who = o.renews
      ? `Renewed by a person in Toil UI from ${o.renews}, on ${o.adapter ? ADAPTER_NAME[o.adapter] : 'an agent'}, to ${stepWord(o.mode).toLowerCase()}, with what that run left as context.`
      : o.follows
        ? `${this.records.get(o.follows)?.mode === 'refine' ? 'Started from the story approved in' : o.round && o.mode === 'implement' ? 'Sent back by' : 'Went straight on from'} ${o.follows}, on ${o.adapter ? ADAPTER_NAME[o.adapter] : 'an agent'}, to ${stepWord(o.mode).toLowerCase()}, as the person chose when they started it${o.consent ? `, on the yes they gave then (${o.consent.at})` : ''}.`
      : `Sent by a person in Toil UI to ${o.adapter ? ADAPTER_NAME[o.adapter] : 'an agent'}, to ${stepWord(o.mode).toLowerCase()}${o.rules?.length ? `, to meet ${rulesNamed(o.rules)}` : ''}${o.then?.length ? `, then ${o.mode === 'refine' ? 'on, once the story is approved,' : 'straight on'} to ${stepsNamed(o.then)}` : ''}${o.approved ? ', approving the story as it stood' : ''}${o.consent ? ', with their yes on the screen that said what its commands could reach' : ''}.`;
    record.transcript.push({ at, kind: 'note', title: who });
    this.records.set(record.id, record);
    this.save(record, 'created', null, who);
    return record;
  }

  private mutable(id: string): AssignmentRecord {
    const r = this.records.get(id);
    if (!r) throw new AssignError(`There is no agent run ${id}.`, 'Open the AI agents panel on the Toil project to see its runs.', 404);
    return r;
  }

  private note(r: AssignmentRecord, kind: TranscriptEntry['kind'], title: string, detail?: string) {
    const entry: TranscriptEntry = { at: this.o.now(), kind, title, ...(detail !== undefined ? { detail } : {}) };
    r.transcript.push(entry);
    // The first line, this note and the newest lines: MAX_TRANSCRIPT entries in all, so a line's number stops at the cap.
    if (r.transcript.length > MAX_TRANSCRIPT) r.transcript.splice(1, r.transcript.length - MAX_TRANSCRIPT + 1, { at: this.o.now(), kind: 'note', title: `Earlier lines were dropped: a transcript keeps the first line and the last ${MAX_TRANSCRIPT - 2}.` });
    this.tell(r, entry);
  }

  /**
   * A transcript line as it is written (#697), for a drawer that is open on the run: handed to whoever is listening now and
   * kept nowhere, with the last kept event's number, so a chatty run can't push a state change out of the kept events.
   */
  private tell(r: AssignmentRecord, entry: TranscriptEntry) {
    if (!this.listeners.size) return;
    const event: AssignmentEvent = { ...this.eventOf(r, 'line', r.state, entry.title), seq: this.seq, line: { n: r.transcript.length - 1, entry }, live: r.live ?? null };
    this.hand(event);
  }

  private eventOf(r: AssignmentRecord, kind: AssignmentEvent['kind'], previous: AssignState | null, message: string): AssignmentEvent {
    return {
      seq: this.seq,
      at: this.o.now(),
      id: r.id,
      toilProject: r.toilProject,
      item: r.item,
      kind,
      state: r.state,
      previous,
      message,
      itemTitle: r.itemTitle,
      ...this.itemName(r),
      adapter: r.adapter,
      stop: r.stop?.reason ?? null,
      pending: r.proposals.filter(pending).length,
      questions: r.questions.length + (r.ask && !r.ask.answer ? 1 : 0) + (r.interview && !r.interview.answers ? r.interview.questions.length : 0),
    };
  }

  private hand(event: AssignmentEvent) {
    for (const l of this.listeners) {
      try {
        l(event);
      } catch {
        // A listener that throws loses the event, never the assignment.
      }
    }
  }

  private save(r: AssignmentRecord, kind: AssignmentEvent['kind'], previous: AssignState | null, message: string) {
    this.o.keeper.save(r);
    this.seq++;
    const event = this.eventOf(r, kind, previous, message);
    this.events.push(event);
    if (this.events.length > KEEP_EVENTS) this.events.splice(0, this.events.length - KEEP_EVENTS);
    this.hand(event);
  }

  /** After a person acted on a proposal: needs you while anything waits, else done. */
  private settle(r: AssignmentRecord, message: string) {
    const previous = r.state;
    if (r.state === 'needs-you') r.state = settledState(r);
    this.save(r, previous === r.state ? 'proposal' : 'state', previous, message);
  }

  private end(r: AssignmentRecord, state: AssignState, stop: Stop | null) {
    const previous = r.state;
    r.state = state;
    r.waiting = null;
    r.endedAt = this.o.now();
    r.stop = stop;
    if (stop) this.note(r, stop.reason === 'injection' ? 'note' : 'error', stop.message, stop.fix ?? undefined);
    this.save(r, 'state', previous, stop?.message ?? (r.ask && !r.ask.answer ? `The agent asks: ${r.ask.question}` : r.interview && !r.interview.answers ? `The agent asks ${r.interview.questions.length === 1 ? 'a question' : `${r.interview.questions.length} questions`}.` : state === 'needs-you' ? 'Finished: proposals or questions wait on you.' : 'Finished.'));
  }

  /** Ends a run that stopped short, wherever that leaves it (`stopped`). `started`: the agent had begun. */
  private halt(r: AssignmentRecord, stop: Stop, started: boolean) {
    const previous = r.state;
    this.stopped(r, stop, started);
    r.endedAt = this.o.now();
    this.note(r, stop.reason === 'injection' ? 'note' : 'error', r.stop!.message, r.stop!.fix ?? undefined);
    this.save(r, 'state', previous, r.stop!.message);
  }

  /** Why a run was stopped from outside it, or null when nobody and nothing did. */
  private stopFor(why: unknown, minutes: number): Stop | null {
    if (why === 'time') return { reason: 'time', message: `Stopped at the time limit of ${minutes} minutes, before the agent finished.`, fix: 'Raise the limit under Limits in the AI agents panel, or send a smaller piece of the item.' };
    return why === 'cancelled' ? { reason: 'cancelled', message: 'Stopped by a person in Toil UI.', fix: null } : null;
  }

  /** Starts queued assignments, oldest first, while slots are free. */
  private pump() {
    const { concurrent } = this.o.settings();
    while (this.running.size < concurrent) {
      const next = [...this.records.values()].filter((r) => r.state === 'queued' && r.waiting === 'slot').sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
      if (!next) return;
      void this.run(next);
    }
  }

  /** Refuses a Plan or an Implement whose story nobody has approved, or whose newest Refine waits to be. */
  private agreed(r: AssignmentRecord) {
    if ((r.mode !== 'plan' && r.mode !== 'implement') || storyApproved(this.runsOf(r.toilProject, r.item))) return;
    throw new AssignError(`The story of ${this.item(r.toilProject, r.item).source.key} isn't approved, so ${stepWord(r.mode)} can't start.`, 'Refine it and approve what comes back, or start this step again from the board, where the press approves the story as it stands.', 409);
  }

  /**
   * The two things every Plan and Implement has behind it, asked as its agent is about to start: an approved story, and
   * the ticket rules met. Every way in ends here (a start, a renewal, a retry, a change, a run that waited its turn
   * overnight), so no new one can forget to ask. An answer is the exception: that run was let in, and only stopped to talk.
   */
  private gate(r: AssignmentRecord, item: WorkItem, goesOn: boolean): Promise<void> | null {
    if (goesOn || (r.mode !== 'plan' && r.mode !== 'implement')) return null;
    this.agreed(r);
    if (!this.o.rulesHeld) return null;
    return this.standards(r.toilProject, item, r.mode).then(({ stood }) => {
      if (stood) r.standards = stood;
      else delete r.standards;
    });
  }

  private async run(r: AssignmentRecord) {
    const controller = new AbortController();
    this.running.set(r.id, controller);
    const { timeLimitMinutes } = this.o.settings();
    const setTimer = this.o.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    const clearTimer = this.o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    const timer = setTimer(() => controller.abort('time'), timeLimitMinutes * 60_000);
    const previous = r.state;
    const goesOn = (r.answered?.at(-1)?.answer?.at ?? '') > (r.startedAt ?? '');
    let began = false;
    r.state = 'working';
    r.waiting = null;
    r.startedAt = this.o.now();
    r.endedAt = null;
    r.live = null;
    r.held = null;
    // A story written again is a story to approve again.
    if (isStory(r)) delete r.approved;
    this.note(r, 'note', `Started on ${r.adapter ? ADAPTER_NAME[r.adapter] : 'no adapter'}, with a time limit of ${timeLimitMinutes} minutes.`);
    const inbox = this.inboxFor(r);
    this.save(r, 'state', previous, 'Working.');
    try {
      // Before anything reads the item: the rules, the agent and what its proposals are based on all take this one copy.
      // Toil UI may have written the item since the last sync (the story just approved), and the tracker would refuse a
      // change based on the copy from before its own write. A stop ends the wait, not the sync, which others may be on.
      if (this.o.readBack && !(await orStopped(this.o.readBack(r.toilProject, r.item).catch(() => false), controller.signal))) {
        this.note(r, 'note', "The item couldn't be read back after Toil UI changed it", 'The agent starts on the copy from the last sync. A change it proposes is still checked against the tracker before it is applied.');
      }
      const item = this.item(r.toilProject, r.item);
      const gate = this.gate(r, item, goesOn);
      if (gate) await gate;
      if (controller.signal.aborted) throw controller.signal.reason;
      began = true;
      // The synced items as the run starts: every proposal is based on these, never on a sync that lands while the agent works.
      const started = this.o.items(r.toilProject) ?? [];
      const result = await this.o.runner.run({
        assignment: this.summary(r),
        item,
        signal: controller.signal,
        record: (e) => this.note(r, e.kind, e.title, e.detail),
        started: (on) => void ((r.startedOn = on), this.o.keeper.save(r)),
        progress: (line) => this.live(r, line),
        inbox,
        found: (findings) => void (r.findings = findings),
        worktree: (w) => void ((r.worktree = w), this.o.keeper.save(r)),
        ...(r.mode === 'plan' ? { refined: this.refinedText(r) } : {}),
        ...(r.mode === 'implement' ? { faults: this.foundText(r) } : {}),
        ...(r.follows && worksInCode(r.mode) ? { planned: this.plannedFor(r) } : {}),
      });
      // Stopped while it went on to a message, with an answer from before it: that answer stands, unless a newer run took its place.
      if (controller.signal.aborted && (!result.undone || controller.signal.reason instanceof Replaced)) throw controller.signal.reason;
      r.live = null;
      this.missed(r);
      r.ask = result.ask ? { question: result.ask.question, options: result.ask.options, at: this.o.now() } : null;
      r.interview = result.interview?.length ? { questions: result.interview, at: this.o.now() } : null;
      r.summary = result.summary ? { ...result.summary, at: this.o.now() } : null;
      if (result.plan !== undefined) r.plan = result.plan;
      if (result.planUnread !== undefined) r.planUnread = result.planUnread;
      if (result.session !== undefined) r.session = result.session;
      r.report = result.report;
      // A change replaces what it made again, and leaves what it didn't as it was: the plan's proposal and the rest are
      // each replaced only by new ones of their kind, so a person who only asked something loses neither.
      const isPlan = (p: Pick<Proposal, 'id'>) => p.id.endsWith(PLAN_PROPOSAL);
      const stands = r.changing ? r.proposals.filter((p) => pending(p) && !result.proposals.some((n) => isPlan(n) === isPlan(p))) : [];
      if (!stands.some((p) => !isPlan(p)) || result.questions.length) r.questions = result.questions;
      // What a person applied stays on the record; anything else nobody applied gives way to what this run made.
      const applied = r.changing ? r.proposals.filter((p) => p.status === 'applied') : [];
      // Each proposal is based on its item as synced when the run started: that updated time goes with the Apply (#667).
      const made = result.proposals.map((p) => {
        const target = p.item === item.id ? item : started.find((i) => i.id === p.item);
        return { ...p, status: 'pending' as const, diff: proposalDiff(p, target), basedOn: target?.updated ?? null };
      });
      // An applied one's id is made its own again where the new one took it, so a press names exactly one of them.
      r.proposals = [...made, ...stands, ...applied.map((p) => (made.some((m) => m.id === p.id) ? { ...p, id: `run-${(r.runs ?? 2) - 1}:${p.id}` } : p))];
      r.usage = result.usage;
      r.startedOn = result.startedOn;
      r.branch = this.knownBranch(r, result.branch);
      for (const p of made) this.note(r, 'proposal', `Proposed: ${p.title}`, p.command ? `toil ${p.command} ${JSON.stringify(p.input)}` : (p.note ?? undefined));
      if (stands.length) this.note(r, 'note', 'What the agent proposed before and did not change still waits on you.');
      const rewrite = rewriteOf(r);
      const fresh = rewrite !== null && !stands.includes(rewrite);
      if (fresh || !rewrite) r.rulesCheck = null;
      // A change that stopped on a question is still being made: the answer goes on with it.
      if (!r.ask && !r.interview) r.changing = null;
      this.end(r, settledState(r), null);
      if (result.undone) {
        const stop = controller.signal.aborted ? this.stopFor(controller.signal.reason, timeLimitMinutes) : result.undone;
        r.stop = { ...stop!, message: `Your last message wasn't acted on. ${stop!.message} What the agent made before it is still here.` };
        this.note(r, 'error', r.stop.message, r.stop.fix ?? undefined);
        this.save(r, 'state', r.state, r.stop.message);
      }
      // The rewrite is checked against the ticket rules as soon as it is ready, before anyone applies it; the run has ended either way.
      if (fresh && this.o.checkRewrite) void this.checkRules(r);
      // Before the slot is given up, so nothing else in the queue starts between two steps of one yes.
      await this.goOn(r);
    } catch (e) {
      const why = controller.signal.aborted ? controller.signal.reason : null;
      if (e instanceof RunStopped && e.usage) r.usage = e.usage;
      let stop: Stop;
      const asked = this.stopFor(why, timeLimitMinutes);
      if (asked) stop = asked;
      else if (e instanceof RunStopped) stop = { reason: e.reason, message: e.message, fix: e.fix };
      else if (e instanceof AssignError) stop = { reason: 'error', message: e.message, fix: e.fix };
      else stop = { reason: 'error', message: e instanceof Error ? e.message : String(e), fix: null };
      r.live = null;
      // A change to the code that stopped part way: the card shows what its folder holds now, not what it held before.
      if (r.changing && worksInCode(r.mode) && r.branch && this.o.branch) r.branch = (await this.o.branch(this.summary(r)).catch(() => null)) ?? r.branch;
      if (why instanceof Replaced) return this.replaced(r, why.why);
      this.missed(r);
      this.halt(r, stop, began);
    } finally {
      clearTimer(timer);
      // A message sent while it was going on may have started this same run again: the slot is that run's then.
      if (this.running.get(r.id) === controller) this.running.delete(r.id);
      this.pump();
    }
  }
}

/** Waits for the work, or throws the signal's reason as soon as it is stopped; the work itself goes on. */
function orStopped<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { once: true });
    void work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

/** The end of the id of the proposal that puts a plan on its work item (ui/server/assign/plans.ts). */
export const PLAN_PROPOSAL = ':plan';
/** The most a person's answer to an agent's question holds, in characters. */
export const MAX_ANSWER = 4000;
/** The most the card's live line holds. */
export const MAX_LIVE = 200;

/** The most of an earlier run a renewed assignment carries into its prompt, in characters. */
export const MAX_HISTORY = 4000;

/**
 * What an earlier run left, for its renewal's prompt (#305): how it ended, its
 * report, its questions and the titles of its proposals, cut to MAX_HISTORY.
 */
export function historyOf(r: AssignmentRecord, stale: Staleness): string {
  const ended = r.stop ? `It ended ${r.state}: ${r.stop.message}` : `It ended ${r.state}.`;
  const lines = [
    `An earlier run of this assignment (${r.id}) started ${r.startedAt ?? 'at an unknown time'} on instructions that have changed since (${stale.text}). ${ended}`,
    ...(r.report?.parts.length ? ['Its report:', ...r.report.parts.map((p) => p.text)] : []),
    ...(r.questions.length ? ['Its questions:', ...r.questions.map((q) => `- ${q}`)] : []),
    ...(r.proposals.length ? ['Its proposals:', ...r.proposals.map((p) => `- ${p.title} (${p.status})`)] : []),
  ];
  const text = lines.join('\n');
  return text.length > MAX_HISTORY ? `${text.slice(0, MAX_HISTORY)}\n[cut at ${MAX_HISTORY} characters]` : text;
}
