/**
 * Where the backlog stands and what is worth doing next, as one sentence and one step (principle 11): the pure rules
 * behind the line the Ready check leads with, so the line, its button and their tests agree.
 *
 * The step is the first of these with anything in it: nothing checked against the team's rules yet, an AI agent waiting
 * on the person, items that need more detail, items nobody checked, items ready to start, items short of detail that
 * someone has already (labelled for their owner, or planned), ready items an agent already has, and last what is blocked. A verdict picked above the list narrows it to that verdict's own steps, so the line is
 * always about what the list shows. A count nobody knows is null, never zero (principle 12): with the rules or the
 * agents' work not read, no sentence claims an absence. One queue, one next customer, and the ticket machine agrees.
 */

import type { Verdict } from './readiness.ts';

/** The items not started yet, counted the ways the line needs. */
export interface BacklogCounts {
  /** Every item not started that the filters keep. */
  scope: number;
  /** Whether the Toil project names ticket rules. */
  ruled: boolean;
  /** Not judged on every rule yet; null while the rules aren't read. */
  unchecked: number | null;
  /** Needs more detail, whatever is under way on them. */
  thin: number;
  /** Of those: waiting on the person's answers, with changes to review, and with an AI agent now. */
  answers: number;
  changes: number;
  working: number;
  /** Of those: nobody has started on them, neither an AI agent nor, by the label, their owner. */
  toRefine: number;
  /** Ready with no AI agent on it; null while the agents' work isn't read. */
  toStart: number | null;
  /** Ready with an AI agent on it already. */
  further: number;
  blocked: number;
  /** Nothing fails, but a rule isn't judged yet or the agent was unsure. */
  unsure: number;
}

export type BacklogStep = 'find' | 'answers' | 'changes' | 'refine' | 'working' | 'plan' | 'detail' | 'runs-unread' | 'further' | 'blocked' | 'unsure' | 'nothing';

const items = (n: number) => (n === 1 ? '1 item' : `${n} items`);
const be = (n: number, one: string, many: string) => `${items(n)} ${n === 1 ? one : many}`;

function lineFor(step: BacklogStep, c: BacklogCounts, focus: Verdict | null, filtered: boolean): string {
  switch (step) {
    case 'find':
      return c.unchecked === c.scope && c.scope > 1 ? `None of the ${c.scope} items is checked against your ticket rules yet.` : `${be(c.unchecked ?? 0, "isn't", "aren't")} checked against your ticket rules yet.`;
    case 'answers':
      return `${be(c.answers, 'is', 'are')} waiting on your answers.`;
    case 'changes':
      return `${be(c.changes, 'has', 'have')} changes for you to review.`;
    case 'refine':
    case 'detail':
      return `${be(c.thin, 'needs', 'need')} more detail.`;
    case 'working':
      return `An AI agent is refining ${items(c.working)}.`;
    case 'plan':
      return `${be(c.toStart ?? 0, 'is', 'are')} ready to start.`;
    case 'runs-unread':
      return "What is ready to start isn't known yet: the AI agents' work isn't read.";
    case 'further':
      return c.further === 1 ? 'The one ready item is with an AI agent already.' : `All ${c.further} ready items are with an AI agent already.`;
    case 'blocked':
      return `${be(c.blocked, 'is', 'are')} blocked.`;
    case 'unsure':
      return `The ticket rules aren't settled on ${items(c.unsure)}.`;
    case 'nothing':
      // With a filter on, an absence is only among what it keeps.
      if (filtered) return `No item matching these filters ${focus === 'ready' ? 'is ready to start' : focus === 'thin' ? 'needs more detail' : focus === 'blocked' ? 'is blocked' : 'is waiting to start'}.`;
      if (focus === 'ready') return 'Nothing is ready to start.';
      if (focus === 'thin') return c.unchecked ? 'No item needs more detail so far.' : 'No item needs more detail.';
      if (focus === 'blocked') return 'No item is blocked.';
      return 'Nothing is waiting to start.';
  }
}

/** The one step worth offering, and the sentence that says why. */
export function backlogNext(c: BacklogCounts, focus: Verdict | null = null, filtered = false): { step: BacklogStep; line: string } {
  const detail: Array<[BacklogStep, boolean]> = [
    ['answers', c.answers > 0],
    ['changes', c.changes > 0],
    ['refine', c.toRefine > 0],
    ['working', c.working > 0],
  ];
  const find: [BacklogStep, boolean] = ['find', c.ruled && (c.unchecked ?? 0) > 0];
  const ready: Array<[BacklogStep, boolean]> = [
    ['plan', (c.toStart ?? 0) > 0],
    ['further', c.toStart !== null && c.further > 0],
  ];
  const order: Array<[BacklogStep, boolean]> =
    focus === 'thin'
      ? [...detail, ['detail', c.thin > 0]]
      : focus === 'ready'
        ? [...ready, ['runs-unread', c.toStart === null]]
        : focus === 'blocked'
          ? [['blocked', c.blocked > 0]]
          : focus === 'unread'
            ? [find, ['unsure', c.unsure > 0]]
            : [['find', find[1] && c.unchecked === c.scope], ...detail, find, ready[0]!, ['detail', c.thin > 0], ready[1]!, ['blocked', c.blocked > 0], ['unsure', c.unsure > 0], ['runs-unread', c.toStart === null && c.scope > 0]];
  const step = order.find(([, on]) => on)?.[0] ?? 'nothing';
  return { step, line: lineFor(step, c, focus, filtered) };
}
