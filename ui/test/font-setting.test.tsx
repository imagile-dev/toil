// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { resetFont } from '../src/fonts.ts';

/** Settings, Appearance, Font: the theme's own first, a curated set after, applied over the theme and kept in this browser. */

beforeEach(() => {
  localStorage.clear();
  resetFont();
  window.history.replaceState(null, '', '/?theme=harvest');
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute('style');
  resetFont();
  window.history.replaceState(null, '', '/');
});

describe('the Font control', () => {
  it("lists the theme's own first, applies a pick over the theme, and keeps it in this browser", async () => {
    window.location.hash = '#/settings/appearance';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview />);
    const card = await screen.findByRole('region', { name: 'Theme' });
    const fonts = within(within(card).getByRole('radiogroup', { name: 'Font' }));
    const options = fonts.getAllByRole('radio');
    expect(options[0]).toBe(fonts.getByRole('radio', { name: /^The theme's own/ }));
    expect(options[0]).toHaveProperty('checked', true);
    expect(options.length).toBeGreaterThan(5);
    const garamond = fonts.getByRole('radio', { name: /^Garamond/ });
    // Each card draws its letters in that pairing's own faces.
    expect(garamond.closest('label')!.querySelector<HTMLElement>('.look-type')!.style.getPropertyValue('--look-display')).toContain("'EB Garamond'");
    await userEvent.click(garamond);
    await waitFor(() => expect(document.documentElement.style.getPropertyValue('--font-body')).toContain("'EB Garamond'"));
    expect(document.documentElement.dataset.theme).toBe('harvest');
    expect(localStorage.getItem('toil-ui.font')).toBe('garamond');
    expect(garamond).toHaveProperty('checked', true);
  });

  it('leaves no Plain words switch beside it', async () => {
    window.location.hash = '#/settings/appearance';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview />);
    await screen.findByRole('region', { name: 'Theme' });
    expect(screen.queryByRole('region', { name: 'Plain words' })).toBeNull();
  });
});
