// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { resetSampleWrites } from '../src/fixtures/sample-writes.ts';
import { setHomes } from '../src/home-path.ts';
import { withStatus } from './views-kit.tsx';
import type { AssignmentsApi } from '../src/assign/model.ts';
import type { RulesApi } from '../src/rules.ts';

/**
 * Assignments in the views (#293), on the sample's queue: the Agents sidebar
 * and its groups, the Assign dialog, the agent drawer (#697, where the assignment
 * page went) with its proposals and Apply, and each agent's assignments on the
 * People view.
 */

async function open(hash: string, assignments: AssignmentsApi = fixtureAssignments({ delay: 1 }), rules?: RulesApi, execute = fixtureExecute().execute) {
  window.location.hash = hash;
  const view = render(<App execute={execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview assignments={assignments} {...(rules ? { rules } : {})} />);
  await waitFor(() => expect(document.querySelector('h1, [data-tab-panel]')).toBeTruthy(), { timeout: 3000 });
  return view;
}

async function violations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } }, resultTypes: ['violations'] });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(cleanup);

/** The Agents sidebar (#394): a drawer below 1200px, which jsdom always is, behind the tab row's Agents button. */
async function agents() {
  await userEvent.click(screen.getByRole('button', { name: /^AI agents/ }));
  return screen.findByRole('region', { name: 'AI agents' });
}

describe('the Agents sidebar', () => {
  it('shows every assignment by what it waits on, with its state, mode and adapter', async () => {
    await open('#/project/card-payments');
    // The count arrives with the assignments, a tick after the heading; on a loaded runner, later still.
    // One per task under Needs you (#709): the Refine with a rewrite, the build that stopped on a question (#697) and the failed build, since the panel starts closed.
    // Named whole on the button, so no reader stitches the hidden count and a stray " , " into it.
    // Named from what it shows, so the name holds the visible text (WCAG 2.5.3), with no stray comma from a separate hidden part.
    expect((await screen.findByRole('button', { name: 'AI agents 3 need you' })).hasAttribute('aria-label')).toBe(false);
    const lane = await agents();
    // The panel's Needs you is the button's figure.
    expect(within(lane).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Needs you 3', 'Working 1', 'Recent briefings']);
    expect(within(lane).queryByRole('region', { name: 'Asked for AI help' })).toBeNull();
    expect([...lane.querySelectorAll('.agent-card .assign-state')].map((c) => c.textContent)).toEqual(['Needs you', 'Needs you', 'Failed', 'Working', 'Done', 'Done', 'Applied', 'Done', 'Done']);
    // The finished one had every proposal applied, so its chip says Applied (#657, round 4).
    expect(lane.querySelector('details.agents-group--earlier summary')!.textContent).toBe('Earlier (5)');
    // The limits sentence is in the (i) beside the heading.
    await userEvent.click(within(lane).getAllByRole('button', { name: /^About sending work/ })[0]!);
    expect((await screen.findAllByText(/2 work at once, for up to 20 minutes each/)).length).toBeGreaterThan(0);
  }, 20_000);

  it("assigns from a board card, through the dialog, into the new assignment's drawer over the board", async () => {
    await open('#/project/card-payments/board');
    const user = userEvent.setup();
    fireEvent.contextMenu(screen.getByRole('group', { name: 'PAY-103 Charge a stored token' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Send to AI agent…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Send to AI agent' });
    await within(dialog).findByRole('radiogroup', { name: 'Which AI agent' });
    await user.click(within(dialog).getByRole('radio', { name: /Investigate/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Send to AI agent' }));
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/project\/card-payments\/board\?agent=sample-new-/));
    expect(await screen.findByRole('complementary', { name: 'Charge a stored token' })).toBeTruthy();
  }, 20_000);
});

describe('an AI agent that is not set up', () => {
  it('is a quiet, unselectable note in the dialog, never a red failure, with the detail behind its (i)', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const problem = "The GitHub Copilot adapter needs @github/copilot-sdk, which isn't installed beside Toil UI.";
    const api: AssignmentsApi = { ...base, list: async (d) => { const l = await base.list(d); return { ...l, adapters: l.adapters.map((a) => (a.name === 'copilot' ? { ...a, problem } : a)) }; } };
    await open('#/project/card-payments/board', api);
    const user = userEvent.setup();
    fireEvent.contextMenu(screen.getByRole('group', { name: 'PAY-103 Charge a stored token' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Send to AI agent…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Send to AI agent' });
    // PAY-103's build waits on an answer, so the screen opens on Implement; a step that reads only is the case here.
    await user.click(within(dialog).getByRole('radio', { name: /^Refine/ }));
    const group = await within(dialog).findByRole('radiogroup', { name: 'Which AI agent' });
    const copilot = within(group).getByRole('radio', { name: /GitHub Copilot/ }) as HTMLInputElement;
    expect(copilot.disabled).toBe(true);
    const note = group.querySelector<HTMLElement>('[data-agent-choice="copilot"]')!;
    // Greyed out and short (#709): "Not set up", the detail read out with it and behind its (i), and a way to Settings.
    expect(note.querySelector('.pic-card__line')!.textContent).toBe('Not set up');
    expect(document.getElementById(copilot.getAttribute('aria-describedby')!)!.textContent).toBe(problem);
    expect(copilot.closest('label')!.textContent).not.toContain('copilot-sdk');
    // The (i) is a button of its own, so a keyboard gets the whole reason too.
    await user.click(within(dialog).getByRole('button', { name: "About GitHub Copilot" }));
    expect((await screen.findByRole('dialog', { name: "About GitHub Copilot" })).textContent).toContain(problem);
    await user.keyboard('{Escape}');
    expect(within(dialog).getByRole('link', { name: 'Set one up in Settings, AI agent' }).getAttribute('href')).toBe('#/settings/agent');
  }, 20_000);

  it('names a path under the home folder from ~, in the dialog and in a run it stopped', async () => {
    setHomes(['/Users/someone']);
    const base = fixtureAssignments({ delay: 1 });
    const problem = "Toil UI signs in with your Codex's auth.json, but there is none at /Users/someone/.codex/auth.json.";
    const stopped = <A extends { stop: unknown }>(a: A): A => ({ ...a, stop: { reason: 'crashed', message: problem, fix: 'Look in /Users/someone/.codex.' } });
    const api: AssignmentsApi = {
      ...base,
      list: async (d) => { const l = await base.list(d); return { ...l, adapters: l.adapters.map((a) => (a.name === 'codex' ? { ...a, problem } : a)) }; },
      get: async (id) => { const r = await base.get(id); return { ...stopped(r), transcript: [...r.transcript, { at: r.createdAt, kind: 'error', title: problem }] }; },
    };
    try {
      await open('#/project/card-payments/board?agent=sample-needsyou-0002', api);
      const drawer = await screen.findByRole('complementary', { name: 'Store tokens in the vault' });
      await waitFor(() => expect(drawer.querySelector('[data-agent-stop]')!.textContent).toBe("Toil UI signs in with your Codex's auth.json, but there is none at ~/.codex/auth.json. Look in ~/.codex."));
      expect(document.body.innerHTML).not.toContain('/Users/someone');
      cleanup();
      await open('#/project/card-payments/board', api);
      fireEvent.contextMenu(screen.getByRole('group', { name: 'PAY-103 Charge a stored token' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Send to AI agent…' }));
      const dialog = await screen.findByRole('dialog', { name: 'Send to AI agent' });
      await userEvent.click(within(dialog).getByRole('radio', { name: /^Refine/ }));
      await waitFor(() => expect(dialog.querySelector<HTMLElement>('[data-agent-choice="codex"] .agent-tile__more .sr-only')!.textContent).toMatch(/none at ~\/\.codex\/auth\.json\.$/));
      expect(document.body.innerHTML).not.toContain('/Users/someone');
    } finally {
      setHomes(null);
    }
  }, 30_000);
});

describe("the agent drawer, where the assignment page's work went", () => {
  it('shows the report, the question and each proposal with its diff and Apply, with no axe violations', async () => {
    const { container } = await open('#/project/card-payments/board?agent=sample-needsyou-0002');
    await screen.findByRole('heading', { name: 'Story to approve' });
    // The drawer is named by the item, and says the step beside its state.
    const drawer = screen.getByRole('complementary', { name: 'Store tokens in the vault' });
    expect(drawer.querySelector('[data-agent-step]')!.textContent).toBe('Refine');
    expect(screen.getByText(/Which vault holds the tokens in staging/)).toBeTruthy();
    // An item the question names is a link, as in the report below, never a raw [[id]].
    const questions = document.querySelector('section[aria-labelledby="assign-questions"]')!;
    expect(questions.textContent).not.toContain('[[');
    expect(within(questions as HTMLElement).getByRole('link', { name: /PAY-103/ })).toBeTruthy();
    const card = screen.getByRole('article', { name: /Rewrite PAY-102: the story/ });
    // PAY-102's description holds its user story now, so the row shows it beside the rewrite Refine drafted from the answers.
    const changes = within(card).getByRole('region', { name: /What Rewrite PAY-102: the story.* changes/ });
    expect(within(changes).getByRole('columnheader', { name: 'Now' })).toBeTruthy();
    expect(changes.textContent).toContain('As a returning customer, I want my card kept as a token');
    expect(changes.textContent).toContain('As a returning customer, I want this: store tokens in the vault, so that they can pay again without typing their card number.');
    expect(changes.textContent).toContain('The second charge is declined.');
    // A proposal's status is a chip, not a caption.
    expect(card.querySelector('[data-proposal-status]')!.textContent).toBe('Not applied yet');
    expect(await violations(container)).toEqual([]);
    const user = userEvent.setup();
    await user.click(within(card).getByRole('button', { name: /^Approve the story/ }));
    // The sample plays Apply: it keeps the change in this sample and says, calmly, that nothing left this computer.
    const sample = await waitFor(() => {
      const el = document.querySelector('[data-sample-applied]');
      if (!el) throw new Error('not yet');
      return el;
    });
    expect(sample.textContent).toMatch(/This is sample data: the change is kept in this sample, and nothing left this computer\./);
    expect(sample.closest('.failure')).toBeNull();
    expect(screen.queryByText(/^Not applied/)).toBeNull();
    // No refusal said anywhere (the item's own criteria, in the diff, may use the word).
    expect([...document.querySelectorAll('[role="alert"], .failure')].filter((e) => /refused/i.test(e.textContent ?? ''))).toEqual([]);
    resetSampleWrites();
  }, 20_000);

  it('shows a proposal the tracker changed under in plain words, against what the item holds now, with Apply again (#667)', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const changed: AssignmentsApi = {
      ...base,
      get: async (id) => {
        const r = await base.get(id);
        if (id !== 'sample-needsyou-0002') return r;
        const [first, ...rest] = r.proposals;
        return { ...r, proposals: [{ ...first!, status: 'pending', changed: { at: FIXTURE_NOW, tracker: 'Jira', reread: true }, outcome: { at: FIXTURE_NOW, ok: false, message: 'Changed in Jira since the agent read it, so nothing was applied.' } }, ...rest] };
      },
    };
    await open('#/project/card-payments/board?agent=sample-needsyou-0002', changed);
    await screen.findByRole('heading', { name: 'Story to approve' });
    const card = screen.getAllByRole('article').find((a) => a.textContent?.includes('Changed in Jira since the agent read it'))!;
    expect(card).toBeTruthy();
    expect(within(card).getByRole('button', { name: /^Approve the story again|^Approve again/ })).toBeTruthy();
    expect(within(card).getByText(/so nothing was applied/)).toBeTruthy();
  }, 20_000);

  it('says why a failed run stopped, and keeps its transcript', async () => {
    await open('#/project/card-payments/board?agent=sample-failed-0000004');
    await screen.findByText(/Stopped at the time limit of 20 minutes/, { selector: 'p[role="note"]' });
    // What it did is one press in, step by step, and its whole session, word for word, another.
    const did = document.querySelector<HTMLElement>('[data-agent-did]')!;
    for (const d of did.querySelectorAll('details')) expect(d.querySelector(':scope > summary .disclosure-chevron, :scope > summary.disclosure-chevron')).toBeTruthy();
    await userEvent.click(within(did).getByRole('button', { name: 'Full session' }));
    const session = await screen.findByRole('dialog', { name: "Codex's session" });
    expect(session.querySelectorAll('[data-session-line]')).toHaveLength(4);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Esc closed the session, not the panel under it.
    expect(screen.getByRole('complementary', { name: 'Tokenise card numbers at the edge' })).toBeTruthy();
  }, 20_000);
});

describe('the People view', () => {
  it("lists each agent's assignments as a teammate's", async () => {
    await open('#/project/card-payments/people');
    const section = await screen.findByRole('region', { name: "AI agents' work" });
    await within(section).findByRole('heading', { name: 'Codex' });
    expect(within(section).getByRole('heading', { name: 'Claude' })).toBeTruthy();
    // One folded line per kind of work, with its count, never a row per run up front.
    const kinds = [...section.querySelectorAll<HTMLDetailsElement>('details[data-assign-kind]')];
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds.every((k) => !k.open && / · \d+/.test(k.querySelector('summary')!.textContent!))).toBe(true);
  }, 20_000);

  it('groups runs by kind in first-seen order and counts them by state', async () => {
    const { kindsOf, stateCounts } = await import('../src/assign/views.tsx');
    const runs = [{ mode: 'plan', state: 'done' }, { mode: 'implement', state: 'working' }, { mode: 'plan', state: 'done' }, { mode: 'plan', state: 'failed' }] as const;
    expect(kindsOf(runs as never).map(([m, r]) => [m, (r as unknown[]).length])).toEqual([['plan', 3], ['implement', 1]]);
    expect(stateCounts(runs.filter((r) => r.mode === 'plan') as never)).toBe('2 done, 1 failed');
  });
});

describe("the Backlog's start (#307)", () => {
  it('asks for a plan of each ready item, never a build nobody agreed to, and says so on the page', async () => {
    const base = fixtureAssignments({ delay: 1 });
    // PAY-101 still to do, and none of the seeded runs on it, so there is one item to start (#721).
    const api: AssignmentsApi = { ...base, list: async (d) => { const l = await base.list(d); return { ...l, assignments: l.assignments.filter((a) => a.item !== 'corp-jira:PAY-101' || a.id.startsWith('sample-new-')) }; } };
    await open('#/project/card-payments/command-center?verdict=ready', api, fixtureStandards(), withStatus('PAY-101', 'todo'));
    const slate = screen.getByRole('region', { name: 'Where the backlog stands' });
    await userEvent.setup().click(await within(slate).findByRole('button', { name: /^Approve and plan 1 ready item with AI agent/ }));
    // Said on the page, with where each plan waits: under AI agents (#709).
    await screen.findByText(/^Asked Codex for one plan\. It waits under AI agents/);
    const list = await api.list('card-payments');
    // A build runs commands in a sandbox, and each one needs its own yes (#697): the batch starts only what needs none.
    expect(list.assignments.filter((a) => a.id.startsWith('sample-new-')).map((a) => [a.mode, a.item])).toEqual([['plan', 'corp-jira:PAY-101']]);
  }, 20_000);

  it('drains Ready of an item an AI agent already has, says where it stands on a line of its own, and marks its row (#709)', async () => {
    await open('#/project/card-payments/command-center?verdict=ready', fixtureAssignments({ delay: 1 }), fixtureStandards(), withStatus('PAY-101', 'todo'));
    const slate = screen.getByRole('region', { name: 'Where the backlog stands' });
    // PAY-101 reads Ready, but its plan is done and its build failed: it is further along, never ready to start.
    const further = await waitFor(() => {
      const f = document.querySelector<HTMLElement>('[data-further]');
      expect(f).not.toBeNull();
      return f!;
    });
    expect(slate.querySelector('[data-lead-line]')!.textContent).toBe('The one ready item is with an AI agent already.');
    expect(within(slate).queryByRole('button', { name: /^Approve and plan \d+ ready item/ })).toBeNull();
    const failed = within(further).getByRole('link', { name: '1 whose Implement failed' });
    expect(failed.getAttribute('href')).toMatch(/^#\/project\/card-payments\/command-center\?.*agent=sample-failed-0000004$/);
    // The row says where it stands in words, as the button that opens the same run.
    const mark = document.querySelector<HTMLAnchorElement>('[data-agent-stand="build-failed"]')!;
    expect(mark.textContent).toBe('Implement failed for PAY-101');
    expect(mark.getAttribute('href')).toBe(failed.getAttribute('href'));
    // The items an agent waits on the person for say so in the whole list, blocked or not.
    cleanup();
    await open('#/project/card-payments/command-center', fixtureAssignments({ delay: 1 }), fixtureStandards());
    await waitFor(() => expect(document.querySelector('[data-agent-stand="rewrite"]')?.textContent).toMatch(/ for PAY-102$/));
    expect(document.querySelector('[data-agent-stand="answers"]')!.textContent).toBe('Waiting on your answers for PAY-103');
  }, 20_000);

  it("claims nothing ready to start until the AI agents' work is read: a dash, never a count (principle 12)", async () => {
    const base = fixtureAssignments({ delay: 1 });
    const api: AssignmentsApi = { ...base, list: () => new Promise(() => {}) };
    await open('#/project/card-payments/command-center?verdict=ready', api, fixtureStandards(), withStatus('PAY-101', 'todo'));
    const slate = screen.getByRole('region', { name: 'Where the backlog stands' });
    await waitFor(() => expect(slate.querySelector('[data-lead-line]')!.textContent).toMatch(/^What is ready to start isn't known yet/));
    expect(within(slate).queryByRole('button', { name: /^Approve and plan \d+ ready item/ })).toBeNull();
  }, 20_000);

  it('starts nothing, and says why, where no AI agent is picked', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const api: AssignmentsApi = { ...base, list: async (d) => ({ ...(await base.list(d)), preferred: null }) };
    const { startReadyWith } = await import('../src/assign/start.ts');
    await expect(startReadyWith(api, 'checkout-web')({ id: 'x', items: ['github:imagile/payments-web#41'] })).rejects.toThrow(/No AI agent is picked for checkout-web yet, so nothing was started/);
    expect((await base.list('checkout-web')).assignments).toEqual([]);
  });

  it('names the items it queued beside one it could not, with the reason for each', async () => {
    const api = fixtureAssignments({ delay: 1 });
    const { startReadyWith } = await import('../src/assign/start.ts');
    const flaky = { ...api, assign: async (r: Parameters<typeof api.assign>[0]) => (r.item === 'sample-jira:SHOP-121' ? Promise.reject(new Error('That item left the cache.')) : api.assign(r)) };
    expect(await startReadyWith(flaky, 'sample-team')({ id: 'x', items: ['sample-jira:SHOP-120', 'sample-jira:SHOP-121'] })).toEqual({
      line: "Asked Codex for one plan; 1 couldn't start: That item left the cache.",
      tone: 'partial',
      started: ['sample-jira:SHOP-120'],
      failed: [{ item: 'sample-jira:SHOP-121', why: 'That item left the cache.' }],
      skipped: [],
      ready: [],
      fix: null,
    });
    expect((await api.list('sample-team')).assignments.filter((a) => a.item === 'sample-jira:SHOP-120' && a.id.startsWith('sample-new-')).map((a) => a.mode)).toEqual(['plan']);
  });

  it('leaves an item an AI agent already took somewhere, planned, waiting or built, and plans one again only where the plan failed', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const asked: string[] = [];
    const api: AssignmentsApi = {
      ...base,
      list: async (d) => {
        const l = await base.list(d);
        const plan = l.assignments.find((a) => a.mode === 'plan' && a.state === 'done' && !a.rules?.length)!;
        const of = (id: string, item: string, over: Partial<typeof plan> = {}) => ({ ...plan, id, item: `corp-jira:${item}`, ...over });
        return {
          ...l,
          assignments: [
            of('p-done', 'PAY-105'),
            of('p-waiting', 'PAY-106', { state: 'needs-you' }),
            of('p-failed', 'PAY-107', { state: 'failed' }),
            // A finished plan with a newer build after it: further along still, so it is left too (#709).
            of('p-old', 'PAY-108', { createdAt: '2026-10-12T00:00:00.000Z' }),
            of('b-new', 'PAY-108', { mode: 'implement', createdAt: '2026-10-13T00:00:00.000Z' }),
            // A plan that was renewed doesn't count; the run that renewed it failed.
            of('p-renewed', 'PAY-109', { createdAt: '2026-10-13T07:00:00.000Z', renewedBy: 'p-again' }),
            of('p-again', 'PAY-109', { createdAt: '2026-10-12T00:00:00.000Z', state: 'failed' }),
          ],
        };
      },
      assign: async (r) => (asked.push(r.item), (await base.list('card-payments')).assignments[0]!),
    };
    const { startReadyWith } = await import('../src/assign/start.ts');
    const said = await startReadyWith(api, 'card-payments')({ id: 'x', items: ['PAY-105', 'PAY-106', 'PAY-107', 'PAY-108', 'PAY-109', 'PAY-110'].map((k) => `corp-jira:${k}`) });
    expect(asked).toEqual(['corp-jira:PAY-107', 'corp-jira:PAY-109', 'corp-jira:PAY-110']);
    expect(typeof said === 'string' ? said : said.line).toMatch(/^Asked Codex for 3 plans, leaving 3 that an AI agent already has work on\./);
    expect(typeof said === 'string' ? [] : said.skipped.map((x) => [x.item, x.assignment, x.why])).toEqual([
      ['corp-jira:PAY-105', 'p-done', 'Planned'],
      ['corp-jira:PAY-106', 'p-waiting', 'A plan waits for you'],
      ['corp-jira:PAY-108', 'b-new', 'Implemented · to verify'],
    ]);
  });
});

describe('stale sessions (#305)', () => {
  it('says to restart Toil UI first where a run cannot be run again before that, in plain words', async () => {
    const base = fixtureAssignments({ delay: 1 });
    const old: AssignmentsApi = { ...base, list: async (p) => { const l = await base.list(p); return { ...l, assignments: l.assignments.map((a) => (a.stale ? { ...a, stale: { ...a.stale, restart: 'Restart it first: toil-ui --port 0' } } : a)) }; } };
    await open('#/project/card-payments', old);
    const lane = await agents();
    expect(lane.querySelector('[data-run-again]')).toBeNull();
    expect(lane.querySelector('[data-restart-first]')!.textContent).toBe('Toil UI is out of date. Restart it first, then run this again.');
  });

  it('offers Run again on what is worth running again, never the reason, and lists them before it starts any', async () => {
    const base = fixtureAssignments({ delay: 1 });
    // A second one worth it, which the server won't start: said beside the one it did.
    const two: AssignmentsApi = { ...base, list: async (p) => { const l = await base.list(p); const stale = l.assignments.find((a) => a.stale)!.stale!; return { ...l, assignments: l.assignments.map((a) => (a.id === 'sample-ask-000000006' ? { ...a, state: 'failed' as const, ask: null, stale } : a)) }; } };
    const { container } = await open('#/project/card-payments', two);
    const lane = await agents();
    // What changed is toil's internals: in the run's details, never on the card (#657, #697).
    expect(lane.querySelector('.stale-chip')).toBeNull();
    expect(lane.textContent).not.toMatch(/0\.1\.0-alpha\.3|out of date|before an update/i);
    expect([...lane.querySelectorAll('[data-run-again]')].map((b) => b.closest('.agent-card')!.querySelector('.assign-state')!.textContent)).toEqual(['Failed', 'Failed']);
    const user = userEvent.setup();
    await user.click(within(lane).getByRole('button', { name: 'Run 2 again…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Run these again' });
    const rows = within(dialog).getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(expect.arrayContaining([expect.stringMatching(/^Skipped: Refine PAY-102 on Codex, needs you: .* It is waiting on you/), expect.stringMatching(/^Runs again: Implement PAY-101 on Codex, failed: started on toil/)]));
    expect(await violations(container.ownerDocument.body)).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Run 2 again' }));
    const said = await within(dialog).findByRole('status', { name: 'What was started again' });
    expect(said.textContent).toContain('Started again: Implement PAY-101');
    expect(said.textContent).toContain('Not started again: Implement PAY-103');
    await waitFor(() => expect(within(lane).getAllByText('Open the newer run').length).toBe(1));
  }, 20_000);

  it("offers Run again in a stale failed assignment's drawer, and says why a needs-you one waits", async () => {
    await open('#/project/card-payments/board?agent=sample-needsyou-0002');
    await screen.findByText(/It is waiting on you: review its proposals/);
    expect(screen.queryByRole('button', { name: 'Run again' })).toBeNull();
    cleanup();
    await open('#/project/card-payments/board?agent=sample-failed-0000004');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Run again' }));
    // The renewal opens in the same drawer; a build runs commands, so it waits for Start and its own yes (#697).
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/project\/card-payments\/board\?agent=sample-new-/));
    expect(await screen.findByRole('button', { name: 'Start…' })).toBeTruthy();
  }, 20_000);

  it("keeps the reason off an agent's card", async () => {
    await open('#/project/card-payments/people');
    const section = await screen.findByRole('region', { name: "AI agents' work" });
    await within(section).findByRole('heading', { name: 'Codex' });
    expect(section.querySelector('.stale-chip')).toBeNull();
    expect(section.textContent).not.toMatch(/instructions that have changed/);
  }, 20_000);
});

describe("a stale chat (#305)", () => {
  it('says so in the focused view with the reason, renews from the strip, and logs where it happened', async () => {
    const scripted = scriptedAgent();
    const stale = { startedAt: FIXTURE_NOW, stale: { reasons: ['prompts changed'], text: 'prompts changed since it started' }, renewals: 0 };
    const renewed: string[] = [];
    const agent = {
      ...scripted,
      stream: undefined,
      ask: async (...args: Parameters<typeof scripted.ask>) => ({ ...(await scripted.ask(...args)), session: stale }),
      session: async () => stale,
      renew: async (chat: string) => (renewed.push(chat), { startedAt: FIXTURE_NOW, stale: null, renewals: 1 }),
    };
    window.location.hash = '#/project/card-payments';
    render(<App execute={fixtureExecute().execute} agent={agent} now={FIXTURE_NOW} preview />);
    await waitFor(() => expect(document.querySelector('h1, [data-tab-panel]')).toBeTruthy(), { timeout: 3000 });
    const user = userEvent.setup();
    await user.click(screen.getByRole('textbox', { name: 'Your question' }));
    const chat = await screen.findByRole('dialog', { name: 'Ask about card-payments' });
    await user.click(within(chat).getByRole('button', { name: /^Give me the full briefing/ }));
    await within(chat).findByText('Started before an update: prompts changed since it started.');
    await user.click(within(chat).getByRole('button', { name: 'Renew' }));
    await within(chat).findByText(/^Renewed on today's instructions\./);
    expect(renewed).toHaveLength(1);
    expect(within(chat).queryByText('Started before an update: prompts changed since it started.')).toBeNull();
    expect(within(chat).queryByRole('button', { name: 'Renew' })).toBeNull();
  }, 20_000);
});
