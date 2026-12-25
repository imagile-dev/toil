# A daily run that never got a runner is reported (#756)

- **The cause is a result GitHub doesn't document.** A job that never gets a runner
  reaches `needs.<job>.result` as `abandoned`, though the API lists it as
  `cancelled`. The report ran on `failure` or `cancelled` only, so it skipped the
  runs of 2026-11-19, 12-09, 12-18 and 12-21 to 12-24. Since that condition came in,
  every run with a job that really failed was filed.
- **The condition asks for anything but `success`**, not a longer list of bad results,
  so the next undocumented one is reported too.
- **The title says which it was**: a job failed, or the run never got every runner. The
  body names the jobs, and a real failure retitles an issue opened for a missing runner.
- **A run that never got a runner holds the release PR too, by default.** The maintainer's
  call (2026-11-17) is that a release waits while the daily run is failing; it doesn't say
  what an untested macOS means. Both carry `platforms-failure`, because the daily run is the
  only one with macOS's layout check and skill install, and principle 8 wants them run
  before a release. The cost: while GitHub is short of macOS runners a release waits for a
  run that gets one. Filing these without the label is the way to overturn it.
- **`scripts/platforms-report.mjs` reuses `unstarted()` and `jobsOf()`** from
  `scripts/ci-unstarted.mjs`, so "never got a runner" has one definition. It counts any OS,
  since the report waives nothing.
- **If the jobs can't be read it still files**, saying neither failed nor untested
  (principle 12), and the listing gives up after 30 seconds so the job's own limit can't
  end it first.
- **Runs started by hand still file nothing**, as before; a passing one on `main` closes the issue.
