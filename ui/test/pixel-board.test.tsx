// @vitest-environment jsdom
/** The board's pixel view on the page (#697): its switch, its links, what they say, and that it follows a run's transcript. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssignmentEvent, AssignmentsApi } from '../src/assign/model.ts';
import { fixtureAssignments } from '../src/fixtures/assignments.ts';
import { resetPixelView, setPixelView } from '../src/pixel/pixel-view.ts';
import { resetFloorArt } from '../src/pixel/floor-art.ts';
import { tagOf } from '../src/pixel/PixelBoard.tsx';
import { open, resetBrowserState, violations } from './views-kit.tsx';

const BOARD = '#/project/card-payments/board';
const PIXEL = `${BOARD}?view=floor`;

beforeEach(() => {
  resetBrowserState();
  resetPixelView();
  resetFloorArt();
  // jsdom lays nothing out: the scene is drawn once it knows how wide it is.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1404);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
  setPixelView(false);
  localStorage.clear();
});

const sample = () => ({ assignments: fixtureAssignments({ delay: 0 }) });
const place = (name: string) => screen.findByRole('region', { name });

describe('what is offered', () => {
  it('is nothing until the setting is on, then a switch between two addresses', async () => {
    await open(BOARD, sample());
    expect(screen.queryByRole('group', { name: 'Board view' })).toBeNull();
    setPixelView(true);
    const views = await screen.findByRole('group', { name: 'Board view' });
    expect(within(views).getByRole('link', { name: 'Columns' }).getAttribute('aria-current')).toBe('page');
    expect(within(views).getByRole('link', { name: /Floor/ }).getAttribute('href')).toBe(PIXEL);
  }, 20_000);

  it('is ticked in Settings, General, and kept in this browser', async () => {
    await open('#/settings/general', sample());
    const box = await screen.findByRole('checkbox', { name: /Offer the floor view of the board/ });
    expect((box as HTMLInputElement).checked).toBe(false);
    await userEvent.click(box);
    expect(localStorage.getItem('toil-ui.pixel-view')).toBe('on');
  }, 20_000);

  it('opens by its address whatever the setting says, and leads back to the columns', async () => {
    await open(PIXEL, sample());
    await place('Needs you');
    expect(screen.getByRole('link', { name: 'Columns' }).getAttribute('href')).toBe(BOARD);
    // Lanes belong to the columns.
    expect(screen.queryByText('Group by')).toBeNull();
  }, 20_000);
});

describe('how the floor is drawn', () => {
  const drawn = () => document.querySelector('.pixel__canvas')?.classList.contains('pixel__canvas--smooth');
  it('is 3D until a person picks pixels, which this browser keeps, and the columns have no such choice', async () => {
    await open(PIXEL, sample());
    const art = await screen.findByRole('group', { name: 'Floor drawn in' });
    await waitFor(() => expect(drawn()).toBe(true));
    expect(within(art).getByRole('button', { name: '3D' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(within(art).getByRole('button', { name: 'Pixel' }));
    await waitFor(() => expect(drawn()).toBe(false));
    expect(localStorage.getItem('toil-ui.floor-art')).toBe('pixels');
    window.location.hash = BOARD;
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Floor drawn in' })).toBeNull());
  }, 20_000);

  it('is what the address asks for, and a press drops that from the address', async () => {
    await open(`${PIXEL}&art=pixels`, sample());
    const art = await screen.findByRole('group', { name: 'Floor drawn in' });
    await waitFor(() => expect(drawn()).toBe(false));
    expect(localStorage.getItem('toil-ui.floor-art')).toBeNull();
    await userEvent.click(within(art).getByRole('button', { name: '3D' }));
    await waitFor(() => expect(drawn()).toBe(true));
    expect(window.location.hash).toBe(PIXEL);
  }, 20_000);
});

describe('the floor', () => {
  it('has a bay a column and a worker where each run is, each a link into its drawer', async () => {
    await open(PIXEL, sample());
    const you = await place('Needs you');
    await waitFor(() => expect(within(you).getAllByRole('link').length).toBeGreaterThan(1));
    expect(within(you).getByRole('heading').textContent).toMatch(/^Needs you \d+$/);
    const reading = await place('Reading');
    const worker = await within(reading).findByRole('link', { name: /^PAY-104\. Claude/ });
    expect(worker.getAttribute('href')).toBe(`${PIXEL}&agent=${worker.dataset.pixelWorker}`);
    const todo = await place('To do');
    const items = within(todo).getAllByRole('link');
    expect(items[0]!.getAttribute('href')).toContain('item=');
    expect(within(await place('In progress')).getAllByRole('link').some((a) => /has it$/.test(a.textContent!))).toBe(true);
  }, 20_000);

  it('says what the pointer or the focus is on, and who is here when it is on nothing', async () => {
    await open(PIXEL, sample());
    const worker = await within(await place('Reading')).findByRole('link', { name: /PAY-104/ });
    const caption = document.querySelector('[data-pixel-caption]')!;
    expect(caption.textContent).toMatch(/1 working, 3 need you, 1 finished\./);
    fireEvent.focus(worker);
    expect(caption.textContent).toMatch(/PAY-104.*Claude/);
    fireEvent.blur(worker);
    expect(caption.textContent).toMatch(/1 working/);
    // An item's reasons are in the words its card on the columns has: "Old", never "Aging".
    const said = [...document.querySelectorAll<HTMLElement>('[data-pixel-item]')].map((i) => {
      fireEvent.focus(i);
      return caption.querySelector('.pixel__why')?.textContent ?? '';
    });
    expect(said.join(' ')).toMatch(/\bOld\b/);
    expect(said.join(' ')).not.toMatch(/Aging/);
  }, 20_000);

  it('leads to the one that has waited longest, and lights it up', async () => {
    await open(PIXEL, sample());
    const next = await screen.findByRole('link', { name: /^Next: PAY-\d+\. / });
    const worker = document.querySelector<HTMLElement>(`[data-pixel-worker="${next.dataset.pixelNext}"]`)!;
    expect((await place('Needs you')).contains(worker)).toBe(true);
    expect(next.getAttribute('href')).toBe(worker.getAttribute('href'));
    fireEvent.focus(next);
    expect(worker.dataset.lit).toBe('');
  }, 20_000);

  it('moves a worker when its run\'s transcript says it does something else', async () => {
    const listeners = new Set<(e: AssignmentEvent) => void>();
    const api: AssignmentsApi = {
      ...fixtureAssignments({ delay: 0 }),
      events: async (_since, onEvent, signal) => {
        listeners.add(onEvent);
        await new Promise<void>((done) => signal.addEventListener('abort', () => done(), { once: true }));
      },
    };
    await open(PIXEL, { assignments: api });
    const worker = await within(await place('Reading')).findByRole('link', { name: /PAY-104/ });
    const id = worker.dataset.pixelWorker!;
    const say = (title: string, seq: number) => listeners.forEach((l) => l({ seq, kind: 'line', id, toilProject: 'card-payments', line: { n: 9, entry: { at: '2026-10-13T08:00:00Z', kind: 'activity', title } } } as unknown as AssignmentEvent));
    say("Ran /bin/zsh -lc 'npm test' (exit 0)", 1);
    await within(await place('Checking')).findByRole('link', { name: /PAY-104/ });
    say('Changed src/tokens.ts', 2);
    await within(await place('Building')).findByRole('link', { name: /PAY-104/ });
  }, 20_000);

  it('has no axe violations', async () => {
    const { container } = await open(PIXEL, sample());
    await within(await place('Reading')).findByRole('link', { name: /PAY-104/ });
    expect(await violations(container)).toEqual([]);
  }, 30_000);
});

it('a key too long for its room keeps its end', () => {
  expect(tagOf('PAY-104', 52)).toBe('PAY-104');
  expect(tagOf('PLATFORM-10432', 52)).toBe('…-10432');
  expect(tagOf('toil-sandbox#21', 70)).toBe('#21');
  expect(tagOf('toil-sandbox#21', 200)).toBe('toil-sandbox#21');
});
