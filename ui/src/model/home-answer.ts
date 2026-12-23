/**
 * How a Toil project is going, for its card on the home page (#697): the status
 * word and the points the project's own Summary shows, from the same function
 * (`answerOf`), so a card never says On track over a page that says Behind. The
 * sentence is the Summary's, cut to its figures. An AI agent's briefing isn't
 * read here, so a sprint one agent alone calls blocked reads by its pace.
 * The minutes of the meeting, reduced to the one line anybody wrote down.
 */

import { analyzeSettings } from '../../../src/core/brief/settings.ts';
import type { ToilProjectData } from '../load.ts';
import { briefingOf } from './briefing.ts';
import { daysLeft, health } from './sprint.ts';
import type { Status } from './status.ts';
import { answerOf, failedReads } from './summary.ts';

export interface HomeAnswer {
  status: Status;
  /** "Behind"; null where the line says it all ("No sprint running"). */
  word: string | null;
  /** "18 of 21 points left". */
  line: string;
  /** "3 working days", which ends the sentence; null with no sprint, or nothing left to do in it. */
  time: string | null;
  /** The sprint's points, for the truck: null with no sprint, and each null when nobody read any (principle 12). */
  points: { done: number | null; total: number | null } | null;
  /** What the last read couldn't get, in words ("code reviews"); empty when everything answered. */
  failed: string[];
  /** The work items, or the code reviews, weren't all read, so a count of none is unknown. */
  partial: { work: boolean; reviews: boolean };
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

function work(d: ToilProjectData, now: string): HomeAnswer {
  const h = health(d.items, d.changes, now);
  const view = briefingOf({ items: d.items, pullRequests: d.pullRequests ?? [], now, settings: analyzeSettings(d.analyze ?? undefined, d.wipLimit ?? null).settings, analyses: [] });
  // Only the status is read from the answer, so what its sentence on why and its cards need (who waits on whom, readiness) is left out.
  const answer = answerOf({ d, name: d.name, now, byId: new Map(d.items.map((i) => [i.id, i])), prById: new Map(), h, view, queue: [], held: new Map(), ready: new Map(), plain: true, unread: false });
  const points = view.code.sprint?.points ?? null;
  const lost = (panel: 'work' | 'prs') => d.calls?.[panel]?.some((c) => !c.ok) ?? false;
  const base = { status: answer.status, points: points && { done: points.done, total: points.total }, failed: failedReads({ d, plain: true }), partial: { work: lost('work'), reviews: lost('prs') } };
  if (!h || !points) return { ...base, word: null, line: base.partial.work ? 'Sprint not read' : 'No sprint running', time: null };
  const days = daysLeft(h.days);
  const time = days === 0 ? 'no working days' : plural(days, 'working day');
  if (answer.status === 'none') return { ...base, word: null, line: points.total === 0 ? 'No points to measure' : 'No points read', time: `${time} left` };
  return points.left! <= 0 ? { ...base, word: answer.word, line: `all ${plural(points.total!, 'point')} done`, time: null } : { ...base, word: answer.word, line: `${points.left} of ${plural(points.total!, 'point')} left`, time };
}

const kept = new WeakMap<ToilProjectData, { now: string; answer: HomeAnswer }>();

/** Worked out once for each reading of a Toil project and clock: the page is drawn again for every keystroke in the palette. */
export function homeAnswerOf(d: ToilProjectData, now: string): HomeAnswer {
  const had = kept.get(d);
  if (had?.now === now) return had.answer;
  const answer = work(d, now);
  kept.set(d, { now, answer });
  return answer;
}
