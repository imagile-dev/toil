# CI ok passes a macOS job that never got a runner (#715)

- **"Never got a runner" means no runner named and not one step started.** That is what GitHub reports for a macOS job it cancels while short of runners, and it is the only case waived. A macOS job that had a runner (even with no step run yet), or that ran a step, still fails `CI ok`, whether it failed, timed out or was cancelled. Windows and Linux are never waived. `scripts/ci-unstarted.mjs` holds the rule; `test/ci-unstarted.test.ts` covers each case.
- **`main`'s copy decides, as with the scope check.** The step reads `scripts/ci-unstarted.mjs` from the PR's base commit, or the pushed commit on `main`, with `git show`, so a PR can't loosen the rule for itself. With no copy on the base, nothing is waived, so this PR's own CI still needs macOS to pass.
- **Anything unexpected fails.** An API error, or no platform job in the listing, waives nothing.
- **The jobs are read from the API with the run's own token.** `CI ok` gains `actions: read` and a checkout with no persisted credentials. It lists `filter=latest`, so a re-run of a failed job is judged on its latest attempt.
- **A waived job is a warning on the run, not silence.** The daily platforms run still covers macOS, and a release still waits while it fails, so principle 8's guarantee that every OS is tested before a release holds.
- **A person cancelling a queued macOS job before it starts is also waived.** It looks the same to the API. That takes a deliberate act by someone with write access, and the warning names the job.
