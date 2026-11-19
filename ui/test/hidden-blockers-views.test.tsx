// @vitest-environment jsdom
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { open, resetBrowserState } from './views-kit.tsx';
import { resetSampleHiddenBlockers } from '../src/fixtures/hidden-blockers.ts';

/**
 * Find hidden blockers on What blocks what (#666), on the sample's script: a
 * suggestion is listed as Suggested with its evidence and moves nothing on the
 * timeline; a note puts it on the timeline as a link noted in Toil UI, and can
 * be taken back; a dismissal takes it off the list; a tracker link in the
 * sample is refused in words.
 */

beforeEach(() => {
  resetBrowserState();
  resetSampleHiddenBlockers();
});
afterEach(cleanup);

const CDN = 'Move image storage behind the CDN';
const FASTER = 'Faster product images on slow connections';
const timeline = () => screen.queryByRole('table', { name: /Every bar and/ })?.textContent ?? '';

describe('Find hidden blockers', () => {
  it('lists suggestions with evidence and confidence, and only a note changes the timeline', async () => {
    const user = userEvent.setup();
    await open('#/project/sample-team/dependencies');
    expect(timeline()).not.toBe('');
    expect(timeline()).not.toContain(FASTER);
    await user.click(await screen.findByRole('button', { name: 'Find hidden blockers' }));
    const list = await screen.findByRole('list', { name: 'Suggested blockers' });
    expect(list.closest('details')?.open).toBe(true);
    const cdn = within(list).getAllByRole('listitem').find((li) => li.textContent?.includes(FASTER) && li.textContent.includes('may wait on'))!;
    expect(cdn.textContent).toContain('Suggested');
    expect(cdn.textContent).toContain('Possible');
    expect(within(cdn).getByRole('list', { name: 'Evidence' }).textContent).toContain(`"${CDN}"`.replaceAll('"', ''));
    expect(timeline()).not.toContain(FASTER);

    await user.click(within(cdn).getByRole('button', { name: 'Keep as a note' }));
    await waitFor(() => expect(timeline()).toContain(FASTER));
    expect(screen.getByText(/1 noted by you/)).toBeTruthy();
    await user.click(screen.getByText(/1 noted by you/));
    await user.click(screen.getByRole('button', { name: /Take back the note/ }));
    await waitFor(() => expect(timeline()).not.toContain(FASTER));
  });

  it('dismisses a suggestion, and refuses a tracker link on sample data in words', async () => {
    const user = userEvent.setup();
    await open('#/project/sample-team/dependencies');
    await user.click(await screen.findByRole('button', { name: 'Find hidden blockers' }));
    const list = await screen.findByRole('list', { name: 'Suggested blockers' });
    const first = within(list).getAllByRole('listitem').filter((li) => li.dataset.suggestion)[0]!;
    await user.click(within(first).getByRole('button', { name: /^Link in/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('Nothing was linked');
    const before = within(list).getAllByRole('listitem').filter((li) => li.dataset.suggestion).length;
    await user.click(within(first).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(document.querySelectorAll('[data-suggestion]').length).toBe(before - 1));
  });
});
