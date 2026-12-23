// @vitest-environment jsdom
/**
 * Steps that go straight on to the next without stopping for a person (the maintainer's call, 2026-12-23): the switches,
 * the queue that follows them on one yes, and everything that stops it short. The relay race, with a form for the baton.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { heldLine } from '../src/assign/card.ts';
import { STEPS, goOnOf, straightOn, stepsNamed, type AssignMode, type AssignmentsApi, type GoOn, type TaskChange } from '../src/assign/model.ts';
import { AssignmentQueue, type Keeper, type QueueOptions, type RunContext, type RunResult } from '../src/assign/queue.ts';
import { routeWords } from '../src/assign/step-route.tsx';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureExecute } from '../src/fixtures/execute.ts';
import { loadToilProject } from '../src/load.ts';
import { memoryKeeper } from '../server/assign/files.ts';
import { item, open, resetBrowserState } from './views-kit.tsx';

const goOn = (refine: boolean, plan: boolean, implement: boolean): GoOn => ({ refine, plan, implement });

describe('which steps follow without a stop', () => {
  it('runs on from the step started to the first switch that is off, in any combination', () => {
    for (const refine of [true, false])
      for (const plan of [true, false])
        for (const implement of [true, false]) {
          const g = goOn(refine, plan, implement);
          expect(straightOn('refine', g)).toEqual(!refine ? [] : !plan ? ['plan'] : !implement ? ['plan', 'implement'] : ['plan', 'implement', 'verify']);
          expect(straightOn('implement', g)).toEqual(implement ? ['verify'] : []);
          expect(straightOn('verify', g)).toEqual([]);
          expect(straightOn('investigate', g)).toEqual([]);
        }
  });

  it('is nothing where nobody has said, and says in words where it stops', () => {
    expect(goOnOf(undefined)).toEqual(goOn(false, false, false));
    const name = (m: AssignMode) => m[0]!.toUpperCase() + m.slice(1);
    expect(routeWords('refine', goOn(false, false, false), name)).toBe('Stops for you after each step.');
    expect(routeWords('refine', goOn(true, true, true), name)).toBe('Goes through to Verify without stopping.');
    expect(routeWords('refine', goOn(true, false, true), name)).toBe('Stops for you after Plan.');
    expect(stepsNamed([...STEPS].slice(1), name)).toBe('Plan, Implement and Verify');
  });
});

const ITEMS = (await loadToilProject(fixtureExecute().execute, 'card-payments')).items;
const ITEM = ITEMS.find((i) => i.id === 'corp-jira:PAY-107')!;
const TASK = { planStorage: null, sandbox: true, instructions: null, instructionsAt: null, storage: 'private' as const };
const BRANCH = { name: 'toil/pay-107', folder: '/w/pay-107', files: [{ path: 'a.ts', status: 'modified' }], commits: [], pushed: null, remote: null } as unknown as NonNullable<RunResult['branch']>;

function harness(over: Partial<QueueOptions> = {}, keeper: Keeper = memoryKeeper()) {
  let clock = Date.parse('2026-12-23T08:00:00.000Z');
  let n = 0;
  const runs: Array<{ ctx: RunContext; resolve: (r: RunResult) => void }> = [];
  const applied: string[] = [];
  const queue = new AssignmentQueue({
    keeper,
    runner: { adapters: () => [{ name: 'codex', label: 'Codex', problem: null, implement: null, bare: null }], preferred: () => 'codex', run: (ctx) => new Promise<RunResult>((resolve) => runs.push({ ctx, resolve })) },
    items: () => ITEMS,
    repos: async () => [{ name: 'payments-core', path: '/src/payments-core' }],
    apply: async (_a, p) => (applied.push(p.id), { ok: true, data: {}, error: null, meta: {} }) as never,
    settings: () => ({ concurrent: 1, timeLimitMinutes: 20 }),
    task: async () => TASK,
    now: () => new Date((clock += 1000)).toISOString(),
    newId: () => `run-${String(++n).padStart(8, '0')}`,
    setTimer: () => 0,
    clearTimer: () => undefined,
    ...over,
  });
  const tick = async () => {
    for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0));
  };
  const end = async (extra: Partial<RunResult> = {}) => {
    runs.at(-1)!.resolve({ report: { parts: [{ text: 'Done.' }], citations: [], unverified: [], warnings: [] }, proposals: [], questions: [], usage: null, summary: { text: 'Done.', outcome: 'done', toCheck: [] }, startedOn: { at: '', toil: 't', toilUi: 't', adapter: 'codex', model: null, skills: [], tools: [], toilProject: { name: 'card-payments', fingerprint: null }, item: { id: ITEM.id, updated: null, fingerprint: null }, prompt: null }, branch: null, ...extra } as unknown as RunResult);
    await tick();
  };
  const start = (mode: AssignMode, more: object = {}) => queue.assign({ toilProject: 'card-payments', item: ITEM.id, mode, adapter: 'codex', ...more });
  return { queue, runs, tick, end, start, applied };
}
const PLAN = { plan: { storage: 'private', name: 'p.md', date: '2026-12-23', text: '# Plan' } } as Partial<RunResult>;

describe('the queue, going straight on', () => {
  it('goes from Refine through Verify on the one yes, each a run of its own, and applies nothing', async () => {
    const h = harness();
    const a = await h.start('refine', { withPlan: true, then: ['implement', 'verify'], consent: true });
    expect(a.then).toEqual(['implement', 'verify']);
    await h.tick();
    const rewrite = { id: 'p1', from: 'agent', item: ITEM.id, title: 'Rewrite', reason: 'Yes.', command: 'jira issue update', input: {}, note: null, status: 'proposed', diff: null } as never;
    await h.end({ ...PLAN, proposals: [rewrite] });
    const [implement] = h.queue.all().filter((x) => x.mode === 'implement');
    expect(implement).toMatchObject({ state: 'working', follows: a.id, then: ['verify'], consent: a.consent, repo: 'payments-core', adapter: 'codex' });
    // The rewrite still waits for a press: going on skips the wait, not the approval.
    expect(h.queue.get(a.id)).toMatchObject({ state: 'needs-you' });
    expect(h.queue.get(a.id).then).toBeUndefined();
    await h.end({ branch: BRANCH });
    const [verify] = h.queue.all().filter((x) => x.mode === 'verify');
    expect(verify).toMatchObject({ state: 'working', follows: implement!.id, consent: a.consent });
    expect(verify!.then).toBeUndefined();
    await h.end();
    expect(h.queue.all()).toHaveLength(3);
    expect(h.applied).toEqual([]);
  });

  it('starts nothing more where nobody chose it', async () => {
    const h = harness();
    await h.start('plan');
    await h.tick();
    await h.end(PLAN);
    expect(h.queue.all()).toHaveLength(1);
  });

  it('needs the yes before the first step when a later one works in the code, and refuses a list with a step left out', async () => {
    const h = harness();
    await expect(h.start('plan', { then: ['implement'] })).rejects.toMatchObject({ status: 409, message: expect.stringMatching(/needs your yes first/) });
    await expect(h.start('plan', { then: ['verify'], consent: true })).rejects.toThrow(/in order, with none left out/);
    await expect(h.start('refine', { then: ['implement'], consent: true })).rejects.toThrow(/in order/);
    await expect(h.start('verify', { then: ['refine'], consent: true })).rejects.toThrow(/in order/);
    await expect(h.start('plan', { then: 'implement', consent: true })).rejects.toThrow(/in order/);
    expect(h.queue.all()).toHaveLength(0);
  });

  it('refuses at the start when the switch for building is off, and stops short when it is turned off on the way', async () => {
    const off = harness({ task: async () => ({ ...TASK, sandbox: false }) });
    await expect(off.start('plan', { then: ['implement'], consent: true })).rejects.toThrow(/off for card-payments/);
    let sandbox = true;
    const h = harness({ task: async () => ({ ...TASK, sandbox }) });
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    sandbox = false;
    await h.end(PLAN);
    expect(h.queue.all()).toHaveLength(1);
    expect(h.queue.get(a.id).held).toMatchObject({ step: 'implement', why: expect.stringMatching(/off for card-payments/) });
  });

  it.each<[string, AssignMode, AssignMode[], Partial<RunResult>, RegExp]>([
    ['is only partly done', 'plan', ['implement'], { ...PLAN, summary: { text: 'Half.', outcome: 'partial', toCheck: [] } }, /only partly done/],
    ['wrote no plan', 'plan', ['implement'], {}, /No plan was written/],
    ['changed no file', 'implement', ['verify'], { branch: { ...BRANCH, files: [] } }, /changed no file/],
  ])('stops for the person, saying why, when the run %s', async (_, mode, then, result, why) => {
    const h = harness();
    const a = await h.start(mode, { then, consent: true });
    await h.tick();
    await h.end(result);
    expect(h.queue.all()).toHaveLength(1);
    const held = h.queue.get(a.id).held!;
    expect(heldLine(held)).toMatch(why);
    expect(h.queue.get(a.id).then).toBeUndefined();
  });

  it('waits on a question, and goes on once the answer has been worked in', async () => {
    const h = harness();
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    await h.end({ ask: { question: 'Which vault?', choices: [], at: '' } } as never);
    expect(h.queue.get(a.id)).toMatchObject({ state: 'needs-you', then: ['implement'] });
    expect(h.queue.all()).toHaveLength(1);
    h.queue.answer(a.id, 'The shared one.');
    await h.tick();
    await h.end(PLAN);
    expect(h.queue.all().filter((x) => x.mode === 'implement')).toHaveLength(1);
  });

  it('stops on a question a Plan leaves in its report, and not on what a Refine could not settle, whose plan is then taken up', async () => {
    const h = harness();
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    await h.end({ ...PLAN, questions: ['Which vault?'] });
    expect(h.queue.all()).toHaveLength(1);
    expect(heldLine(h.queue.get(a.id).held!)).toMatch(/It left a question for you/);
    const r = harness();
    const b = await r.start('refine', { withPlan: true, then: ['implement'], consent: true });
    await r.tick();
    await r.end({ ...PLAN, questions: ['Which vault?'] });
    expect(r.queue.all().filter((x) => x.mode === 'implement')).toHaveLength(1);
    expect(r.queue.get(b.id).state).toBe('done');
  });

  it('hands each step the plan the one before it worked from, unless a newer one was written', async () => {
    const h = harness();
    await h.start('plan', { then: ['implement', 'verify'], consent: true });
    await h.tick();
    await h.end(PLAN);
    expect(h.runs.at(-1)!.ctx).toMatchObject({ assignment: { mode: 'implement' }, planned: { text: '# Plan' } });
    await h.end({ ...PLAN, branch: BRANCH });
    expect(h.runs.at(-1)!.ctx).toMatchObject({ assignment: { mode: 'verify' }, planned: { text: '# Plan' } });
  });

  it('drops the rest when a run fails, so trying again starts that step alone', async () => {
    let fail = true;
    const h = harness();
    const run = h.queue['o'].runner.run;
    h.queue['o'].runner.run = (ctx) => (fail ? Promise.reject(new Error('The model went away.')) : run(ctx));
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    expect(h.queue.get(a.id)).toMatchObject({ state: 'failed' });
    expect(h.queue.get(a.id).then).toBeUndefined();
    fail = false;
    h.queue.say(a.id, 'Try again.');
    await h.tick();
    await h.end(PLAN);
    expect(h.queue.all()).toHaveLength(1);
  });

  it('starts nothing by itself when Toil UI opens again, a next step that was waiting for a slot included', async () => {
    const keeper = memoryKeeper();
    const h = harness({}, keeper);
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    await h.end(PLAN);
    const next = keeper.load().find((x) => x.follows === a.id)!;
    keeper.save({ ...next, state: 'queued', waiting: 'slot', startedAt: null });
    const again = harness({}, keeper);
    await again.tick();
    expect(again.runs).toHaveLength(0);
    expect(again.queue.get(next.id)).toMatchObject({ state: 'failed', stop: { message: expect.stringMatching(/before this step could start/) } });
  });

  it('gives way to a step a person starts, or a message they send, while it is going on', async () => {
    // The first check of the hand-over waits here, as a slow tracker read would.
    let slow = false;
    let release: () => void = () => undefined;
    const h = harness({ settings: () => ({ concurrent: 2, timeLimitMinutes: 20 }), repos: async () => [{ name: 'payments-core', path: '/src/payments-core' }], task: async () => (slow ? ((slow = false), new Promise<void>((r) => (release = r)).then(() => TASK)) : TASK) });
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    slow = true;
    await h.end(PLAN);
    await h.start('implement', { consent: true });
    release();
    await h.tick();
    expect(h.queue.all().filter((x) => x.mode === 'implement')).toHaveLength(1);
    expect(heldLine(h.queue.get(a.id).held!)).toMatch(/already working in this item's folder/);

    const m = harness({ settings: () => ({ concurrent: 2, timeLimitMinutes: 20 }), task: async () => (slow ? ((slow = false), new Promise<void>((r) => (release = r)).then(() => TASK)) : TASK) });
    const b = await m.start('plan', { then: ['implement'], consent: true });
    await m.tick();
    slow = true;
    await m.end(PLAN);
    m.queue.say(b.id, 'Shorter, please.');
    release();
    await m.tick();
    // The run that was started again is still one that can be stopped, and holds its slot.
    expect(m.queue.get(b.id).state).toBe('working');
    m.queue.cancel(b.id);
    expect(m.queue.busy).toBe(true);
  });

  it('stops after this step when a person says so, and when they stop the run', async () => {
    const h = harness();
    const a = await h.start('plan', { then: ['implement', 'verify'], consent: true });
    await h.tick();
    expect(h.queue.hold(a.id).then).toBeUndefined();
    expect(() => h.queue.hold(a.id)).toThrow(/already stops/);
    await h.end(PLAN);
    expect(h.queue.all()).toHaveLength(1);
    const b = harness();
    const c = await b.start('plan', { then: ['implement'], consent: true });
    await b.tick();
    b.queue.cancel(c.id);
    expect(b.queue.get(c.id).then).toBeUndefined();
  });

  it('says it never went on when Toil UI stopped in between', async () => {
    const keeper = memoryKeeper();
    const h = harness({}, keeper);
    const a = await h.start('plan', { then: ['implement'], consent: true });
    await h.tick();
    await h.end(PLAN);
    const r = keeper.load().find((x) => x.id === a.id)!;
    keeper.save({ ...r, then: ['implement'], state: 'done' });
    const again = harness({}, keeper);
    expect(again.queue.get(a.id).held).toMatchObject({ step: 'implement', why: expect.stringMatching(/Toil UI stopped/) });
  });
});

describe('the switches, in the start dialog', () => {
  beforeEach(resetBrowserState);
  afterEach(cleanup);

  it('asks once for the whole run, starts it so, and remembers the switches for this toil project', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const saved: Array<[string, TaskChange]> = [];
    const asked: unknown[] = [];
    const api: AssignmentsApi = {
      ...base,
      assign: async (r) => (asked.push(r), base.assign(r)),
      saveTask: async (p, change) => (saved.push([p, change]), (await base.list(p)).task!),
    };
    await open(item('card-payments', 'corp-jira:PAY-107'), { assignments: api });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Send to AI agent' }, { timeout: 4000 }));
    const dialog = await screen.findByRole('dialog', { name: /Send to AI agent|PAY-107/ });
    await user.click(await within(dialog).findByRole('radio', { name: /^Plan/ }));
    const route = within(dialog).getByRole('group', { name: 'When it stops for you' });
    expect(route.textContent).toContain('Stops for you after each step.');
    await user.click(within(route).getByRole('button', { name: 'Go straight on from Plan to Implement' }));
    await user.click(within(route).getByRole('button', { name: 'Go straight on from Implement to Verify' }));
    expect(route.textContent).toContain('Goes through to Verify without stopping.');
    // Nothing is kept until a run starts on it.
    expect(saved).toEqual([]);
    const next = await waitFor(() => {
      const b = within(dialog).getByRole<HTMLButtonElement>('button', { name: /^Continue/ });
      expect(b.disabled).toBe(false);
      return b;
    });
    await user.click(next);
    const yes = await screen.findByRole('dialog', { name: /^Before .+ starts$/ });
    expect(yes.querySelector('[data-consent-line]')!.textContent).toContain('Plan, Implement and Verify');
    expect(yes.querySelector('[data-consent-covers]')!.textContent).toMatch(/^Pressing Start covers Plan, Implement and Verify, and nobody asks again/);
    await user.click(within(yes).getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(asked).toEqual([expect.objectContaining({ mode: 'plan', then: ['implement', 'verify'], consent: true })]));
    await waitFor(() => expect(saved).toEqual([['card-payments', { goOn: { plan: true, implement: true } }]]));
  }, 20_000);
});
