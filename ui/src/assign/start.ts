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
 * whose plan failed is planned again. An item that can't be queued is named
 * beside the ones that were. Anything that stops the batch before it starts
 * (no agent that can answer, or none picked) is an error that says so, and
 * nothing is queued. One stamp, many forms, all in triplicate.
 */

import type { StartReady } from '../data.ts';
import { pending, writesPlan, type Assignment, type AssignmentsApi } from './model.ts';

export function startReadyWith(api: AssignmentsApi, toilProject: string): StartReady {
  return async (plan) => {
    const list = await api.list(toilProject);
    const able = list.adapters.filter((a) => !a.problem);
    if (!able.length) throw new Error('No AI agent is set up on this computer, so nothing was started. Set one up under Settings, AI agent.');
    const adapter = able.find((a) => a.name === list.preferred);
    if (!adapter) throw new Error(`No AI agent is picked for ${toilProject} yet, so nothing was started. Send one item to an agent from the board, or choose a default under Settings, AI agent, then start them again.`);
    // Each item's newest run that wasn't renewed: where that is a plan that didn't fail, the item has its plan or is getting one.
    const newest = new Map<string, Assignment>();
    for (const a of list.assignments) if (!a.renewedBy && a.createdAt > (newest.get(a.item)?.createdAt ?? '')) newest.set(a.item, a);
    const planned = (id: string) => {
      const a = newest.get(id);
      // A Clarify that planned in the same run has its plan too.
      return Boolean(a && writesPlan(a) && a.state !== 'failed');
    };
    // Ready items are well written already, so they go straight to Plan: Clarify is for the ones that aren't.
    const fresh = plan.items.filter((id) => !planned(id));
    // Each item on its own, so one that fails says so and the ones already queued are still counted.
    const queued: string[] = [];
    const failed: string[] = [];
    for (const item of fresh) {
      try {
        await api.assign({ toilProject, item, mode: 'plan', adapter: adapter.name });
        queued.push(item);
      } catch (e) {
        failed.push(`${item}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    const skipped = plan.items.length - fresh.length;
    const n = (k: number) => (k === 1 ? 'one plan' : `${k} plans`);
    const done = `Asked ${adapter.label} for ${n(queued.length)}${skipped ? `, leaving ${skipped} that already ${skipped === 1 ? 'has' : 'have'} a plan or one on the way` : ''}.`;
    if (failed.length) throw new Error(`${done} ${failed.length === 1 ? 'One item' : `${failed.length} items`} couldn't be queued: ${failed.join('; ')}`);
    return `${done} They run ${list.settings.concurrent === 1 ? 'one at a time' : `${list.settings.concurrent} at a time`}; each card on the board says how its plan is going, and offers the build once it is done.`;
  };
}

/**
 * The Ready check's "Clarify with AI agent" for the items a person picked: a Clarify each, on the agent the Toil project
 * starts on, never on one nobody picked (#666). Each interview then waits for the person in the AI agents panel, and the
 * queue runs them as its limits allow. An item whose newest Clarify still waits (under way, on answers, or on a rewrite
 * nobody has applied or dismissed) is left alone, as its own page's Clarify button is, so nobody is interviewed twice.
 */
export function clarifyManyWith(api: AssignmentsApi, toilProject: string): (items: readonly string[]) => Promise<string> {
  return async (items) => {
    const list = await api.list(toilProject);
    const able = list.adapters.filter((a) => !a.problem);
    if (!able.length) throw new Error('No AI agent is set up on this computer, so nothing was started. Set one up under Settings, AI agent.');
    const adapter = able.find((a) => a.name === list.preferred);
    if (!adapter) throw new Error(`No AI agent is picked for ${toilProject} yet, so nothing was started. Clarify one item from its page and pick an agent there, or choose a default under Settings, AI agent.`);
    const newest = new Map<string, Assignment>();
    for (const a of list.assignments) if (a.mode === 'clarify' && !a.renewedBy && a.createdAt > (newest.get(a.item)?.createdAt ?? '')) newest.set(a.item, a);
    const waits = (id: string) => {
      const a = newest.get(id);
      if (!a) return false;
      return a.state === 'queued' || a.state === 'working' || Boolean(a.interview && !a.interview.answers) || Boolean(a.ask && !a.ask.answer) || a.proposals.some(pending);
    };
    const fresh = items.filter((id) => !waits(id));
    const queued: string[] = [];
    const failed: string[] = [];
    for (const item of fresh) {
      try {
        await api.assign({ toilProject, item, mode: 'clarify', adapter: adapter.name });
        queued.push(item);
      } catch (e) {
        failed.push(`${item}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    const skipped = items.length - fresh.length;
    const n = (k: number) => (k === 1 ? 'one item' : `${k} items`);
    const done = `Asked ${adapter.label} to clarify ${n(queued.length)}${skipped ? `, leaving ${skipped} whose Clarify is already under way or waiting on you` : ''}.`;
    if (failed.length) throw new Error(`${done} ${failed.length === 1 ? 'One item' : `${failed.length} items`} couldn't be queued: ${failed.join('; ')}`);
    return queued.length ? `${done} They run ${list.settings.concurrent === 1 ? 'one at a time' : `${list.settings.concurrent} at a time`}; each waits for your answers under AI agents.` : done;
  };
}
