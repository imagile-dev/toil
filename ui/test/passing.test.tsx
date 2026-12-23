// @vitest-environment jsdom
/**
 * Passing messages (src/components/passing.tsx): one bar at the window's foot, a message that goes by itself once it has
 * been seen for ten seconds, held while it is pointed at, focused or out of sight, and a failure that stays.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSING_MS, Passing, PassingDock } from '../src/components/passing.tsx';

const gone = vi.fn();
const show = (message: unknown = 'a', stays = false) => (
  <>
    <PassingDock>
      <p>waiting notices</p>
    </PassingDock>
    <main>
      <Passing message={message} stays={stays} onGone={gone}>
        <p>PAY-107 is Feature.</p>
        <button type="button">Undo</button>
      </Passing>
    </main>
  </>
);
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** The last beat plus the way out. */
const OUT = 1000;

beforeEach(() => {
  vi.useFakeTimers();
  gone.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a passing message', () => {
  it('stands in the bar at the foot, above the notices that wait, and goes after its time', () => {
    render(show());
    const bar = document.querySelector('[data-passing-dock]')!;
    expect(bar.textContent).toBe('PAY-107 is Feature.Undowaiting notices');
    expect(document.querySelector('main')!.textContent).toBe('');
    expect(PASSING_MS).toBeGreaterThanOrEqual(8_000);
    expect(PASSING_MS).toBeLessThanOrEqual(10_000);
    pass(PASSING_MS - 500);
    expect(gone).not.toHaveBeenCalled();
    pass(OUT);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('waits while it is pointed at, and goes on from where it was', () => {
    render(show());
    const box = document.querySelector('[data-passing-message]')!;
    pass(PASSING_MS / 2);
    fireEvent.pointerOver(box, { pointerType: 'mouse' });
    pass(PASSING_MS * 3);
    expect(gone).not.toHaveBeenCalled();
    fireEvent.pointerOut(box, { pointerType: 'mouse' });
    pass(PASSING_MS / 2 + OUT);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('waits while it holds the focus, and while the tab is out of sight', () => {
    render(show());
    act(() => screen.getByRole('button', { name: 'Undo' }).focus());
    pass(PASSING_MS * 2);
    act(() => screen.getByRole('button', { name: 'Undo' }).blur());
    const away = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    pass(PASSING_MS * 2);
    expect(gone).not.toHaveBeenCalled();
    away.mockReturnValue('visible');
    pass(PASSING_MS + OUT);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('starts its time again when it says something else', () => {
    const { rerender } = render(show('a'));
    pass(PASSING_MS - 500);
    rerender(show('b'));
    pass(PASSING_MS - 500);
    expect(gone).not.toHaveBeenCalled();
    pass(OUT);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('never takes a failure away', () => {
    render(show('a', true));
    pass(PASSING_MS * 10);
    expect(gone).not.toHaveBeenCalled();
  });
});

describe('the bar', () => {
  it('is out of the flow, under every panel and dialog, and what is fixed to the foot stands on it', () => {
    const css = readFileSync('src/components/passing.css', 'utf8');
    expect(css).toMatch(/\.passing \{ position: fixed; inset: auto 0 0; z-index: 29;/);
    for (const el of ['.sync-card', '.picked-bar', '.talk-bubble.talk-bubble--sheet', '.item-drawer']) expect(css).toMatch(new RegExp(`${el.replace(/\./g, '\\.')} \\{ bottom:[^}]*--passing-h`));
  });
});
