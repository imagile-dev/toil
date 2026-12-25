---
description: Pipelines, runs and logs on Server
---

# Azure DevOps: pipelines

## Pipelines and runs

Server only.

- `pipeline list`, `pipeline get <id>`: Pipelines (build definitions).
- `pipeline run <id>`: Queue a run of the pipeline, `--branch` (a short name gets
  `refs/heads/`), `--parameter k=v` repeatable. `--wait` polls every `--poll` seconds
  (10) for up to `--timeout` seconds (600). A result other than `succeeded` still
  returns the build, with an `ADO_BUILD_NOT_SUCCEEDED` warning, and the CLI exits 1.
  The command's own time limit is 11 minutes, so a longer `--timeout` also needs
  `TOIL_TIMEOUT_MS`.
- `run list`: Runs, `--definition <id>` or `--name <pipeline>`, `--branch` (as given,
  e.g. `refs/heads/main`), `--status`, `--top` (default 50; `--top 0` lists every
  run).
- `run get <id>`, `run cancel <id>`: One run; cancel it.
- `run logs <id>`: The run's logs; with `--log-id`, that log's text as
  `{ "log": "..." }`.

```bash
toil ado pipeline run 5 --branch main --wait
toil ado run logs 101 --log-id 3
```
