// @vitest-environment jsdom
/**
 * What the shell, Settings and the timeline do where there is little room, and the words Settings leads with. The
 * drawing itself is measured in a browser by scripts/layout-check.mjs; here is what the page asks the browser to draw.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSTALL_NOTE } from '../src/agent-install.tsx';
import { open, resetBrowserState } from './views-kit.tsx';

beforeEach(resetBrowserState);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A browser that measures: every element is `width` wide until told otherwise. */
function measuring(width: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
}

describe('the top row on a narrow screen', () => {
  it("keeps each word of the name whole, and the sprint's day apart from its name", async () => {
    await open('#/project/card-payments');
    const name = document.querySelector('.toil-project-bar__name')!;
    expect(name.textContent).toBe('card-payments');
    expect([...name.querySelectorAll('.toil-project-bar__word')].map((w) => w.textContent)).toEqual(['card-payments']);
    const chip = document.querySelector('.sprint-chip')!;
    expect(chip.textContent).toBe('Sprint 42: day 7 of 10');
    expect(chip.getAttribute('title')).toBe('Sprint 42: day 7 of 10');
    expect(chip.children[1]!.textContent).toBe('day 7 of 10');
  });

  it("keeps the board's (i) on the line of the control before it", async () => {
    await open('#/project/card-payments/board');
    const last = document.querySelector('.board-tools__help')!;
    expect(last.querySelector('[data-picker="Group by"]')).toBeTruthy();
    expect(last.querySelector('[data-help]')).toBeTruthy();
  });
});

describe('the blocker timeline', () => {
  it('fits a phone whole, with every item named above its bar', async () => {
    measuring(317);
    await open('#/project/card-payments/dependencies');
    const drawing = await waitFor(() => {
      const svg = document.querySelector('[data-gantt="full"]');
      if (svg?.getAttribute('width') !== '317') throw new Error('not measured yet');
      return svg;
    });
    const names = [...drawing.querySelectorAll('[data-gantt-name]')];
    expect(names).toHaveLength(drawing.querySelectorAll('.gantt-row').length);
    expect(names[0]!.textContent).toMatch(/^PAY-101/);
    // The name's line is above the bar's top, not beside it.
    const bar = drawing.querySelector('.gantt-seg')!;
    expect(Number(names[0]!.getAttribute('y'))).toBeLessThan(Number(bar.getAttribute('y')));
  });

  it('keeps a column of names where there is room', async () => {
    measuring(900);
    await open('#/project/card-payments/dependencies');
    const drawing = await waitFor(() => {
      const svg = document.querySelector('[data-gantt="full"]');
      if (svg?.getAttribute('width') !== '900') throw new Error('not measured yet');
      return svg;
    });
    for (const seg of drawing.querySelectorAll('.gantt-seg')) expect(Number(seg.getAttribute('x'))).toBeGreaterThanOrEqual(220);
  });
});

describe('Settings', () => {
  it('stops its tabs at whole words, with an arrow where there are more', async () => {
    measuring(343);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(738);
    // Tabs 120px apart in a row 343px wide: two fit beside the arrow.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const i = this.matches?.('.subnav li') ? [...this.parentElement!.children].indexOf(this) : -1;
      return i < 0 ? new DOMRect(0, 0, 343, 44) : new DOMRect(i * 120, 0, 118, 44);
    });
    await open('#/settings/general');
    await waitFor(() => expect(document.querySelectorAll('.subnav li[data-cut]')).toHaveLength(4));
    expect([...document.querySelectorAll('.subnav li:not([data-cut])')].map((l) => l.textContent)).toEqual(['General', 'Connections']);
    expect([...document.querySelectorAll<HTMLElement>('.subnav .l-scroll__arrow')].map((a) => a.dataset.way)).toEqual(['on']);
    // The arrow is for a pointer; a keyboard and a screen reader already have every tab.
    expect(within(screen.getByRole('navigation', { name: 'Settings pages' })).getAllByRole('link')).toHaveLength(6);
    expect(within(screen.getByRole('navigation', { name: 'Settings pages' })).queryAllByRole('button')).toHaveLength(0);
  });

  it("opens where a connection's settings come from behind a chevron, with something in it", async () => {
    await open('#/settings/connections');
    const card = await screen.findByRole('article', { name: 'corp-jira' });
    const fold = card.querySelector<HTMLDetailsElement>('.conn-sources')!;
    expect(fold.querySelector('summary .disclosure-chevron')).toBeTruthy();
    fireEvent.click(fold.querySelector('summary')!);
    expect(fold.querySelectorAll('dt').length).toBeGreaterThan(0);
  });

  it('leads the AI agent page in plain words, with the technical part a step further in', async () => {
    await open('#/settings/agent');
    await screen.findByText(INSTALL_NOTE);
    const main = screen.getByRole('main').cloneNode(true) as HTMLElement;
    for (const d of main.querySelectorAll('details')) d.querySelectorAll(':scope > :not(summary)').forEach((e) => e.remove());
    expect(main.textContent).not.toMatch(/\bnpm\b|program path|\bSDK\b|\bCLI\b|endpoint/i);
  });
});
