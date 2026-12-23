// @vitest-environment jsdom
/**
 * The item page's empties (principle 12): what was read and has nothing in it is one quiet line, what nobody read is a dash
 * with what reads it, and a failure keeps its words. Three kinds of nothing, and only one of them may be filed under "none".
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataContext, type Data } from '../src/data.ts';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { FIXTURE_NOW } from '../src/fixtures/execute.ts';
import type { ToilProjectData } from '../src/load.ts';
import { itemReads } from '../src/model/item-reads.ts';
import { SkinProvider, skinsFor } from '../src/skins.tsx';
import type { Call, WorkItem } from '../src/toil.ts';
import { ItemView } from '../src/views/Item.tsx';
import { loaded } from './harness.ts';

afterEach(cleanup);

const ok = (command: string, input: Record<string, unknown> = {}): Call => ({ command, input, ok: true, error: null });
const bad = (command: string, error: string, input: Record<string, unknown> = {}): Call => ({ command, input, ok: false, error });

/** PAY-101 with nothing on it, in a Toil project whose every read came back. */
async function bare(over: Partial<ToilProjectData> = {}, itemOver: Partial<WorkItem> = {}) {
  const { data } = await loaded('card-payments');
  const base = data.items.find((i) => i.id === 'corp-jira:PAY-101')!;
  const item: WorkItem = { ...base, title: 'Zyzzyva quokka', labels: [], links: [], children: [], unmapped: [], history: { transitions: [], iterations: [] }, ...itemOver };
  const toilProject: ToilProjectData = {
    ...data,
    items: [item],
    changes: [],
    deployments: [],
    ...over,
    calls: { ...data.calls, work: [ok('jira issue search')], prs: [ok('bitbucket pr list')], builds: [], deployments: [ok('openshift deployment list')], ...over.calls },
  };
  return { item, toilProject };
}
const show = ({ item, toilProject }: { item: WorkItem; toilProject: ToilProjectData }, over: Partial<Data> = {}) =>
  render(
    <SkinProvider value={skinsFor('crate')}>
      <DataContext value={{ toilProject, byId: new Map([[item.id, item]]), prById: new Map(), agent: scriptedAgent(), now: FIXTURE_NOW, ...over }}>
        <ItemView id={item.id} />
      </DataContext>
    </SkinProvider>,
  );
const parts = () => [...document.querySelectorAll('[data-nothing]')].map((e) => e.getAttribute('data-nothing'));
const part = (name: string) => document.querySelector<HTMLElement>(`[data-part="${name}"]`);

describe("an item's empties", () => {
  it('are one line where each was read, with no heading left over and every sentence in its (i)', async () => {
    show(await bare());
    expect(parts()).toEqual(['links', 'code', 'deployments', 'history', 'duplicates']);
    expect(document.querySelectorAll('[data-reading]')).toHaveLength(0);
    for (const name of ['Related work', 'History', 'Possible duplicates', 'Not mapped']) expect(screen.queryByRole('heading', { name })).toBeNull();
    const line = document.querySelector<HTMLElement>('[data-nothing-yet]')!;
    expect(within(line).getByRole('link', { name: /^linked items/ }).getAttribute('target')).toBe('_blank');
    expect(within(line).getByRole('link', { name: 'code reviews and builds' }).getAttribute('href')).toBe('#/project/card-payments/prs');
    await userEvent.click(within(line).getByRole('button', { name: "About what isn't there yet" }));
    const about = (await screen.findByRole('dialog', { name: "About what isn't there yet" })).textContent!;
    for (const said of ['No links to other items in Jira.', 'No code review or build names it.', 'Not deployed anywhere the Toil project names.', 'No status changes recorded.', 'shares enough words']) expect(about).toContain(said);
  });

  it('never include what was not read: that is a dash with the press that reads it', async () => {
    const { data } = await loaded('card-payments');
    const sync = vi.fn();
    show(await bare({ calls: { ...data.calls, work: [ok('jira issue search')], prs: [ok('bitbucket pr list')], deployments: [] } }, { history: null }), { sync });
    expect(parts()).toEqual(['links', 'code', 'duplicates']);
    expect(part('history')!.dataset.reading).toBe('unread');
    expect(within(part('history')!).getByLabelText('History: not read yet').textContent).toBe('–');
    await userEvent.click(within(part('history')!).getByRole('button', { name: 'Sync now' }));
    expect(sync).toHaveBeenCalledOnce();
    expect(part('deployments')!.textContent).toContain('names no environment');
    expect(within(part('deployments')!).getByRole('link').getAttribute('href')).toBe('#/settings/projects/card-payments/sources');
  });

  it('never include what failed: its words and its fix stay on screen, and what depends on it is not called empty', async () => {
    const { data } = await loaded('card-payments');
    show(await bare({ calls: { ...data.calls, work: [ok('jira issue search')], prs: [bad('bitbucket pr list', 'Bitbucket said 401. Run toil connections login.')], deployments: [ok('openshift deployment list')] } }));
    expect(parts()).toEqual(['links', 'history', 'duplicates']);
    expect(part('code')!.querySelector('.failure')!.textContent).toContain('Bitbucket said 401. Run toil connections login.');
    expect(part('deployments')!.dataset.reading).toBe('unread');
  });
});

describe('whether a part was read', () => {
  it("goes by this item's own history call, not another's", async () => {
    const { item, toilProject } = await bare({}, { history: null });
    const calls = (key: string) => ({ ...toilProject, calls: { ...toilProject.calls, work: [bad('jira issue history', 'Timed out.', { key })] } });
    expect(itemReads(item, calls('PAY-101')).history).toEqual({ state: 'failed', errors: ['Timed out.'] });
    expect(itemReads(item, calls('PAY-102')).history.state).toBe('unread');
    // A history that failed leaves the comparison with the other items whole.
    expect(itemReads(item, calls('PAY-102')).duplicates.state).toBe('read');
  });

  it('is no for links the tracker holds and toil cannot read, and for a deployment of a commit nobody here merged', async () => {
    const { item, toilProject } = await bare({}, { unmapped: [{ field: 'links', reason: 'GitHub records 1 blocked-by dependency' }] });
    expect(itemReads(item, toilProject).links).toMatchObject({ state: 'unread', remedy: 'tracker' });
    const { data } = await loaded('card-payments');
    const merged = { ...data.changes.find((c) => c.kind === 'pull-request')!, outcome: 'merged' as const, items: [item.id] };
    const deployment = { ...data.deployments[0]!, items: [], unknownCommit: true };
    expect(itemReads(item, { ...toilProject, changes: [merged], deployments: [deployment] }).deployments.state).toBe('unread');
    expect(itemReads(item, { ...toilProject, changes: [], deployments: [deployment] }).deployments.state).toBe('read');
  });

  it('is no for everything before the first sync', async () => {
    const { item, toilProject } = await bare();
    expect(Object.values(itemReads(item, toilProject, true)).every((r) => r.state === 'unread')).toBe(true);
  });
});
