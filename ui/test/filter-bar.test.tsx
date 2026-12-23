// @vitest-environment jsdom
// Add filter by keyboard. A list that opens for the keys and won't close for them is a counter with an entrance only.
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { fixtureStandards } from '../src/fixtures/standards.ts';
import { open, resetBrowserState } from './views-kit.tsx';

beforeEach(resetBrowserState);

const add = () => document.querySelector<HTMLElement>('[data-filter-add]')!;
const list = () => document.querySelector('.filter-popover__dialog');

describe('Add filter, without a mouse', () => {
  it('closes on Escape from the find field, and gives the focus back to its button', async () => {
    const user = userEvent.setup();
    await open('#/project/card-payments/command-center', { rules: fixtureStandards() });
    await user.click(add());
    await waitFor(() => expect(list()).not.toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('[data-filter-find]')));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(list()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(add()));
  });

  it('finds a filter by name and picks it with Enter', async () => {
    const user = userEvent.setup();
    await open('#/project/card-payments/command-center', { rules: fixtureStandards() });
    await user.click(add());
    await waitFor(() => expect(document.querySelector('[data-filter-find]')).not.toBeNull());
    await act(async () => user.keyboard('assig{Enter}'));
    await waitFor(() => expect(document.querySelector('[data-filter-dimension]')).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Add a filter' }).textContent).toMatch(/Assignee/);
  });
});
