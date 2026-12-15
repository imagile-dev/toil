// @vitest-environment jsdom
/**
 * Clarify on screen, in Crate: the interview as one form in the drawer, the settings page with the prompt composed as
 * it is edited, and the sample's backlog with a few stories written well enough to read Ready. Reviewed and initialled.
 */

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Assignment, AssignmentsApi } from '../src/assign/model.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { cleanupView, item, open, resetBrowserState } from './views-kit.tsx';

beforeEach(() => {
  resetBrowserState();
  localStorage.setItem('toil-ui.theme', JSON.stringify({ theme: 'crate' }));
});

/** A Clarify of PAY-107 in the sample, run until it stops on its questions. */
async function interviewing(api: AssignmentsApi): Promise<Assignment> {
  const a = await api.assign({ toilProject: 'card-payments', item: 'corp-jira:PAY-107', mode: 'clarify', adapter: 'codex' });
  for (let i = 0; i < 200; i++) {
    const now = await api.get(a.id);
    if (now.interview) return now;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('The sample never asked.');
}

describe("Clarify's interview in the drawer", () => {
  it('asks every question in one form, each with why and its suggestion kept by default, and the answers bring back one rewrite', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const a = await interviewing(api);
    await open(`#/project/card-payments/board?agent=${a.id}`, { assignments: api });
    expect(document.documentElement.dataset.theme).toBe('crate');
    const form = await waitFor(() => {
      const f = document.querySelector<HTMLElement>('[data-agent-interview]');
      expect(f).not.toBeNull();
      return f!;
    }, { timeout: 4000 });
    const questions = form.querySelectorAll<HTMLElement>('[data-interview-question]');
    expect(questions.length).toBe(a.interview!.questions.length);
    // A question with a suggestion starts on keeping it, and says where it came from.
    const first = questions[0]!;
    expect((within(first).getAllByRole('radio')[0] as HTMLInputElement).checked).toBe(true);
    expect(first.textContent).toContain('From ');
    // One with none starts on "I don't know", never on an empty answer.
    const bare = [...questions].find((q, i) => !a.interview!.questions[i]!.suggestion)!;
    expect((within(bare).getByRole('radio', { name: "I don't know" }) as HTMLInputElement).checked).toBe(true);
    // Every control that starts the agent again carries its mark.
    const send = within(form).getByRole('button', { name: /Send answers/ });
    expect(send.querySelector('.agent-mark, [data-agent-mark]')).not.toBeNull();
    await userEvent.click(send);
    await waitFor(() => expect(screen.getByRole('article', { name: /Proposal: / })).toBeTruthy(), { timeout: 4000 });
    expect(document.querySelector('[data-agent-interview]')).toBeNull();
    expect(document.querySelector('[data-agent-interviewed]')).not.toBeNull();
    cleanupView();
  }, 20_000);
});

describe('How items are clarified, in settings', () => {
  it('starts on the defaults and shows the prompt change as the settings do, saving nothing where nothing can be saved', async () => {
    await open('#/settings/projects/card-payments/agents', { assignments: fixtureAssignments({ delay: 0 }) });
    const part = await waitFor(() => {
      const p = document.querySelector<HTMLElement>('[data-clarify-settings]');
      expect(p).not.toBeNull();
      return p!;
    }, { timeout: 4000 });
    expect((within(part).getByRole('radio', { name: /^User story/ }) as HTMLInputElement).checked).toBe(true);
    expect((within(part).getByRole('radio', { name: /^Checklist/ }) as HTMLInputElement).checked).toBe(true);
    expect((within(part).getByRole('checkbox', { name: 'Plan in the same run' }) as HTMLInputElement).checked).toBe(true);
    const preview = () => part.querySelector('[data-clarify-preview] pre')!.textContent!;
    expect(preview()).toContain('as a checklist');
    expect(preview()).toContain('```plan');
    await userEvent.click(within(part).getByRole('radio', { name: /^Given\/When\/Then/ }));
    await userEvent.click(within(part).getByRole('checkbox', { name: 'Plan in the same run' }));
    await userEvent.type(within(part).getByRole('textbox', { name: 'Questions we always ask' }), 'Which markets?');
    expect(preview()).toContain('as Given/When/Then scenarios');
    expect(preview()).toContain("Don't write a plan");
    expect(preview()).toContain('- Which markets?');
    // The rules are in the prompt and in no field.
    expect(preview()).toContain('Invent nothing');
    expect((within(part).getByRole('button', { name: 'Save how items are clarified' }) as HTMLButtonElement).disabled).toBe(true);
    expect(part.querySelector('[data-clarify-saved]')!.textContent).toContain('nothing is saved here');
    expect(within(part).getByRole('link', { name: 'Ticket rules' }).getAttribute('href')).toBe('#/settings/rules');
  }, 20_000);
});

describe("the sample's backlog", () => {
  it('reads the well-written stories Ready, and leaves the thin ones for Clarify', async () => {
    await open('#/project/sample-team/command-center');
    const tally = await screen.findByRole('group', { name: 'Open items by verdict' }, { timeout: 4000 });
    await waitFor(() => expect(tally.querySelector('[data-verdict-tile="ready"] .readiness-tally-line__n')!.textContent).toBe('5'));
    expect(Number(tally.querySelector('[data-verdict-tile="thin"] .readiness-tally-line__n')!.textContent)).toBeGreaterThan(5);
  }, 20_000);
});

describe('the Clarify button on an item that needs more detail', () => {
  it('offers Clarify, and says so instead while a Clarify of that item is under way', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const rules = fixtureStandards();
    const view = async () => {
      await open(item('card-payments', 'corp-jira:PAY-107'), { rules, assignments: api });
      await waitFor(() => expect(document.querySelector('[data-rule-rows]')).not.toBeNull());
      if (screen.queryByRole('button', { name: 'Check with AI agent' })) await userEvent.click(screen.getByRole('button', { name: 'Check with AI agent' }));
    };
    await view();
    await waitFor(() => expect(document.querySelector('[data-clarify-open]')).not.toBeNull(), { timeout: 4000 });
    expect(document.querySelector('[data-clarify-running]')).toBeNull();
    cleanupView();
    await interviewing(api);
    await view();
    const note = await waitFor(() => {
      const n = document.querySelector<HTMLElement>('[data-clarify-running]');
      expect(n).not.toBeNull();
      return n!;
    }, { timeout: 4000 });
    expect(note.textContent).toContain('waiting on your answers');
    expect(document.querySelector('[data-clarify-open]')).toBeNull();
    cleanupView();
  }, 20_000);
});
