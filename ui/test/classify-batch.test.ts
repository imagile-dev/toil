// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fixtureAgent } from '../server/agent.ts';
import { ClassifyRefusal, type ClassifyBackend } from '../server/classify.ts';
import { createUiServer, MAX_BODY } from '../server/server.ts';
import { fixtureStore } from '../server/store.ts';
import type { ApplyPlan, ApplyResult } from '../src/classify-api.ts';
import { batches, CLASSIFY_BODY_MAX, httpClassify, mergePlans } from '../src/server-client.ts';
import { SAMPLE_TEAM } from '../src/fixtures/sample-team.ts';
import type { WorkItem } from '../src/toil.ts';
import { letIn } from './let-in.ts';

/**
 * Apply on a card with many decided items (#683): the plan carries each item's raw record, so 44 Jira items were already more
 * than one request holds. The page sends them in parts and shows one plan and one result; the person presses Apply once.
 */

const template = (SAMPLE_TEAM.owi.items as WorkItem[])[0]!;

/** A Jira item as a search returns it: a description, comments and the custom fields a real issue carries, about 6 KB of record and 4 KB of description. */
function jiraItem(n: number): WorkItem {
  const key = `SCRUM-${n}`;
  const paragraph = { type: 'paragraph', content: [{ type: 'text', text: `As a person working ${key}, I want the thing it describes, so that the work it stands for is done. `.repeat(6) }] };
  const fields = {
    summary: `Item ${n}`,
    description: { type: 'doc', version: 1, content: [paragraph, paragraph] },
    comment: { comments: Array.from({ length: 4 }, (_, c) => ({ id: `${n}${c}`, author: { displayName: 'Someone', emailAddress: 'you@example.com' }, body: { type: 'doc', version: 1, content: [paragraph] } })) },
    labels: ['ktlo'],
    customfield_10020: [{ id: 1, name: 'Sprint 1', state: 'active' }],
    customfield_10042: { value: 'KTLO', id: '10' },
  };
  return { ...template, id: `jira:corp-jira:${key}`, source: { area: 'jira', connection: 'corp-jira', key, command: 'jira issue search' }, title: `Item ${n}`, body: { format: 'markdown', content: `What ${key} is about. `.repeat(200) }, labels: ['ktlo'], history: null, native: { 'jira issue search': { key, fields } } };
}

/** A tracker behind the routes: plan says what would change, apply changes it, and a second apply finds it already done. */
function trackerBackend() {
  const labelled = new Set<string>();
  const plans = new Map<string, string[]>();
  const planned: WorkItem[] = [];
  const sizes: number[] = [];
  const corrected: Array<{ item: WorkItem; context: WorkItem[]; to: string | null }> = [];
  let next = 0;
  const no = () => Promise.reject(new ClassifyRefusal('Not in this test.', 'None.'));
  const backend: ClassifyBackend = {
    ledger: no,
    agents: () => Promise.resolve([]),
    correct: (_t, change) => {
      corrected.push(change);
      return Promise.resolve();
    },
    ask: (_t, items) => Promise.resolve({ by: 'test', answers: items.map((i) => ({ id: i.id, category: 'feature', reason: 'test' })), omitted: 0, warnings: [] }),
    plan: (_t, work) => {
      sizes.push(work.items.length);
      planned.push(...work.items);
      const id = `p${next++}`;
      plans.set(id, work.items.map((i) => i.source.key));
      const changes = work.items.map((i) => ({ id: i.id, key: i.source.key, title: i.title, category: 'feature', labelsFrom: ['ktlo'], labelsAdd: ['feature'], labelsRemove: ['ktlo'], field: null }));
      const plan: ApplyPlan = { id, groups: [{ area: 'jira', connection: 'corp-jira', changes, command: { name: 'jira issue categorize', input: { connection: 'corp-jira', inputFile: 'plan.json' } }, writes: true }], notes: ['One note every part repeats.'] };
      return Promise.resolve(plan);
    },
    apply: (_t, id) => {
      const keys = plans.get(id);
      if (!keys) return Promise.reject(new ClassifyRefusal('That plan is no longer kept, so nothing was written.', 'Open the card again.', 404));
      plans.delete(id);
      const changed = keys.filter((k) => !labelled.has(k));
      for (const k of changed) labelled.add(k);
      const result: ApplyResult = { outcomes: [{ connection: 'corp-jira', changed: changed.map((key) => ({ key, text: 'added feature, removed ktlo' })), unchanged: keys.filter((k) => !changed.includes(k)), failed: [], refused: null }], recorded: { ok: true } };
      return Promise.resolve(result);
    },
    tune: no,
    applyRevision: no,
    saveScheme: no,
  };
  return { backend, sizes, plans, planned, corrected };
}

let close: (() => Promise<void>) | undefined;
let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'toil-ui-classify-batch-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await close?.();
  close = undefined;
  rmSync(dir, { recursive: true, force: true });
});

/** The page's own client against a real server: every request goes through the server's body limit, as a browser's would. */
async function page(backend: ClassifyBackend) {
  const ui = createUiServer({
    settings: { host: '127.0.0.1', port: 0, basePath: '/', dataDir: dir, retentionDays: 30, sample: true },
    store: fixtureStore(),
    agent: fixtureAgent(),
    appDir: dir,
    version: '0.0.0-test',
    toil: { version: '0.0.0-test', contractVersion: 1 },
    classify: backend,
  });
  const { origin } = await ui.listen();
  close = () => ui.close();
  const cookie = await letIn(origin);
  const real = globalThis.fetch;
  const bodies: number[] = [];
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
    if (typeof init.body === 'string') bodies.push(Buffer.byteLength(init.body));
    return real(url, { ...init, headers: { ...(init.headers as Record<string, string>), cookie, origin } });
  });
  return { api: httpClassify(`${origin}/`), bodies };
}

describe('Apply on a card with many items (#683)', () => {
  it('plans and applies 100 Jira items with their raw records, in parts, as one plan and one result', async () => {
    const { backend, sizes, planned } = trackerBackend();
    const { api, bodies } = await page(backend);
    const items = Array.from({ length: 100 }, (_, n) => jiraItem(n + 1));
    expect(Buffer.byteLength(JSON.stringify(items))).toBeGreaterThan(MAX_BODY);
    expect(Buffer.byteLength(JSON.stringify(items.map((i) => ({ ...i, native: {} }))))).toBeGreaterThan(MAX_BODY);

    const plan = await api.plan('demo', { items });
    expect(sizes.length).toBeGreaterThan(1);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(100);
    expect(bodies.every((b) => b <= CLASSIFY_BODY_MAX)).toBe(true);
    expect(plan.groups).toHaveLength(1);
    expect(plan.groups[0]!.changes.map((c) => c.key)).toEqual(items.map((i) => i.source.key));
    expect(plan.notes).toEqual(['One note every part repeats.']);
    // Each record went with only what classification reads: the category field, not the description or comments.
    expect(planned[0]!.native).toEqual({ 'jira issue search': { fields: { summary: 'Item 1', labels: ['ktlo'], customfield_10020: [{ id: 1, name: 'Sprint 1', state: 'active' }], customfield_10042: { value: 'KTLO', id: '10' } } } });

    const result = await api.apply('demo', plan.id);
    expect(result.outcomes).toHaveLength(1);
    expect(result.outcomes[0]!.changed).toHaveLength(100);
    expect(result.outcomes[0]!.refused).toBeNull();
    expect(result.recorded).toEqual({ ok: true });

    // Pressing again (Check again makes a fresh plan) changes nothing: every item is reported as already as wanted.
    const again = await api.apply('demo', (await api.plan('demo', { items })).id);
    expect(again.outcomes[0]!.changed).toEqual([]);
    expect(again.outcomes[0]!.unchanged).toHaveLength(100);
  });

  it('keeps a small card to one plan and one Apply, under the id the server gave it', async () => {
    const { backend, sizes } = trackerBackend();
    const { api } = await page(backend);
    const plan = await api.plan('demo', { items: [jiraItem(1), jiraItem(2)] });
    expect(sizes).toEqual([2]);
    expect(plan.id).toBe('p0');
    expect((await api.apply('demo', plan.id)).outcomes[0]!.changed).toHaveLength(2);
  });

  it('a plan is good for one Apply: the second press of the same plan writes nothing', async () => {
    const { backend } = trackerBackend();
    const { api } = await page(backend);
    const plan = await api.plan('demo', { items: Array.from({ length: 100 }, (_, n) => jiraItem(n + 1)) });
    await api.apply('demo', plan.id);
    await expect(api.apply('demo', plan.id)).rejects.toThrow(/no longer kept/);
  });

  it('reports what was written when a later part is refused, and says why the rest was not', async () => {
    const { backend, plans } = trackerBackend();
    const { api } = await page(backend);
    const plan = await api.plan('demo', { items: Array.from({ length: 100 }, (_, n) => jiraItem(n + 1)) });
    // The last part expires before the press.
    plans.delete([...plans.keys()].at(-1)!);
    const result = await api.apply('demo', plan.id);
    const outcome = result.outcomes[0]!;
    expect(outcome.changed.length).toBeGreaterThan(0);
    expect(outcome.changed.length).toBeLessThan(100);
    expect(outcome.refused).toMatch(/^The rest wasn't applied: .*no longer kept/);
  });

  it('asks the AI agent about many long items in parts and hands back one answer', async () => {
    const { backend } = trackerBackend();
    const { api, bodies } = await page(backend);
    const long = (n: number): WorkItem => ({ ...jiraItem(n), body: { format: 'markdown', content: 'A long description. '.repeat(400) } });
    const got = await api.ask('demo', Array.from({ length: 100 }, (_, n) => long(n + 1)));
    expect(bodies.length).toBeGreaterThan(1);
    expect(got.answers).toHaveLength(100);
    expect(got.by).toBe('test');
  });

  it('refuses, in words, an item too big for any request, before sending any part', async () => {
    const { backend, sizes } = trackerBackend();
    const { api, bodies } = await page(backend);
    const huge: WorkItem = { ...jiraItem(2), body: { format: 'markdown', content: 'x'.repeat(CLASSIFY_BODY_MAX) } };
    await expect(api.plan('demo', { items: [jiraItem(1), huge, jiraItem(3)] })).rejects.toThrow(/^Making the plan: one item here is more than one request carries, so nothing was sent\.$/);
    await expect(api.ask('demo', [jiraItem(1), huge])).rejects.toThrow(/^Asking your AI agent: one item here/);
    expect(sizes).toEqual([]);
    expect(bodies).toEqual([]);
  });

  it('shows the error as before when the first part of a big plan is refused, since nothing was written', async () => {
    const { backend, plans } = trackerBackend();
    const { api } = await page(backend);
    const plan = await api.plan('demo', { items: Array.from({ length: 100 }, (_, n) => jiraItem(n + 1)) });
    plans.delete([...plans.keys()][0]!);
    await expect(api.apply('demo', plan.id)).rejects.toThrow(/no longer kept/);
  });

  it('keeps the parts when the first is refused without being spent, so a second press applies them all', async () => {
    const { backend } = trackerBackend();
    const apply = backend.apply;
    let busy = true;
    backend.apply = (t, id, signal) => (busy ? ((busy = false), Promise.reject(new ClassifyRefusal('An Apply for demo is already running.', 'Wait for it to finish.', 409))) : apply(t, id, signal));
    const { api } = await page(backend);
    const plan = await api.plan('demo', { items: Array.from({ length: 100 }, (_, n) => jiraItem(n + 1)) });
    await expect(api.apply('demo', plan.id)).rejects.toThrow(/already running/);
    expect((await api.apply('demo', plan.id)).outcomes[0]!.changed).toHaveLength(100);
  });

  it('says a set too big for one request is too big, not one item, on the calls that stay one request', async () => {
    const { backend } = trackerBackend();
    const { api } = await page(backend);
    await expect(api.tune('demo', Array.from({ length: 100 }, (_, n) => ({ ...jiraItem(n + 1), body: { format: 'markdown' as const, content: 'A long description. '.repeat(400) } })))).rejects.toThrow(/^Improving the categories: that is more than one request carries, so nothing was sent\.$/);
  });
});

describe('Accept all on items with large records (#683)', () => {
  it('records each acceptance with its parents, sending only the record classification reads', async () => {
    const { backend, corrected } = trackerBackend();
    const { api, bodies } = await page(backend);
    // An Azure DevOps item and its parents, each with a record far bigger than one request.
    const big = (n: number, parent: string | null): WorkItem => ({
      ...jiraItem(n),
      id: `ado:corp-ado:${n}`,
      source: { area: 'ado', connection: 'corp-ado', key: String(n), command: 'ado work-item get' },
      parent,
      native: { 'ado work-item get': { id: n, fields: { 'Custom.WorkCategory': 'KTLO', 'System.Description': 'Long. '.repeat(50_000) }, relations: Array.from({ length: 200 }, (_, r) => ({ rel: 'Related', url: `https://ado.imagile.dev/_apis/wit/workItems/${r}` })) } },
    });
    const [item, ...context] = [big(3, 'ado:corp-ado:2'), big(2, 'ado:corp-ado:1'), big(1, null)];
    expect(Buffer.byteLength(JSON.stringify(item))).toBeGreaterThan(MAX_BODY);
    for (let n = 0; n < 22; n++) await api.correct('demo', { item: item!, context, to: 'feature', reason: 'Accepted the AI agent' });
    expect(corrected).toHaveLength(22);
    expect(bodies.every((b) => b <= CLASSIFY_BODY_MAX)).toBe(true);
    expect(corrected[0]!.item.native).toEqual({ 'ado work-item get': { fields: { 'Custom.WorkCategory': 'KTLO' } } });
    expect(corrected[0]!.context.map((c) => c.id)).toEqual(['ado:corp-ado:2', 'ado:corp-ado:1']);
  });
});

describe('mergePlans', () => {
  const part = (id: string, writes: boolean | null): ApplyPlan => ({ id, notes: [], groups: [{ area: 'jira', connection: 'corp-jira', changes: [], command: { name: 'jira issue categorize', input: {} }, writes }] });
  it('keeps writes unknown unless every part read it, and off if any part says off', () => {
    expect(mergePlans([part('a', true), part('b', true)]).groups[0]!.writes).toBe(true);
    expect(mergePlans([part('a', true), part('b', null)]).groups[0]!.writes).toBeNull();
    expect(mergePlans([part('a', null), part('b', false)]).groups[0]!.writes).toBe(false);
    expect(mergePlans([part('a', true), part('b', null)]).id).toBe('a+b');
  });
});

describe('batches', () => {
  it('fills each run up to the limit, in order, and never leaves a run empty', () => {
    const items = Array.from({ length: 10 }, (_, n) => ({ n, pad: 'x'.repeat(50_000) }));
    const runs = batches(items, { toilProject: 'demo' });
    expect(runs.flat()).toEqual(items);
    expect(runs.every((r) => r.length > 0 && Buffer.byteLength(JSON.stringify({ toilProject: 'demo', items: r })) <= CLASSIFY_BODY_MAX)).toBe(true);
    expect(runs).toHaveLength(3);
    expect(batches([], {})).toEqual([[]]);
  });
});
