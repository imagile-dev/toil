import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fixtureAgent } from '../server/agent.ts';
import { HiddenRefusal } from '../server/hidden-blockers.ts';
import { createUiServer, type UiServerOptions } from '../server/server.ts';
import { fixtureStore } from '../server/store.ts';
import { EMPTY_STATE } from '../src/model/hidden-blockers.ts';
import { letIn } from './let-in.ts';

/**
 * `api/hidden-blockers/*` (#666): the page names a Toil project and a suggestion's key, and nothing else reaches the service;
 * a malformed body is refused before it does, and the service's refusals keep their status and fix.
 */

describe('api/hidden-blockers', () => {
  let close: (() => Promise<void>) | undefined;
  let dir = '';
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'toil-ui-hidden-routes-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  });
  afterEach(async () => {
    await close?.();
    close = undefined;
    rmSync(dir, { recursive: true, force: true });
  });

  type Service = NonNullable<UiServerOptions['hiddenBlockers']>;
  function recording(): { service: Service; asked: unknown[][] } {
    const asked: unknown[][] = [];
    const service: Service = {
      view: async (...a) => (asked.push(['view', a[0]]), { ...EMPTY_STATE, plans: {}, agents: [], agent: null }),
      find: async (...a) => (asked.push(['find', a[0], a[1]]), EMPTY_STATE),
      decide: async (...a) => (asked.push(['decide', ...a]), EMPTY_STATE),
      link: async (toilProject, key) => {
        asked.push(['link', toilProject, key]);
        if (key === 'refused') throw new HiddenRefusal('Nope.', 'Do this.', 409);
        return { state: EMPTY_STATE, ok: true, message: 'linked', fix: null };
      },
    };
    return { service, asked };
  }

  async function serve(hiddenBlockers?: Service) {
    const ui = createUiServer({
      settings: { host: '127.0.0.1', port: 0, basePath: '/', dataDir: dir, retentionDays: 30, sample: true },
      store: fixtureStore(),
      agent: fixtureAgent(),
      appDir: dir,
      version: '0.0.0-test',
      toil: { version: '0.0.0-test', contractVersion: 1 },
      ...(hiddenBlockers ? { hiddenBlockers } : {}),
    });
    const { origin } = await ui.listen();
    close = () => ui.close();
    const cookie = await letIn(origin);
    const call = async (path: string, body?: unknown) => {
      const res = await fetch(new URL(`/api/${path}`, origin), { method: body === undefined ? 'GET' : 'POST', headers: { cookie, origin, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: res.status, body: (await res.json()) as { error?: { message: string; fix: string }; ok?: boolean; message?: string } };
    };
    return call;
  }

  it('passes the Toil project, key, decision and adapter through, and only those', async () => {
    const r = recording();
    const call = await serve(r.service);
    expect((await call('hidden-blockers?toilProject=payments')).status).toBe(200);
    expect((await call('hidden-blockers/find', { toilProject: 'payments', adapter: 'codex' })).status).toBe(200);
    expect((await call('hidden-blockers/decide', { toilProject: 'payments', key: 'a>b', decision: 'dismiss' })).status).toBe(200);
    expect((await call('hidden-blockers/link', { toilProject: 'payments', key: 'a>b' })).body).toMatchObject({ ok: true, message: 'linked' });
    expect(r.asked.filter((a) => a[0] !== 'view')).toEqual([
      ['find', 'payments', 'codex'],
      ['decide', 'payments', 'a>b', 'dismiss'],
      ['link', 'payments', 'a>b'],
    ]);
  });

  it.each([
    ['find', { toilProject: 'Not A Name', adapter: 'codex' }],
    ['find', { toilProject: 'payments' }],
    ['find', { toilProject: 'payments', adapter: 'codex', command: 'jira issue link' }],
    ['find', { toilProject: 'payments', adapter: '../bin' }],
    ['decide', { toilProject: 'payments', key: 'a>b', decision: 'link' }],
    ['decide', { toilProject: 'payments', key: 'a>b', decision: 'note' }],
    ['decide', { toilProject: 'payments', key: 'x'.repeat(701), decision: 'dismiss' }],
    ['link', { toilProject: 'payments', key: 'a>b', connection: 'prod' }],
  ])('refuses a malformed %s body before it reaches the service', async (route, body) => {
    const r = recording();
    const call = await serve(r.service);
    const res = await call(`hidden-blockers/${route}`, body);
    expect(res.status).toBe(400);
    expect(r.asked).toEqual([]);
  });

  it("keeps a refusal's status and fix, and says plainly when there is no service", async () => {
    const call = await serve(recording().service);
    expect(await call('hidden-blockers/link', { toilProject: 'payments', key: 'refused' })).toEqual({ status: 409, body: { error: expect.objectContaining({ message: 'Nope.', fix: 'Do this.' }) } });
    await close?.();
    const bare = await serve();
    expect((await bare('hidden-blockers?toilProject=payments')).status).toBe(404);
  });
});
