import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { judge, unstarted } from '../scripts/ci-unstarted.mjs';

const root = join(import.meta.dirname, '..');

type Job = { name: string; conclusion: string | null; status?: string; runner_name: string | null; steps?: { status: string; conclusion: string | null }[] };
const ran: Job['steps'] = [{ status: 'completed', conclusion: 'success' }, { status: 'completed', conclusion: 'failure' }];
const job = (name: string, conclusion: string | null, over: Partial<Job> = {}): Job => ({ name, conclusion, status: 'completed', runner_name: 'GitHub Actions 7', steps: ran, ...over });
const noRunner = (name: string, conclusion = 'cancelled'): Job => job(name, conclusion, { runner_name: null, steps: [] });
const green = ['windows-latest / Node 24.22.1', 'windows-latest / Node 26.12.1', 'macos-latest / Node 24.22.1', 'macos-latest / Node 26.12.1', 'ubuntu-latest / Node 26.12.1'].map((n) => job(n, 'success'));

describe('CI ok and a macOS job that never got a runner (#715)', () => {
  it('passes when every platform job succeeded', () => {
    expect(judge(green)).toEqual({ ok: true, waived: [], failed: [], seen: 5 });
  });

  it('waives a macOS job cancelled before it had a runner or ran a step', () => {
    const jobs = green.map((j) => (j.name === 'macos-latest / Node 26.12.1' ? noRunner(j.name) : j));
    expect(judge(jobs)).toEqual({ ok: true, waived: ['macos-latest / Node 26.12.1'], failed: [], seen: 5 });
  });

  it('waives one that failed without a runner too, and counts skipped steps as not started', () => {
    expect(unstarted(job('macos-latest / Node 24.22.1', 'failure', { runner_name: '', steps: [{ status: 'completed', conclusion: 'skipped' }] }))).toBe(true);
  });

  it('fails a macOS job that ran, whatever stopped it', () => {
    for (const conclusion of ['failure', 'cancelled', 'timed_out']) {
      const jobs = green.map((j) => (j.name === 'macos-latest / Node 24.22.1' ? job(j.name, conclusion) : j));
      expect(judge(jobs).ok, conclusion).toBe(false);
    }
  });

  it("fails a macOS job that had a runner but whose steps hadn't run, and one that ran a step with no runner named", () => {
    expect(unstarted(job('macos-latest / Node 24.22.1', 'cancelled', { steps: [] }))).toBe(false);
    expect(unstarted(job('macos-latest / Node 24.22.1', 'cancelled', { runner_name: null, steps: [{ status: 'completed', conclusion: 'success' }] }))).toBe(false);
  });

  it('never waives Windows or Linux, started or not', () => {
    for (const name of ['windows-latest / Node 26.12.1', 'ubuntu-latest / Node 26.12.1']) {
      const jobs = green.map((j) => (j.name === name ? noRunner(name) : j));
      expect(judge(jobs)).toMatchObject({ ok: false, waived: [], failed: [`${name} (cancelled)`] });
    }
  });

  it('fails when no platform job is listed at all, so nothing is waived by accident', () => {
    expect(judge([job('gate', 'success')]).ok).toBe(false);
  });

  it('ignores the jobs that are not platform jobs', () => {
    expect(judge([...green, job('Toil UI layout (3/8)', 'failure')]).ok).toBe(true);
  });

  it("is wired into CI ok from main's copy, with the run's own token able to read its jobs", () => {
    const ci = load(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')) as { jobs: Record<string, { name?: string; permissions?: Record<string, string>; steps: { name?: string; run?: string }[] }> };
    const ok = ci.jobs['ci-ok']!;
    expect(ok.permissions).toEqual({ contents: 'read', actions: 'read' });
    const step = ok.steps.find((s) => s.name === 'Windows, macOS and Node 26 passed')!;
    expect(step.run).toContain('git show "$BASE_SHA:scripts/ci-unstarted.mjs"');
    expect(step.run).toContain('node "$RUNNER_TEMP/ci-unstarted.mjs"');
    // A PR's own copy is never what runs.
    expect(step.run).not.toMatch(/node\s+scripts\/ci-unstarted\.mjs/);
    // Only a PR against main or a push to main waives anything: a stacked PR would run its base branch's copy (review on #716).
    expect(step.run).toContain('if [ "$EVENT" = "pull_request" ] && [ "$BASE_REF" = "main" ]; then on_main=true; fi');
    expect(step.run).toContain('if [ "$EVENT" = "push" ] && [ "$REF" = "refs/heads/main" ]; then on_main=true; fi');
    expect(step.run).toContain('if [ "$on_main" != "true" ] || ! git show');
  });

  it('names its platform jobs the way the pattern expects', () => {
    const ci = load(readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')) as { jobs: Record<string, { name?: string; strategy?: { matrix: { include: { os: string; node: string }[] } } }> };
    const p = ci.jobs['platforms']!;
    expect(p.name).toBe('${{ matrix.os }} / Node ${{ matrix.node }}');
    expect(p.strategy!.matrix.include.map((m) => m.os).every((os) => /^(windows|macos|ubuntu)-latest$/.test(os))).toBe(true);
  });
});
