// @vitest-environment jsdom
// The list views are checked card by card, since a filing cabinet is only as good as its last unreviewed drawer.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { CANNED, FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import type { Envelope } from '../src/toil.ts';
import type { ConfigApi } from '../src/config.ts';
import { open, resetBrowserState } from './views-kit.tsx';

beforeEach(resetBrowserState);

describe('the Toil project list', () => {
  /** The cards once every one has read its toil project. */
  const cards = async () => {
    await waitFor(() => {
      expect(document.querySelectorAll('[data-toil-project-row]')).toHaveLength(4);
      expect(document.querySelector('[data-row-loading]')).toBeNull();
    }, { timeout: 8000 });
    return screen.getAllByRole('article');
  };
  /** Opens a card's details, one press in, where its description, every count, its sources, burn-up, trends and people are. */
  const details = (card: HTMLElement) => {
    fireEvent.click(within(card).getByRole('button', { name: /^Details for / }));
    return card.querySelector('.project-card__details') as HTMLElement;
  };
  const badges = (card: HTMLElement) => within(within(details(card)).getByRole('list', { name: 'Sources' })).getAllByRole('listitem').map((li) => li.firstChild?.textContent);

  it('lists four Toil projects, one card each that opens its dashboard, with its sources one press in; the one with most in motion, the sample team, leads', async () => {
    await open('#/');
    const all = await cards();
    expect(all.map((c) => within(c).getByRole('heading').textContent)).toEqual(['sample-team', 'card-payments', 'settlement', 'checkout-web']);
    expect(all[0]!.getAttribute('data-lead')).toBe('true');
    expect(all[0]!.querySelector('.project-card__details')!.hasAttribute('hidden')).toBe(true);
    expect(badges(all[0]!)).toEqual(['GitHub', 'Jira']);
    expect(badges(all[1]!)).toEqual(['Bitbucket', 'Jenkins', 'Jira', 'OpenShift']);
    expect(badges(all[2]!)).toEqual(['Azure DevOps']);
    expect(badges(all[3]!)).toEqual(['Bitbucket', 'GitHub', 'OpenShift']);
    // A source is plain words, not a chip: chips are kept for status.
    expect(all[3]!.querySelector('.badge')).toBeNull();
    expect(within(all[3]!).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['#/project/checkout-web']);
  });

  it("says how each Toil project is going in the Summary's words, under a truck as full as the Summary's, with only the counts that need someone", async () => {
    await open('#/');
    const [, pay, settle, web] = await cards();
    const line = (c: HTMLElement) => c.querySelector('.project-card__line')!.textContent!.trim();
    const needs = (c: HTMLElement) => within(within(c).getByRole('list', { name: 'Needs someone' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(line(pay!)).toBe('Behind: 18 of 21 points left, 3 working days');
    expect(needs(pay!)).toEqual(['2 blocked', '1 code review waiting']);
    // A count of none that was read is left off the card, and is a real 0 one press in.
    expect(needs(settle!)).toEqual(['1 blocked']);
    expect(needs(web!)).toEqual(['2 code reviews waiting']);
    expect(within(details(web!)).getByRole('list', { name: 'Counts' }).textContent).toBe('2 in progress0 blocked2 code reviews waiting');
    // The preview syncs nothing, and this browser has never opened a dashboard.
    expect(pay!.querySelector('.project-card__read')!.textContent).toBe('Sample data');
    expect(pay!.querySelector('.project-card__read')!.getAttribute('title')).toBe('Read 13 Oct 2026, 08:00 UTC');
    const crates = pay!.querySelector('[data-dock-picture="card-payments"]')!.getAttribute('data-crates');
    expect(crates).toBe('1');
    fireEvent.click(within(pay!).getByRole('link', { name: 'card-payments' }));
    await waitFor(() => expect(document.querySelector('[data-dock]')).toBeTruthy(), { timeout: 5000 });
    expect(document.querySelector('[data-dock]')!.getAttribute('data-crates')).toBe(crates);
    expect(document.querySelector('[data-answer]')!.textContent).toMatch(/^Behind: 18 of 21 points/);
  });

  it('keeps the description, every count, the burn-up, trends and people one press in', async () => {
    await open('#/');
    const [, pay] = await cards();
    expect(pay!.textContent).not.toContain('in progress');
    expect(pay!.textContent).not.toContain('Card payments v2');
    expect(within(pay!).queryByRole('img', { name: 'Burn-up: 3 of 21 points done' })).toBeNull();
    const more = details(pay!);
    expect(more.textContent).toContain('Card payments v2');
    expect(within(more).getByRole('list', { name: 'Counts' }).textContent).toBe('3 in progress2 blocked1 code review waiting');
    expect(more.textContent).toContain('Sprint 42: 3 working days left of 10, 3 of 21 points done');
    expect(within(more).getByRole('img', { name: 'Burn-up: 3 of 21 points done' })).toBeTruthy();
    expect(within(more).getByRole('list', { name: 'The past 7 days' })).toBeTruthy();
    expect(within(more).getByRole('list', { name: /^People: / }).getAttribute('aria-label')).toContain('J. Smith');
    expect(within(more).getByRole('img', { name: 'J. Smith' })).toBeTruthy();
    expect(more.textContent).not.toContain('since you last looked');
  });

  it('leads with the Toil project opened most recently, and counts what changed since', async () => {
    localStorage.setItem('toil-ui:looked', JSON.stringify({ 'checkout-web': '2026-10-12T00:00:00Z', settlement: '2026-10-01T00:00:00Z' }));
    await open('#/');
    const all = await cards();
    expect(within(all[0]!).getByRole('heading').textContent).toBe('checkout-web');
    expect(all[0]!.getAttribute('data-lead')).toBe('true');
    expect(details(all[0]!).textContent).toContain('3 changes since you last looked');
  });

  it('remembers when a dashboard was opened, for its card', async () => {
    await open('#/project/settlement');
    await waitFor(() => expect(JSON.parse(localStorage.getItem('toil-ui:looked') ?? '{}')).toHaveProperty('settlement'));
  });

  it('says when each Toil project was synced, where the server syncs', async () => {
    window.location.hash = '#/';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ settlement: { at: '2026-10-13T07:00:00Z', status: 'partial' } }} />);
    const all = await cards();
    const settle = all.find((c) => within(c).getByRole('heading').textContent?.startsWith('settlement'))!;
    expect(settle.querySelector('.project-card__read')!.textContent).toBe('Read an hour ago, some sources failed');
    expect(settle.querySelector('.project-card__read')!.getAttribute('title')).toBe('Read 13 Oct 2026, 07:00 UTC');
    expect(all.find((c) => within(c).getByRole('heading').textContent?.startsWith('checkout-web'))!.querySelector('.project-card__line')!.textContent).toBe('– Not read yet');
  });

  it('shows a dash, not 0, for a Toil project that has never synced, and real zeros once it has (principle 12)', async () => {
    window.location.hash = '#/';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ settlement: { at: '2026-10-13T07:00:00Z', status: 'ok' } }} />);
    const all = await cards();
    const never = all.find((c) => within(c).getByRole('heading').textContent?.startsWith('checkout-web'))!;
    expect(never.querySelector('[data-not-read]')!.textContent).toBe('– Not read yet');
    // No truck, since an empty one would claim nothing is done.
    expect(never.querySelector('.dock__truck')).toBeNull();
    expect(within(never).queryByRole('list', { name: 'Needs someone' })).toBeNull();
    const more = details(never);
    expect(within(within(more).getByRole('list', { name: 'Counts' })).getAllByText('–')).toHaveLength(3);
    expect(never.textContent).not.toMatch(/No sprint|since you last looked|\d (blocked|in progress)/);
    const done = all.find((c) => within(c).getByRole('heading').textContent?.startsWith('settlement'))!;
    expect(within(details(done)).queryByText('–')).toBeNull();
  });

  it('keeps a failed read on the card: an update that failed, code reviews nobody could read, and a first sync that saved nothing', async () => {
    window.location.hash = '#/';
    const at = '2026-10-13T07:00:00Z';
    const execute = fixtureExecute(CANNED.filter((c) => !(c.command === 'bitbucket pr list' && c.input.toilProject === 'card-payments'))).execute;
    render(<App execute={execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ 'card-payments': { at, status: 'partial' }, settlement: { at: FIXTURE_NOW, status: 'failed', savedAt: at }, 'checkout-web': { at, status: 'failed', savedAt: null } }} />);
    await cards();
    const card = (name: string) => document.querySelector<HTMLElement>(`[data-toil-project-row="${name}"]`)!;
    expect(card('card-payments').querySelector('.project-card__read')!.textContent).toBe('Read an hour ago, code reviews not read');
    // None were read, so how many wait is a dash, never left off as if it were none.
    expect(within(card('card-payments')).getByRole('list', { name: 'Needs someone' }).textContent).toBe('2 blocked– code reviews waiting');
    expect(card('settlement').querySelector('.project-card__read')!.textContent).toBe('Read an hour ago, the last update failed');
    expect(card('checkout-web').querySelector('.project-card__line')!.textContent).toBe('– Not read yet');
    expect(card('checkout-web').querySelector('.project-card__read')!.textContent).toBe('The last update failed');
  });

  it('says which tools fed it, in plain words and with no command names', async () => {
    await open('#/project/card-payments/board');
    await waitFor(() => expect(document.querySelector('.fed-by')).not.toBeNull(), { timeout: 3000 });
    const fed = document.querySelector('.fed-by')!;
    expect(fed.querySelector('summary')!.textContent).toMatch(/^From /);
    expect(fed.textContent).not.toMatch(/toil projects|execute[(]/);
  });
});

describe("editing a Toil project's name and description in place (#342)", () => {
  type Run = { command: string; input: Record<string, unknown> };
  /** A config path that may change things, answering each describe with `answer`. */
  function editable(answer: (input: Record<string, unknown>) => Envelope): ConfigApi & { runs: Run[] } {
    const runs: Run[] = [];
    return {
      runs,
      disabled: null,
      areas: async () => [],
      settings: async () => ({ timeout: { variable: 'TOIL_TIMEOUT_MS', value: null, effectiveMs: 120_000, defaultMs: 120_000 } }),
      run: async (command, input) => {
        runs.push({ command, input });
        return answer(input);
      },
    };
  }
  const meta = { command: 'projects describe', durationMs: 1, version: '0.0.0', contractVersion: 1 };
  const okEnvelope = (data: Record<string, unknown>) => ({ ok: true, data, error: null, meta }) as unknown as Envelope;

  it('has no pencil where changes are off (the preview)', async () => {
    await open('#/');
    expect(screen.queryByRole('button', { name: /^Rename / })).toBeNull();
  });

  // The project page's header has one Edit link to the edit page; renaming and describing live in each card's menu on the home page.
  async function fromCard(name: string, item: string, config: ConfigApi) {
    const user = userEvent.setup();
    await open('#/', { config });
    await user.click(await screen.findByRole('button', { name: `Menu for ${name}` }));
    await user.click(await screen.findByRole('menuitem', { name: item }));
    return user;
  }

  it('saves the name and description together with one Save, and Cancel leaves it alone', async () => {
    const config = editable((input) => okEnvelope({ name: (input.name as string | undefined) ?? input.toilProject, description: input.description, renamed: null, changed: true }));
    const user = await fromCard('settlement', 'Edit', config);
    const form = screen.getByRole('form', { name: 'Edit settlement' });
    await user.clear(within(form).getByRole('textbox', { name: 'Description' }));
    await user.type(within(form).getByRole('textbox', { name: 'Description' }), 'Nightly settlement');
    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(config.runs).toEqual([]);
    expect(screen.queryByRole('form', { name: 'Edit settlement' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Menu for settlement' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const again = screen.getByRole('form', { name: 'Edit settlement' });
    await user.clear(within(again).getByRole('textbox', { name: 'Description' }));
    await user.type(within(again).getByRole('textbox', { name: 'Description' }), 'Nightly settlement');
    await user.click(within(again).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(config.runs).toEqual([{ command: 'projects describe', input: { toilProject: 'settlement', description: 'Nightly settlement' } }]));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit settlement' })).toBeNull());
  });

  it("shows toil's message and fix when it refuses, and keeps the form open", async () => {
    const config = editable(() => ({ ok: false, data: null, error: { code: 'INVALID_INPUT', message: 'You already have a Toil project named "settlement".', fix: 'Choose another name.' }, meta }) as unknown as Envelope);
    const user = await fromCard('card-payments', 'Edit', config);
    const form = screen.getByRole('form', { name: 'Edit card-payments' });
    const field = within(form).getByRole('textbox', { name: 'Name' });
    await user.clear(field);
    await user.type(field, 'settlement');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('You already have a Toil project named "settlement". Fix: Choose another name.');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('form', { name: 'Edit card-payments' })).toBeTruthy();
  });

  it('keeps what this browser remembers under the new name after a rename', async () => {
    localStorage.setItem('toil-ui:looked', JSON.stringify({ 'card-payments': '2026-10-12T00:00:00Z' }));
    const config = editable((input) => okEnvelope({ name: input.name, description: null, renamed: { from: input.toilProject, to: input.name }, changed: true }));
    const user = await fromCard('card-payments', 'Edit', config);
    const form = screen.getByRole('form', { name: 'Edit card-payments' });
    const field = within(form).getByRole('textbox', { name: 'Name' });
    await user.clear(field);
    await user.type(field, 'payments-v2{Enter}');
    await waitFor(() => expect(config.runs[0]).toEqual({ command: 'projects describe', input: { toilProject: 'card-payments', name: 'payments-v2' } }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('toil-ui:looked')!)).toHaveProperty('payments-v2'));
  });

  it("puts the Toil project's name, description, sources and sprint day in its top row (#394)", async () => {
    await open('#/project/card-payments');
    const bar = document.querySelector('.toil-project-bar') as HTMLElement;
    expect(bar.textContent).toContain('Card payments v2');
    expect(bar.textContent).toContain('Sprint 42: day 7 of 10');
    // The sources fold behind one button that opens them (#657), and when the data was read is a badge by the name.
    expect(within(bar).getByRole('button', { name: /^\d+ sources?$/ })).toBeTruthy();
    expect(bar.querySelector('[data-read-badge]')!.textContent).toMatch(/^Read /);
    expect(within(bar).getByRole('region', { name: 'Ask about card-payments' })).toBeTruthy();
  });
});

describe('a place the sync could not read (#542)', () => {
  const without = (toilProject: string, command: string) => fixtureExecute(CANNED.filter((c) => !(c.command === command && c.input.toilProject === toilProject))).execute;

  it('is one quiet line on the Pull requests view when its pull requests failed, and none on the board', async () => {
    await open('#/project/card-payments/prs', { execute: without('card-payments', 'bitbucket pr list') });
    const note = screen.getByText(/^bitbucket:/);
    expect(note.className).toBe('note');
    expect(note.textContent).toMatch(/code reviews not read$/);
    expect(note.querySelector('a')).toBeNull();
    cleanup();
    await open('#/project/card-payments/board', { execute: without('card-payments', 'bitbucket pr list') });
    expect(document.body.textContent).not.toContain('bitbucket: pull requests not read');
  });

  it('is one quiet line on the board when its work items failed, and none on the Pull requests view', async () => {
    await open('#/project/card-payments/board', { execute: without('card-payments', 'jira issue search') });
    const note = screen.getByText(/^jira:/);
    expect(note.className).toBe('note');
    expect(note.textContent).toBe('jira: work items not read');
    expect(within(note).queryByRole('link')).toBeNull();
    cleanup();
    await open('#/project/card-payments/prs', { execute: without('card-payments', 'jira issue search') });
    expect(document.body.textContent).not.toContain('jira: work items not read');
  });
});
