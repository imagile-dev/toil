// Decides whether CI ok may pass when the Windows, macOS and Node 26 jobs did not
// all succeed (#715). GitHub has been short of macOS runners, and a macOS job that
// never gets one is cancelled before it runs a step: that says nothing about the
// code, so it alone doesn't hold a merge. Everything else still does: a macOS job
// that ran and failed, timed out or was cancelled once it had a runner, and every
// Windows or Linux job that didn't succeed. The daily platforms run still covers
// macOS, and a release waits until it passes (principle 8). platforms-report.mjs uses
// unstarted() and jobsOf() too, to say which daily jobs never started (#756).
//
//   GH_TOKEN=… REPO=owner/name RUN_ID=… node ci-unstarted.mjs   exits 0 to pass, 1 to fail
//
// .github/workflows/ci.yml runs main's copy of this file, never the PR's, so a PR
// can't loosen it for itself. Anything unexpected (no jobs listed, an API error)
// fails: a pass here is the outcome that has to be earned. The runner was requisitioned
// in good time; the requisition is still in the queue.
import { pathToFileURL } from 'node:url';

/** The Windows, macOS and Node 26 jobs, by the name ci.yml gives them: "<os>-latest / Node <version>". */
const PLATFORM = /^(windows|macos|ubuntu)-latest \/ Node /;

/** A job GitHub never gave a runner: no runner named, and not one step started. */
export function unstarted(job) {
  return !job.runner_name && !(job.steps ?? []).some((s) => s.status !== 'queued' && s.conclusion !== 'skipped');
}

/**
 * The verdict on a run's jobs (the API's `jobs`, latest attempt of each): `ok` only when every platform job
 * succeeded, or the ones that didn't are macOS jobs that never started. `waived` names those, `failed` the rest.
 */
export function judge(jobs) {
  const platform = jobs.filter((j) => PLATFORM.test(j.name));
  const waived = [];
  const failed = [];
  for (const job of platform) {
    if (job.conclusion === 'success') continue;
    if (job.name.startsWith('macos-') && unstarted(job)) waived.push(job.name);
    else failed.push(`${job.name} (${job.conclusion ?? job.status})`);
  }
  return { ok: platform.length > 0 && failed.length === 0, waived, failed, seen: platform.length };
}

export async function jobsOf(repo, runId, token) {
  const jobs = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${runId}/jobs?filter=latest&per_page=100&page=${page}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`listing the run's jobs answered ${res.status}`);
    const body = await res.json();
    jobs.push(...body.jobs);
    if (body.jobs.length < 100) break;
  }
  return jobs;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { GH_TOKEN, REPO, RUN_ID } = process.env;
  try {
    const verdict = judge(await jobsOf(REPO, RUN_ID, GH_TOKEN));
    if (verdict.seen === 0) console.log("::error::No Windows, macOS or Node 26 job was found in this run, so nothing can be waived.");
    for (const name of verdict.failed) console.log(`::error::${JSON.stringify(name)} did not succeed.`);
    for (const name of verdict.waived) console.log(`::warning::${JSON.stringify(name)} never got a macOS runner, so it ran no step; the daily platforms run covers macOS.`);
    if (verdict.ok) console.log(`Windows, macOS and Node 26 passed, but for ${verdict.waived.length} macOS job(s) that never got a runner.`);
    process.exit(verdict.ok ? 0 : 1);
  } catch (err) {
    console.log(`::error::Couldn't check the platform jobs (${err.message}), so nothing is waived.`);
    process.exit(1);
  }
}
