// @vitest-environment jsdom
/**
 * Talking with an agent (#697): the speech bubble on the board's floor, its questions and its message field, which the
 * agent's panel shares, and how a transcript reads as plain steps. Every conversation here was held without an agenda.
 */
import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Assignment, AssignmentRecord, AssignmentsApi, InterviewAnswer } from '../src/assign/model.ts';
import { stepOf } from '../src/assign/talk-steps.tsx';
import { placeBubble } from '../src/assign/talk-bubble.tsx';
import { answerOf, resetTalk } from '../src/assign/talk.tsx';
import { SAMPLE_IDS, fixtureAssignments } from '../src/fixtures/assignments.ts';
import { resetPixelView, setPixelView } from '../src/pixel/pixel-view.ts';
import { resetFloorArt } from '../src/pixel/floor-art.ts';
import { resetPresses } from '../src/pressing.ts';
import { cleanupView, open, resetBrowserState, violations } from './views-kit.tsx';

const FLOOR = '#/project/card-payments/board?view=floor';
let wide = 1404;

beforeEach(() => {
  resetBrowserState();
  resetPixelView();
  resetFloorArt();
  resetTalk();
  resetPresses();
  wide = 1404;
  // jsdom lays nothing out: the floor is drawn once it knows how wide it is.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => wide);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
  setPixelView(false);
  localStorage.clear();
});

const worker = (id: string) =>
  waitFor(
    () => {
      const w = document.querySelector<HTMLAnchorElement>(`a[data-pixel-worker="${id}"]`);
      expect(w).not.toBeNull();
      return w!;
    },
    { timeout: 6000 },
  );
const bubble = () => document.querySelector<HTMLElement>('[data-talk]');
const talkTo = async (id: string, api: AssignmentsApi = fixtureAssignments({ delay: 0 })) => {
  const view = await open(FLOOR, { assignments: api });
  const w = await worker(id);
  await userEvent.click(w);
  const b = await screen.findByRole('dialog');
  return { ...view, w, b };
};
/** The sample with one run changed as it is read. */
const changed = (id: string, how: (a: Assignment) => Partial<AssignmentRecord>, base = fixtureAssignments({ delay: 0 })): AssignmentsApi => {
  const one = <T extends Assignment>(a: T): T => (a.id === id ? { ...a, ...how(a) } : a);
  return { ...base, get: async (x) => one(await base.get(x)), list: async (p) => { const l = await base.list(p); return { ...l, assignments: l.assignments.map(one) }; } };
};
const three = { questions: [
  { question: 'Which merchants does this cover?', why: 'The item names none.', suggestion: 'Every merchant', source: 'corp-jira:PAY-100', choices: ['Every merchant', 'Only the pilot'] },
  { question: 'Does it change the receipt?', why: '', suggestion: null, source: null, choices: ['Yes', 'No'] },
  { question: 'Who signs it off?', why: '', suggestion: null, source: null, choices: [] },
], answers: null };

describe('the bubble', () => {
  it('opens from a press on a worker, takes the keyboard in, and gives it back to the worker on Esc', async () => {
    const { w, b, container } = await talkTo(SAMPLE_IDS.working);
    expect(b.dataset.talk).toBe(SAMPLE_IDS.working);
    expect(b.contains(document.activeElement)).toBe(true);
    expect(w.getAttribute('aria-expanded')).toBe('true');
    expect(within(b).getByRole('heading', { level: 2 }).textContent).toMatch(/^Claude/);
    expect(b.textContent).toContain('PAY-104');
    expect(window.location.hash).toBe(FLOOR);
    expect(await violations(container)).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(bubble()).toBeNull());
    expect(document.activeElement).toBe(w);
    expect(w.getAttribute('aria-expanded')).toBe('false');
  }, 20_000);

  it('is one at a time, and a press on the same worker closes it', async () => {
    const { w } = await talkTo(SAMPLE_IDS.working);
    await userEvent.click(await worker(SAMPLE_IDS.ask));
    await waitFor(() => expect(bubble()!.dataset.talk).toBe(SAMPLE_IDS.ask));
    expect(document.querySelectorAll('[data-talk]')).toHaveLength(1);
    await userEvent.click(w);
    await waitFor(() => expect(bubble()!.dataset.talk).toBe(SAMPLE_IDS.working));
    await userEvent.click(w);
    await waitFor(() => expect(bubble()).toBeNull());
  }, 20_000);

  it("keeps the worker's address for a new tab: a press with a modifier is the link's own", async () => {
    await open(FLOOR, { assignments: fixtureAssignments({ delay: 0 }) });
    const w = await worker(SAMPLE_IDS.working);
    expect(w.getAttribute('href')).toContain(`agent=${SAMPLE_IDS.working}`);
    const press = createEvent.click(w, { metaKey: true, ctrlKey: true });
    // jsdom would try to follow it; what matters is that the floor did not take it.
    let taken = true;
    window.addEventListener('click', (e) => ((taken = e.defaultPrevented), e.preventDefault()), { once: true });
    fireEvent(w, press);
    expect(taken).toBe(false);
    expect(bubble()).toBeNull();
  }, 20_000);

  it('leads to the whole of its work, and closes as the panel opens', async () => {
    const { b } = await talkTo(SAMPLE_IDS.working);
    await userEvent.click(within(b).getByRole('link', { name: 'See everything' }));
    await screen.findByRole('complementary', { name: 'Refund total rounds half-cents down' }, { timeout: 4000 });
    await waitFor(() => expect(bubble()).toBeNull());
  }, 20_000);

  it('is a sheet along the bottom where the floor is narrow', async () => {
    wide = 343;
    const { b } = await talkTo(SAMPLE_IDS.working);
    expect(b.classList.contains('talk-bubble--sheet')).toBe(true);
    expect(b.style.transform).toBe('');
  }, 20_000);
});

describe('what a worker says', () => {
  it('working: its line and the last few things it did, and a message shows whether it was read', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const said: string[] = [];
    const { b } = await talkTo(SAMPLE_IDS.working, { ...base, say: async (id, text) => (said.push(text), base.say!(id, text)) });
    expect(b.querySelector('[data-talk-live]')!.textContent).toContain('Reading the code reviews');
    await waitFor(() => expect(b.textContent).toContain('Read Jira PAY-104'));
    // The words it was handed are plumbing, and a step never shows them.
    expect(b.textContent).not.toMatch(/pr_query|corp-jira:/);
    await userEvent.type(within(b).getByRole('textbox', { name: 'Tell Claude something' }), 'Check the report too{Enter}');
    await waitFor(() => expect(said).toEqual(['Check the report too']));
    await waitFor(() => expect(b.querySelector('[data-talk-said]')!.textContent).toContain('Check the report too'));
    expect((within(b).getByRole('textbox') as HTMLTextAreaElement).value).toBe('');
    await waitFor(() => expect(b.querySelector('[data-talk-said="read"]')).not.toBeNull(), { timeout: 5000 });
  }, 20_000);

  it('working, where the agent hears only between turns: says so before anything is sent', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const api: AssignmentsApi = { ...base, list: async (p) => { const l = await base.list(p); return { ...l, adapters: l.adapters.map((x) => ({ ...x, hears: 'turn' as const })) }; } };
    const { b } = await talkTo(SAMPLE_IDS.working, api);
    expect(b.querySelector('[data-agent-say]')!.textContent).toContain('Claude reads messages at its next pause.');
  }, 20_000);

  it('failed: what went wrong and the one button that helps', async () => {
    // A build a person said yes to: one that never had the yes starts from its card, so it offers no field.
    const { b } = await talkTo(SAMPLE_IDS.failed, changed(SAMPLE_IDS.failed, () => ({ consent: { at: '2026-10-13T07:00:00.000Z' } }) as Partial<AssignmentRecord>));
    expect(b.querySelector('[data-talk-failure]')!.textContent).toMatch(/Stopped at the time limit of 20 minutes.*Raise the limit/);
    const again = within(b).getByRole('button', { name: /^Run again/ });
    expect(again.querySelector('[data-agent-mark]')).not.toBeNull();
    expect(within(b).getByRole('textbox', { name: 'Try again, and…' })).toBeTruthy();
  }, 20_000);

  it('steps out of the way of the screen that starts a run, which takes Esc first, and has the keyboard back when it is cancelled', async () => {
    const { b } = await talkTo(SAMPLE_IDS.failed);
    const again = within(b).getByRole('button', { name: /^Run again/ });
    await userEvent.click(again);
    await screen.findByRole('heading', { name: 'Before Codex starts' });
    expect(b.dataset.away).toBe('');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Before Codex starts' })).toBeNull());
    expect(bubble()).toBe(b);
    expect(b.dataset.away).toBeUndefined();
    await waitFor(() => expect(document.activeElement).toBe(again));
    await userEvent.click(again);
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.activeElement).toBe(again));
    // The next Esc is the bubble's own.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(bubble()).toBeNull());
  }, 20_000);

  it('says its newest line once, over what it did before', async () => {
    const line = 'Reading your message: working it in';
    const at = '2026-10-13T07:59:00.000Z';
    const api = changed(SAMPLE_IDS.working, () => ({ live: line, transcript: [{ at, kind: 'activity', title: 'Now: Reading the ticket' }, { at, kind: 'activity', title: `Now: ${line}` }] }) as Partial<AssignmentRecord>);
    const { b } = await talkTo(SAMPLE_IDS.working, api);
    await waitFor(() => expect(b.querySelector('[data-talk-steps]')!.textContent).toContain('Reading the ticket'));
    expect(b.textContent!.split(line)).toHaveLength(2);
  }, 20_000);

  it('a ticket it names carries its whole title in its name, however little of it there is room for', async () => {
    const { b } = await talkTo(SAMPLE_IDS.applied);
    const chip = await waitFor(() => { const c = b.querySelector<HTMLElement>('.cite-link'); expect(c).not.toBeNull(); return c!; });
    // What is drawn is cut; what is read out isn't.
    expect(chip.textContent).toContain('…');
    // The words on screen come first, then the rest, so what is read out holds what is seen (WCAG 2.5.3).
    expect(chip.textContent!.replace(/\s+/g, ' ')).toMatch(/^Jira PAY-98 .+…, in full: Decline codes in the merchant report, Done$/);
    await userEvent.hover(chip);
    expect((await screen.findByRole('tooltip', undefined, { timeout: 3000 })).textContent).toContain('Decline codes in the merchant report');
  }, 20_000);

  it('changes to review: one sentence, the way to them, and a field to ask for another', async () => {
    const { b } = await talkTo(SAMPLE_IDS.proposals);
    const review = within(b).getByRole('link', { name: 'Review the changes' });
    expect(review.getAttribute('href')).toContain('press=apply');
    expect(within(b).getByRole('textbox', { name: 'Ask for a change' })).toBeTruthy();
    // Nothing is applied from here: Apply is in the panel, beside what it would change.
    expect(within(b).queryByRole('button', { name: /Apply/ })).toBeNull();
  }, 20_000);

  it('an investigation says its answer, not what the agent did to get it', async () => {
    const api = changed(SAMPLE_IDS.applied, () => ({ mode: 'investigate', report: { parts: [{ text: '# Findings' }, { text: 'Nobody rounds the refund.' }], citations: [], unverified: [], warnings: [] }, summary: { text: 'Read the item and two code reviews.', outcome: 'done', toCheck: [], at: '2026-07-14T10:00:00Z' } }));
    const { b } = await talkTo(SAMPLE_IDS.applied, api);
    await waitFor(() => expect(b.querySelector('[data-talk-ended]')!.textContent).toContain('Nobody rounds the refund.'));
    expect(b.textContent).not.toContain('two code reviews');
  }, 20_000);

  it('finished: how it went and the way to the work, and it stays on the floor while you read', async () => {
    const { b } = await talkTo(SAMPLE_IDS.applied);
    expect(b.querySelector('[data-talk-ended]')!.textContent!.length).toBeGreaterThan(10);
    expect(within(b).getByRole('link', { name: 'See the work' })).toBeTruthy();
    expect(document.querySelector(`a[data-pixel-worker="${SAMPLE_IDS.applied}"]`)).not.toBeNull();
    await userEvent.click(within(b).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(document.querySelector(`a[data-pixel-worker="${SAMPLE_IDS.applied}"]`)).toBeNull(), { timeout: 5000 });
  }, 20_000);
});

describe('its questions', () => {
  it('one at a time: a pressed answer goes on, Back returns to it, and the last Send sends them all', async () => {
    const sent: InterviewAnswer[][] = [];
    const base = fixtureAssignments({ delay: 0 });
    const api = { ...changed(SAMPLE_IDS.ask, () => ({ ask: null, interview: three }) as Partial<AssignmentRecord>, base), interview: async (_: string, answers: InterviewAnswer[]) => (sent.push(answers), base.get(SAMPLE_IDS.ask)) };
    const { b } = await talkTo(SAMPLE_IDS.ask, api);
    const count = () => b.querySelector('[data-talk-count]')!.textContent;
    expect(count()).toBe('1 of 3');
    expect(b.querySelectorAll('.talk-ask__question')).toHaveLength(1);
    expect(b.querySelector('[data-interview-source]')!.textContent).toMatch(/^From Jira PAY-100/);
    expect(within(b).queryByRole('button', { name: 'Back' })).toBeNull();
    await userEvent.click(within(b).getByRole('button', { name: /^Every merchant/ }));
    expect(count()).toBe('2 of 3');
    // The next question takes the keyboard, so it is read out.
    expect(document.activeElement!.textContent).toBe('Does it change the receipt?');
    // A press that lands as the question turns was meant for the one before it (a double press), and answers nothing.
    await userEvent.click(within(b).getByRole('button', { name: "I don't know" }));
    expect(count()).toBe('2 of 3');
    // It says which side it came in from for as long as it is up: taken off, it would come in a second time.
    const ask = b.querySelector('.talk-ask')!;
    expect(ask.getAttribute('data-from')).toBe('next');
    await userEvent.type(within(b).getByRole('textbox', { name: 'Or in your own words' }), 'x');
    expect(b.querySelector('.talk-ask')).toBe(ask);
    expect(ask.getAttribute('data-from')).toBe('next');
    await userEvent.clear(within(b).getByRole('textbox', { name: 'Or in your own words' }));
    await userEvent.click(within(b).getByRole('button', { name: 'Back' }));
    expect(within(b).getByRole('button', { name: /^Every merchant/ }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(within(b).getByRole('button', { name: 'Next' }));
    await new Promise((r) => setTimeout(r, 420));
    await userEvent.click(within(b).getByRole('button', { name: "I don't know" }));
    expect(count()).toBe('3 of 3');
    const send = within(b).getByRole('button', { name: 'Send' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    await userEvent.type(within(b).getByRole('textbox', { name: 'Your answer' }), 'The payments lead');
    expect(sent).toEqual([]);
    await userEvent.click(send);
    await waitFor(() => expect(sent).toEqual([[{ kind: 'accept', text: 'Every merchant' }, { kind: 'unknown', text: '' }, { kind: 'edit', text: 'The payments lead' }]]));
  }, 20_000);

  it('keeps what is half given when the bubble closes, and has it in the panel too', async () => {
    const api = fixtureAssignments({ delay: 0 });
    const { b } = await talkTo(SAMPLE_IDS.ask, api);
    await userEvent.type(within(b).getByRole('textbox', { name: 'Or in your own words' }), 'Fail, and tell');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(bubble()).toBeNull());
    await userEvent.click(await worker(SAMPLE_IDS.ask));
    expect((within(await screen.findByRole('dialog')).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Fail, and tell');
    cleanupView();
    await open(`#/project/card-payments/board?agent=${SAMPLE_IDS.ask}`, { assignments: api });
    const aside = await screen.findByRole('complementary', { name: 'Charge a stored token' }, { timeout: 4000 });
    expect((within(aside).getByRole('textbox', { name: 'Or in your own words' }) as HTMLTextAreaElement).value).toBe('Fail, and tell');
  }, 20_000);

  it('goes back to work once answered, in the same bubble', async () => {
    const { b } = await talkTo(SAMPLE_IDS.ask);
    await userEvent.click(within(b).getByRole('button', { name: 'Fail straight away' }));
    await userEvent.click(within(b).getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(b.querySelector('[data-agent-questions]')).toBeNull(), { timeout: 5000 });
    expect(b.dataset.talkState).not.toBe('needs-you');
    expect(b.contains(document.activeElement)).toBe(true);
  }, 20_000);

  it('keeps the next message somebody starts to write while the last one is on its way', async () => {
    const base = fixtureAssignments({ delay: 0 });
    let arrive: () => void = () => undefined;
    const { b } = await talkTo(SAMPLE_IDS.working, { ...base, say: async (id, text) => (await new Promise<void>((done) => (arrive = done)), base.say!(id, text)) });
    const field = () => within(b).getByRole('textbox') as HTMLTextAreaElement;
    await userEvent.type(field(), 'First{Enter}');
    await userEvent.type(field(), ' and more');
    arrive();
    await waitFor(() => expect(b.querySelector('[data-talk-said]')!.textContent).toContain('First'));
    expect(field().value).toBe('First and more');
  }, 20_000);

  it('says a failed send beside the field, with the words still in it', async () => {
    const base = fixtureAssignments({ delay: 0 });
    const no = async () => { throw new Error('The server is not answering.'); };
    const { b } = await talkTo(SAMPLE_IDS.ask, { ...base, answer: no, say: no });
    await userEvent.type(within(b).getByRole('textbox'), 'Fail straight away, please{Enter}');
    expect((await within(b).findByRole('alert')).textContent).toBe('The server is not answering.');
    expect((within(b).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Fail straight away, please');
    await userEvent.click(await worker(SAMPLE_IDS.working));
    await waitFor(() => expect(bubble()!.dataset.talk).toBe(SAMPLE_IDS.working));
    await userEvent.type(within(bubble()!).getByRole('textbox'), 'Hello{Enter}');
    expect((await within(bubble()!).findByRole('alert')).textContent).toBe('The server is not answering.');
    expect((within(bubble()!).getByRole('textbox') as HTMLTextAreaElement).value).toBe('Hello');
  }, 20_000);

  it('reads a kept suggestion as kept and a changed one as your own', () => {
    const q = three.questions[0]!;
    expect(answerOf(q, { pick: 'own', choice: '', own: ' Every merchant ' })).toEqual({ kind: 'accept', text: 'Every merchant' });
    expect(answerOf(q, { pick: 'own', choice: '', own: 'Every merchant but one' })).toEqual({ kind: 'edit', text: 'Every merchant but one' });
    expect(answerOf(q, { pick: null, choice: '', own: '' })).toBeNull();
  });
});

describe('a transcript as steps', () => {
  const name = (id: string) => (id === 'corp-jira:PAY-104' ? 'Jira PAY-104' : id);
  it.each([
    [{ kind: 'tool', title: 'Called: owi_get', detail: '{"id":"corp-jira:PAY-104"}' }, { kind: 'read', text: 'Read Jira PAY-104' }],
    [{ kind: 'tool', title: 'Called: code_read', detail: '{"path":"src/refund.ts"}' }, { kind: 'read', text: 'Read the code', code: 'src/refund.ts' }],
    [{ kind: 'activity', title: 'Now: Writing the test' }, { kind: 'said', text: 'Writing the test' }],
    [{ kind: 'activity', title: 'Ran npm test (exit 0)', detail: 'ok' }, { kind: 'ran', text: 'Ran a check, which passed', code: 'npm test', detail: 'ok' }],
    [{ kind: 'activity', title: 'Ran npm test (exit 1)' }, { kind: 'ran', text: 'Ran a check, which failed', code: 'npm test', bad: true }],
    [{ kind: 'activity', title: 'Changed src/refund.ts' }, { kind: 'changed', text: 'Changed', code: 'src/refund.ts' }],
    [{ kind: 'you', title: 'Keep it short' }, { kind: 'you', text: 'Keep it short' }],
    [{ kind: 'text', title: 'The agent replied', detail: 'Got it.' }, { kind: 'reply', text: 'Got it.' }],
  ] as const)('%j', (line, step) => {
    expect(stepOf(line, name)).toEqual(step);
  });
  it('leaves out only the calls that report the run itself, whose words have a line of their own', () => {
    expect(stepOf({ kind: 'tool', title: 'Called: progress', detail: '{}' })).toBeNull();
    expect(stepOf({ kind: 'tool', title: 'Tool failed: owi_get', detail: 'no' })).toMatchObject({ kind: 'failed' });
  });
});

describe('where the bubble stands', () => {
  const seen = { top: 0, bottom: 800 };
  const at = (x: number) => ({ x, half: 30, top: 300, bottom: 400 });
  it('is beside its worker, never over it, inside the floor, with its tail at the head', () => {
    for (let x = 40; x <= 1360; x += 40) {
      const p = placeBubble(at(x), { width: 1400 }, 320, seen, null);
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left + p.width).toBeLessThanOrEqual(1400);
      if (p.side === 'right') expect(p.left).toBeGreaterThan(x + 30);
      if (p.side === 'left') expect(p.left + p.width).toBeLessThan(x - 30);
      expect(p.top + p.tail).toBeGreaterThan(300);
      expect(p.top + p.tail).toBeLessThan(400);
    }
  });
  it('keeps its side as the worker walks, until there is no room there', () => {
    expect(placeBubble(at(900), { width: 1400 }, 320, seen, 'left').side).toBe('left');
    expect(placeBubble(at(200), { width: 1400 }, 320, seen, 'left').side).toBe('right');
  });
  it('goes above or below where neither side has room', () => {
    const p = placeBubble(at(320), { width: 640 }, 200, seen, null);
    expect(['above', 'below']).toContain(p.side);
    expect(p.top + 200 <= 300 || p.top >= 400).toBe(true);
  });
});
