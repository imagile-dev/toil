/**
 * Where one item stands on its way through the four steps (Clarify, Plan, Implement, Verify), read from its agent runs:
 * the pure rules behind the item page's strip, the drawer's compact copy of it and the start screen's choice of step, so
 * all three say the same thing.
 *
 * Each step is in one state, read from the run it stands on: the newest run of that step, except that a request the
 * tracker queued and nobody started never hides a run that finished. A Clarify that wrote the plan in the same run is
 * the Plan step's run too, done by Clarify. A step nobody ran is "not started", never "done" (principle 12), and a run
 * a person took off the queue or stopped is history, not where the step stands. Everything not standing for a step
 * (an investigation, a renewed run, an older attempt) is an earlier run, one disclosure away (principle 11).
 *
 * Then the one next action, the screen's one focus: what waits on the person first, else the run under way, else the
 * step after the furthest one reached. After Verify that is the branch: commit, push, then a code review on the host.
 * A relay race in which every baton has to be signed for, and the last runner hands it back to the person.
 */

import { STEPS, pending, rewriteOf, stepWord, writesPlan, type Assignment, type AssignMode, type Branch, type Step } from './model.ts';

export type StepState = 'not-started' | 'waiting-start' | 'queued' | 'working' | 'needs-you' | 'done' | 'failed';

export interface StepView {
  step: Step;
  state: StepState;
  /** The run the step stands on; null when nobody ran it. */
  run: Assignment | null;
  /** When it finished, for a done or failed step. */
  at: string | null;
  /** The Plan step, done by a Clarify that wrote the plan in the same run. */
  byClarify: boolean;
}

/** The one next action: start a step, open the run that waits, or leave for the host's code review. */
export type NextAction =
  | { kind: 'start'; mode: AssignMode; label: string; /** The run it follows on from, whose repository it works in. */ after: Assignment | null }
  | { kind: 'open'; run: Assignment; label: string }
  | { kind: 'review'; run: Assignment; url: string | null; branch: string };

export interface Journey {
  steps: StepView[];
  next: NextAction | null;
  /** The runs on the item no step stands on, newest first. */
  earlier: Assignment[];
}

/** The step a run counts for: a fix is a Clarify held to rules; an investigation is no step. */
const stepFor = (a: Pick<Assignment, 'mode'>): Step | null => (a.mode === 'investigate' ? null : a.mode);
const waitingStart = (a: Pick<Assignment, 'state' | 'waiting'>) => a.state === 'queued' && a.waiting === 'start';
/** A run a person took off the queue or stopped: history, not where its step stands. */
const withdrawn = (a: Pick<Assignment, 'state' | 'stop'>) => a.state === 'failed' && a.stop?.reason === 'cancelled';
const newestFirst = (a: Assignment, b: Assignment) => b.createdAt.localeCompare(a.createdAt);

/** Whether a Clarify finished with a plan it wrote in the same run. */
export const plannedByClarify = (a: Assignment) => a.mode === 'clarify' && writesPlan(a) && Boolean(a.plan) && (a.state === 'done' || a.state === 'needs-you');

/** The run a step stands on among its candidates, newest first. */
function standing(candidates: readonly Assignment[]): Assignment | null {
  const live = candidates.filter((a) => !withdrawn(a));
  const done = live.find((a) => a.state === 'done' || plannedByClarify(a));
  return live.find((a) => !(waitingStart(a) && done && done.createdAt < a.createdAt)) ?? null;
}

function stateOf(a: Assignment, byClarify: boolean): StepState {
  if (byClarify) return 'done';
  if (waitingStart(a)) return 'waiting-start';
  return a.state === 'needs-you' ? 'needs-you' : a.state === 'queued' ? 'queued' : a.state;
}

/** The branch a task's last code step holds: Verify's, as the real runner reads it, else Implement's. */
export function branchFor(steps: readonly StepView[]): Branch | null {
  const verify = steps.find((s) => s.step === 'verify')?.run;
  const implement = steps.find((s) => s.step === 'implement')?.run;
  return verify?.branch ?? implement?.branch ?? null;
}

/** What waits on a person in a run, as the words of the press that opens it. */
export function waitsFor(a: Assignment): string {
  if (a.interview && !a.interview.answers) return 'Answer the questions';
  if (a.ask && !a.ask.answer) return 'Answer its question';
  if (a.stop?.reason === 'injection') return 'Read why it stopped';
  if (a.mode === 'clarify' && rewriteOf(a) && a.proposals.some(pending)) return 'Review the rewrite';
  if (a.proposals.some(pending)) return 'Review its suggestions';
  if (a.plan?.waiting) return 'Keep the plan';
  return 'Open it';
}

/** Where an item stands: each step's state, the one next action, and the runs no step stands on. */
export function journey(all: readonly Assignment[], item: string): Journey {
  const runs = all.filter((a) => a.item === item).sort(newestFirst);
  const live = runs.filter((a) => !a.renewedBy);
  const pick = (s: Step) => standing(live.filter((a) => stepFor(a) === s || (s === 'plan' && plannedByClarify(a))));
  const steps: StepView[] = STEPS.map((step) => {
    const run = pick(step);
    if (!run) return { step, state: 'not-started', run: null, at: null, byClarify: false };
    const byClarify = step === 'plan' && run.mode === 'clarify';
    const state = stateOf(run, byClarify);
    return { step, state, run, at: state === 'done' || state === 'failed' ? run.endedAt : null, byClarify };
  });
  // A Verify of an earlier change says nothing of the one Implement made since: it is history, and Verify starts again.
  const impl = steps[2]!;
  const verify = steps[3]!;
  if (verify.run && impl.run && verify.run.createdAt < impl.run.createdAt) steps[3] = { step: 'verify', state: 'not-started', run: null, at: null, byClarify: false };
  const standingIds = new Set(steps.flatMap((s) => (s.run ? [s.run.id] : [])));
  const earlier = runs.filter((a) => !standingIds.has(a.id));
  return { steps, next: nextAction(steps), earlier };
}

function nextAction(steps: readonly StepView[]): NextAction | null {
  // The furthest step reached decides what follows; a request the tracker queued isn't progress until someone starts it.
  let i = -1;
  steps.forEach((s, n) => {
    if (s.state === 'done' || s.state === 'failed') i = n;
  });
  // What waits on the person leads, except a Clarify or Plan left waiting once the code has been built past it: a person
  // who chose to implement anyway is shown what follows the build, and the waiting step keeps its own tile.
  const needs = steps.find((s, n) => s.state === 'needs-you' && s.run && !(i >= 2 && n < i));
  if (needs) return { kind: 'open', run: needs.run!, label: waitsFor(needs.run!) };
  const running = steps.find((s) => (s.state === 'working' || s.state === 'queued') && s.run);
  if (running) return { kind: 'open', run: running.run!, label: running.state === 'working' ? 'See it work' : 'Open it' };
  if (i < 0) {
    // Clarify is the first step; where the tracker already asked for one, its Start is the press.
    const first = steps[0]!;
    return first.state === 'waiting-start' && first.run ? { kind: 'open', run: first.run, label: 'Start it' } : { kind: 'start', mode: 'clarify', label: 'Clarify it', after: null };
  }
  const at = steps[i]!;
  const run = at.run!;
  if (at.state === 'failed') return { kind: 'start', mode: at.step, label: `Try ${stepWord(at.step)} again`, after: steps.slice(0, i).reverse().find((s) => s.run)?.run ?? null };
  switch (at.step) {
    case 'clarify':
      return { kind: 'start', mode: 'plan', label: 'Plan it', after: run };
    case 'plan':
      // A Plan that wrote no plan leaves nothing to implement from: the next step is the plan itself.
      return run.plan ? { kind: 'start', mode: 'implement', label: 'Implement it', after: run } : { kind: 'start', mode: 'plan', label: 'Write the plan', after: run };
    case 'implement': {
      const b = run.branch;
      return b && (b.files.length > 0 || (b.commits?.length ?? 0) > 0) ? { kind: 'start', mode: 'verify', label: 'Verify it', after: run } : { kind: 'open', run, label: 'Open the result' };
    }
    case 'verify': {
      const b = branchFor(steps);
      if (!b) return { kind: 'open', run, label: 'Open the result' };
      if (b.files.length > 0) return { kind: 'open', run, label: 'Commit the change' };
      if ((b.commits?.length ?? 0) > 0 && !b.pushed && b.remote) return { kind: 'open', run, label: 'Push the branch' };
      if (b.pushed) return { kind: 'review', run, url: reviewUrl(b.pushed.remote, b.name), branch: b.name };
      return { kind: 'open', run, label: 'Open the result' };
    }
  }
}

/** A step's state in a few words, as the strip says it: a done step with its time, by the clock of the day it ended. */
export function stepStateText(s: StepView, now: string): string {
  switch (s.state) {
    case 'not-started':
      return 'Not started';
    case 'waiting-start':
      return 'Waiting for Start';
    case 'queued':
      return 'Queued';
    case 'working':
      return 'Working';
    case 'needs-you':
      return 'Needs you';
    case 'failed':
      return 'Failed';
    case 'done':
      return `${s.byClarify ? 'Done by Clarify' : 'Done'}${s.at ? ` ${clock(s.at, now)}` : ''}`;
  }
}

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A time as a short line says it: "08:09" the same UTC day as `now`, else "13 Oct". */
export function clock(iso: string, now: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return iso.slice(0, 10) === now.slice(0, 10) ? TIME.format(new Date(t)) : DAY.format(new Date(t));
}

/**
 * The address that opens a code review for a pushed branch on the host it went to, where the address shows which host
 * it is: GitHub, GitLab, Bitbucket (Cloud, and Data Center's `/scm/` addresses) and Azure DevOps (`/_git/`). Null for
 * any other, and the screen says how instead. It is only a link a person follows: nothing here contacts the host.
 */
export function reviewUrl(remote: string, branch: string): string | null {
  let u: URL;
  try {
    u = new URL(remote);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const path = u.pathname.replace(/\/+$/, '').replace(/\.git$/, '');
  const origin = u.origin;
  const parts = path.split('/').filter(Boolean);
  const host = u.hostname.toLowerCase();
  const b = encodeURIComponent(branch);
  const scm = parts.indexOf('scm');
  if (scm >= 0 && parts.length === scm + 3) return `${origin}${parts.slice(0, scm).map((p) => `/${p}`).join('')}/projects/${parts[scm + 1]!.toUpperCase()}/repos/${parts[scm + 2]}/pull-requests?create&sourceBranch=${encodeURIComponent(`refs/heads/${branch}`)}`;
  const git = parts.indexOf('_git');
  if (git >= 0 && parts.length === git + 2) return `${origin}${path}/pullrequestcreate?sourceRef=${b}`;
  if (host === 'github.com' && parts.length === 2) return `${origin}${path}/compare/${branch.split('/').map(encodeURIComponent).join('/')}?expand=1`;
  if (host === 'gitlab.com' && parts.length >= 2) return `${origin}${path}/-/merge_requests/new?merge_request%5Bsource_branch%5D=${b}`;
  if (host === 'bitbucket.org' && parts.length === 2) return `${origin}${path}/pull-requests/new?source=${b}`;
  return null;
}

/** The host a remote names, for a sentence that says where to open the review by hand. */
export const remoteHost = (remote: string): string => {
  try {
    return new URL(remote).hostname;
  } catch {
    return 'your git host';
  }
};
