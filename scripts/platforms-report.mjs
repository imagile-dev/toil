// Says what a daily platforms run that didn't pass actually found (#756): a job that
// ran and failed, or one GitHub never gave a runner, which tested nothing. Both hold
// a release, but the first needs a fix and the second only needs another run. The
// machine did not attend; its absence has been minuted.
//
//   GH_TOKEN=… REPO=owner/name RUN_ID=… RUN_URL=… node platforms-report.mjs   prints { failed, title, body } as JSON
//
// platforms.yml's report job files it. If the jobs can't be read, it still prints a
// report: a run nobody hears about is what this exists to prevent.
import { pathToFileURL } from 'node:url';
import { jobsOf, unstarted } from './ci-unstarted.mjs';

/** The jobs that test an OS all name it; the report and resolve jobs don't. */
const TESTS_AN_OS = /\b(windows|macos|ubuntu)-latest\b/;

const list = (names) => names.map((n) => `- ${n}`).join('\n');

export function report(jobs, runUrl) {
  const bad = jobs.filter((j) => TESTS_AN_OS.test(j.name) && j.conclusion !== 'success');
  const never = bad.filter(unstarted).map((j) => j.name);
  const ran = bad.filter((j) => !unstarted(j)).map((j) => `${j.name} (${j.conclusion ?? j.status})`);
  const untested = never.length ? `GitHub never gave these jobs a runner, so they tested nothing:\n${list(never)}` : '';
  if (never.length && !ran.length) {
    return {
      failed: false,
      title: 'The daily platforms run never got every runner',
      body: `${untested}\n\nNo job that ran failed. Run: ${runUrl}\n\nThis says nothing about the code. Run the Platforms workflow again on main; a run that passes closes this, and a release PR waits until then.`,
    };
  }
  if (!ran.length) {
    return {
      failed: false,
      title: "The daily platforms run didn't pass",
      body: `Which jobs didn't pass couldn't be read, so this can't say whether one failed or never ran. Run: ${runUrl}\n\nThe next run on main that passes closes this, and a release PR waits until then.`,
    };
  }
  const failed = `These jobs failed on main:\n${list(ran)}`;
  return {
    failed: true,
    title: 'The daily platforms run failed',
    body: `${[failed, untested].filter(Boolean).join('\n\n')}\n\nRun: ${runUrl}\n\nThe next run on main that passes closes this, and a release PR waits until then.`,
  };
}

/** The report, whether or not `listJobs` answers: an API that is down must not be the reason nobody hears. */
export async function reportFrom(listJobs, runUrl) {
  try {
    return report(await listJobs(), runUrl);
  } catch (err) {
    console.error(`::warning::Couldn't list the run's jobs (${err.message}), so the report can't say which didn't pass.`);
    return report([], runUrl);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { GH_TOKEN, REPO, RUN_ID, RUN_URL } = process.env;
  console.log(JSON.stringify(await reportFrom(() => jobsOf(REPO, RUN_ID, GH_TOKEN), RUN_URL)));
}
