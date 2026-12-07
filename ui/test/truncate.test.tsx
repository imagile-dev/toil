// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Truncate } from '../src/components/layout.tsx';

/**
 * A declared truncation keeps its whole text reachable without hover (#649): a touch screen never shows a tooltip and
 * a keyboard never raises one. On its own, a cut text takes focus and opens in place on a press; on a control, the
 * press is the control's and the control's focus opens it. jsdom lays nothing out, so "cut" is stubbed by class.
 */

beforeEach(() => {
  // A cut element is one whose content is wider than its box: here, anything carrying the class `cut`.
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get(this: HTMLElement) { return this.classList.contains('cut') ? 300 : 100; } });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 100; } });
});
afterEach(() => {
  cleanup();
  // The stubs sit on HTMLElement; removing them leaves Element's own getters in place.
  for (const key of ['scrollWidth', 'clientWidth'] as const) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
});

describe('Truncate (#649)', () => {
  it('stays out of the way when nothing is cut: no focus stop, and a press opens nothing', () => {
    render(<Truncate title="Short">Short</Truncate>);
    const el = screen.getByText('Short');
    expect(el.hasAttribute('data-truncate')).toBe(true);
    expect(el.hasAttribute('tabindex')).toBe(false);
    fireEvent.click(el);
    expect(el.hasAttribute('data-open')).toBe(false);
  });

  it('takes keyboard focus once cut, and a tap opens it in place; a second tap, Escape or moving away closes it', () => {
    render(
      <>
        <Truncate className="cut" title="A long account name">
          A long account name
        </Truncate>
        <button type="button">Elsewhere</button>
      </>,
    );
    const el = screen.getByText('A long account name');
    expect(el.getAttribute('tabindex')).toBe('0');
    expect(el.title).toBe('A long account name');

    fireEvent.click(el);
    expect(el.hasAttribute('data-open')).toBe(true);
    // Open, it is no longer cut, and still keeps its focus stop until it closes.
    expect(el.getAttribute('tabindex')).toBe('0');
    fireEvent.click(el);
    expect(el.hasAttribute('data-open')).toBe(false);

    fireEvent.click(el);
    fireEvent.keyDown(el, { key: 'Escape' });
    expect(el.hasAttribute('data-open')).toBe(false);

    fireEvent.click(el);
    act(() => el.focus());
    act(() => screen.getByRole('button', { name: 'Elsewhere' }).focus());
    expect(el.hasAttribute('data-open')).toBe(false);
  });

  it('leaves a press to the control inside it, and adds no second focus stop', () => {
    render(
      <Truncate as="p" className="cut" title="SHOP-1 A long title">
        <a href="#/item">SHOP-1 A long title</a>
      </Truncate>,
    );
    const link = screen.getByRole('link');
    const el = link.parentElement!;
    expect(el.hasAttribute('tabindex')).toBe(false);
    fireEvent.click(link);
    expect(el.hasAttribute('data-open')).toBe(false);
    // Nor does a press beside the link open it: with no focus stop of its own, nothing would close it but another press.
    fireEvent.click(el);
    expect(el.hasAttribute('data-open')).toBe(false);
  });

  it('keeps its focus stop while its own keyboard focus has opened it, and measures again once it leaves', () => {
    // jsdom has no ResizeObserver; this one hands the test its callback, standing in for the wrap that focus causes.
    let resized = () => {};
    const real = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(cb: () => void) {
        resized = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    try {
      render(
        <>
          <Truncate className="cut">A long description</Truncate>
          <button type="button">Elsewhere</button>
        </>,
      );
      const el = screen.getByText('A long description');
      expect(el.getAttribute('tabindex')).toBe('0');
      act(() => el.focus());
      // Focus opens it in CSS, so it wraps and is no longer cut: it must not lose the focus stop it is standing on.
      el.classList.remove('cut');
      act(() => resized());
      expect(el.getAttribute('tabindex')).toBe('0');
      expect(document.activeElement).toBe(el);
      // Once focus leaves, it closes and is cut again; the next resize measures it, and the stop stays.
      act(() => screen.getByRole('button', { name: 'Elsewhere' }).focus());
      el.classList.add('cut');
      act(() => resized());
      expect(el.getAttribute('tabindex')).toBe('0');
    } finally {
      globalThis.ResizeObserver = real;
    }
  });

  it('is never a focus stop nested in a control, nor when it is the control itself', () => {
    render(
      <>
        <button type="button">
          <Truncate className="cut">Inside a button</Truncate>
        </button>
        <Truncate as="a" href="#/x" className="cut">
          A link chip
        </Truncate>
      </>,
    );
    expect(screen.getByText('Inside a button').hasAttribute('tabindex')).toBe(false);
    const chip = screen.getByRole('link', { name: 'A link chip' });
    expect(chip.hasAttribute('tabindex')).toBe(false);
    expect(chip.hasAttribute('data-truncate')).toBe(true);
  });

  it('keeps a click handler of its own', () => {
    let clicks = 0;
    render(
      <Truncate className="cut" onClick={() => clicks++}>
        Counted
      </Truncate>,
    );
    fireEvent.click(screen.getByText('Counted'));
    expect(clicks).toBe(1);
    expect(screen.getByText('Counted').hasAttribute('data-open')).toBe(true);
  });

  it('is the only way into a declared truncation: no view writes data-truncate by hand', () => {
    const src = join(import.meta.dirname, '..', 'src');
    const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []));
    const byHand = files(src).filter((f) => !f.endsWith(join('components', 'layout.tsx')) && /data-truncate=/.test(readFileSync(f, 'utf8')));
    expect(byHand).toEqual([]);
  });
});
