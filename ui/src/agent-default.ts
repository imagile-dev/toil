/**
 * Which agent a task starts on when nobody has picked one in it (#494, #666):
 * the one last used for this Toil project, by any task, if it can still
 * answer; else the default from Settings, AI agent, if it can; else nothing,
 * and the person picks one. No task ever stands an agent in that nobody
 * chose. Pure, so the order is tested without a page. Seating by precedent,
 * then by policy, and never by whoever turned up.
 */

import type { AdapterList } from './agent.ts';

export type DefaultSource = 'toilProject' | 'settings';

export interface DefaultAgent {
  name: string;
  source: DefaultSource;
}

/** The adapter an unpicked task uses, and where that came from; null when neither can answer, so the person picks. */
export function defaultAgent(list: AdapterList | null): DefaultAgent | null {
  if (!list) return null;
  const ready = (name: string | null | undefined) => (name ? list.options.some((o) => o.name === name && o.ready) : false);
  if (list.remembered && ready(list.remembered)) return { name: list.remembered, source: 'toilProject' };
  if (list.chosen && ready(list.chosen)) return { name: list.chosen, source: 'settings' };
  return null;
}

/** Whether the person has to pick before anything runs: no pick, no default that can answer, and some agent that can. */
export function mustPick(picked: boolean, list: AdapterList | null): boolean {
  return !picked && defaultAgent(list) === null && (list?.options.some((o) => o.ready) ?? false);
}

/** The few words beside "Answered by": where the agent in front of the person came from. */
export function sourceHint(picked: boolean, from: DefaultAgent | null): string | null {
  if (picked) return 'picked for this chat';
  if (!from) return null;
  if (from.source === 'toilProject') return 'last used on this Toil project';
  return 'your default';
}
