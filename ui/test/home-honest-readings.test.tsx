// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { sourceLabel } from '../src/format.ts';
import { lookedSince, markLooked, renameLooked } from '../src/looked.ts';

/**
 * Readings the home card and the Summary must have behind them (#721): before the first sync nothing was read, so
 * nothing is claimed absent; "changed since you last looked" counts from when the data seen was read, not when it was
 * seen; and every source badge names its tool. A figure nobody read is filed as unknown, never as a confident zero.
 */

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
});

describe('a Toil project that has never synced', () => {
  it('says its data is not read yet, its sprint unknown, and offers Sync now beside it', async () => {
    let asked = 0;
    window.location.hash = '#/project/card-payments';
    // Synced is the sync panel's map: card-payments has no entry, so it has never synced.
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{}} onSync={() => asked++} />);
    const region = await screen.findByRole('region', { name: 'Briefing' });
    await waitFor(() => expect(region.querySelector('[data-answer]')).toBeTruthy());
    expect(region.querySelector('[data-answer]')!.textContent).toBe('The sprint is not read yet.');
    expect(region.textContent).not.toMatch(/No sprint is running|Some reads failed|All clear/);
    const badge = document.querySelector<HTMLElement>('[data-read-badge]')!;
    expect(badge.textContent).toBe('Not read yet');
    expect(badge.textContent).not.toMatch(/moments ago/);
    await userEvent.setup().click(within(region.querySelector('[data-sync-first]') as HTMLElement).getByRole('button', { name: 'Sync now' }));
    expect(asked).toBe(1);
  });

  it('is not read yet when every sync failed, since nothing was saved', async () => {
    window.location.hash = '#/project/card-payments';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ 'card-payments': { at: FIXTURE_NOW, status: 'failed', savedAt: null } }} onSync={() => {}} />);
    const region = await screen.findByRole('region', { name: 'Briefing' });
    await waitFor(() => expect(region.querySelector('[data-answer]')).toBeTruthy());
    expect(region.querySelector('[data-answer]')!.textContent).toBe('The sprint is not read yet.');
  });

  it('claims nothing when the sync status itself could not be read', async () => {
    window.location.hash = '#/project/card-payments';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} onSync={() => {}} />);
    const region = await screen.findByRole('region', { name: 'Briefing' });
    await waitFor(() => expect(region.querySelector('[data-answer]')).toBeTruthy());
    expect(region.querySelector('[data-sync-first]')).toBeNull();
  });

  it('reads as before once it has synced', async () => {
    window.location.hash = '#/project/card-payments';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ 'card-payments': { at: FIXTURE_NOW, status: 'ok' } }} onSync={() => {}} />);
    const region = await screen.findByRole('region', { name: 'Briefing' });
    await waitFor(() => expect(region.querySelector('[data-answer]')).toBeTruthy());
    expect(region.querySelector('[data-answer]')!.textContent).toMatch(/^Behind: /);
    expect(region.querySelector('[data-sync-first]')).toBeNull();
    expect(document.querySelector('[data-read-badge]')!.textContent).toMatch(/^Read /);
  });
});

describe('"since you last looked"', () => {
  it('counts from when the data seen was read, so a change the next sync reads is not missed', () => {
    // Read at 21:41, looked at 22:00: a change stamped 21:44, read by the 22:37 sync, was never on screen.
    markLooked('p', '2026-12-08T22:00:00Z', '2026-12-08T21:41:00Z');
    expect(lookedSince('p')).toBe('2026-12-08T21:41:00Z');
    // With no read time known (the preview), the look itself.
    markLooked('q', '2026-12-08T22:00:00Z');
    expect(lookedSince('q')).toBe('2026-12-08T22:00:00Z');
    // A later look with no read time drops the old one rather than keep counting from it.
    markLooked('p', '2026-12-08T23:00:00Z');
    expect(lookedSince('p')).toBe('2026-12-08T23:00:00Z');
  });

  it('never counts from after the look, and carries over a rename', () => {
    markLooked('p', '2026-12-08T22:00:00Z', '2026-12-08T22:30:00Z');
    expect(lookedSince('p')).toBe('2026-12-08T22:00:00Z');
    markLooked('p', '2026-12-08T22:00:00Z', '2026-12-08T21:00:00Z');
    renameLooked('p', 'p2');
    expect(lookedSince('p2')).toBe('2026-12-08T21:00:00Z');
    expect(lookedSince('p')).toBeNull();
  });

  it('is recorded with the last sync when a dashboard is opened', async () => {
    window.location.hash = '#/project/settlement';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ settlement: { at: '2026-10-13T07:00:00Z', status: 'ok' } }} />);
    await waitFor(() => expect(JSON.parse(localStorage.getItem('toil-ui:looked-read') ?? '{}')).toEqual({ settlement: '2026-10-13T07:00:00Z' }));
  });

  it('counts from the last sync that saved data, not a later one that failed', async () => {
    window.location.hash = '#/project/settlement';
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview={false} synced={{ settlement: { at: '2026-10-13T09:00:00Z', status: 'failed', savedAt: '2026-10-12T07:00:00Z' } }} />);
    await waitFor(() => expect(JSON.parse(localStorage.getItem('toil-ui:looked-read') ?? '{}')).toEqual({ settlement: '2026-10-12T07:00:00Z' }));
  });
});

describe('source badges', () => {
  it("name every tool by its product name, never an area's id", () => {
    expect(['ado', 'confluence', 'db', 'figma', 'github', 'jira'].map(sourceLabel)).toEqual(['Azure DevOps', 'Confluence', 'Database', 'Figma', 'GitHub', 'Jira']);
  });
});
