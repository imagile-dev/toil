// @vitest-environment jsdom
// One strip, four steps, and a person who is told at each one what comes next; the minutes of this meeting are below.
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { AssignmentsApi } from '../src/assign/model.ts';
import { SAMPLE_IDS, fixtureAssignments } from '../src/fixtures/assignments.ts';
import { item, open, resetBrowserState, violations } from './views-kit.tsx';

/**
 * Clarify, Plan, Implement, Verify as one journey (#709): the item page's strip and its one next action, the start
 * screen that opens on the item's next step and straight on the yes where the rest is settled, the drawer's next step
 * that points to a run already made rather than offer it twice, and Verify's What's next (commit, push, code review).
 * In Crate, the theme for work.
 */

beforeEach(() => {
  resetBrowserState();
  localStorage.setItem('toil-ui.theme', JSON.stringify({ theme: 'crate', scheme: 'light', wording: false, voice: false }));
});

const strip = async () => {
  const part = await screen.findByRole('region', { name: 'AI agents' }, { timeout: 4000 });
  const steps = await within(part).findByRole('list', { name: 'Where this item stands' }, { timeout: 4000 });
  return { part, steps };
};
const states = (steps: HTMLElement) => [...steps.querySelectorAll<HTMLElement>('[data-journey-step]')].map((s) => `${s.dataset.journeyStep}:${s.querySelector('.journey__state')!.textContent}`);

/** Settles a run of the sample's queue, which runs on its own timer. */
async function settle(api: AssignmentsApi, id: string) {
  for (let i = 0; i < 400; i++) {
    const a = await api.get(id);
    if (a.state !== 'queued' && a.state !== 'working') return a;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error(`${id} never settled`);
}

describe("the item page's strip", () => {
  it('shows the four steps, a step nobody ran as not started, and leads with the next one', async () => {
    const { container } = await open(item('card-payments', 'corp-jira:PAY-107'), { assignments: fixtureAssignments({ delay: 0 }) });
    const { part, steps } = await strip();
    // The tracker asked for a Plan, which waits for a press; nothing else ran.
    expect(states(steps)).toEqual(['clarify:Not started', 'plan:Waiting for Start', 'implement:Not started', 'verify:Not started']);
    // One accent control, the next step, with the agent mark; Send to AI agent stays for any other step.
    const accents = part.querySelectorAll('.btn--accent');
    expect(accents).toHaveLength(1);
    expect(accents[0]!.textContent).toBe('Clarify it…');
    expect(accents[0]!.querySelector('[data-agent-mark]')).not.toBeNull();
    expect(within(part).getByRole('button', { name: 'Send to AI agent' })).toBeTruthy();
    // No toil id anywhere in the part.
    expect(part.textContent).not.toContain('corp-jira:');
    expect(await violations(container)).toEqual([]);
  }, 20_000);

  it('starts Clarify from the next step, and offers to take the queued Plan off, since this Clarify writes the plan', async () => {
    const api = fixtureAssignments({ delay: 0 });
    await open(item('card-payments', 'corp-jira:PAY-107'), { assignments: api });
    const { part } = await strip();
    await userEvent.click(within(part).getByRole('button', { name: /^Clarify it/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Clarify PAY-107' });
    const drop = await within(dialog).findByRole('checkbox', { name: 'Take the queued Plan off the queue' }, { timeout: 4000 });
    expect((drop as HTMLInputElement).checked).toBe(true);
    expect(dialog.querySelector('[data-findings] , .assign-found')!.textContent).toContain('A Plan is queued for PAY-107, asked for by the tracker.');
    await userEvent.click(within(dialog).getByRole('button', { name: /^Start/ }));
    await waitFor(() => expect(window.location.hash).toMatch(/agent=sample-new-/));
    const list = await api.list('card-payments');
    expect(list.assignments.find((a) => a.id === SAMPLE_IDS.inbox)).toMatchObject({ state: 'failed', stop: { reason: 'cancelled' } });
  }, 20_000);

  it('opens a step that runs commands straight on its yes, with the step, the agent and where it works as one line', async () => {
    await open(item('card-payments', 'corp-jira:PAY-104'), { assignments: fixtureAssignments({ delay: 0 }) });
    const { part, steps } = await strip();
    expect(states(steps)[2]).toMatch(/^implement:Done/);
    await userEvent.click(within(part).getByRole('button', { name: /^Verify it/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Before Codex starts' });
    // Verify never asks for a repository: it works where Implement did.
    expect(dialog.querySelector('[data-consent-line]')!.textContent).toMatch(/^StartsVerify · Codex · in Implement's copy of payments-core/);
    expect(within(dialog).getByRole('button', { name: /Start in the sandbox/ })).toBeTruthy();
    // Change goes back to every choice, and there Verify still names its folder instead of a repository list.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Change the step, the agent or the repository' }));
    const form = screen.getByRole('dialog');
    expect(within(form).queryByRole('radiogroup', { name: 'Repository to work in' })).toBeNull();
    expect(form.querySelector('[data-verify-in]')!.textContent).toBe("Works in Implement's copy of payments-core, on toil/PAY-104.");
  }, 20_000);
});

describe('the start screen', () => {
  it("opens on the item's next step, and marks a step done already with its time", async () => {
    await open(item('card-payments', 'corp-jira:PAY-101'), { assignments: fixtureAssignments({ delay: 0 }) });
    const { part } = await strip();
    await userEvent.click(within(part).getByRole('button', { name: 'Send to AI agent' }));
    const dialog = await screen.findByRole('dialog', { name: 'Send to AI agent' });
    const steps = await within(dialog).findByRole('radiogroup', { name: /What should it do|Step/ });
    // PAY-101's build failed, so Implement is next, and the Plan finished.
    expect((within(steps).getByRole('radio', { name: /^Implement/ }) as HTMLInputElement).checked).toBe(true);
    expect(within(steps).getByRole('radio', { name: /^Plan/ }).closest('label')!.querySelector('[data-step-done]')!.textContent).toMatch(/^Done (\d\d:\d\d|\d+ \w+) · run again$/);
  }, 20_000);
});

describe("Verify's What's next", () => {
  it('shows the commit message before Commit, then the address before Push, then a code review on the host', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const v = await api.assign({ toilProject: 'card-payments', item: 'corp-jira:PAY-104', mode: 'verify', adapter: 'codex', consent: true });
    await settle(api, v.id);
    await open(`#/project/card-payments/board?agent=${v.id}`, { assignments: api });
    const aside = await screen.findByRole('complementary', { name: 'Refund total rounds half-cents down' }, { timeout: 4000 });
    const next = await waitFor(() => {
      const n = aside.querySelector<HTMLElement>('[data-branch-step="verify"]');
      expect(n).not.toBeNull();
      return n!;
    });
    expect(within(next).getByRole('heading', { name: "What's next" })).toBeTruthy();
    // No step comes after Verify: the branch is the person's.
    expect(aside.querySelector('[data-agent-next]')).toBeNull();
    expect(next.querySelector('[data-commit-message]')!.textContent).toContain('PAY-104: Refund total rounds half-cents down');
    const commit = within(next).getByRole('button', { name: 'Commit' });
    expect(commit.classList.contains('btn--accent')).toBe(true);
    await userEvent.click(commit);
    const push = await within(aside).findByRole('button', { name: 'Push' }, { timeout: 4000 });
    expect(push.classList.contains('btn--accent')).toBe(true);
    expect(aside.querySelector('[data-push-to]')!.textContent).toContain('bitbucket.imagile.dev/scm/pay/payments-core.git');
    await userEvent.click(push);
    const review = await within(aside).findByRole('link', { name: /Open a code review/ }, { timeout: 4000 });
    expect(review.getAttribute('href')).toBe('https://bitbucket.imagile.dev/projects/PAY/repos/payments-core/pull-requests?create&sourceBranch=refs%2Fheads%2Ftoil%2FPAY-104');
    expect(review.getAttribute('target')).toBe('_blank');
  }, 20_000);

  it("turns Implement's next step into the way to the Verify that ran, and orders verify, commit, push", async () => {
    const api = fixtureAssignments({ delay: 0 });
    await open(`#/project/card-payments/board?agent=${SAMPLE_IDS.built}`, { assignments: api });
    let aside = await screen.findByRole('complementary', { name: 'Refund total rounds half-cents down' }, { timeout: 4000 });
    await waitFor(() => expect(aside.querySelector('[data-agent-order]')?.getAttribute('data-agent-order')).toBe('verify'));
    expect(aside.querySelector('.agent-order__now')!.textContent).toBe('Verify');
    const v = await api.assign({ toilProject: 'card-payments', item: 'corp-jira:PAY-104', mode: 'verify', adapter: 'codex', consent: true });
    await settle(api, v.id);
    window.location.hash = `#/project/card-payments/board?agent=${v.id}`;
    window.location.hash = `#/project/card-payments/board?agent=${SAMPLE_IDS.built}`;
    aside = await screen.findByRole('complementary', { name: 'Refund total rounds half-cents down' }, { timeout: 4000 });
    const taken = await waitFor(() => {
      const t = aside.querySelector<HTMLElement>('[data-agent-next-taken]');
      expect(t).not.toBeNull();
      return t!;
    });
    expect(taken.textContent).toMatch(/^Verified (\d\d:\d\d|\d+ \w+)\. Open the result$/);
    expect(aside.querySelector('[data-agent-order]')!.getAttribute('data-agent-order')).toBe('commit');
  }, 20_000);
});
