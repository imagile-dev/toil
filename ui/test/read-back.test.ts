// @vitest-environment node
import { execute as toilExecute, mapOwi } from '@imagile-dev/toil/api';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Cache } from '../server/cache.ts';
import type { RequestContext } from '../server/context.ts';
import { Rereads } from '../server/rereads.ts';
import { memoryVerdicts, StandardsService, type JudgeAgents } from '../server/standards.ts';
import { SyncService } from '../server/sync.ts';
import { FIXTURE_NOW } from '../src/fixtures/execute.ts';
import { itemText } from '../src/rules.ts';
import type { Execute } from '../src/toil.ts';
import { stubToil, type StubToil } from './toil-stub.ts';
import { useTempHome } from './temp-home.ts';

useTempHome();

/**
 * Reading an item back after Toil UI's own write (#657). Seen live: a rewrite
 * was applied to a Jira Cloud issue, Sync and judge again synced five seconds
 * later, and the search "since" didn't list the issue yet, because Jira Cloud's
 * search index lags a write. The cache kept the old text, the old verdict still
 * matched it, and the page said the fix hadn't taken. Now a write is noted, the
 * next sync reads the item back by key whatever the search lists, and until it
 * has, nothing is judged on the old text. The filing is confirmed by reading
 * the filing, not by asking the index whether it has heard of it.
 */

const ctx: RequestContext = { viewer: { id: 'local', name: 'you', via: 'loopback' }, signal: new AbortController().signal };
const HOUR = 3_600_000;
const folders: string[] = [];
const caches: Cache[] = [];

afterEach(() => {
  while (caches.length) caches.pop()!.close();
  while (folders.length) rmSync(folders.pop()!, { recursive: true, force: true, maxRetries: 3 });
});

async function setup(toil = stubToil()) {
  const dataDir = mkdtempSync(join(tmpdir(), 'toil-ui-read-back-'));
  folders.push(dataDir);
  let clock = Date.parse(FIXTURE_NOW);
  const now = () => new Date(clock);
  const cache = await Cache.open(dataDir, { retentionDays: 30, now });
  caches.push(cache);
  const rereads = new Rereads(() => now().toISOString());
  const sync = new SyncService({ cache, execute: toil.execute, mapOwi, now, rereads });
  expect((await sync.run(ctx)).error).toBeNull();
  clock += HOUR;
  toil.reset();
  return { toil, cache, sync, rereads, now, advance: (ms: number) => (clock += ms) };
}

const named = (toil: StubToil, command: string) => toil.calls.filter((c) => c.command === command);
const item = (cache: Cache, toilProject: string, key: string) => cache.items(toilProject).find((i) => i.source.key === key)!;
const NEW_TEXT = 'Given a card number reaches the edge, When the edge handles it, Then the core service never sees it.';

/** PAY-104 rewritten in Jira from Toil UI a moment ago, which the search "since" doesn't list yet. */
async function rewritten() {
  const env = await setup();
  const id = item(env.cache, 'card-payments', 'PAY-104').id;
  env.toil.describeJira('PAY-104', NEW_TEXT, env.now().toISOString());
  env.toil.lagging.add('PAY-104');
  return { ...env, id };
}

describe('an item Toil UI changed is read back by key at the next sync (#657)', () => {
  it('without the note, a search that lags the write leaves the old text in the cache (the live bug)', async () => {
    const { toil, cache, sync } = await rewritten();
    expect((await sync.run(ctx)).error).toBeNull();
    expect(named(toil, 'jira issue get')).toEqual([]);
    expect(itemText(item(cache, 'card-payments', 'PAY-104'), null)).not.toContain(NEW_TEXT);
  });

  it('a Jira issue: read with jira issue get though the search lists nothing, its history read again, and nothing owed after', async () => {
    const { toil, cache, sync, rereads, id } = await rewritten();
    rereads.mark('card-payments', [id]);
    const job = await sync.run(ctx);
    expect(job.error).toBeNull();
    expect(named(toil, 'jira issue search').some((c) => c.input.updatedSince !== undefined)).toBe(true);
    expect(job.messages).toContain('card-payments: Jira issues since the last sync: 0 changed');
    // By key, on the search's own Toil project, read-only like every sync call.
    expect(named(toil, 'jira issue get').map((c) => c.input)).toEqual([{ toilProject: 'card-payments', key: ['PAY-104'] }]);
    expect(job.messages).toContain('card-payments: Jira issues read back: 1 changed from Toil UI');
    // A get carries no changelog, so the history is read on its own, and only for that issue.
    expect(named(toil, 'jira issue history').map((c) => c.input.key)).toEqual(['PAY-104']);
    // The OWI record is rebuilt from the tracker's copy: its text and its native copy agree.
    const after = item(cache, 'card-payments', 'PAY-104');
    expect(itemText(after, null)).toContain(NEW_TEXT);
    expect(JSON.stringify(after.native['jira issue search'])).toContain(NEW_TEXT);
    expect(rereads.owedBy('card-payments')).toEqual([]);
    expect(rereads.why('card-payments', id)).toBeNull();
    // Nothing owed: the sync after asks for no read-back.
    toil.reset();
    expect((await sync.run(ctx)).error).toBeNull();
    expect(named(toil, 'jira issue get')).toEqual([]);
  });

  it('an agent about to start on it has it read back first, once, and asks nothing when nothing is owed', async () => {
    const { toil, cache, sync, rereads, id } = await rewritten();
    expect(await sync.bringBack(ctx, 'card-payments', id)).toBe(true);
    expect(toil.calls).toEqual([]);
    rereads.mark('card-payments', [id]);
    // Two steps at once, and a sync already running: each waits, and the item is read by key once.
    const running = sync.run(ctx, 'settlement');
    expect(await Promise.all([sync.bringBack(ctx, 'card-payments', id), sync.bringBack(ctx, 'card-payments', id)])).toEqual([true, true]);
    await running;
    expect(named(toil, 'jira issue get')).toHaveLength(1);
    expect(itemText(item(cache, 'card-payments', 'PAY-104'), null)).toContain(NEW_TEXT);
  });

  it('a Board move is read back too, since it changed when the item was last updated', async () => {
    const { toil, sync, rereads, id } = await rewritten();
    rereads.mark('card-payments', [id], { statusOnly: true });
    expect(await sync.bringBack(ctx, 'card-payments', id)).toBe(true);
    expect(named(toil, 'jira issue get')).toHaveLength(1);
    expect(rereads.owedBy('card-payments')).toEqual([]);
  });

  it('says so when it could not be read back', async () => {
    const { toil, sync, rereads, id } = await rewritten();
    rereads.mark('card-payments', [id]);
    toil.failing.add('jira issue get');
    expect(await sync.bringBack(ctx, 'card-payments', id)).toBe(false);
  });

  it('a read-back that fails keeps the item owed, with why, and the next sync tries again', async () => {
    const { toil, cache, sync, rereads, id } = await rewritten();
    rereads.mark('card-payments', [id]);
    toil.failing.add('jira issue get');
    const job = await sync.run(ctx);
    expect(job.error).toBeNull();
    expect(job.messages.some((m) => m.startsWith('card-payments: reading back PAY-104 failed, jira.imagile.dev answered 503'))).toBe(true);
    expect(itemText(item(cache, 'card-payments', 'PAY-104'), null)).not.toContain(NEW_TEXT);
    expect(rereads.why('card-payments', id)).toBe("PAY-104 was changed from Toil UI, and reading it back failed: jira issue get: jira.imagile.dev answered 503 Service Unavailable. It isn't judged on its old text. Sync again to read it.");
    toil.failing.clear();
    toil.reset();
    expect((await sync.run(ctx)).error).toBeNull();
    expect(itemText(item(cache, 'card-payments', 'PAY-104'), null)).toContain(NEW_TEXT);
    expect(rereads.owedBy('card-payments')).toEqual([]);
  });

  it('an Azure DevOps work item: get-many reads it by id though the search lists nothing', async () => {
    const { toil, cache, sync, rereads, now } = await setup();
    const first = item(cache, 'settlement', String(cache.items('settlement').find((i) => i.source.area === 'ado')!.source.key));
    toil.touchAdo(Number(first.source.key), 'Resolved', now().toISOString());
    toil.lagging.add(first.source.key);
    rereads.mark('settlement', [first.id]);
    expect((await sync.run(ctx)).error).toBeNull();
    expect(named(toil, 'ado work-item get-many').map((c) => c.input.id)).toEqual([[Number(first.source.key)]]);
    expect(item(cache, 'settlement', first.source.key).status).toBe('Resolved');
    expect(rereads.owedBy('settlement')).toEqual([]);
  });

  it('a GitHub issue on a board: github issue get reads it though its board item says nothing moved', async () => {
    const { toil, cache, sync, rereads } = await setup();
    const issue = cache.items('checkout-web').find((i) => i.source.area === 'github' && i.source.key.endsWith('#43'))!;
    const get = toil.canned.find((c) => c.command === 'github issue get')!.data as { issues: Array<{ number: number; title: string }> };
    get.issues.find((i) => i.number === 43)!.title = 'Renamed from Toil UI';
    rereads.mark('checkout-web', [issue.id]);
    expect((await sync.run(ctx)).error).toBeNull();
    expect(named(toil, 'github issue get').map((c) => c.input.number)).toEqual([[43]]);
    expect(item(cache, 'checkout-web', issue.source.key).title).toBe('Renamed from Toil UI');
    expect(rereads.owedBy('checkout-web')).toEqual([]);
  });
});

describe('Sync and judge again after a write (#657)', () => {
  const env = (command: string, data: unknown) => ({ ok: true, data, error: null, meta: { command, durationMs: 0, version: 't', contractVersion: 1, warnings: [] } }) as never;
  /** toil's own `standards list`, with the toil project naming the built-in gherkin rules. */
  const toil: Execute = async (command, input, options) => {
    if (command === 'projects show') return env(command, { toilProject: { name: 'card-payments', standards: { use: ['gherkin'] } } });
    if (command === 'standards list') {
      const all = await toilExecute('standards list', {}, options);
      return { ...all, data: { toilProject: input?.toilProject, standards: (all.data as { standards: Array<{ name: string }> }).standards.filter((s) => s.name === 'gherkin') } } as never;
    }
    throw new Error(`unexpected ${command}`);
  };
  /** An agent that says missed on every rule, and keeps every prompt it was given. */
  const agent = (prompts: string[]): JudgeAgents => ({
    current: () => ({ label: 'Codex (gpt-5)', problem: null }),
    run: async ({ prompt }) => {
      prompts.push(prompt);
      const ids = [...prompt.matchAll(/^id: (.+)$/gm)].map((m) => m[1]!);
      const rules = [...prompt.matchAll(/^rule \d+: standard (\S+), rule id (.+)$/gm)].map((m) => ({ standard: m[1]!, rule: m[2]! }));
      return { text: '```json\n' + JSON.stringify(ids.flatMap((item) => rules.map((r) => ({ item, ...r, verdict: 'missed', reason: 'No scenarios.', quote: null })))) + '\n```', by: 'Codex (gpt-5)' };
    },
  });

  it('judges nothing on the old text while the write is owed, and judges the text it read back', async () => {
    const { cache, sync, rereads, id } = await rewritten();
    const prompts: string[] = [];
    const service = new StandardsService({ execute: toil, items: (p) => cache.items(p), keeper: memoryVerdicts(), agents: agent(prompts), timeLimitMs: () => 60_000, unread: (p, i) => rereads.why(p, i) });
    // Judged once on the text the first sync read: the verdict holds on it.
    expect((await service.judge('card-payments', { items: [id] })).judged).toBe(1);
    expect((await service.read('card-payments')).verdicts[id]?.length).toBeGreaterThan(0);

    // The fix is applied from Toil UI: until it is read back, the old verdict says nothing and the press judges nothing.
    rereads.mark('card-payments', [id]);
    expect((await service.read('card-payments')).verdicts[id]).toBeUndefined();
    const owed = await service.judge('card-payments', { items: [id] });
    expect([owed.judged, owed.left]).toEqual([0, 1]);
    expect(owed.notes).toEqual(["PAY-104 was changed from Toil UI and hasn't been read back from its tracker yet, so it isn't judged on its old text. Sync to read it."]);
    expect(prompts).toHaveLength(1);

    // Sync and judge again: the sync reads it back by key, and the agent is asked about the new text.
    expect((await sync.run(ctx)).error).toBeNull();
    const again = await service.judge('card-payments', { items: [id] });
    expect([again.judged, again.current, again.notes]).toEqual([1, 0, []]);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain(NEW_TEXT);
    expect(again.view.verdicts[id]?.length).toBeGreaterThan(0);
  });

  it('a Board move changes only the status, which the rules never read: its verdicts stand while the read-back is owed', async () => {
    const { cache, rereads, id } = await rewritten();
    const service = new StandardsService({ execute: toil, items: (p) => cache.items(p), keeper: memoryVerdicts(), agents: agent([]), timeLimitMs: () => 60_000, unread: (p, i) => rereads.why(p, i) });
    expect((await service.judge('card-payments', { items: [id] })).judged).toBe(1);
    const before = (await service.read('card-payments')).verdicts[id];
    expect(before?.length).toBeGreaterThan(0);

    rereads.mark('card-payments', [id], { statusOnly: true });
    expect(rereads.owedBy('card-payments')).toEqual([id]);
    expect(rereads.why('card-payments', id)).toBeNull();
    expect((await service.read('card-payments')).verdicts[id]).toEqual(before);
  });
});

describe('a write that lands while a sync is running (#657)', () => {
  it('stays owed: a sync settles only the marks made before it started', () => {
    let clock = '2026-12-07T18:00:00.000Z';
    const rereads = new Rereads(() => clock);
    rereads.mark('p', ['jira:A']);
    clock = '2026-12-07T18:00:05.000Z';
    rereads.mark('p', ['jira:B']);
    // A sync that started at 18:00:02 read both back, but B's write came after it began.
    rereads.done('p', 'jira:A', '2026-12-07T18:00:02.000Z');
    rereads.done('p', 'jira:B', '2026-12-07T18:00:02.000Z');
    expect(rereads.owedBy('p')).toEqual(['jira:B']);
    rereads.done('p', 'jira:B', '2026-12-07T18:00:06.000Z');
    expect(rereads.owedBy('p')).toEqual([]);
  });
});

describe('a Board move and a change to the text, on one item (#721)', () => {
  it('the change to the text wins whichever came first: the item is not judged on its old text', () => {
    const rereads = new Rereads(() => '2026-12-07T18:00:00.000Z');
    rereads.mark('p', ['jira:A']);
    rereads.mark('p', ['jira:A'], { statusOnly: true });
    rereads.mark('p', ['jira:B'], { statusOnly: true });
    rereads.mark('p', ['jira:B']);
    expect(rereads.why('p', 'jira:A')).toContain('A was changed from Toil UI');
    expect(rereads.why('p', 'jira:B')).toContain('B was changed from Toil UI');
  });
});
