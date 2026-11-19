/**
 * Hidden blockers (#666): the dependencies nobody recorded, as an AI agent
 * proposes them, kept apart from the ones the tracker holds. Everything the
 * views count as blocked comes from `blocks` links (src/model/insights.ts),
 * and nothing here changes that on its own: a suggestion is drawn as a
 * suggestion, with the text or the files it came from and how sure the agent
 * is, until a person decides it. A person can
 *
 * - **note** it: kept in Toil UI only, and from then on read by every dashboard
 *   view as a `blocks` link named "noted in Toil UI", so a figure it moves says
 *   where it came from (the agent's own tools and Analyze read the tracker's
 *   links alone);
 * - **link** it: toil's own link command writes the real link to the tracker,
 *   behind the connection's `writes` and the call's `allowWrite`, and the next
 *   sync reads it like any other;
 * - **dismiss** it: remembered, so it isn't proposed again.
 *
 * The shapes the server, the page and the sample share, and the pure rules
 * they all apply. A suggestion box with a shredder attached, and a log of what
 * went in it.
 */

import type { AgentChoice } from '../classify-api.ts';
import type { AnswerUsage } from '../model-usage.ts';
import type { Link, WorkItem } from '../toil.ts';
import type { ToilProjectData } from '../load.ts';

/** How sure the agent says it is: the page shows the word, never a made-up percentage. */
export type Confidence = 'high' | 'medium' | 'low';
export const CONFIDENCES: readonly Confidence[] = ['high', 'medium', 'low'];

/** A sentence from one item's own text, quoted exactly: the server checked it is there. */
export interface TextEvidence {
  kind: 'text';
  item: string;
  quote: string;
}

/** Files one pull request touches, which the agent read through toil's own tools: the server checked each path came back from one. */
export interface CodeEvidence {
  kind: 'code';
  change: string;
  files: string[];
}

export type Evidence = TextEvidence | CodeEvidence;

/** Where a suggestion came from, worked out from its checked evidence, never from what the agent says about itself. */
export type SuggestionSource = 'text' | 'code' | 'text and code';

export interface Suggestion {
  /** `<blocker>><blocked>`: one per ordered pair. */
  key: string;
  /** The item that has to finish first. */
  blocker: string;
  /** The item that waits on it. */
  blocked: string;
  confidence: Confidence;
  /** Why, in the agent's words: one or two sentences. */
  reason: string;
  evidence: Evidence[];
  source: SuggestionSource;
  /** The agent that proposed it, as the page names it (`Claude (claude-sonnet-5-5)`). */
  by: string;
  at: string;
}

export type Decision = 'noted' | 'linked' | 'dismissed';

export interface DecisionRecord {
  decision: Decision;
  blocker: string;
  blocked: string;
  at: string;
  /** For `linked`: the command that wrote it and what toil said. */
  outcome?: string;
}

/** The last time the agent was asked: when, who answered, what it cost, and what the checks dropped. */
export interface HiddenRun {
  at: string;
  by: string;
  usage: AnswerUsage | null;
  /** How many suggestions survived the checks: a real count, 0 included, since the agent did look. */
  found: number;
  /** What the checks dropped or trimmed, in words. */
  warnings: string[];
  /** How many open items the prompt carried, of how many there were: "none found" is a claim over the ones read. Absent on a sample. */
  read?: number;
  open?: number;
}

export interface HiddenState {
  suggestions: Suggestion[];
  decisions: Record<string, DecisionRecord>;
  /** null: nobody has asked yet, which is not "none found". */
  run: HiddenRun | null;
}

export const EMPTY_STATE: HiddenState = { suggestions: [], decisions: {}, run: null };

/** What a link to the tracker would run, or why it can't, for the item that waits. Null `command` means a note is the only way to keep it. */
export interface LinkPlan {
  command: string | null;
  /** The connection the write goes through, when there is one. */
  connection: string | null;
  /** Why there's no tracker link for this pair, in words. */
  unavailable: string | null;
}

export const keyOf = (blocker: string, blocked: string) => `${blocker}>${blocked}`;

/** The suggestions nobody has decided yet, the surest first, then in the order the agent gave them. */
export function pending(state: HiddenState): Suggestion[] {
  const rank = (c: Confidence) => CONFIDENCES.indexOf(c);
  return state.suggestions.filter((s) => !decidedEither(state.decisions, s.blocker, s.blocked)).sort((a, b) => rank(a.confidence) - rank(b.confidence));
}

/** Whether a person has already decided this pair, either way round: a dismissed A-before-B isn't proposed back as B-before-A. */
export function decidedEither(decisions: Record<string, DecisionRecord>, a: string, b: string): boolean {
  return Boolean(decisions[keyOf(a, b)] ?? decisions[keyOf(b, a)]);
}

/** The pairs a person noted, in the order they noted them. */
export function noted(state: HiddenState): DecisionRecord[] {
  return Object.values(state.decisions)
    .filter((d) => d.decision === 'noted')
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** Whether the tracker already holds a `blocks` link between the two, either way round. */
export function linkedEither(byId: Map<string, WorkItem>, a: string, b: string): boolean {
  const has = (x: string, y: string) => byId.get(x)?.links.some((l) => l.type === 'blocks' && l.target === y) ?? false;
  return has(a, b) || has(b, a);
}

/** The name a noted link carries on the item, which every insight quotes as its evidence. */
export const NOTED_LINK = 'noted in Toil UI';

/**
 * The Toil project with every noted pair added as a `blocks` link on both
 * items, so the views count a note the way they count a tracker link, and
 * say where it came from. A pair the tracker has linked since is left as the
 * tracker has it; a pair whose items aren't both synced is skipped. Returns
 * the same object when there's nothing to add, so what's worked out from it
 * isn't worked out again.
 */
export function withNotes(data: ToilProjectData, records: readonly DecisionRecord[]): ToilProjectData {
  const byId = new Map(data.items.map((i) => [i.id, i]));
  const add = new Map<string, Link[]>();
  for (const r of records) {
    if (r.decision !== 'noted' || r.blocker === r.blocked || !byId.has(r.blocker) || !byId.has(r.blocked) || linkedEither(byId, r.blocker, r.blocked)) continue;
    add.set(r.blocker, [...(add.get(r.blocker) ?? []), { type: 'blocks', direction: 'outward', target: r.blocked, name: NOTED_LINK }]);
    add.set(r.blocked, [...(add.get(r.blocked) ?? []), { type: 'blocks', direction: 'inward', target: r.blocker, name: NOTED_LINK }]);
  }
  if (!add.size) return data;
  return { ...data, items: data.items.map((i) => (add.has(i.id) ? { ...i, links: [...i.links, ...add.get(i.id)!] } : i)) };
}

/** A link that came from a person's note in Toil UI rather than the tracker. */
export const isNotedLink = (l: Pick<Link, 'name'>) => l.name === NOTED_LINK;

/** The one line a suggestion's evidence comes to, for a list row or a tooltip. */
export function evidenceLine(e: Evidence, name: (id: string) => string): string {
  if (e.kind === 'text') return `${name(e.item)} says "${e.quote}"`;
  const shown = e.files.slice(0, 3).join(', ');
  return `${name(e.change)} changes ${shown}${e.files.length > 3 ? ` and ${e.files.length - 3} more` : ''}`;
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = { high: 'Likely', medium: 'Possible', low: 'A hunch' };

/** What the page reads: the kept state, how each suggestion would be linked on its tracker, and the agents that can be asked. */
export interface HiddenView extends HiddenState {
  plans: Record<string, LinkPlan>;
  agents: AgentChoice[];
}

/** A tracker link's outcome, in toil's words, with the view as it now stands. */
export interface LinkResult {
  view: HiddenView;
  ok: boolean;
  message: string;
  fix: string | null;
}

/** Find hidden blockers, as the page calls it: the local server, or the sample's script, which writes nothing. */
export interface HiddenBlockersApi {
  view(toilProject: string): Promise<HiddenView>;
  find(toilProject: string, adapter?: string): Promise<HiddenView>;
  decide(toilProject: string, key: string, decision: 'note' | 'dismiss' | 'undo'): Promise<HiddenView>;
  link(toilProject: string, key: string): Promise<LinkResult>;
}
