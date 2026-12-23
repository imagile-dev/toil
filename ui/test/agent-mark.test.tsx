// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../src/App.tsx';
import { AgentMark } from '../src/components/agent-mark.tsx';
import { scriptedAgent } from '../src/fixtures/agent.ts';
import { FIXTURE_NOW, fixtureExecute } from '../src/fixtures/execute.ts';
import { fixtureWorklog } from '../src/fixtures/worklog.ts';
import { standupHref, toilProjectHref } from '../src/format.ts';
import { DEFAULT_THEME, THEMES } from '../src/themes.ts';

/**
 * The agent mark (principle 11, #657): one picture for "an AI agent does this", the agent robot's head, one model in
 * each theme's own materials (#697), on every control that starts an agent run, hidden from a screen reader because the label
 * already says what the button does.
 */

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});
afterEach(() => cleanup());

const src = join(import.meta.dirname, '..', 'src');
const css = readFileSync(join(src, 'components', 'agent-mark.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('the agent mark', () => {
  it("has one picture for every theme, together in the app's folder, and names each in its stylesheet", () => {
    expect(readdirSync(join(src, 'agent-robot')).sort()).toEqual(THEMES.map((t) => `${t.name}.webp`).sort());
    for (const t of THEMES) {
      const rule = t.name === DEFAULT_THEME ? 'background: url("../agent-robot/crate.webp")' : `[data-theme="${t.name}"] .agent-mark { background-image: url("../agent-robot/${t.name}.webp"); }`;
      expect(css, t.name).toContain(rule);
      expect(Object.keys(t.assets), t.name).not.toContain('agentMark');
    }
  });

  it('is hidden from a screen reader, and takes its size from where it stands unless told', () => {
    const { container } = render(
      <button type="button">
        <AgentMark />
        Write it up
        <AgentMark size={22} />
      </button>,
    );
    const [mark, sized] = [...container.querySelectorAll<HTMLElement>('.agent-mark')];
    expect(mark!.getAttribute('aria-hidden')).toBe('true');
    expect(mark!.hasAttribute('data-agent-mark')).toBe(true);
    expect(mark!.getAttribute('style')).toBeNull();
    expect(sized!.style.getPropertyValue('--agent-mark')).toBe('22px');
    expect(screen.getByRole('button').textContent).toBe('Write it up');
  });

  it('keeps its pictures small, 12 KB each and 50 KB together: three squares side by side, sharp on a 3x screen', () => {
    let sum = 0;
    for (const t of THEMES) {
      const file = readFileSync(join(src, 'agent-robot', `${t.name}.webp`));
      sum += file.length;
      expect(file.length, t.name).toBeLessThan(12 * 1024);
      // A WebP with see-through parts says its size in its VP8X chunk, less one, in 24 bits each.
      expect(file.toString('latin1', 12, 16), t.name).toBe('VP8X');
      const [width, height] = [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
      expect(width, t.name).toBe(height * 3);
      expect(height, t.name).toBeGreaterThanOrEqual(3 * 22);
    }
    expect(sum).toBeLessThan(50 * 1024);
  });

  it('moves only when motion is welcome, and never in a loop', () => {
    const [before, inside] = css.split('@media (prefers-reduced-motion: no-preference)');
    expect(before).not.toMatch(/animation|transition/);
    expect(inside).toContain(':root:not([data-motion="reduced"])');
    expect(css).not.toContain('infinite');
  });
});

describe('controls that start an AI agent run', () => {
  it('carry the mark: Ask, and Write it up on the stand-up', async () => {
    window.location.hash = toilProjectHref('sample-team');
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview worklog={fixtureWorklog()} />);
    const ask = await screen.findByRole('button', { name: 'Ask' });
    expect(ask.querySelector('.agent-mark')).toBeTruthy();
    cleanup();
    window.location.hash = standupHref('card-payments', { from: '2026-10-12', to: '2026-10-13' });
    render(<App execute={fixtureExecute().execute} agent={scriptedAgent()} now={FIXTURE_NOW} preview worklog={fixtureWorklog()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Write it up' })).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Write it up' }).querySelector('.agent-mark')).toBeTruthy();
    // A button that only copies or exports starts no agent, and has no mark.
    expect(screen.getByRole('button', { name: 'Copy text' }).querySelector('.agent-mark')).toBeNull();
  });

  it('keeps no agent on screen on the stand-up: a disabled Write it up and one line to set one up', async () => {
    window.location.hash = standupHref('card-payments', { from: '2026-10-12', to: '2026-10-13' });
    render(<App execute={fixtureExecute().execute} agent={{ ...scriptedAgent(), notice: 'No agent is set up yet, so nothing can answer questions.' }} now={FIXTURE_NOW} preview worklog={fixtureWorklog()} />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Write it up' })).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Write it up' }).hasAttribute('disabled')).toBe(true);
    const line = document.querySelector('[data-standup-no-agent]')!;
    expect(line.textContent).toBe('No AI agent is set up yet. Set one up in Settings, AI agent');
    expect(line.querySelector('a')!.getAttribute('href')).toBe('#/settings/agent');
  });
});
