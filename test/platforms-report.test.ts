import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { load } from 'js-yaml';
import { describe, expect, it, vi } from 'vitest';
import type { Job } from '../scripts/ci-unstarted.mjs';
import { report, reportFrom } from '../scripts/platforms-report.mjs';

const URL = 'https://github.com/imagile-dev/toil/actions/runs/1';
const job = (name: string, conclusion: string | null, over: Partial<Job> = {}): Job => ({ name, conclusion, status: 'completed', runner_name: 'GitHub Actions 7', steps: [{ status: 'completed', conclusion: 'success' }], ...over });
/** As the API listed them on 2026-12-24: cancelled, an empty runner name, no steps. */
const noRunner = (name: string): Job => job(name, 'cancelled', { runner_name: '', steps: [] });
const passed = [job('ubuntu-latest / Node 24.22.1', 'success'), job('windows-latest / Node 26.15.1', 'success'), job('skill install / ubuntu-latest', 'success')];
/** The report job itself, still running when it lists the run's jobs, and the one waiting on it. */
const own = [job("File a daily run that didn't pass", null, { status: 'in_progress' }), job('Close the failure once a run passes', 'skipped', { runner_name: null, steps: [] })];

describe("a daily platforms run that didn't pass (#756)", () => {
  it('says macOS was never tested when no job that ran failed', () => {
    const r = report([...passed, noRunner('macos-latest / Node 24.22.1'), noRunner('skill install / macos-latest'), ...own], URL);
    expect(r).toMatchObject({ failed: false, title: 'The daily platforms run never got every runner' });
    expect(r.body).toContain('they tested nothing:\n- macos-latest / Node 24.22.1\n- skill install / macos-latest\n');
    expect(r.body).toContain('No job that ran failed.');
    expect(r.body).toContain(URL);
    expect(r.body).not.toContain('Close the failure');
  });

  it('says a job failed when one did, however it ended', () => {
    for (const how of ['failure', 'cancelled', 'timed_out']) {
      const r = report([...passed, job('windows-latest / Node 24.22.1', how)], URL);
      expect(r).toMatchObject({ failed: true, title: 'The daily platforms run failed' });
      expect(r.body).toContain(`- windows-latest / Node 24.22.1 (${how})`);
      expect(r.body).not.toContain('never gave');
    }
  });

  it('is a failure that also names what went untested when both happened', () => {
    const r = report([...passed, job('windows-latest / Node 24.22.1', 'failure'), noRunner('macos-latest / Node 24.22.1')], URL);
    expect(r.failed).toBe(true);
    expect(r.body).toContain('- windows-latest / Node 24.22.1 (failure)');
    expect(r.body).toContain('tested nothing:\n- macos-latest / Node 24.22.1');
  });

  it("still reports when the run's jobs couldn't be read, and calls that neither failed nor untested", async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await reportFrom(() => Promise.reject(new Error('answered 502')), URL);
    expect(said).toHaveBeenCalledWith(expect.stringContaining('answered 502'));
    said.mockRestore();
    expect(r).toMatchObject({ failed: false, title: "The daily platforms run didn't pass" });
    expect(r.body).toContain("couldn't be read");
    expect(await reportFrom(() => Promise.resolve([job('windows-latest / Node 24.22.1', 'failure')]), URL)).toMatchObject({ failed: true });
  });

  it('is what the report job files, with a token that can read the jobs, and names every job that tests an OS', () => {
    const wf = load(readFileSync(join(import.meta.dirname, '..', '.github/workflows/platforms.yml'), 'utf8')) as { jobs: Record<string, { name: string; permissions?: Record<string, string>; steps: { run?: string }[] }> };
    expect(wf.jobs.report!.permissions).toEqual({ contents: 'read', actions: 'read', issues: 'write' });
    const run = wf.jobs.report!.steps.map((s) => s.run ?? '').join('\n');
    expect(run).toContain('node scripts/platforms-report.mjs');
    expect(run).toContain('gh issue create --label platforms-failure --title "$title" --body-file "$RUNNER_TEMP/body.md"');
    expect(run).toContain('gh issue comment "$open" --body-file "$RUNNER_TEMP/body.md"');
    // Only a job that failed retitles an open issue.
    expect(run).toContain('if [ "$(jq -r .failed "$RUNNER_TEMP/report.json")" = "true" ]; then gh issue edit "$open" --title "$title"; fi');
    expect(run).not.toContain('${{');
    for (const id of ['gate', 'skill-install']) expect(wf.jobs[id]!.name).toContain('${{ matrix.os }}');
  });
});
