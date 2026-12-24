// @vitest-environment jsdom
/**
 * A story meets the toil project's ticket rules before anyone plans or builds it, however that starts, and moving a card
 * opens the next step only where a person turned that on (the maintainer's calls, 2026-12-23). Quality control, at the
 * one point in the process where it is still cheap.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commitMessage, evidenceOf, type Assignment, type AssignmentsApi } from '../src/assign/model.ts';
import { AssignmentQueue, type QueueOptions, type RunContext, type RunResult } from '../src/assign/queue.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureConfig } from '../src/fixtures/config.ts';
import { fixtureClassify } from '../src/fixtures/classify.ts';
import { fixtureExecute } from '../src/fixtures/execute.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { loadToilProject } from '../src/load.ts';
import { ruleRevision, rulesHeld, type JudgeResult, type RulesHeld, type RulesView, type RuleVerdict } from '../src/rules.ts';
import { memoryKeeper } from '../server/assign/files.ts';
import { item, open, resetBrowserState } from './views-kit.tsx';

const verdict = (rule: string, said: RuleVerdict['verdict'], quote: string | null = null) => ({ standard: 'story', rule, name: `Rule ${rule}`, verdict: said, reason: 'r', quote, note: null, by: 'Codex', at: 'x' }) as unknown as RuleVerdict;
const known = (rule: string, said: RuleVerdict['verdict']) => ({ ...verdict(rule, said), ruleRev: ruleRevision({ text: 't' }) });
const view = (rules: string[], verdicts: RuleVerdict[]): RulesView => ({ toilProject: 't', standards: rules.length ? [{ name: 'story', rules: rules.map((id) => ({ id, name: `Rule ${id}`, text: 't' })) }] : [], verdicts: { a: verdicts }, synced: true, warnings: [], agent: null, judging: null }) as unknown as RulesView;
const judged = (v: RulesView, notes: string[] = []) => ({ view: v, notes }) as unknown as JudgeResult;

describe('how an item stands against its rules', () => {
  it('holds an item to nothing where nobody named a rule, and asks no agent', async () => {
    const judge = vi.fn();
    expect(await rulesHeld({ read: async () => view([], []), judge }, 'a')).toEqual({ rules: 0, missed: [], unsure: [] });
    expect(judge).not.toHaveBeenCalled();
  });

  it('uses a reading that still stands, and asks by itself only where a rule has none', async () => {
    const judge = vi.fn(async () => judged(view(['x', 'y'], [verdict('x', 'met'), verdict('y', 'missed')])));
    expect((await rulesHeld({ read: async () => view(['x'], [verdict('x', 'met')]), judge }, 'a')).missed).toEqual([]);
    expect(judge).not.toHaveBeenCalled();
    expect((await rulesHeld({ read: async () => view(['x', 'y'], [verdict('x', 'met')]), judge }, 'a')).missed.map((v) => v.rule)).toEqual(['y']);
    expect(judge).toHaveBeenCalledTimes(1);
  });

  it('takes a rewrite\'s own check only where it covers every rule, and counts an unevidenced "does not apply" as unsure', async () => {
    const judge = vi.fn(async () => judged(view(['x', 'y'], [verdict('x', 'missed'), verdict('y', 'met')])));
    const read = async () => view(['x', 'y'], []);
    expect(await rulesHeld({ read, judge }, 'a', [known('x', 'met'), known('y', 'na')])).toMatchObject({ rules: 2, missed: [], unsure: [{ rule: 'y' }] });
    expect(judge).not.toHaveBeenCalled();
    expect((await rulesHeld({ read, judge }, 'a', [known('x', 'met')])).missed).toHaveLength(1);
    // Reworded since: the check was of another rule.
    expect((await rulesHeld({ read, judge }, 'a', [known('x', 'met'), { ...known('y', 'met'), ruleRev: 'old' }])).missed).toHaveLength(1);
  });

  it('never takes "could not be judged" for "meets them"', async () => {
    await expect(rulesHeld({ read: async () => view(['x'], []), judge: async () => judged(view(['x'], []), ['The agent timed out.']) }, 'a')).rejects.toThrow("Its ticket rules couldn't be checked. The agent timed out.");
  });
});

const ITEMS = (await loadToilProject(fixtureExecute().execute, 'card-payments')).items;
const ITEM = ITEMS.find((i) => i.id === 'corp-jira:PAY-107')!;

function harness(over: Partial<QueueOptions>) {
  let n = 0;
  let clock = Date.parse('2026-12-23T08:00:00.000Z');
  const runs: Array<{ ctx: RunContext; resolve: (r: RunResult) => void }> = [];
  const applied: string[] = [];
  const queue = new AssignmentQueue({
    keeper: memoryKeeper(),
    runner: { adapters: () => [{ name: 'codex', label: 'Codex', problem: null, implement: null, bare: null }], preferred: () => 'codex', run: (ctx) => new Promise<RunResult>((resolve) => runs.push({ ctx, resolve })) },
    items: () => ITEMS,
    repos: async () => [{ name: 'payments-core', path: '/src/payments-core' }],
    apply: async (_a, p) => (applied.push(p.id), { ok: true, data: {}, error: null, meta: {} }) as never,
    settings: () => ({ concurrent: 1, timeLimitMinutes: 20 }),
    task: async () => ({ planStorage: null, sandbox: true, instructions: null, instructionsAt: null, storage: 'private' as const }),
    now: () => new Date((clock += 1000)).toISOString(),
    newId: () => `run-${String(++n).padStart(8, '0')}`,
    setTimer: () => 0,
    clearTimer: () => undefined,
    ...over,
  });
  const tick = async () => {
    for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0));
  };
  const end = async (extra: object = {}) => {
    runs.at(-1)!.resolve({ report: { parts: [{ text: 'Done.' }], citations: [], unverified: [], warnings: [] }, proposals: [], questions: [], usage: null, summary: { text: 'Done.', outcome: 'done', toCheck: [] }, startedOn: { at: '', toil: 't', toilUi: 't', adapter: 'codex', model: null, skills: [], tools: [], toilProject: { name: 'card-payments', fingerprint: null }, item: { id: ITEM.id, updated: null, fingerprint: null }, prompt: null }, branch: null, ...extra } as unknown as RunResult);
    await tick();
  };
  return { queue, runs, tick, end, applied };
}
const REWRITE = { id: 'p1', from: 'agent', item: ITEM.id, title: 'Rewrite', reason: 'Yes.', command: 'jira issue update', input: { key: 'PAY-107', description: 'As a payer, I can pay.' }, note: null, status: 'proposed', diff: null } as never;
const held = (missed: RuleVerdict[], unsure: RuleVerdict[] = []): RulesHeld => ({ rules: 2, missed, unsure });
const at = { toilProject: 'card-payments', item: ITEM.id, adapter: 'codex' as const };

describe('the queue holds Plan and Implement to them', () => {
  it('refuses both on a missed rule, by name and with what to do, whatever the press says it approves', async () => {
    const h = harness({ rulesHeld: async () => held([verdict('x', 'missed')]) });
    for (const mode of ['plan', 'implement'] as const)
      await expect(h.queue.assign({ ...at, mode, storyApproved: true, consent: true })).rejects.toMatchObject({ status: 409, message: expect.stringContaining('PAY-107 doesn\'t meet a ticket rule yet'), fix: expect.stringMatching(/^Refine it/) });
    expect(h.queue.all()).toEqual([]);
    // Refine is how it gets there, so it is held to nothing.
    expect((await h.queue.assign({ ...at, mode: 'refine' })).state).toBe('working');
  });

  it('starts nothing where the check could not run, and says why; an unclear rule is only said', async () => {
    const broken = harness({ rulesHeld: async () => Promise.reject(new Error('Codex is signed out.')) });
    await expect(broken.queue.assign({ ...at, mode: 'plan', storyApproved: true })).rejects.toThrow(/couldn't be checked against card-payments's ticket rules.*Codex is signed out/);
    const unsure = harness({ rulesHeld: async () => held([], [verdict('y', 'unsure')]) });
    expect((await unsure.queue.assign({ ...at, mode: 'plan', storyApproved: true })).findings).toContainEqual(expect.objectContaining({ kind: 'rules', level: 'warn' }));
  });

  it("goes through on the approved rewrite's own check, with no second one", async () => {
    const seen: Array<readonly RuleVerdict[] | undefined> = [];
    const h = harness({ checkRewrite: async () => ({ rules: 1, verdicts: [verdict('x', 'met')], by: 'Codex', at: 'x', notes: [] }), rulesHeld: async (_t, _i, known) => (seen.push(known), held([])) });
    const a = await h.queue.assign({ ...at, mode: 'refine' });
    await h.tick();
    await h.end({ proposals: [REWRITE] });
    await h.queue.approve(a.id);
    await h.tick();
    expect(h.queue.all().map((x) => x.mode)).toContain('plan');
    // Asked as it is queued, and again as its agent starts: both on the check already made.
    expect(seen).toEqual([1, 2].map(() => [expect.objectContaining({ rule: 'x', verdict: 'met' })]));
  });

  it('hands a story that falls short back to the person, unwritten, on the one yes for the whole way', async () => {
    const h = harness({ checkRewrite: async () => ({ rules: 1, verdicts: [verdict('x', 'missed')], by: 'Codex', at: 'x', notes: [] }), rulesHeld: async () => held([]) });
    const a = await h.queue.assign({ ...at, mode: 'refine', then: ['plan', 'implement', 'verify'], consent: true, autoApprove: true });
    await h.tick();
    await h.end({ proposals: [REWRITE] });
    expect(h.applied).toEqual([]);
    expect(h.queue.get(a.id)).toMatchObject({ state: 'needs-you', held: { why: expect.stringContaining('It misses a ticket rule: "Rule x".') } });
    expect(h.queue.all()).toHaveLength(1);
  });

  it('asks again however a run comes back: a retry, a renewal, and one that waited while its story was refined anew', async () => {
    let missed: RuleVerdict[] = [];
    const h = harness({ rulesHeld: async () => held(missed) });
    const plan = await h.queue.assign({ ...at, mode: 'plan', storyApproved: true });
    await h.tick();
    expect(h.queue.get(plan.id)).toMatchObject({ approved: { how: 'read' }, standards: { rules: 2 } });
    await h.end();
    missed = [verdict('x', 'missed')];
    h.queue.say(plan.id, 'Try a smaller plan.');
    await h.tick();
    expect(h.runs).toHaveLength(1);
    expect(h.queue.get(plan.id)).toMatchObject({ state: 'done', stop: { message: expect.stringContaining('Rule x') } });

    missed = [];
    await h.queue.assign({ ...at, item: 'corp-jira:PAY-101', mode: 'refine' });
    await h.tick();
    const waits = await h.queue.assign({ ...at, mode: 'plan', storyApproved: true });
    expect(waits.state).toBe('queued');
    await h.queue.assign({ ...at, mode: 'refine' });
    await h.end();
    expect(h.queue.get(waits.id)).toMatchObject({ state: 'failed', stop: { message: expect.stringContaining("isn't approved") } });
  });

  it('never lets a replaced Refine approve its own story, nor a closed Verify send anything back', async () => {
    let judged!: (v: unknown) => void;
    const h = harness({ settings: () => ({ concurrent: 2, timeLimitMinutes: 20 }), checkRewrite: () => new Promise((r) => (judged = r as never)), rulesHeld: async () => held([]) });
    const first = await h.queue.assign({ ...at, mode: 'refine', then: ['plan'], consent: true, autoApprove: true });
    await h.tick();
    await h.end({ proposals: [REWRITE] });
    await h.queue.assign({ ...at, mode: 'refine' });
    judged({ rules: 1, verdicts: [verdict('x', 'met')], by: 'Codex', at: 'x', notes: [] });
    await h.tick();
    expect(h.queue.get(first.id).approved).toBeUndefined();
    expect(h.applied).toEqual([]);
  });

  it('stops for the person where toil has no command for the rewrite, and their approval then goes on', async () => {
    const h = harness({});
    const a = await h.queue.assign({ ...at, mode: 'refine', then: ['plan'], consent: true, autoApprove: true });
    await h.tick();
    await h.end({ proposals: [{ ...(REWRITE as object), command: null, input: null, diff: [], note: 'As a payer, I can pay.' }] });
    expect(h.queue.get(a.id)).toMatchObject({ state: 'needs-you', held: { why: expect.stringContaining("toil can't write this change to Jira") } });
    expect(h.queue.get(a.id).approved).toBeUndefined();
    expect(h.queue.all()).toHaveLength(1);
    await h.queue.approve(a.id);
    await h.tick();
    expect(h.queue.get(a.id)).toMatchObject({ state: 'done', approved: { how: 'read' } });
    expect(h.queue.all().map((x) => x.mode)).toContain('plan');
  });

  it('ends a Refine whose rewrite was dismissed: nothing is approved, and nothing waits', async () => {
    const h = harness({});
    const a = await h.queue.assign({ ...at, mode: 'refine' });
    await h.tick();
    await h.end({ proposals: [REWRITE] });
    h.queue.dismiss(a.id, 'p1');
    expect(h.queue.get(a.id).state).toBe('done');
    await expect(h.queue.assign({ ...at, mode: 'plan' })).rejects.toThrow(/isn't approved yet/);
    expect((await h.queue.assign({ ...at, mode: 'plan', storyApproved: true })).state).toBe('working');
  });
});

describe('on screen', () => {
  beforeEach(resetBrowserState);
  afterEach(cleanup);

  it('says what a story still needs before a Plan, with one press to have it refined', async () => {
    await open(item('card-payments', 'corp-jira:PAY-103'), { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 0 }) });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Send to AI agent' }, { timeout: 4000 }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('radio', { name: /^Plan/ }));
    const short = await waitFor(() => {
      const n = dialog.querySelector<HTMLElement>('[data-rules-missed]');
      expect(n).not.toBeNull();
      return n!;
    });
    expect(short.textContent).toContain('PAY-103 needs more detail before anyone plans it.');
    // Refine takes Start's place, and what else there is to know folds until this is settled.
    expect(within(dialog).queryByRole('button', { name: /^(Start|Send to AI agent)$/ })).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Refine it to add that' }));
    expect(dialog.querySelector('[data-assign-step="refine"]')).not.toBeNull();
    expect(dialog.querySelector('[data-rules-missed]')).toBeNull();
  }, 20_000);

  const moved = async (moveStarts: boolean, key = 'PAY-102') => {
    const base = fixtureAssignments({ delay: 0 });
    const assign = vi.fn(base.assign);
    const list = vi.fn(async (p: string) => {
      const l = await base.list(p);
      return { ...l, task: { ...l.task!, moveStarts } };
    });
    const api: AssignmentsApi = { ...base, assign, list };
    const moveItem = vi.fn(async () => ({ status: 'applied' as const, transition: 'Start progress', toStatus: 'In Progress' }));
    await open('#/project/card-payments/board', { rules: fixtureStandards(), assignments: api, classify: { ...fixtureClassify(), movesDisabled: null, moveItem } as never });
    const board = await screen.findByRole('region', { name: 'Sprint board' });
    const grip = [...board.querySelectorAll<HTMLElement>('.card-grip')].find((g) => g.dataset.item === `corp-jira:${key}`)!;
    const user = userEvent.setup();
    await user.pointer({ keys: '[MouseRight]', target: grip });
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'In progress' }));
    await waitFor(() => expect(document.querySelector('[data-board-notice="moved"]')).not.toBeNull());
    return { assign, list };
  };

  it('only moves a card where nobody turned the rest on', async () => {
    const { assign } = await moved(false);
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('[data-board-notice="moved"]')!.textContent).not.toMatch(/agent/i);
    expect(assign).not.toHaveBeenCalled();
  }, 20_000);

  it('opens the start of the next step where a person turned it on, and starts nothing by itself', async () => {
    const { assign } = await moved(true, 'PAY-105');
    expect(await screen.findByRole('dialog', { name: /PAY-105/ }, { timeout: 4000 })).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
  }, 20_000);
});

describe('choosing standards, and the switch for moved cards', () => {
  const start = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click((await screen.findAllByRole('button', { name: /^Send to AI agent/ }))[0]!);
    return screen.findByRole('dialog');
  };

  it('offers the recommended rules in one line where a toil project has none, once', async () => {
    const own = (await loadToilProject(fixtureExecute().execute, 'checkout-web')).items.find((i) => i.id.endsWith('#43'))!;
    await open(item('checkout-web', own.id), { config: { ...fixtureConfig(), disabled: null }, rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 0 }) });
    const user = userEvent.setup();
    let dialog = await start(user);
    await user.click(dialog.querySelector<HTMLElement>('[data-step-choice="refine"] input, input[value="refine"]')!);
    await waitFor(() => expect(dialog.querySelector('[data-standards-nudge]')).not.toBeNull());
    await user.click(dialog.querySelector<HTMLElement>('[data-standards-later]')!);
    expect(dialog.querySelector('[data-standards-nudge]')).toBeNull();
    expect(localStorage.getItem('toil-ui.standards-nudge')).toContain('checkout-web');
    cleanup();
    await open(item('checkout-web', own.id), { config: { ...fixtureConfig(), disabled: null }, rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 0 }) });
    dialog = await start(user);
    await user.click(dialog.querySelector<HTMLElement>('[data-step-choice="refine"] input, input[value="refine"]')!);
    expect(dialog.querySelector('[data-standards-nudge]')).toBeNull();
  }, 20_000);

  it('is off until a person turns it on in the toil project\'s settings', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const saveTask = vi.fn(base.saveTask!);
    await open('#/settings/projects/card-payments/agents', { rules: fixtureStandards(), assignments: { ...base, saveTask } });
    const toggle = await waitFor(() => {
      const t = document.querySelector<HTMLElement>('[data-move-starts]');
      expect(t).not.toBeNull();
      return t!;
    });
    const control = toggle.matches('button,input') ? toggle : toggle.querySelector<HTMLElement>('button,input')!;
    await userEvent.setup().click(control);
    await waitFor(() => expect(saveTask).toHaveBeenCalledWith('card-payments', { moveStarts: true }));
  }, 20_000);
});

describe('the evidence a change carries', () => {
  const T = (m: number) => `2026-12-23T08:0${m}:00.000Z`;
  const run = (o: Partial<Assignment>, m: number) => ({ id: `r${m}`, item: ITEM.id, adapter: 'codex', state: 'done', createdAt: T(m), startedAt: T(m), endedAt: T(m), branch: null, summary: null, ...o }) as unknown as Assignment;
  const refine = run({ mode: 'refine', approved: { at: T(1), by: 'sam', how: 'read' } }, 1);
  const build = run({ mode: 'implement', branch: {} as never, standards: { rules: 5, unsure: ['Rule y'], at: 'x' } }, 3);
  const verify = (m: number, o: Partial<Assignment> = {}) => run({ mode: 'verify', summary: { at: T(m), text: '', outcome: 'done', toCheck: [] }, ...o }, m);

  it('ends the commit message with who agreed, the rules, the agent and what Verify said', () => {
    expect(commitMessage(ITEM, evidenceOf([verify(4), refine, build])).trimEnd().split('\n').slice(-4)).toEqual([
      `Story-Approved: ${T(1)} (by a person)`,
      'Story-Rules: 5 checked, none missed, 1 unclear',
      'Built-By: Codex (AI agent), run r3',
      'Verified: passed, run r4',
    ]);
  });

  it('claims only what is on record, and names no account', () => {
    const none = 'Verified: not since the last build';
    expect(evidenceOf([verify(2), run({ mode: 'implement', branch: {} as never }, 3)])).toEqual(['Built-By: Codex (AI agent), run r3', none]);
    // The same build, asked for a change after Verify passed; and a second Verify that failed.
    expect(evidenceOf([verify(4), { ...build, endedAt: T(5) }])).toContain(none);
    expect(evidenceOf([verify(4, { state: 'failed' }), build])).toContain(none);
    // A later build that failed part way may have left its change in the folder.
    expect(evidenceOf([build, run({ mode: 'implement', state: 'failed', worktree: {} as never }, 5)])).toContain('Built-By: Codex (AI agent), run r5');
    expect(evidenceOf([refine, build]).join()).not.toContain('sam');
    expect(evidenceOf([refine])).toEqual([]);
  });
});
