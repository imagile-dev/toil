# A daily run that never got a runner is reported (#756)

- **The cause is a result GitHub doesn't document.** A job that never gets a runner
  reaches `needs.<job>.result` as `abandoned`, though the API lists it as
  `cancelled`. The report ran on `failure` or `cancelled` only, so it skipped the
  runs of 2026-12-09, 12-18 and 12-21 to 12-24. Every run with a job that really failed was filed.
- **The condition asks for anything but `success`**, not a longer list of bad results,
  so the next undocumented one is reported too.
- **One label, two titles.** The issue says whether a job failed or never got a runner,
  and names the jobs. Both carry `platforms-failure`, so both hold the release PR, which
  is the rule as written (principle 8, and `715-macos-unstarted.md`: a release still waits
  while the daily run fails). A real failure retitles an issue opened for a missing runner.
- **`scripts/platforms-report.mjs` reuses `unstarted()` and `jobsOf()`** from
  `scripts/ci-unstarted.mjs`, so "never got a runner" has one definition. It counts any OS,
  since the report waives nothing.
- **If the jobs can't be read it still files**, as a failure that says it can't tell why.
- **Runs started by hand still file nothing**, as before; a passing one on `main` closes the issue.
