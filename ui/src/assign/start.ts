/**
 * The Command Center's "start every ready item" (#307), on the assignment
 * queue (#293). A ready item is one an agent can pick up, so each one in the
 * plan is given to an agent for its first step, a Plan (#697), in the order it
 * was slated, on the agent the toil project starts on (the one it last used,
 * else Settings' default), never on one nobody picked (#666).
 *
 * It was Implement before #697. Building now runs commands in a sandbox, and
 * each such run needs a person's yes on its own screen, for that item, with
 * what it can reach in front of them; one press for many items can't be that
 * yes. So the batch starts what needs no such yes, a plan per item, and each
 * plan's drawer offers Build it, where the yes is asked.
 *
 * The queue runs them as its limits allow; an item whose newest run is
 * already a plan (queued, working, waiting on a person or finished) is left
 * alone, since planning it again would only write the same plan twice; one
 * whose plan failed is planned again. What came of the press is a
 * `BulkResult` (src/model/bulk-start.ts): one line, the fix where one fits
 * every item, and each item that didn't start with why. Anything that stops
 * the batch before it starts (no agent that can answer, or none picked) is an
 * error that says so, and nothing is queued. One stamp, many forms, all in
 * triplicate.
 */

import type { StartReady } from '../data.ts';
import { bulkResult, type BulkResult, type LeftAlone } from '../model/bulk-start.ts';
import { pending, writesPlan, type Assignment, type AssignmentsApi } from './model.ts';

/** Each item's newest run that wasn't renewed, of the modes asked for (all when none is named). */
function newestBy(assignments: readonly Assignment[], mode?: Assignment['mode']): Map<string, Assignment> {
  const newest = new Map<string, Assignment>();
  for (const a of assignments) if ((!mode || a.mode === mode) && !a.renewedBy && a.createdAt > (newest.get(a.item)?.createdAt ?? '')) newest.set(a.item, a);
  return newest;
}

/** How an item's Clarify stands, where it still has a step to go: under way, waiting on the person's answers, or a rewrite to apply. */
export type ClarifyWait = { kind: 'working' | 'answers' | 'rewrite'; assignment: string };

/** The words a Clarify that waits goes by, in a row of the list and in a press's result. */
export const CLARIFY_WAIT_WORDS: Record<ClarifyWait['kind'], string> = { working: 'Being clarified', answers: 'Waiting on your answers', rewrite: 'Rewrite to apply' };

/**
 * The items whose newest Clarify still has a step to go: under way (queued or working), waiting on the person's
 * answers (an interview or a question not answered), or a rewrite nobody has applied or dismissed. Such an item isn't
 * clarified a second time; its run is opened instead.
 */
export function clarifyWaits(assignments: readonly Assignment[]): Map<string, ClarifyWait> {
  const out = new Map<string, ClarifyWait>();
  for (const [item, a] of newestBy(assignments, 'clarify')) {
    const kind = a.state === 'queued' || a.state === 'working' ? 'working' : (a.interview && !a.interview.answers) || (a.ask && !a.ask.answer) ? 'answers' : a.proposals.some(pending) ? 'rewrite' : null;
    if (kind) out.set(item, { kind, assignment: a.id });
  }
  return out;
}

/** Why no agent can be asked, before anything is queued: thrown, so the press says so and queues nothing. */
export class NoAgentError extends Error {}

async function pickAgent(api: AssignmentsApi, toilProject: string, picking: string) {
  const list = await api.list(toilProject);
  const able = list.adapters.filter((a) => !a.problem);
  if (!able.length) throw new NoAgentError('No AI agent is set up on this computer, so nothing was started. Set one up under Settings, AI agent.');
  const adapter = able.find((a) => a.name === list.preferred);
  if (!adapter) throw new NoAgentError(`No AI agent is picked for ${toilProject} yet, so nothing was started. ${picking}`);
  return { list, adapter };
}

/** Queues each item on its own, so one that fails says so and the ones already queued still count. */
async function queueEach(items: readonly string[], assign: (item: string) => Promise<unknown>) {
  const started: string[] = [];
  const failed: Array<{ item: string; why: string }> = [];
  for (const item of items) {
    try {
      await assign(item);
      started.push(item);
    } catch (e) {
      // The server's client puts the fix after the message already; the in-page queue keeps it apart, so it is added here.
      const fix = (e as { fix?: unknown }).fix;
      const message = e instanceof Error ? e.message : String(e);
      failed.push({ item, why: typeof fix === 'string' && fix && !message.includes(fix) ? `${message} ${fix}` : message });
    }
  }
  return { started, failed };
}

const pace = (concurrent: number) => (concurrent === 1 ? 'one at a time' : `${concurrent} at a time`);

export function startReadyWith(api: AssignmentsApi, toilProject: string): StartReady {
  return async (plan): Promise<BulkResult> => {
    const { list, adapter } = await pickAgent(api, toilProject, 'Send one item to an agent from the board, or choose a default under Settings, AI agent, then start them again.');
    const newest = newestBy(list.assignments);
    // Where the newest run is a plan that didn't fail (a Clarify that planned in the same run included), the item has its plan or is getting one.
    const planned = (id: string) => {
      const a = newest.get(id);
      return a && writesPlan(a) && a.state !== 'failed' ? a : null;
    };
    // Ready items are well written already, so they go straight to Plan: Clarify is for the ones that aren't.
    const skipped: LeftAlone[] = plan.items.flatMap((item) => {
      const a = planned(item);
      return a ? [{ item, assignment: a.id, why: a.state === 'queued' || a.state === 'working' ? 'Being planned' : 'Has a plan' }] : [];
    });
    const { started, failed } = await queueEach(
      plan.items.filter((id) => !planned(id)),
      (item) => api.assign({ toilProject, item, mode: 'plan', adapter: adapter.name }),
    );
    const n = (k: number) => (k === 1 ? 'one plan' : `${k} plans`);
    return bulkResult({
      done: `Asked ${adapter.label} for ${n(started.length)}`,
      rest: `They run ${pace(list.settings.concurrent)}; each card on the board says how its plan is going, and offers the build once it is done.`,
      started,
      failed,
      skipped,
      skippedWords: (k) => `leaving ${k} that already ${k === 1 ? 'has' : 'have'} a plan or one on the way`,
    });
  };
}

/**
 * The Ready check's "Clarify with AI agent" for the items a person picked: a Clarify each, on the agent the Toil project
 * starts on, never on one nobody picked (#666). Each interview then waits for the person in the AI agents panel, and the
 * queue runs them as its limits allow. An item whose newest Clarify still has a step to go (`clarifyWaits`) is left
 * alone, as its own page's Clarify button is, so nobody is interviewed twice, and the result offers that run to open.
 */
export function clarifyManyWith(api: AssignmentsApi, toilProject: string): (items: readonly string[]) => Promise<BulkResult> {
  return async (items) => {
    const { list, adapter } = await pickAgent(api, toilProject, 'Clarify one item from its page and pick an agent there, or choose a default under Settings, AI agent.');
    const waits = clarifyWaits(list.assignments);
    const skipped: LeftAlone[] = items.flatMap((item) => {
      const w = waits.get(item);
      return w ? [{ item, assignment: w.assignment, why: CLARIFY_WAIT_WORDS[w.kind] }] : [];
    });
    const { started, failed } = await queueEach(
      items.filter((id) => !waits.has(id)),
      (item) => api.assign({ toilProject, item, mode: 'clarify', adapter: adapter.name }),
    );
    const n = (k: number) => (k === 1 ? 'one item' : `${k} items`);
    return bulkResult({
      done: `Asked ${adapter.label} to clarify ${n(started.length)}`,
      rest: `They run ${pace(list.settings.concurrent)}; each waits for your answers under AI agents.`,
      started,
      failed,
      skipped,
      skippedWords: (k) => `leaving ${k} whose Clarify is already under way or waiting on you`,
    });
  };
}
