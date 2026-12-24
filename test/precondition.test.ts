import { describe, expect, it } from 'vitest';
import { commandName, type AnyCommand } from '../src/core/command.js';
import { checkUnchanged } from '../src/core/precondition.js';
import { execute } from '../src/core/run.js';
import { commands } from '../src/registry.js';
import { config as adoConfig, ADO } from './fixtures/ado.fixture.js';
import { config as adoCloudConfig, ORG_URL } from './fixtures/ado-cloud-data.js';
import { config as jiraCloudConfig, SITE } from './fixtures/jira-cloud-data.js';
import { config as jiraConfig, JIRA } from './fixtures/jira.fixture.js';
import { API as GITHUB } from './fixtures/github.fixture.js';
import { testContext } from './harness/context.js';
import type { RecordedRequest, Route } from './harness/fake-fetch.js';

/**
 * `--if-unchanged-since` (#667) on every area that has it: the read each one
 * makes before the write, the write going out only when the item is no newer
 * than the call's instant, and CHANGED_SINCE_READ with nothing written when it
 * is. Every case checks the requests sent, so a check that writes first, or
 * reads what it needn't, fails here. The payloads are invented from the
 * vendors' docs; the live checks are in the PR.
 */

const cmd = (name: string): AnyCommand => commands.find((d) => commandName(d) === name)!;
const write = { allowWrite: true };

async function run(name: string, input: Record<string, unknown>, routes: Route[], config: Record<string, Record<string, unknown>>) {
  const t = testContext({ config, routes });
  const envelope = await execute(cmd(name), { ...input, ...write }, t.context);
  return { envelope, calls: t.http.calls };
}

const sent = (calls: RecordedRequest[]) => calls.map((c) => `${c.method} ${decodeURIComponent(c.url)}${c.body ? ` ${c.body}` : ''}`);

const READ_AT = '2026-11-19T10:00:00.000Z';
const BEFORE = '2026-11-19T09:59:59.000+0000';
const AFTER = '2026-11-19T10:00:01.000+0000';

describe('checkUnchanged', () => {
  const item = { item: 'Jira issue PROJ-1', from: 'updated', reread: 'toil jira issue get PROJ-1' };
  it('passes an item last changed at or before the instant, whatever the zone', async () => {
    await expect(checkUnchanged({ ...item, expected: READ_AT, current: async () => '2026-11-19T10:00:00.000+0000' })).resolves.toBeUndefined();
    await expect(checkUnchanged({ ...item, expected: '2026-11-19T11:00:00+01:00', current: async () => BEFORE })).resolves.toBeUndefined();
  });

  it('refuses an item changed after it, with the time it changed and how to re-read it', async () => {
    await expect(checkUnchanged({ ...item, expected: READ_AT, current: async () => AFTER })).rejects.toMatchObject({
      code: 'CHANGED_SINCE_READ',
      message: expect.stringContaining('Jira issue PROJ-1 changed after 2026-11-19T10:00:00.000Z (it was last changed at 2026-11-19T10:00:01.000Z)'),
      fix: expect.stringContaining('toil jira issue get PROJ-1'),
      details: { item: 'Jira issue PROJ-1', expected: READ_AT, current: '2026-11-19T10:00:01.000Z' },
    });
  });

  it('refuses an instant it can\'t read before reading anything', async () => {
    let read = false;
    await expect(checkUnchanged({ ...item, expected: 'yesterday', current: async () => ((read = true), BEFORE) })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(read).toBe(false);
  });

  it('refuses when the tracker gives no time, since a check that passes by default is no check', async () => {
    await expect(checkUnchanged({ ...item, expected: READ_AT, current: async () => null })).rejects.toMatchObject({ code: 'HTTP', message: expect.stringContaining('no updated') });
  });
});

for (const variant of [
  { label: 'jira', base: `${JIRA}/rest/api/2`, config: jiraConfig, assignee: 'jsmith' },
  { label: 'jira on Cloud', base: `${SITE}/rest/api/3`, config: jiraCloudConfig, assignee: '5b10ac8d82e05b22cc7d4ef5' },
] as const) {
  const issuePath = new URL(`${variant.base}/issue/PROJ-1`).pathname;
  const routes = (updated: string): Route[] => [
    { path: issuePath, query: { fields: 'updated' }, respond: { json: { id: '10001', key: 'PROJ-1', fields: { updated } } } },
    { method: 'PUT', path: issuePath, respond: { status: 204 } },
    { method: 'PUT', path: `${issuePath}/assignee`, respond: { status: 204 } },
    { method: 'POST', path: `${issuePath}/transitions`, respond: { status: 204 } },
    {
      path: issuePath,
      query: { fields: 'issuetype,status', expand: 'transitions' },
      respond: { json: { key: 'PROJ-1', fields: { issuetype: { name: 'Story' }, status: { name: 'To Do', id: '1', statusCategory: { id: 2, key: 'new', name: 'To Do' } } }, transitions: [{ id: '31', name: 'Done', to: { name: 'Done', id: '10001', statusCategory: { id: 3, key: 'done', name: 'Done' } } }] } },
    },
  ];
  const read = `GET ${variant.base}/issue/PROJ-1?fields=updated`;

  describe(`${variant.label} --if-unchanged-since`, () => {
    it('issue update reads updated, then writes, when nothing changed since', async () => {
      const { envelope, calls } = await run('jira issue update', { key: 'PROJ-1', summary: 'New', ifUnchangedSince: READ_AT }, routes(BEFORE), variant.config);
      expect(envelope).toMatchObject({ ok: true, data: { updated: 'PROJ-1' } });
      expect(sent(calls).map((c) => c.split(' {')[0])).toEqual([read, `PUT ${variant.base}/issue/PROJ-1`]);
    });

    it('issue update writes nothing when the issue changed after the read', async () => {
      const { envelope, calls } = await run('jira issue update', { key: 'PROJ-1', description: 'Replaces it all', ifUnchangedSince: READ_AT }, routes(AFTER), variant.config);
      expect(envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', fix: expect.stringContaining('toil jira issue get PROJ-1') });
      expect(sent(calls)).toEqual([read]);
    });

    it('issue transition by id and issue assign check the same way', async () => {
      const moved = await run('jira issue transition', { key: 'PROJ-1', transition: '31', ifUnchangedSince: READ_AT }, routes(AFTER), variant.config);
      expect(moved.envelope.error?.code).toBe('CHANGED_SINCE_READ');
      expect(sent(moved.calls)).toEqual([read]);
      const assigned = await run('jira issue assign', { key: 'PROJ-1', assignee: variant.assignee, ifUnchangedSince: READ_AT }, routes(BEFORE), variant.config);
      expect(assigned.envelope.ok).toBe(true);
      expect(sent(assigned.calls).map((c) => c.split(' {')[0])).toEqual([read, `PUT ${variant.base}/issue/PROJ-1/assignee`]);
    });

    it('issue transition --to resolves first, then reads updated right before the POST, and sends no POST when it changed', async () => {
      const resolve = `GET ${variant.base}/issue/PROJ-1?fields=issuetype,status&expand=transitions`;
      const moved = await run('jira issue transition', { key: 'PROJ-1', to: 'done', ifUnchangedSince: READ_AT }, routes(BEFORE), variant.config);
      expect(moved.envelope.ok).toBe(true);
      expect(sent(moved.calls)).toEqual([resolve, read, `POST ${variant.base}/issue/PROJ-1/transitions {"transition":{"id":"31"}}`]);
      const refused = await run('jira issue transition', { key: 'PROJ-1', to: 'done', ifUnchangedSince: READ_AT }, routes(AFTER), variant.config);
      expect(refused.envelope.error?.code).toBe('CHANGED_SINCE_READ');
      expect(sent(refused.calls)).toEqual([resolve, read]);
    });

    it('without it, sends exactly what it always sent, and warns that the write was not checked', async () => {
      const { envelope, calls } = await run('jira issue update', { key: 'PROJ-1', summary: 'New' }, routes(AFTER), variant.config);
      expect(sent(calls).map((c) => c.split(' {')[0])).toEqual([`PUT ${variant.base}/issue/PROJ-1`]);
      expect(envelope.meta.warnings).toEqual([{ code: 'UNGUARDED_WRITE', message: expect.stringContaining('toil jira issue get PROJ-1') }]);
    });
  });
}

for (const variant of [
  { label: 'ado', items: `${ADO}/DefaultCollection/_apis/wit/workitems`, input: { collection: 'DefaultCollection', project: 'Imagile', id: '42' }, config: adoConfig },
  { label: 'ado on Services', items: `${ORG_URL}/_apis/wit/workitems`, input: { id: 42 }, config: adoCloudConfig },
] as const) {
  const itemPath = new URL(`${variant.items}/42`).pathname;
  const routes = (changed: string, patch: Route['respond'] = { json: { id: 42, rev: 8, fields: {} } }): Route[] => [
    { path: itemPath, query: { 'api-version': '7.1', fields: 'System.ChangedDate' }, respond: { json: { id: 42, rev: 7, fields: { 'System.ChangedDate': changed } } } },
    { method: 'PATCH', path: itemPath, respond: patch },
  ];
  const read = `GET ${variant.items}/42?api-version=7.1&fields=System.ChangedDate`;

  describe(`${variant.label} --if-unchanged-since`, () => {
    it('work-item update reads the item, then sends its patch after a test of the revision it read', async () => {
      const { envelope, calls } = await run('ado work-item update', { ...variant.input, field: ['System.Title=New'], ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z'), variant.config);
      expect(envelope.ok).toBe(true);
      expect(sent(calls)).toEqual([read, `PATCH ${variant.items}/42?api-version=7.1 [{"op":"test","path":"/rev","value":7},{"op":"add","path":"/fields/System.Title","value":"New"}]`]);
    });

    it('work-item transition writes nothing when ChangedDate is later than the read', async () => {
      const { envelope, calls } = await run('ado work-item transition', { ...variant.input, state: 'Resolved', ifUnchangedSince: READ_AT }, routes('2026-11-19T10:05:00Z'), variant.config);
      expect(envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', details: { item: 'Azure DevOps work item 42', current: '2026-11-19T10:05:00.000Z' } });
      expect(sent(calls)).toEqual([read]);
    });

    it('without it, warns that the write was not checked; Services\' own --rev is checked, and warns only that --rev is deprecated', async () => {
      const plain = await run('ado work-item update', { ...variant.input, field: ['System.Title=New'] }, routes('2026-11-19T09:00:00Z'), variant.config);
      expect(plain.envelope.meta.warnings?.map((w) => w.code)).toEqual(['UNGUARDED_WRITE']);
      if (variant.label === 'ado on Services') {
        const rev = await run('ado work-item update', { ...variant.input, field: ['System.Title=New'], rev: 7 }, routes('2026-11-19T09:00:00Z'), variant.config);
        expect(rev.envelope.meta.warnings).toEqual([{ code: 'DEPRECATED_FLAG', message: expect.stringContaining('--if-unchanged-since') }]);
      }
    });

    it('work-item assign: a change between the read and the write fails the test, and is CHANGED_SINCE_READ too', async () => {
      // Captured from Azure DevOps Services on 19 November 2026 (#667), sanitized: a failed test op is a 412 with this message.
      const conflict = { status: 412, json: { message: 'VS403351: Test Operation for path /rev failed, value 8 was not equal to test value 7.' } };
      const { envelope, calls } = await run('ado work-item assign', { ...variant.input, assignee: 'you@example.com', ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z', conflict), variant.config);
      expect(envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', details: { current: null } });
      expect(calls.map((c) => c.method)).toEqual(['GET', 'PATCH']);
    });
  });
}

describe('github --if-unchanged-since', () => {
  const issuePath = new URL(`${GITHUB}/repos/imagile/toil-probe/issues/9`).pathname;
  const routes = (updatedAt: string): Route[] => [
    { path: issuePath, respond: { json: { number: 9, state: 'open', updated_at: updatedAt } } },
    { method: 'PATCH', path: issuePath, respond: { json: { number: 9, state: 'closed', updated_at: '2026-11-19T10:10:00Z' } } },
  ];
  const at = { owner: 'imagile', repo: 'toil-probe', number: '9' };
  const config = { github: { baseUrl: GITHUB, token: 'test-token', writes: true } };

  it('issue close reads updated_at, then closes', async () => {
    const { envelope, calls } = await run('github issue close', { ...at, ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z'), config);
    expect(envelope.ok).toBe(true);
    expect(sent(calls)).toEqual([`GET ${GITHUB}/repos/imagile/toil-probe/issues/9`, `PATCH ${GITHUB}/repos/imagile/toil-probe/issues/9 {"state":"closed"}`]);
  });

  it('issue update replaces the body only when nothing changed since', async () => {
    const same = await run('github issue update', { ...at, body: 'New', ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z'), config);
    expect(sent(same.calls)).toEqual([`GET ${GITHUB}/repos/imagile/toil-probe/issues/9`, `PATCH ${GITHUB}/repos/imagile/toil-probe/issues/9 {"body":"New"}`]);
    const moved = await run('github issue update', { ...at, body: 'New', ifUnchangedSince: READ_AT }, routes('2026-11-19T10:00:30Z'), config);
    expect(moved.envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ' });
    expect(moved.calls.map((c) => c.method)).toEqual(['GET']);
  });

  it('issue reopen writes nothing when the issue changed after the read', async () => {
    const { envelope, calls } = await run('github issue reopen', { ...at, ifUnchangedSince: READ_AT }, routes('2026-11-19T10:00:30Z'), config);
    expect(envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', fix: expect.stringContaining('toil github issue get 9 --owner imagile --repo toil-probe') });
    expect(calls.map((c) => c.method)).toEqual(['GET']);
  });
});

describe('github project status --if-unchanged-since', () => {
  const config = { github: { baseUrl: GITHUB, token: 'test-token', writes: true } };
  const graphqlPath = new URL(GITHUB).pathname.replace(/\/v3$/, '') + '/graphql';
  const routes = (updatedAt: string, draft = false): Route[] => [
    {
      method: 'POST',
      path: graphqlPath,
      respond: (request) => {
        const query = (JSON.parse(request.body ?? '{}') as { query: string }).query;
        if (query.includes('updateProjectV2ItemFieldValue')) return { json: { data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'PVTI_abc12345' } } } } };
        return {
          json: {
            data: {
              node: {
                __typename: 'ProjectV2Item',
                id: 'PVTI_abc12345',
                project: { id: 'PVT_1', number: 3, title: 'Roadmap', owner: { login: 'imagile' }, field: { id: 'F_1', name: 'Status', options: [{ id: 'o1', name: 'Todo' }, { id: 'o2', name: 'Done' }] } },
                fieldValueByName: { name: 'Todo', optionId: 'o1' },
                // A draft issue has a time but no number or repository, and only the DraftIssue fragment brings the time.
                content: draft ? (query.includes('... on DraftIssue { updatedAt }') ? { updatedAt } : {}) : { number: 9, updatedAt, repository: { nameWithOwner: 'imagile/toil-probe' } },
              },
            },
          },
        };
      },
    },
  ];
  const mutations = (calls: RecordedRequest[]) => calls.filter((c) => c.body?.includes('updateProjectV2ItemFieldValue')).length;

  it('compares the issue\'s updatedAt from the read it already makes, then sets the Status', async () => {
    const { envelope, calls } = await run('github project status', { item: 'PVTI_abc12345', to: 'Done', ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z'), config);
    expect(envelope.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(mutations(calls)).toBe(1);
  });

  it('sends no mutation when the issue changed after the read, and says how to read it again', async () => {
    const { envelope, calls } = await run('github project status', { item: 'PVTI_abc12345', to: 'Done', ifUnchangedSince: READ_AT }, routes('2026-11-19T10:00:30Z'), config);
    expect(envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', fix: expect.stringContaining('toil github issue get 9 --owner imagile --repo toil-probe') });
    expect(mutations(calls)).toBe(0);
  });

  it('checks a draft issue card by its own updatedAt, and names the project items to read it again', async () => {
    const passed = await run('github project status', { item: 'PVTI_abc12345', to: 'Done', ifUnchangedSince: READ_AT }, routes('2026-11-19T09:00:00Z', true), config);
    expect(passed.envelope.ok).toBe(true);
    expect(mutations(passed.calls)).toBe(1);
    const refused = await run('github project status', { item: 'PVTI_abc12345', to: 'Done', ifUnchangedSince: READ_AT }, routes('2026-11-19T10:00:30Z', true), config);
    expect(refused.envelope.error).toMatchObject({ code: 'CHANGED_SINCE_READ', fix: expect.stringContaining('toil github project items') });
    expect(mutations(refused.calls)).toBe(0);
  });

  it('refuses an instant it can\'t read before reading anything', async () => {
    const { envelope, calls } = await run('github project status', { item: 'PVTI_abc12345', to: 'Done', ifUnchangedSince: 'soon' }, routes('2026-11-19T09:00:00Z'), config);
    expect(envelope.error?.code).toBe('INVALID_INPUT');
    expect(calls).toHaveLength(0);
  });
});

for (const variant of [
  { label: 'jira', base: `${JIRA}/rest/api/2`, agile: `${JIRA}/rest/agile/1.0`, config: jiraConfig },
  { label: 'jira on Cloud', base: `${SITE}/rest/api/3`, agile: `${SITE}/rest/agile/1.0`, config: jiraCloudConfig },
] as const) {
  describe(`${variant.label} issue set-sprint --if-unchanged-since`, () => {
    const routes = (updated: string): Route[] => [
      { path: new URL(`${variant.base}/issue/PROJ-1`).pathname, query: { fields: 'updated' }, respond: { json: { key: 'PROJ-1', fields: { updated } } } },
      { method: 'POST', path: new URL(`${variant.agile}/sprint/42/issue`).pathname, respond: { status: 204 } },
    ];

    it('reads updated, then moves the issue into the sprint', async () => {
      const { envelope, calls } = await run('jira issue set-sprint', { key: 'PROJ-1', sprint: 42, ifUnchangedSince: READ_AT }, routes(BEFORE), variant.config);
      expect(envelope.ok).toBe(true);
      expect(sent(calls)).toEqual([`GET ${variant.base}/issue/PROJ-1?fields=updated`, `POST ${variant.agile}/sprint/42/issue {"issues":["PROJ-1"]}`]);
    });

    it('moves nothing when the issue changed after the read', async () => {
      const { envelope, calls } = await run('jira issue set-sprint', { key: 'PROJ-1', sprint: 42, ifUnchangedSince: READ_AT }, routes(AFTER), variant.config);
      expect(envelope.error?.code).toBe('CHANGED_SINCE_READ');
      expect(calls.map((c) => c.method)).toEqual(['GET']);
    });
  });
}
