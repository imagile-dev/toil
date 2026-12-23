// @vitest-environment jsdom
/**
 * Refine on screen, in Crate: the interview as one form in the drawer, the settings page with the prompt composed as
 * it is edited, and the sample's backlog with a few stories written well enough to read Ready. Reviewed and initialled.
 */

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Assignment, AssignmentsApi, InterviewAnswer } from '../src/assign/model.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { cleanupView, item, open, resetBrowserState } from './views-kit.tsx';

beforeEach(() => {
  resetBrowserState();
  localStorage.setItem('toil-ui.theme', JSON.stringify({ theme: 'crate' }));
});

/** A Refine of PAY-107 in the sample, run until it stops on its questions. */
async function interviewing(api: AssignmentsApi): Promise<Assignment> {
  const a = await api.assign({ toilProject: 'card-payments', item: 'corp-jira:PAY-107', mode: 'refine', adapter: 'codex', withPlan: true });
  for (let i = 0; i < 200; i++) {
    const now = await api.get(a.id);
    if (now.interview) return now;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('The sample never asked.');
}

/** A Refine of PAY-107 in the sample, answered with each suggestion kept, run until its rewrite waits. */
async function rewritten(api: AssignmentsApi): Promise<Assignment> {
  const a = await interviewing(api);
  await api.interview!(a.id, a.interview!.questions.map((q) => (q.suggestion ? { kind: 'accept', text: q.suggestion } : { kind: 'edit', text: '' })));
  for (let i = 0; i < 200; i++) {
    const now = await api.get(a.id);
    if (now.proposals.length) return now;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('The sample never rewrote.');
}

describe("Refine's interview in the drawer", () => {
  it('asks one question at a time, its suggestion first, and the answers bring back one rewrite', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const sent: InterviewAnswer[][] = [];
    const api: AssignmentsApi = { ...base, interview: async (id, answers) => (sent.push(answers), base.interview!(id, answers)) };
    const a = await interviewing(api);
    const asked = a.interview!.questions;
    await open(`#/project/card-payments/board?agent=${a.id}`, { assignments: api });
    const form = await waitFor(() => {
      const f = document.querySelector<HTMLElement>('[data-agent-questions="interview"]');
      expect(f).not.toBeNull();
      return f!;
    }, { timeout: 4000 });
    // What the agent said is a press away while the questions wait, and so is why it asks each.
    expect(document.querySelector<HTMLDetailsElement>('[data-agent-report-fold]')!.open).toBe(false);
    expect(within(form).getByRole('button', { name: "About Refine's questions" })).toBeTruthy();
    expect(within(form).getByRole('button', { name: 'About why question 1 is asked' })).toBeTruthy();
    expect(form.textContent).not.toContain(asked[0]!.why);
    const count = () => form.querySelector('[data-talk-count]')!.textContent;
    const send = () => within(form).getByRole('button', { name: 'Send' });
    for (const [i, q] of asked.entries()) {
      expect(count()).toBe(`${i + 1} of ${asked.length}`);
      // At a person's pace: a press sooner than this in the same place is the other half of a double press (src/pressing.ts).
      await new Promise((r) => setTimeout(r, 420));
      // Every question can be answered with "I don't know", and one with a suggestion by keeping it.
      expect(within(form).getByRole('button', { name: "I don't know" })).toBeTruthy();
      if (i === 1) await userEvent.type(within(form).getByRole('textbox'), 'The receipt shows once.{Enter}');
      else if (q.suggestion) await userEvent.click(form.querySelector<HTMLElement>('[data-talk-choice="suggested"]')!);
      else await userEvent.click(within(form).getByRole('button', { name: "I don't know" }));
    }
    // Enter on the second went on rather than sent; where the last is typed it would have sent, so only a press is left.
    expect(sent).toEqual([]);
    expect(send().querySelector('[data-agent-mark]')).not.toBeNull();
    await userEvent.click(send());
    await waitFor(() => expect(sent).toEqual([asked.map((q, i) => (i === 1 ? { kind: 'edit', text: 'The receipt shows once.' } : q.suggestion ? { kind: 'accept', text: q.suggestion } : { kind: 'unknown', text: '' }))]));
    await waitFor(() => expect(screen.getByRole('article', { name: /Proposal: / })).toBeTruthy(), { timeout: 4000 });
    expect(document.querySelector('[data-agent-questions]')).toBeNull();
    expect(document.querySelector('[data-agent-interviewed]')!.textContent).toContain("I don't know.");
    cleanupView();
  }, 20_000);
});

describe('where a suggestion came from', () => {
  it.each([
    ['corp-jira:PAY-100', /^From Jira PAY-100$/],
    ['corp-jira:PAY-100 (names the same merchants)', /^From Jira PAY-100 \(names the same merchants\)$/],
    ['[[corp-jira:PAY-100]], [[corp-jira:PAY-101]]', /^From .*PAY-100.*, .*PAY-101/],
    ['the team wiki', /^From the team wiki$/],
  ])('names the item in "%s", never its raw id', async (source, says) => {
    const base = fixtureAssignments({ delay: 0 });
    const from = <T extends Assignment>(a: T): T => (a.interview ? { ...a, interview: { ...a.interview, questions: a.interview.questions.map((q, i) => (i ? q : { ...q, suggestion: 'Merchants', source })) } } : a);
    const a = await interviewing(base);
    const api: AssignmentsApi = { ...base, get: async (id) => from(await base.get(id)), list: async (name) => { const l = await base.list(name); return { ...l, assignments: l.assignments.map(from) }; } };
    await open(`#/project/card-payments/board?agent=${a.id}`, { assignments: api });
    await waitFor(() => expect(document.querySelector('[data-interview-source]')?.textContent?.replace(/\s*\(opens in a new tab\)/g, '').replace(/\s+/g, ' ')).toMatch(says), { timeout: 4000 });
    expect(document.querySelector('[data-interview-source]')!.textContent).not.toMatch(/corp-jira:|\[\[/);
  });
});

describe("a Refine's rewrite in the drawer", () => {
  it('settles on Apply or Dismiss, says how it stands against the ticket rules, what is still unknown and what became of the build plan', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const a = await rewritten(api);
    await open(`#/project/card-payments/board?agent=${a.id}`, { assignments: api });
    const card = await screen.findByRole('article', { name: /Proposal: Rewrite PAY-107/ }, { timeout: 4000 });
    expect(card.querySelector('[data-proposal-status]')!.textContent).toBe('Not applied yet');
    expect(card.querySelector('.proposal-kind')).toBeNull();
    // Every field is empty now, so there is no Now column, and each name says so.
    expect(within(card).queryByRole('columnheader', { name: 'Now' })).toBeNull();
    expect(within(card).getAllByRole('rowheader')[0]!.textContent).toMatch(/Description \(empty now\)$/);
    // card-payments holds stories to the recommended rules, so the story says who and why and the criteria are a checklist.
    expect(card.textContent).toContain('so that paying takes one try');
    expect(card.textContent).toContain('- The payment goes through once.');
    expect(card.textContent).toContain('your answers');
    // Checked against the rules in a call of its own, before it is applied: the agent's reading, with who and when.
    const check = await waitFor(() => {
      const c = card.querySelector<HTMLElement>('[data-rules-check="met"]');
      expect(c).not.toBeNull();
      return c!;
    }, { timeout: 4000 });
    expect(check.textContent).toContain('Meets 2 of 2 ticket rules.');
    expect(check.textContent).toMatch(/'s reading, /);
    expect(within(check).getByRole('button', { name: /Judge it again/ }).querySelector('.agent-mark, [data-agent-mark]')).not.toBeNull();
    // While the rewrite waits, Apply and Dismiss settle the run.
    expect(screen.queryByRole('button', { name: 'Mark reviewed' })).toBeNull();
    // What became of the build plan, under Apply, with the press that shows it.
    const line = card.querySelector<HTMLElement>('[data-plan-line]')!;
    expect(line.textContent).toMatch(/^Build plan: written, kept /);
    // The panel is the one decision: everything else about the run is closed under its own plain name, warnings aside.
    const folds = [...document.querySelectorAll<HTMLDetailsElement>('[data-agent-folds] > details, [data-agent-folds] > [data-agent-plan] > details')];
    expect(folds.map((f) => f.querySelector('summary')!.textContent)).toEqual([expect.stringMatching(/^What .+ said$/), 'The build plan', 'Your earlier answers (3)', 'What it did', 'What this run started on', 'Run details']);
    expect(folds.every((f) => !f.open)).toBe(true);
    expect(document.querySelector('[data-agent-to-check]')!.closest('details')).toBeNull();
    expect(document.getElementById('assign-questions')!.closest('details')).toBeNull();
    await userEvent.click(within(line).getByRole('button', { name: 'Open the plan' }));
    expect(document.activeElement).toBe(document.getElementById('agent-plan'));
    expect(document.getElementById('agent-plan')!.closest('details')!.open).toBe(true);
    // What nobody knew is still unknown, and refining again can settle it.
    expect(screen.getByRole('heading', { name: 'Still unknown' })).toBeTruthy();
    expect(document.querySelector('section[aria-labelledby="assign-questions"] p.note')!.textContent).toBe('Refine the item again to answer them, or answer them in Jira.');
    cleanupView();
  }, 20_000);
});

describe('the start dialog, opened on a step', () => {
  it('is titled for the action, shows the step and the agent as one picture and line each, and Change opens every choice', async () => {
    await open(item('card-payments', 'corp-jira:PAY-107'), { rules: fixtureStandards(), assignments: fixtureAssignments({ delay: 0 }) });
    await userEvent.click(await screen.findByRole('button', { name: 'Refine with AI agent' }, { timeout: 4000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Refine PAY-107' });
    const step = dialog.querySelector<HTMLElement>('[data-assign-step="refine"]')!;
    expect(step.textContent).toContain('Asks questions, suggests a rewrite.');
    // All it does and may change is its (i), which ends with the way to how Refine asks.
    expect(step.textContent).not.toContain('Checks the item against your ticket rules first.');
    expect(step.textContent).not.toContain('Nothing directly');
    expect(within(step).getByRole('button', { name: 'About Refine' })).toBeTruthy();
    expect(within(dialog).getByRole('group', { name: 'When it stops for you' }).textContent).toContain('Stops for you after each step.');
    expect(dialog.querySelector('[data-assign-agent="codex"] [data-crew="codex"]')).not.toBeNull();
    expect(within(dialog).queryByRole('radiogroup')).toBeNull();
    expect(within(dialog).getByRole('button', { name: /^Start/ })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Change the step' }));
    const steps = within(dialog).getByRole('radiogroup', { name: /What should it do|Step/ });
    // A line each in the list, so every step and agent fits one screen; all of what the picked one does is its (i).
    expect([...steps.querySelectorAll('[data-step-choice] .note')].every((n) => n.textContent!.length <= 40)).toBe(true);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Change the AI agent' }));
    expect(within(dialog).getByRole('radiogroup', { name: 'Which AI agent' })).toBeTruthy();
    cleanupView();
  }, 20_000);

  it('keeps the agent picker open where nobody chose an agent for this Toil project and Settings has no default (#666)', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const api: AssignmentsApi = { ...base, list: async (p) => ({ ...(await base.list(p)), preferred: null }) };
    await open(item('card-payments', 'corp-jira:PAY-107'), { rules: fixtureStandards(), assignments: api });
    await userEvent.click(await screen.findByRole('button', { name: 'Refine with AI agent' }, { timeout: 4000 }));
    const dialog = await screen.findByRole('dialog', { name: 'Refine PAY-107' });
    const agents = within(dialog).getByRole('radiogroup', { name: 'Which AI agent' });
    expect(within(agents).getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect((within(dialog).getByRole('button', { name: /^Start/ }) as HTMLButtonElement).disabled).toBe(true);
    cleanupView();
  }, 20_000);
});

describe('How items are refined, in settings', () => {
  it('starts on the defaults and shows the prompt change as the settings do, saving nothing where nothing can be saved', async () => {
    await open('#/settings/projects/card-payments/agents', { assignments: fixtureAssignments({ delay: 0 }) });
    const part = await waitFor(() => {
      const p = document.querySelector<HTMLElement>('[data-refine-settings]');
      expect(p).not.toBeNull();
      return p!;
    }, { timeout: 4000 });
    // Going on to the plan is a switch between the steps, on this page once and not here as well.
    expect(within(part).queryByRole('checkbox', { name: /build plan/ })).toBeNull();
    expect(document.querySelector('[data-agent-route] [data-route-join="refine"]')!.getAttribute('aria-pressed')).toBe('false');
    // No formats or always-ask questions of its own: the ticket rules are the one definition of a ready item.
    expect(within(part).queryAllByRole('radio')).toHaveLength(0);
    expect(within(part).queryByRole('textbox', { name: 'Questions we always ask' })).toBeNull();
    const holds = await waitFor(() => {
      const h = part.querySelector<HTMLElement>('[data-refine-holds]');
      expect(h?.textContent).toContain('Written as a user story');
      return h!;
    });
    expect(holds.textContent).toContain('Acceptance criteria as a checklist');
    expect(holds.textContent).toContain('A bug that can be reproduced');
    expect(within(holds).getByRole('link', { name: 'Ticket rules' }).getAttribute('href')).toBe('#/settings/rules/card-payments');
    expect(within(holds).getByRole('link', { name: 'Add a rule' }).getAttribute('href')).toBe('#/settings/rules/card-payments/+add');
    expect((within(part).getByRole('textbox', { name: 'How we like items written' }) as HTMLTextAreaElement).placeholder).toBe('Always name the customer. Keep criteria to five or fewer.');
    const preview = () => part.querySelector('[data-refine-preview] pre')!.textContent!;
    // The preview carries the Toil project's own rules, fenced as data, and stops before the plan, as Refine does by default.
    await waitFor(() => expect(preview()).toContain('Acceptance criteria as a checklist'));
    await userEvent.type(within(part).getByRole('textbox', { name: 'How we like items written' }), 'Name the market.');
    expect(preview()).toContain("Don't write a plan");
    expect(preview()).toContain('Name the market.');
    // The rules are in the prompt and in no field.
    expect(preview()).toContain('Invent nothing');
    expect((within(part).getByRole('button', { name: /^Save/ }) as HTMLButtonElement).disabled).toBe(true);
    // Where nothing can be saved, that is said once, beside Save.
    expect(part.querySelector('[data-refine-preview-note]')).toBeNull();
    expect(part.querySelector('[data-refine-saved]')!.textContent).toContain('nothing is saved here');
  }, 20_000);
});

describe("the sample's backlog", () => {
  it('reads the well-written stories Ready, and leaves the thin ones for Refine', async () => {
    // sample-team names the recommended ticket rules; one well-written story nobody checked yet waits on Find items to refine.
    await open('#/project/sample-team/command-center', { rules: fixtureStandards() });
    const tally = await screen.findByRole('group', { name: 'Open items by verdict' }, { timeout: 4000 });
    await waitFor(() => expect(tally.querySelector('[data-verdict-tile="ready"] .readiness-tally-line__n')!.textContent).toBe('4'));
    await userEvent.click(screen.getByRole('button', { name: 'Other steps for the backlog' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /^Find items to refine/ }));
    await waitFor(() => expect(tally.querySelector('[data-verdict-tile="ready"] .readiness-tally-line__n')!.textContent).toBe('5'));
    expect(Number(tally.querySelector('[data-verdict-tile="thin"] .readiness-tally-line__n')!.textContent)).toBeGreaterThan(5);
  }, 20_000);
});

describe('the Refine button on an item that needs more detail', () => {
  it('offers Refine, says what an under-way Refine waits on instead, and comes back once its rewrite is settled', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const rules = fixtureStandards();
    const view = async () => {
      await open(item('card-payments', 'corp-jira:PAY-107'), { rules, assignments: api });
      await waitFor(() => expect(document.querySelector('[data-rule-rows]')).not.toBeNull());
    };
    const note = async () =>
      waitFor(() => {
        const n = document.querySelector<HTMLElement>('[data-refine-running]');
        expect(n).not.toBeNull();
        return n!;
      }, { timeout: 4000 });
    await view();
    await waitFor(() => expect(document.querySelector('[data-refine-open]')).not.toBeNull(), { timeout: 4000 });
    expect(document.querySelector('[data-refine-running]')).toBeNull();
    cleanupView();
    const a = await interviewing(api);
    await view();
    let said = await note();
    expect(said.textContent).toContain('waiting on your answers');
    expect(said.dataset.refineRunning).toBe('answers');
    expect(document.querySelector('[data-refine-open]')).toBeNull();
    cleanupView();
    await api.interview!(a.id, a.interview!.questions.map(() => ({ kind: 'edit', text: '' })));
    for (let i = 0; i < 200 && !(await api.get(a.id)).proposals.length; i++) await new Promise((r) => setTimeout(r, 5));
    await view();
    said = await note();
    expect(said.textContent).toContain('The rewrite is ready.');
    expect(within(said).getByRole('link', { name: 'Review the changes' }).getAttribute('href')).toContain(`agent=${a.id}`);
    cleanupView();
    const r = await api.get(a.id);
    await api.dismiss(a.id, r.proposals[0]!.id);
    await view();
    await waitFor(() => expect(document.querySelector('[data-refine-open]')).not.toBeNull(), { timeout: 4000 });
    expect(document.querySelector('[data-refine-running]')).toBeNull();
    cleanupView();
  }, 20_000);
});
