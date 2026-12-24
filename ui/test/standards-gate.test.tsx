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
import { rulesHeld, type JudgeResult, type RulesHeld, type RulesView, type RuleVerdict } from '../src/rules.ts';
import { memoryKeeper } from '../server/assign/files.ts';
import { item, open, resetBrowserState } from './views-kit.tsx';

const verdict = (rule: string, said: RuleVerdict['verdict'], quote: string | null = null) => ({ standard: 'story', rule, name: `Rule ${rule}`, verdict: said, reason: 'r', quote, note: null, by: 'Codex', at: 'x' }) as unknown as RuleVerdict;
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
    expect(await rulesHeld({ read, judge }, 'a', [verdict('x', 'met'), verdict('y', 'na')])).toMatchObject({ rules: 2, missed: [], unsure: [{ rule: 'y' }] });
    expect(judge).not.toHaveBeenCalled();
    expect((await rulesHeld({ read, judge }, 'a', [verdict('x', 'met')])).missed).toHaveLength(1);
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
    expect(seen).toEqual([[expect.objectContaining({ rule: 'x', verdict: 'met' })]]);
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
    expect(within(dialog).getByRole<HTMLButtonElement>('button', { name: /^(Start|Send to AI agent)$/ }).disabled).toBe(true);
    await user.click(within(short).getByRole('button', { name: 'Refine it to add that' }));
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
  const run = (o: Partial<Assignment>, minute: number) => ({ id: `r${minute}`, item: ITEM.id, adapter: 'codex', createdAt: `2026-12-23T08:0${minute}:00.000Z`, branch: null, summary: null, ...o }) as unknown as Assignment;
  const refine = run({ mode: 'refine', approved: { at: '2026-12-23T08:01:30.000Z', by: 'sam', how: 'read' } }, 1);
  const build = run({ mode: 'implement', branch: {} as never, standards: { rules: 5, unsure: ['Rule y'], at: 'x' } }, 3);

  it('ends the commit message with who agreed, the rules, the agent and what Verify said', () => {
    const verify = run({ mode: 'verify', summary: { at: 'x', text: '', outcome: 'done', toCheck: [] } }, 4);
    expect(commitMessage(ITEM, evidenceOf([verify, refine, build])).trimEnd().split('\n').slice(-4)).toEqual([
      'Story-Approved: 2026-12-23T08:01:30.000Z (by a person)',
      'Story-Rules: 5 checked, none missed, 1 unclear',
      'Built-By: Codex (AI agent), run r3',
      'Verified: passed, run r4',
    ]);
  });

  it('claims only what is on record: no Verify since the build reads as not run, and no account is named', () => {
    const old = run({ mode: 'verify', summary: { at: 'x', text: '', outcome: 'done', toCheck: [] } }, 2);
    const said = evidenceOf([old, run({ mode: 'implement', branch: {} as never }, 3)]);
    expect(said).toEqual(['Built-By: Codex (AI agent), run r3', 'Verified: not run']);
    expect(evidenceOf([refine, build]).join()).not.toContain('sam');
    expect(evidenceOf([refine])).toEqual([]);
  });
});
