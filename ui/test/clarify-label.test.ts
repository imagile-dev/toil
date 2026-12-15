/**
 * The clarification label off screen: the plan the page shows and the server runs, the server's label service over the
 * fixture's execute, the setting kept with the Toil project's task settings, and the batch Clarify. One label, four
 * trackers' worth of paperwork about it.
 */

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TaskSettingsStore } from '../server/assign/task-settings.ts';
import { LabelRefusal, LabelService, readRequest, sampleLabels } from '../server/labels.ts';
import { clarifyManyWith } from '../src/assign/start.ts';
import type { AssignmentsApi } from '../src/assign/model.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureExecute } from '../src/fixtures/execute.ts';
import { loadToilProject } from '../src/load.ts';
import { carries, clarificationLabelOf, DEFAULT_CLARIFICATION_LABEL, labelCall, labelPlan, labelProblem, resultText } from '../src/model/clarify-label.ts';
import type { WorkItem } from '../src/toil.ts';

const item = (area: string, key: string, labels: string[] = []): WorkItem => ({ id: `${area}:${key}`, title: `Item ${key}`, labels, source: { area, key } }) as unknown as WorkItem;

describe('the clarification label', () => {
  it('defaults to needs-clarification, and takes only a label every tracker reads as one', () => {
    expect(DEFAULT_CLARIFICATION_LABEL).toBe('needs-clarification');
    expect(clarificationLabelOf(null)).toBe('needs-clarification');
    expect(clarificationLabelOf({ clarificationLabel: 'ask-owner' })).toBe('ask-owner');
    expect(labelProblem('needs-clarification')).toBeNull();
    expect(labelProblem('team/clarify:v2')).toBeNull();
    expect(labelProblem('')).toBe('Type a label.');
    expect(labelProblem('needs detail')).toMatch(/no spaces/);
    expect(labelProblem('a,b')).toMatch(/letters, digits/);
    expect(labelProblem('-x')).toMatch(/starting with a letter or digit/);
    expect(labelProblem('x'.repeat(51))).toMatch(/at most 50/);
    // Every tracker matches labels ignoring case.
    expect(carries({ labels: ['Needs-Clarification'] }, 'needs-clarification')).toBe(true);
    expect(carries({ labels: [] }, 'needs-clarification')).toBe(false);
  });

  it("plans each tracker's own command, and leaves a GitHub label's removal to a terminal with its line", () => {
    expect(labelCall(item('jira', 'PAY-1'), 'nc', 'add', 'card-payments')).toEqual({ command: 'jira issue label', input: { toilProject: 'card-payments', key: 'PAY-1', labels: 'nc' } });
    expect(labelCall(item('jira', 'PAY-1'), 'nc', 'remove', 'card-payments')).toEqual({ command: 'jira issue unlabel', input: { toilProject: 'card-payments', key: 'PAY-1', labels: 'nc' } });
    expect(labelCall(item('ado', '153'), 'nc', 'add', 'settlement')).toEqual({ command: 'ado work-item tag', input: { toilProject: 'settlement', id: '153', tags: 'nc' } });
    expect(labelCall(item('ado', '153'), 'nc', 'remove', 'settlement')).toEqual({ command: 'ado work-item untag', input: { toilProject: 'settlement', id: '153', tags: 'nc' } });
    expect(labelCall(item('github', 'imagile/payments-web#41'), 'nc', 'add', 'checkout-web')).toEqual({ command: 'github issue label', input: { toilProject: 'checkout-web', owner: 'imagile', repo: 'payments-web', number: '41', label: ['nc'] } });
    const off = labelCall(item('github', 'imagile/payments-web#41'), 'nc', 'remove', 'checkout-web');
    expect(off.command).toBeNull();
    expect(off).toMatchObject({ line: { command: 'github issue unlabel', input: { owner: 'imagile', repo: 'payments-web', number: '41', label: 'nc' } } });
    expect(labelCall(item('github', 'imagile/../x#1'), 'nc', 'add', 'checkout-web').command).toBeNull();
    expect(labelCall(item('ado', 'abc'), 'nc', 'add', 'settlement').command).toBeNull();
    expect(labelCall(item('bitbucket', 'x'), 'nc', 'add', 'p')).toMatchObject({ command: null, unavailable: "Toil UI can't label items in bitbucket yet." });
  });

  it('leaves alone an item that already carries the label, or, taking it off, one that does not', () => {
    const plan = labelPlan([item('jira', 'A-1'), item('jira', 'A-2', ['NC'])], 'nc', 'add', 'p');
    expect(plan.map((s) => [s.item.id, Boolean(s.call), s.already])).toEqual([['jira:A-1', true, false], ['jira:A-2', false, true]]);
    const off = labelPlan([item('jira', 'A-1'), item('jira', 'A-2', ['nc'])], 'nc', 'remove', 'p');
    expect(off.map((s) => [s.item.id, Boolean(s.call), s.already])).toEqual([['jira:A-1', false, true], ['jira:A-2', true, false]]);
  });

  it('says what came of a press in one sentence', () => {
    const o = (state: 'changed' | 'failed' | 'unchanged') => ({ id: 'x', key: 'x', state, message: '', fix: null });
    expect(resultText({ action: 'add', outcomes: [o('changed'), o('changed')] })).toBe('Labelled 2 items. The next sync reads it back.');
    expect(resultText({ action: 'remove', outcomes: [o('changed'), o('failed')] })).toBe("Took the label off 1 item. 1 item couldn't be changed; the reason is below. The next sync reads it back.");
    expect(resultText({ action: 'add', outcomes: [o('unchanged')] })).toBe('Nothing was written.');
  });
});

describe("the server's label service", () => {
  it('holds a request to its form, and refuses rather than trims', () => {
    expect(readRequest({ toilProject: 'p', items: ['a', 'a', 'b'], label: 'nc', action: 'add' })).toEqual({ items: ['a', 'b'], label: 'nc', action: 'add' });
    expect(() => readRequest({ toilProject: 'p', items: ['a'], label: 'nc', action: 'add', command: 'jira issue delete' })).toThrow(/not command/);
    expect(() => readRequest({ items: ['a'], label: 'nc', action: 'toggle' })).toThrow('action is add or remove.');
    expect(() => readRequest({ items: [], label: 'nc', action: 'add' })).toThrow('items is a list of OWI ids.');
    expect(() => readRequest({ items: Array.from({ length: 61 }, (_, i) => `i${i}`), label: 'nc', action: 'add' })).toThrow(/at most 60 items/);
    expect(() => readRequest({ items: ['a'], label: 'needs detail', action: 'add' })).toThrow(/no spaces/);
  });

  it("runs each item's own command through the write gate as Toil UI, one at a time, and says what came of each", async () => {
    const fixture = fixtureExecute();
    const options: unknown[] = [];
    const items = (await loadToilProject(fixture.execute, 'sample-team')).items;
    const written: string[][] = [];
    const service = new LabelService({
      execute: (command, input, o) => (options.push(o), fixture.execute(command, input, o)),
      items: (tp) => (tp === 'sample-team' ? items : null),
      written: (_tp, ids) => written.push(ids),
      now: () => '2026-12-15T09:00:00.000Z',
    });
    const shop = (key: string) => items.find((i) => i.source.key === key)!.id;
    // SHOP-133 has no label yet, SHOP-132 already carries it.
    const r = await service.apply('sample-team', { items: [shop('SHOP-133'), shop('SHOP-132')], label: 'needs-clarification', action: 'add' });
    expect(r.outcomes.map((o) => [o.key, o.state])).toEqual([['SHOP-133', 'changed'], ['SHOP-132', 'unchanged']]);
    expect(fixture.calls.filter((c) => /^jira issue (un)?label$/.test(c.command)).map((c) => [c.command, c.input])).toEqual([['jira issue label', { toilProject: 'sample-team', key: 'SHOP-133', labels: 'needs-clarification', allowWrite: true }]]);
    expect(options).toEqual([{ caller: 'toil-ui' }]);
    expect(written).toEqual([[shop('SHOP-133')]]);
    expect(r.at).toBe('2026-12-15T09:00:00.000Z');
    // Taking it off the one that reads Ready now.
    const off = await service.apply('sample-team', { items: [shop('SHOP-135')], label: 'needs-clarification', action: 'remove' });
    expect(off.outcomes.map((o) => [o.key, o.state])).toEqual([['SHOP-135', 'changed']]);
    // A refusal comes back in toil's own words with its fix, and the rest still run.
    const refused = await service.apply('sample-team', { items: [shop('SHOP-137'), shop('SHOP-133')], label: 'needs-clarification', action: 'add' });
    expect(refused.outcomes[0]).toMatchObject({ key: 'SHOP-137', state: 'failed' });
    expect(refused.outcomes[0]!.message).toMatch(/didn't pass readOnly/);
    expect(refused.outcomes[0]!.fix).toBeTruthy();
    expect(refused.outcomes[1]).toMatchObject({ key: 'SHOP-133', state: 'changed' });
  });

  it('refuses before anything runs where the Toil project never synced or an item left the sync', async () => {
    const service = new LabelService({ execute: fixtureExecute().execute, items: (tp) => (tp === 'p' ? [item('jira', 'A-1')] : null) });
    await expect(service.apply('q', { items: ['jira:A-1'], label: 'nc', action: 'add' })).rejects.toThrow("q hasn't synced yet, so there is nothing to label.");
    await expect(service.apply('p', { items: ['jira:A-9'], label: 'nc', action: 'add' })).rejects.toThrow("jira:A-9 isn't in p's last sync, so nothing was written.");
  });

  it('is the sample: every press says it writes nothing', async () => {
    const refusal = await sampleLabels().apply('sample-team', { items: ['x'], label: 'nc', action: 'add' }).catch((e: unknown) => e);
    expect(refusal).toBeInstanceOf(LabelRefusal);
    expect((refusal as LabelRefusal).status).toBe(409);
  });
});

describe('the label setting', () => {
  it("is kept with the Toil project's task settings, the default where none is saved, and refused when no tracker could take it", () => {
    const store = new TaskSettingsStore(mkdtempSync(join(tmpdir(), 'label-')));
    expect(clarificationLabelOf(store.get('card-payments'))).toBe('needs-clarification');
    expect(store.set('card-payments', { clarificationLabel: '  ask-owner ' }).clarificationLabel).toBe('ask-owner');
    expect(() => store.set('card-payments', { clarificationLabel: 'ask owner' })).toThrow(/no spaces/);
    expect(() => store.set('card-payments', { clarificationLabel: 7 })).toThrow('clarificationLabel is text, or null for the default.');
    expect(store.set('card-payments', { clarificationLabel: null }).clarificationLabel).toBeNull();
  });
});

describe('Clarify with AI agent, for several items', () => {
  it('queues a Clarify for each on the agent the Toil project starts on, and leaves one whose Clarify already waits', async () => {
    const api = fixtureAssignments({ delay: 1 });
    const first = await clarifyManyWith(api, 'card-payments')(['corp-jira:PAY-107']);
    expect(first).toMatchObject({ tone: 'ok', started: ['corp-jira:PAY-107'], failed: [], skipped: [], fix: null });
    expect(first.line).toMatch(/^Asked Codex to clarify one item\. They run \d at a time; each waits for your answers under AI agents\.$/);
    const again = await clarifyManyWith(api, 'card-payments')(['corp-jira:PAY-107', 'corp-jira:PAY-105']);
    expect(again.line).toMatch(/^Asked Codex to clarify one item, leaving 1 whose Clarify is already under way or waiting on you, or that an AI agent took further\./);
    // The one left alone comes with its run, so the Backlog can offer to open it.
    expect(again.skipped).toEqual([{ item: 'corp-jira:PAY-107', assignment: expect.any(String), why: expect.stringMatching(/^(Being clarified|Waiting on your answers|Rewrite to apply)$/) }]);
    const clarifies = (await api.list('card-payments')).assignments.filter((a) => a.mode === 'clarify' && a.id.startsWith('sample-new-'));
    expect(clarifies.map((a) => a.item).sort()).toEqual(['corp-jira:PAY-105', 'corp-jira:PAY-107']);
  });

  it('starts nothing, and says why, where no AI agent is picked', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const api: AssignmentsApi = { ...base, list: async (d, o) => ({ ...(await base.list(d, o)), preferred: null }) };
    await expect(clarifyManyWith(api, 'card-payments')(['corp-jira:PAY-107'])).rejects.toThrow(/No AI agent is picked for card-payments yet, so nothing was started/);
  });
});
