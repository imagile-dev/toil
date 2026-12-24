// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageSections, PageSectionsPlace } from '../src/components/page-sections.tsx';

/** A tab's own pages, in the tabs' row: side by side where they fit, one button and a menu where they don't, and never a second strip. */
const SECTIONS = [
  { id: 'ready', label: 'Ready check', href: '#/ready', count: 25 },
  { id: 'sort', label: 'Categories', href: '#/sort', count: 0 },
  { id: 'hidden', label: 'Hidden blockers', href: '#/hidden', count: null },
];

function Row() {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  return (
    <>
      <div data-row="">
        <ul data-tab-ink="" />
        <div ref={setPlace} />
      </div>
      <PageSectionsPlace.Provider value={place}>
        <PageSections name="Backlog" sections={SECTIONS} current="sort" />
      </PageSectionsPlace.Provider>
    </>
  );
}
/** A row this wide, whose tabs take 400 and whose sections take 500. */
const rowOf = (width: number) => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return this.matches('ul') ? 400 : 500;
  });
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("a tab's own pages", () => {
  it('stand in the row with their counts, a zero as 0 and an unread one as a dash', () => {
    rowOf(1000);
    render(<Row />);
    const group = screen.getByRole('group', { name: 'Backlog' });
    expect(group.closest('[data-row]')).not.toBeNull();
    expect([...group.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('aria-current')])).toEqual([
      ['Ready check 25', null],
      ['Categories 0', 'page'],
      ['Hidden blockers –', null],
    ]);
  });

  it('fold into one button that says which is shown, and opens the rest', async () => {
    rowOf(700);
    render(<Row />);
    expect(screen.queryByRole('group', { name: 'Backlog' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: /^Backlog:\s*Categories 0$/ }));
    const items = screen.getAllByRole('menuitem');
    expect(items.map((i) => i.getAttribute('href'))).toEqual(['#/ready', '#/sort', '#/hidden']);
    expect(items.map((i) => i.hasAttribute('data-current'))).toEqual([false, true, false]);
    expect(items[1]!.textContent).toContain('(current)');
  });

  it('settle where the counts the tabs drop when folded would make just enough room to unfold', () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(900);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
      return this.matches('ul') ? (document.querySelector('[data-page-sections-pick]') ? 370 : 400) : 500;
    });
    render(<Row />);
    expect(screen.getByRole('button', { name: /^Backlog:/ })).toBeTruthy();
  });
});
