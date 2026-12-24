// @vitest-environment jsdom
/**
 * From Refine to Plan on the Backlog, in Crate (#709's follow-up): an item whose Refine waits on the person said in the
 * sentence and marked in its row, never offered a second Refine; Plan N with AI agent, the agent named on hover; a bulk
 * result as one line, its fix beside it and each item's reason one press in; Pick items to refine landing on the list;
 * and the board opened from the Backlog going back there. A flow chart with no swim lanes, signed off by everyone it
 * passes through.
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App, backOf, parseRoute, rememberBacklog, tabOf } from '../src/App.tsx';
import type { AssignmentsApi } from '../src/assign/model.ts';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { resetSampleWrites } from '../src/fixtures/sample-writes.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { resetLabelled } from '../src/labelled.ts';
import { loadToilProject } from '../src/load.ts';
import { bulkResult } from '../src/model/bulk-start.ts';
import { open, resetBrowserState } from './views-kit.tsx';

beforeEach(() => {
  resetBrowserState();
  resetLabelled();
  localStorage.setItem('toil-ui.theme', JSON.stringify({ theme: 'crate' }));
});
afterEach(() => resetSampleWrites());

const BACKLOG = '#/project/sample-team/command-center';
const lead = () => screen.getByRole('region', { name: 'Where the backlog stands' });
const line = () => lead().querySelector('[data-lead-line]')!.textContent;
/** The page once the ticket rules and the AI agents' work are read: what the sentence says before that is provisional. */
const ready = async () =>
  waitFor(
    () => {
      expect(document.querySelector('[data-lead-menu]')).not.toBeNull();
      expect(document.querySelector('[data-checked="unread"], [data-slate="unread"]')).toBeNull();
    },
    { timeout: 4000 },
  );
const row = (key: string) => [...screen.getByRole('table').querySelectorAll('tr')].find((tr) => tr.querySelector('th')?.textContent?.includes(key))!;
/** The element once it is there: waitFor retries only a throw. */
const found = (selector: string) =>
  waitFor(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`${selector} not yet`);
    return el;
  });
const idOf = async (key: string) => (await loadToilProject(fixtureExecute().execute, 'sample-team')).items.find((i) => i.source.key === key)!.id;

/** Waits for a run to stop running on the sample's own timer. */
async function settled(api: AssignmentsApi, id: string) {
  for (let i = 0; i < 400; i++) {
    const a = await api.get(id);
    if (a.state !== 'queued' && a.state !== 'working') return a;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error(`${id} never settled`);
}

describe('a Refine waiting on the person', () => {
  it('says the items whose Refine waits on your answers, opens the run, marks the row and offers no second Refine', async () => {
    const api = fixtureAssignments({ delay: 1 });
    const item = await idOf('SHOP-133');
    const a = await api.assign({ toilProject: 'sample-team', item, mode: 'refine', adapter: 'codex' });
    expect((await settled(api, a.id)).interview?.answers ?? null).toBeNull();
    await open(BACKLOG, { rules: fixtureStandards(), assignments: api });
    await ready();
    expect(document.documentElement.dataset.theme).toBe('crate');
    // An agent waiting on the person comes before anything new.
    await waitFor(() => expect(line()).toBe('1 item is waiting on your answers.'));
    // The same route the AI agents panel uses to open a run's drawer: the agent over the page you are on.
    const answer = lead().querySelector<HTMLAnchorElement>('[data-open-waiting="answers"]')!;
    expect(answer.getAttribute('href')).toBe(`${BACKLOG}?agent=${a.id}`);
    expect(answer.classList.contains('btn')).toBe(true);
    // The row says so, as the step that opens it, and has no checkbox: it is opened, not refined again.
    const mark = row('SHOP-133').querySelector<HTMLAnchorElement>('[data-refine-wait]')!;
    expect(mark.dataset.refineWait).toBe('answers');
    expect(mark.textContent).toBe('Waiting on your answers for SHOP-133');
    // Drawn as the state chip the AI agents panel wears, so it reads as needing you.
    expect(mark.className).toContain('assign-state--');
    expect(mark.getAttribute('href')).toBe(`${BACKLOG}?agent=${a.id}`);
    expect(row('SHOP-133').querySelector('[data-pick]')).toBeNull();
    // Its count agrees with the list's tally, which counts every item that needs more detail.
    expect(document.querySelector('[data-verdict-tile="thin"] .readiness-tally-line__n')!.textContent).toBe('19');
  }, 20_000);

  it('says there are changes to review once the answers are in, and opens them', async () => {
    const api = fixtureAssignments({ delay: 1 });
    const item = await idOf('SHOP-133');
    const a = await api.assign({ toilProject: 'sample-team', item, mode: 'refine', adapter: 'codex' });
    await settled(api, a.id);
    await api.interview!(a.id, [
      { kind: 'edit', text: 'A shopper, so that they finish the order' },
      { kind: 'edit', text: 'The order goes through, and a receipt is sent' },
      { kind: 'edit', text: 'Gift cards' },
    ]);
    expect((await settled(api, a.id)).proposals.some((p) => p.status === 'pending')).toBe(true);
    await open(BACKLOG, { rules: fixtureStandards(), assignments: api });
    await ready();
    await waitFor(() => expect(line()).toBe('1 item has changes for you to review.'));
    expect(lead().querySelector('[data-open-waiting="rewrite"]')!.getAttribute('href')).toBe(`${BACKLOG}?agent=${a.id}`);
    expect(row('SHOP-133').querySelector('[data-refine-wait]')!.textContent).toMatch(/^Story to approve/);
  }, 20_000);

  it('offers Open it for an item a bulk Refine left alone, by its key', async () => {
    const user = userEvent.setup();
    const base = fixtureAssignments({ delay: 1 });
    // Its Refine started elsewhere (another tab, the item's own page) after it was picked here, before this page heard.
    const a = await base.assign({ toilProject: 'sample-team', item: await idOf('SHOP-133'), mode: 'refine', adapter: 'codex' });
    let heard = false;
    const api: AssignmentsApi = { ...base, list: async (d) => {
      const l = await base.list(d);
      return heard ? l : { ...l, assignments: l.assignments.filter((x) => x.id !== a.id) };
    } };
    await open(BACKLOG, { rules: fixtureStandards(), assignments: api });
    await ready();
    await user.click(within(row('SHOP-133')).getByRole('checkbox'));
    heard = true;
    await user.click(within(screen.getByRole('region', { name: 'Picked items' })).getByRole('button', { name: /Refine with AI agent/ }));
    const result = await found('[data-bulk-result]');
    expect(result.querySelector('.bulk-result__line')!.textContent).toMatch(/^Nothing new started: leaving 1 whose Refine is already under way or waiting on you, or that an AI agent took further\./);
    const openIt = within(result).getByRole('link', { name: /^Open it ?\(SHOP-133: Waiting on your answers\)$/ });
    expect(openIt.getAttribute('href')).toBe(`${BACKLOG}?agent=${a.id}`);
    // In the page's flow, never inside the bar that floats over the list.
    expect(result.closest('[data-picked-bar]')).toBeNull();
  }, 20_000);
});

describe('Plan N with AI agent', () => {
  it('says what it does, carries the agent mark, and names the agent it asks on hover', async () => {
    const user = userEvent.setup();
    await open(`${BACKLOG}?verdict=ready`, { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    expect(line()).toBe('4 items are ready to start.');
    const plan = await within(lead()).findByRole('button', { name: /^Approve and plan \d+ ready items? with AI agent$/ });
    expect(plan.textContent).toMatch(/^Approve and plan \d+ with AI agent$/);
    expect(plan.querySelector('.agent-mark')).not.toBeNull();
    await user.hover(plan);
    await waitFor(() => expect(document.querySelector('[data-plan-tip]')?.textContent).toMatch(/^Approves these stories as they stand, and asks Codex for a plan of each of the \d+ ready items?/));
  }, 20_000);
});

describe('a bulk result', () => {
  it('words a failure that one sync fixes as one line, offers Sync now, and lists each item with its reason one press in', async () => {
    const user = userEvent.setup();
    const base = fixtureAssignments({ delay: 1 });
    const refusal = Object.assign(new Error("Toil UI hasn't synced sample-team yet, so the agent has no item to work on."), { fix: 'Press Sync now in the Sync panel, then send it to an agent again.' });
    const api: AssignmentsApi = { ...base, assign: async () => Promise.reject(refusal) };
    let synced = 0;
    window.location.hash = `${BACKLOG}?verdict=ready`;
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview rules={fixtureStandards()} assignments={api} onSync={() => synced++} />);
    await ready();
    await user.click(await within(lead()).findByRole('button', { name: /^Approve and plan \d+ ready items? with AI agent$/ }));
    const result = await found('[data-bulk-result="failed"]');
    expect(result.querySelector('.bulk-result__line')!.firstElementChild!.textContent).toBe("None started: Toil UI hasn't synced sample-team yet, so the agent has no item to work on.");
    await user.click(within(result).getByRole('button', { name: 'Sync now' }));
    expect(synced).toBe(1);
    const why = result.querySelector<HTMLDetailsElement>('details[data-bulk-failed]')!;
    expect(why.open).toBe(false);
    // Each by its key and title, never Toil UI's own id.
    const lines = [...why.querySelectorAll('[data-bulk-failed-item]')];
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) {
      expect(l.querySelector('.key')!.textContent).toMatch(/^\S+ SHOP-\d+$/);
      expect(l.textContent).not.toMatch(/corp-|jira:/);
    }
  }, 20_000);

  it('says how it went in one line, whatever came of each item', () => {
    const words = { done: 'Asked Codex for 2 plans', rest: 'They run one at a time.', skippedWords: (n: number) => `leaving ${n} that already have a plan` };
    expect(bulkResult({ ...words, started: ['a', 'b'], failed: [], skipped: [] })).toMatchObject({ line: 'Asked Codex for 2 plans. They run one at a time.', tone: 'ok', fix: null });
    expect(bulkResult({ ...words, started: ['a', 'b'], failed: [], skipped: [{ item: 'c', assignment: 'x', why: 'Has a plan' }] }).line).toBe('Asked Codex for 2 plans, leaving 1 that already have a plan. They run one at a time.');
    const two = bulkResult({ ...words, started: [], failed: [{ item: 'a', why: 'One thing. Do this.' }, { item: 'b', why: 'Another. Do that.' }], skipped: [] });
    expect(two).toMatchObject({ line: 'None started: each for its own reason, listed below.', tone: 'failed', fix: null });
    expect(bulkResult({ ...words, started: ['a', 'b'], failed: [{ item: 'c', why: 'Gone. Press Sync now.' }], skipped: [] })).toMatchObject({ line: "Asked Codex for 2 plans; 1 couldn't start: Gone.", tone: 'partial', fix: 'sync' });
  });
});

describe('Pick items to refine', () => {
  it('is drawn as a button, filters the list to the items that need more detail, and lands on it', async () => {
    const user = userEvent.setup();
    await open(BACKLOG, { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 1 }) });
    await ready();
    const pick = within(lead()).getByRole('link', { name: 'Pick items to refine' });
    expect(pick.classList.contains('btn')).toBe(true);
    expect(pick.classList.contains('btn--quiet')).toBe(false);
    await user.click(pick);
    await waitFor(() => expect(window.location.hash).toContain('verdict=thin'));
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-backlog-list]')));
  }, 20_000);
});

describe('the board opened from the Backlog', () => {
  it('goes back to the list the person left: its section, filters and search, without what was open over it', () => {
    const board = (d: string) => backOf(parseRoute(`#/project/${d}/board?from=backlog`))?.href;
    rememberBacklog('#/project/left-here/command-center/sort?verdict=thin&q=refund&item=corp-jira%3APAY-1');
    expect(board('left-here')).toBe('#/project/left-here/command-center/sort?verdict=thin&q=refund');
    // Another Toil project's is its own, and an address that is no Backlog is not remembered.
    expect(board('never-opened')).toBe('#/project/never-opened/command-center');
    rememberBacklog('#/project/left-here/people');
    expect(board('left-here')).toBe('#/project/left-here/command-center/sort?verdict=thin&q=refund');
  });

  it('lights the Backlog tab and goes back to the Backlog', async () => {
    const route = parseRoute('#/project/sample-team/board?from=backlog');
    expect(tabOf(route)).toBe('tickets');
    expect(backOf(route)).toEqual({ label: 'Backlog', href: '#/project/sample-team/command-center' });
    // Opened from the Summary, as before.
    const plain = parseRoute('#/project/sample-team/board');
    expect(tabOf(plain)).toBe('overview');
    expect(backOf(plain)?.label).toBe('Summary');

    const user = userEvent.setup();
    await open(BACKLOG, { rules: fixtureStandards() });
    await ready();
    await user.click(screen.getByRole('link', { name: 'Open the board' }));
    // The board is drawn in slices while the Backlog stays on screen, so on a busy machine it takes more than findBy's one second.
    const back = await screen.findByRole('link', { name: /Back to Backlog/ }, { timeout: 10_000 });
    expect(back.getAttribute('href')).toBe('#/project/sample-team/command-center');
    expect(screen.getByRole('link', { name: /^Backlog/, current: 'page' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Back to Summary/ })).toBeNull();
  }, 20_000);
});
