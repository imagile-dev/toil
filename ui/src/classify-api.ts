/**
 * The Classify view's seam (#566): what the page reads from the person's
 * classification ledger and asks for, the same whoever answers. The local
 * server answers through toil's own `classify` commands (ui/server/classify.ts);
 * the site preview and `toil-ui --sample` answer from a small scripted ledger
 * (src/fixtures/classify.ts) and write nothing.
 *
 * Nothing here is a write path of its own. A correction is `classify correct`
 * on a press, a plan is `classify run`, and a tracker is changed only by the
 * tracker's own `categorize` command, behind the connection's `writes` and the
 * call's `allowWrite`, after the person has read every change on an approval
 * card. The AI agent has no tool here: it returns answers, which the page shows
 * as proposals, and a person accepts them one at a time or all at once. The
 * only thing the agent has ever been trusted with in a spreadsheet is the
 * column it was told to leave alone.
 */

import type { AgentVerdict, ClassifyArea, Scheme } from '../../src/core/classify/types.ts';
import type { ClassifyStats } from '../../src/core/classify/ledger-types.ts';
import type { CodeCommit } from '../../src/core/classify/code.ts';
import type { WorkItem } from './toil.ts';
import type { Say } from './model/classify.ts';
import type { MoveColumn, MoveOptions, MoveOutcome } from './board-api.ts';

export type { ClassifyStats };

/** Where the scheme is kept, in words: never a path. `beside` is a file next to the toil project's own file. */
export type SchemeKept = 'built-in' | 'yours' | 'shared' | 'beside';

/** What the ledger says now: the scheme toil resolved, how it has been doing, and each item's last say. */
export interface LedgerView {
  scheme: Scheme;
  kept: SchemeKept;
  /** null where the figures could not be read: not read yet, never zero. */
  stats: ClassifyStats | null;
  standing: Record<string, Say>;
  /** Plain-words notes: what could not be read, and why. */
  notes: string[];
  /**
   * The code behind the items (#692), from the toil project's repositories on this machine: the commits tied to each item
   * by id (an item with none is absent), and each repository's reading. Absent or null where the code wasn't read
   * (no repository with a clone, no git): not read, never "no code".
   */
  code?: CodeView | null;
}

/** The code as a page reads it: the commits behind each item, and how each repository's reading went. */
export interface CodeView {
  /** null where no repository could be read yet (none has a clone): not read, never "no code". */
  links: Record<string, CodeCommit[]> | null;
  /** Each repository's reading; `offer` is the https remote a press on Clone would copy it from (an adopted toil project's, with no clone yet). */
  repos: Array<{ repo: string; commits: number | null; problem: string | null; offer: string | null }>;
}

/** The AI agents that can be asked, as the page lists them; none when no agent is set up. */
export interface AgentChoice {
  name: string;
  label: string;
  ready: boolean;
  problem: string | null;
  /** The one a run starts on unless the person picks another: the agent this Toil project last used for any task, else Settings' default. */
  preferred?: boolean;
}

/**
 * Marks the agent a run starts on: the one the Toil project last used, else Settings' default, whichever can run here.
 * With neither, none is marked and the person picks: no task ever picks an agent for them.
 */
export function markPreferred(list: AgentChoice[], remembered: string | null | undefined, chosen: string | null | undefined): AgentChoice[] {
  const ready = (n: string | null | undefined) => (n && list.some((a) => a.name === n && a.ready) ? n : null);
  const pick = ready(remembered) ?? ready(chosen);
  return list.map((a) => (a.name === pick ? { ...a, preferred: true } : a));
}

/** What the agent answered for the items it was asked about, after every id and category was checked. */
export interface AgentAnswers {
  by: string;
  answers: AgentVerdict[];
  /**
   * The asked items that had code tied to them, by id (#692): the agent was given their commits and could read the clones.
   * An answered item not in it was decided from the ticket alone. Absent where the code wasn't read at all.
   */
  withCode?: string[];
  /** Items the answer was cut short on: more were unsure than one prompt holds. */
  omitted: number;
  /** What the checks found, in words. */
  warnings: string[];
}

/** One item's change on the approval card: the label and the field, from and to. */
export interface PlanChange {
  id: string;
  key: string;
  title: string;
  category: string;
  /** The scheme's labels the item carries now, which come off. */
  labelsFrom: string[];
  labelsAdd: string[];
  labelsRemove: string[];
  /** The field the project names for this tracker, and what it is set to; null where the project names none. */
  field: { name: string; from: string | null | undefined; to: string } | null;
}

/** One tracker connection's share of a plan: one `categorize` call. */
export interface PlanGroupView {
  area: ClassifyArea;
  connection: string;
  changes: PlanChange[];
  /** The one command that applies it, for the approval card: the one place a command line is shown. */
  command: { name: string; input: Record<string, unknown> };
  /** Whether the connection's `writes` is on; null where it could not be read. */
  writes: boolean | null;
}

export interface ApplyPlan {
  /** Names this plan for Apply: what is written is exactly the plan the card showed. The server keeps the plan a short while. */
  id: string;
  groups: PlanGroupView[];
  /** What the plan leaves out and why, in words. */
  notes: string[];
}

/** What one connection's `categorize` did, item by item. */
export interface ApplyOutcome {
  connection: string;
  changed: Array<{ key: string; text: string }>;
  unchanged: string[];
  failed: Array<{ key: string; reason: string }>;
  /** Set where the call was refused as a whole, with toil's own words. */
  refused: string | null;
}

export interface ApplyResult {
  outcomes: ApplyOutcome[];
  /** The ledger now knows these verdicts (`classify run --record`), or why it could not be told. */
  recorded: { ok: true } | { ok: false; message: string };
}

/** What the agent proposed for a scheme, and how it scored, before anything is changed. */
export interface TuneResult {
  /** Names the revision for Apply; the server keeps the file, the page never sees a path. */
  id: string;
  by: string;
  before: Scheme;
  after: Scheme;
  /** Plain lines: what was added, removed or changed. */
  changes: string[];
  backtest: {
    heldBack: number;
    before: { agreed: number; agreement: number | null };
    after: { agreed: number; agreement: number | null };
    worse: boolean;
  } | null;
  warnings: string[];
}

export interface SaveResult {
  revision: number;
  /** How it was kept, in words. */
  kept: SchemeKept;
  /** Set when the toil project does not read the scheme just saved (it names none, so it uses the built-in one): the name to point it at. */
  pointProject?: string;
  warnings: string[];
}

export interface ClassifyApi {
  /** Why nothing here can write (the sample), or null. */
  readonly disabled: string | null;
  ledger(toilProject: string): Promise<LedgerView>;
  /**
   * Records a person's word on one item: first what its verdict is now (so a confirmation counts as agreement, which needs
   * a verdict to confirm), then the correction itself. `to` null takes the category back to unsure. Changes nothing in a tracker.
   */
  correct(toilProject: string, change: { item: WorkItem; context: WorkItem[]; to: string | null; reason: string }): Promise<void>;
  /** The adapters the agent can be asked on; empty with none. */
  /** The agents, the one this Toil project starts on marked `preferred`. */
  agents(toilProject: string): Promise<AgentChoice[]>;
  ask(toilProject: string, items: WorkItem[], adapter?: string): Promise<AgentAnswers>;
  plan(toilProject: string, work: ApplyWork): Promise<ApplyPlan>;
  /** Applies exactly the plan `plan` returned under this id; an id the server no longer keeps is refused. */
  apply(toilProject: string, planId: string): Promise<ApplyResult>;
  tune(toilProject: string, items: WorkItem[], adapter?: string): Promise<TuneResult>;
  applyRevision(id: string): Promise<SaveResult>;
  saveScheme(toilProject: string, scheme: Scheme): Promise<SaveResult>;
  /**
   * A person's press on Clone (#692): copies one repository from the https remote the page showed into Toil UI's data
   * folder, with their own git and its sign-in. Absent where a view has no server to ask (the sample).
   */
  cloneRepo?(toilProject: string, repo: string, url: string): Promise<{ repo: string; url: string; head: string | null }>;
  /**
   * The Board's drop rides on this seam, since it is the one the page already holds for changes a person makes: names an item
   * and a column, and the server applies the move through toil's own command or says why it left it a proposal. Absent where
   * a view has no server to ask; it throws with toil's message and fix when toil refuses.
   */
  moveItem?(toilProject: string, item: string, to: MoveColumn, how?: MoveOptions): Promise<MoveOutcome>;
  /** Why a drop can't be applied here (the sample), or null; checked before the card moves, so the sample never looks as if it wrote. */
  readonly movesDisabled?: string | null;
}

/** The decided items an Apply reads: the items themselves. What was decided is in the person's ledger, the AI agent's accepted suggestions included. */
export interface ApplyWork {
  items: WorkItem[];
}

/** The plain refusal in a sample: it can show every step and write none. */
export const SAMPLE_CANNOT_WRITE = "This is sample data, so nothing here can be written. Everything you see is what would happen with your own work.";
