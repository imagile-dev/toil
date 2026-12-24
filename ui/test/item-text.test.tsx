// @vitest-environment jsdom
/** What an item says on its page (#697): text kept as text, long text folded, and empty told apart from never read. */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { blocksOf, criteriaOf, descriptionOf, ItemSays } from '../src/components/item-text.tsx';
import type { WorkItem } from '../src/toil.ts';

const item = (over: Record<string, unknown>, area = 'jira') => ({ id: `corp-${area}:X-1`, source: { area }, body: null, native: {}, ...over }) as unknown as WorkItem;
const md = (content: string) => ({ body: { format: 'markdown', content } });
const settings = (acceptanceField: string | null, area = 'jira') => ({ areas: { [area]: { acceptanceField } } }) as unknown as Parameters<typeof criteriaOf>[1];

afterEach(cleanup);

describe('what an item says', () => {
  it('tells empty, never read, and left out by the tracker apart', () => {
    expect(descriptionOf(item(md('Round to the cent.')))).toEqual({ state: 'text', text: 'Round to the cent.' });
    expect(descriptionOf(item(md('  ')))).toEqual({ state: 'empty' });
    expect(descriptionOf(item({ native: { jira: { fields: { description: null } } } }))).toEqual({ state: 'empty' });
    expect(descriptionOf(item({}))).toEqual({ state: 'unread' });
    expect(descriptionOf(item({}, 'ado'))).toEqual({ state: 'absent' });
  });

  it('shows no acceptance criteria where no field is named for them, and says so when a named one was not read', () => {
    expect(criteriaOf(item(md('A bug.')), settings(null))).toBeNull();
    expect(criteriaOf(item(md('A bug.')), settings('customfield_10042'))).toEqual({ state: 'unread' });
  });

  it('reads headings, lists and checkboxes as blocks', () => {
    expect(blocksOf('## Why\nIt rounds.\n- [ ] One\n- Two\n1. Three')).toEqual([
      { kind: 'head', text: 'Why' },
      { kind: 'text', text: 'It rounds.' },
      { kind: 'list', entries: ['One', 'Two', 'Three'] },
    ]);
  });

  it("draws the tracker's text as text, never as HTML", () => {
    const { container } = render(<ItemSays item={item(md('Hello <img src=x onerror=alert(1)> **there** [a](javascript:alert(1))'))} settings={settings(null)} />);
    expect(container.querySelector('img, a, script')).toBeNull();
    expect(container.querySelector('strong')!.textContent).toBe('there');
  });

  it('folds long text, and shows all of it on a press', async () => {
    render(<ItemSays item={item(md(Array.from({ length: 12 }, (_, i) => `- Line ${i}`).join('\n')))} settings={settings(null)} />);
    const more = screen.getByRole('button', { name: /^Show all/ });
    expect(document.querySelector('[data-folded]')).not.toBeNull();
    await userEvent.click(more);
    expect(document.querySelector('[data-folded]')).toBeNull();
    expect(screen.getByRole('button', { name: /^Show less/ }).getAttribute('aria-expanded')).toBe('true');
  });

  it('says it is empty, or not read, in a sentence', () => {
    render(<ItemSays item={item(md(''))} settings={settings(null)} />);
    expect(screen.getByText('The description is empty in Jira.')).toBeTruthy();
    cleanup();
    render(<ItemSays item={item({})} settings={settings(null)} />);
    expect(screen.getByText("The description hasn't been read from Jira yet.")).toBeTruthy();
  });
});
