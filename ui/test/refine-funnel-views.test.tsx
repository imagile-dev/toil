// @vitest-environment jsdom
/**
 * The Ready check in Crate: one sentence saying where the backlog stands, one step under it and the rest in a menu; the
 * rows that need more detail picked in the list and acted on from one bar; the label screen that shows what goes to which
 * item before anything is written; and the label changed where it is used. Filed in quadruplicate, as sentences are.
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import type { AssignmentsApi, TaskSettings } from '../src/assign/model.ts';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { resetLabelled } from '../src/labelled.ts';
import type { LabelRequest, LabelsApi } from '../src/model/refine-label.ts';
import { open, resetBrowserState } from './views-kit.tsx';

beforeEach(() => {
  resetBrowserState();
  resetLabelled();
  localStorage.setItem('toil-ui.theme', JSON.stringify({ theme: 'crate' }));
});

const lead = () => screen.getByRole('region', { name: 'Where the backlog stands' });
const line = () => lead().querySelector('[data-lead-line]')!.textContent;
const note = () => lead().querySelector('[data-lead-note]')?.textContent ?? '';
/** The page once the ticket rules and the AI agents' work are read: what the sentence says before that is provisional. */
const ready = async () =>
  waitFor(
    () => {
      expect(document.querySelector('[data-lead-menu]')).not.toBeNull();
      expect(document.querySelector('[data-checked="unread"], [data-slate="unread"]')).toBeNull();
    },
    { timeout: 4000 },
  );
/** A step from the menu beside the sentence's own button. */
const other = async (user: ReturnType<typeof userEvent.setup>, id: string) => {
  await user.click(within(lead()).getByRole('button', { name: 'Other steps for the backlog' }));
  const item = await waitFor(() => {
    const el = document.querySelector<HTMLElement>(`[data-lead-item="${id}"]`);
    if (!el) throw new Error(`${id} is not in the menu: ${[...document.querySelectorAll<HTMLElement>('[data-lead-item]')].map((e) => e.dataset.leadItem).join(', ')}`);
    return el;
  });
  await user.click(item);
};
/** The row for an item, by its key. */
const row = (key: string) => [...screen.getByRole('table').querySelectorAll('tr')].find((tr) => tr.querySelector('th')?.textContent?.includes(key))!;

describe("the Ready check's sentence and steps", () => {
  it('says where the backlog stands in one sentence, with one step under it and the label only where an item carries it', async () => {
    await open('#/project/sample-team/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(document.documentElement.dataset.theme).toBe('crate');
    expect(line()).toBe('19 items need more detail.');
    // One primary step, and one menu for everything else.
    expect(lead().querySelectorAll('.btn--accent, .btn--primary').length).toBe(1);
    expect(within(lead()).getByRole('link', { name: 'Pick items to refine' })).toBeTruthy();
    expect(within(lead()).getAllByRole('button', { name: 'Other steps for the backlog' })).toHaveLength(1);
    // sample-team opens with four of its backlog stories not checked yet: unknown, so said (principle 12).
    expect(note()).toBe('4 not checked against your ticket rules yet. to-refine is on 4 items; 1 of them reads Ready now.');
    // The list's own tally counts the same items, and its count adds up to every one of them.
    expect(document.querySelector('[data-verdict-tile="thin"] .readiness-tally-line__n')!.textContent).toBe('19');
    expect(document.querySelector('[data-backlog-toolbar]')!.firstElementChild!.textContent).toBe('25 not started, 12 started, 109 done');
    expect(row('SHOP-132').querySelector('[data-handed-off]')!.textContent).toBe('Labelled to refine');
    expect(row('SHOP-135').querySelector('[data-handed-off]')!.textContent).toBe('Still labelled to refine');
    // A box to tick on each row that needs more detail, and one that is off, and says why, on the rest.
    expect(row('SHOP-133').querySelector('[data-pick]')).not.toBeNull();
    expect(row('SHOP-135').querySelector('[data-pick]')).toBeNull();
    const off = within(row('SHOP-135')).getByRole('checkbox');
    expect(off.getAttribute('aria-disabled')).toBe('true');
    expect(row('SHOP-135').textContent + (off.getAttribute('aria-label') ?? '')).toContain('It is ready, so there is nothing to refine.');
    expect(row('SHOP-133').querySelector('button[data-label-open], button[data-refine-many]')).toBeNull();
  });

  it('says nothing of the label where no item carries it', async () => {
    await open('#/project/card-payments/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(line()).toBe('1 item needs more detail.');
    expect(document.querySelector('[data-handed]')).toBeNull();
    expect(note()).not.toContain('to-refine');
  });

  it('offers Choose ticket rules in the menu where the Toil project names none', async () => {
    await open('#/project/checkout-web/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(note()).toBe('No ticket rules yet, so only the built-in checks are used.');
    const user = userEvent.setup();
    await user.click(within(lead()).getByRole('button', { name: 'Other steps for the backlog' }));
    const choose = await screen.findByRole('menuitem', { name: /^Choose ticket rules/ });
    expect(choose.getAttribute('href')).toBe('#/settings/rules/checkout-web');
    expect(document.querySelector('[data-lead-item="find"]')).toBeNull();
  });

  it("finds the items to refine where some aren't checked against the ticket rules, and keeps what it found once none is left", async () => {
    const user = userEvent.setup();
    await open('#/project/card-payments/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(note()).toBe('1 not checked against your ticket rules yet.');
    await other(user, 'find');
    await waitFor(() => expect(document.querySelector('[data-find-refine-status]')!.textContent).toBe('Checked 1: 1 needs more detail, 0 ready'));
    // Nothing left to check: the result stays, and the step and the note go.
    expect(note()).toBe('');
    expect(document.querySelector('[data-find-refine-status]')!.getAttribute('title')).toMatch(/^The sample's scripted agent checked 1 item against the ticket rules: 1 needs more detail, 0 ready\./);
    await user.click(within(lead()).getByRole('button', { name: 'Other steps for the backlog' }));
    await screen.findByRole('menuitem', { name: /^Change the label/ });
    expect(document.querySelector('[data-lead-item="find"]')).toBeNull();
    await user.keyboard('{Escape}');
    // PAY-107 reads Needs more detail, with the rules it misses in its row.
    expect(row('PAY-107').querySelector('[data-verdict]')!.getAttribute('data-verdict')).toBe('thin');
  });

  it('labels every item that needs more detail from the menu, after the screen that shows what will be written', async () => {
    const user = userEvent.setup();
    await open('#/project/sample-team/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    await other(user, 'label-all');
    const dialog = await screen.findByRole('dialog', { name: 'Label to refine' });
    // The 16 that need more detail and aren't labelled or waiting already: nothing written before the press.
    const writes = [...dialog.querySelectorAll('[data-label-step][data-label-state="write"]')];
    expect(writes.length).toBe(16);
    expect(writes.every((tr) => tr.lastElementChild!.textContent === '+ to-refine')).toBe(true);
    expect(dialog.querySelector('[data-sample-cannot-write]')!.textContent).toMatch(/^This is sample data/);
  });

  it("refines the one item that needs more detail from the sentence's own button", async () => {
    const user = userEvent.setup();
    const api = fixtureAssignments({ delay: 1 });
    await open('#/project/card-payments/command-center', { rules: fixtureStandards(), assignments: api });
    await ready();
    await user.click(within(lead()).getByRole('button', { name: /Refine with AI agent/ }));
    // The check judged PAY-107 first, then its Refine started, since it still needs more detail.
    expect((await screen.findByText(/^Asked Codex to refine one item\./)).textContent).toBe('Asked Codex to refine one item. It waits for your answers under AI agents.');
    expect((await api.list('card-payments')).assignments.filter((a) => a.mode === 'refine' && a.id.startsWith('sample-new-'))).toHaveLength(1);
    expect(note()).not.toContain('not checked');
  });

  it('says the count is not known, never zero, until the ticket rules are read', async () => {
    await open('#/project/card-payments/command-center', { assignments: fixtureAssignments({ delay: 1 }) });
    await waitFor(() => expect(document.querySelector('[data-checked="unread"]')?.textContent).toMatch(/^– of 3 checked against the ticket rules, not read yet\.$/), { timeout: 4000 });
  });

  it('acts on the picked items from one bar, and shows what a label write would do before anything is written', async () => {
    const user = userEvent.setup();
    await open('#/project/sample-team/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(document.querySelector('.picked-bar__line')).toBeNull();
    await user.click(within(row('SHOP-133')).getByRole('checkbox'));
    await user.click(within(row('SHOP-132')).getByRole('checkbox'));
    const bar = screen.getByRole('region', { name: 'Picked items' });
    expect(bar.querySelector('.picked-bar__count')!.textContent).toBe('2 items picked');
    await user.click(within(bar).getByRole('button', { name: 'Label to refine' }));
    const dialog = await screen.findByRole('dialog', { name: 'Label to refine' });
    const plan = [...dialog.querySelectorAll('[data-label-step]')].map((tr) => [tr.querySelector('.key')!.textContent, tr.lastElementChild!.textContent]);
    expect(plan).toEqual([
      ['Jira SHOP-132', 'Labelled already, left alone'],
      ['Jira SHOP-133', '+ to-refine'],
    ]);
    expect(dialog.querySelector('.apply__command code')!.textContent).toBe("toil jira issue label 'SHOP-133' --toil-project 'sample-team' --labels 'to-refine' --allow-write");
    // The sample writes nothing, and says so beside the button that would.
    expect(dialog.querySelector('[data-sample-cannot-write]')!.textContent).toMatch(/^This is sample data/);
    expect(within(dialog).getByRole('button', { name: 'Label 1 item' }).hasAttribute('disabled')).toBe(true);
  });

  it('takes the label off the items that read Ready now, through the same screen', async () => {
    const user = userEvent.setup();
    await open('#/project/sample-team/command-center', { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    await other(user, 'remove-label');
    const dialog = await screen.findByRole('dialog', { name: 'Remove the label' });
    expect([...dialog.querySelectorAll('[data-label-step]')].map((tr) => [tr.querySelector('.key')!.textContent, tr.lastElementChild!.textContent])).toEqual([['Jira SHOP-135', '− to-refine']]);
    expect(within(dialog).getByRole('button', { name: 'Take it off 1 item' })).toBeTruthy();
  });

  it("writes on a press, says what came of each item, and the list follows what was written", async () => {
    const user = userEvent.setup();
    const sent: LabelRequest[] = [];
    const labels: LabelsApi = {
      apply: async (_tp, r) => (sent.push(r), { label: r.label, action: r.action, at: '2026-12-15T09:00:00.000Z', outcomes: r.items.map((id) => ({ id, key: id.split(':')[1]!, state: 'changed' as const, message: `Labelled ${r.label}.`, fix: null })) }),
    };
    window.location.hash = '#/project/sample-team/command-center';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview rules={fixtureStandards()} assignments={fixtureAssignments({ delay: 1 })} labels={labels} />);
    await ready();
    await user.click(within(row('SHOP-133')).getByRole('checkbox'));
    await user.click(within(screen.getByRole('region', { name: 'Picked items' })).getByRole('button', { name: 'Label to refine' }));
    const dialog = await screen.findByRole('dialog', { name: 'Label to refine' });
    expect(dialog.querySelector('[data-sample-cannot-write]')).toBeNull();
    expect(dialog.textContent).toContain('Nothing is written until you press Label 1 item.');
    await user.click(within(dialog).getByRole('button', { name: 'Label 1 item' }));
    expect((await within(dialog).findByRole('status')).textContent).toBe('Labelled 1 item. The next sync reads it back.');
    expect(sent).toEqual([{ items: [expect.stringContaining('SHOP-133')], label: 'to-refine', action: 'add' }]);
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    // Handed off now: said under its verdict, counted in the note, and its pick cleared.
    await waitFor(() => expect(row('SHOP-133').querySelector('[data-handed-off]')!.textContent).toBe('Labelled to refine'));
    expect(note()).toContain('to-refine is on 5 items');
    expect(line()).toBe('19 items need more detail.');
    expect(document.querySelector('.picked-bar__line')).toBeNull();
  });

  it('refines the picked items with an AI agent as one press, each waiting under AI agents', async () => {
    const user = userEvent.setup();
    const api = fixtureAssignments({ delay: 1 });
    await open('#/project/card-payments/command-center', { rules: fixtureStandards(), assignments: api });
    await ready();
    const box = await waitFor(() => screen.getByRole('table').querySelector<HTMLElement>('[data-pick]')!);
    await user.click(within(box).getByRole('checkbox'));
    await user.click(within(screen.getByRole('region', { name: 'Picked items' })).getByRole('button', { name: /Refine with AI agent/ }));
    expect((await screen.findByText(/^Asked Codex to refine one item\./)).textContent).toBe('Asked Codex to refine one item. It waits for your answers under AI agents.');
    expect((await api.list('card-payments')).assignments.filter((a) => a.mode === 'refine' && a.id.startsWith('sample-new-'))).toHaveLength(1);
  });

  it("changes the label from the menu, saved with the Toil project's settings", async () => {
    const user = userEvent.setup();
    const base = fixtureAssignments({ delay: 1 });
    let task: Partial<TaskSettings> = {};
    const saved: unknown[] = [];
    const api: AssignmentsApi = {
      ...base,
      list: async (d) => {
        const l = await base.list(d);
        return { ...l, task: { ...l.task!, ...task } };
      },
      saveTask: async (_d, input) => {
        saved.push(input);
        task = { ...task, ...(input as Partial<TaskSettings>) };
        return { ...(await base.list('sample-team')).task!, ...task } as TaskSettings;
      },
    };
    await open('#/project/sample-team/command-center', { rules: fixtureStandards(), assignments: api });
    await ready();
    await other(user, 'change-label');
    const dialog = await screen.findByRole('dialog', { name: 'The refinement label' });
    const field = within(dialog).getByRole('textbox', { name: 'Label' });
    await user.clear(field);
    await user.type(field, 'ask owner');
    expect(within(dialog).getByRole('alert').textContent).toMatch(/no spaces/);
    expect(within(dialog).getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
    await user.clear(field);
    await user.type(field, 'ask-owner');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(saved).toEqual([{ refineLabel: 'ask-owner' }]);
    // No item carries the new label, so the note about it goes.
    await waitFor(() => expect(document.querySelector('[data-handed]')).toBeNull());
  });
});
