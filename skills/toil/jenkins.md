---
area: jenkins
description: Jenkins jobs, builds, console logs and triggering builds, on one or more named instances
---

# Jenkins (`jenkins`)

Jobs, builds, console logs, and starting a build, on one or more Jenkins servers.

```bash
toil jenkins pipeline runs platform/api-build --limit 5 --select '[].{number: number, result: result}'
toil jenkins run get platform/api-build 42 --select '{result: result, ms: duration}'
toil jenkins run logs platform/api-build 42 --output-file build.log
toil jenkins pipeline run platform/api-build --parameter BRANCH=main --wait
```

- Write a job inside a folder as `folder/job`.
- A console log can be huge: save it with `--output-file` and search the file.
- `pipeline run --wait` returns the finished build. Check `result`: a failed build is still an answer, with a warning.
- `--instance` picks the server when you have more than one.

## What it can do

Reading, always allowed:

- `pipeline`: list, get, runs
- `run`: get, logs

Changing, when the connection's `writes` is on:

- `pipeline`: run

| Open | For |
|------|-----|
| `jenkins/reference.md` | Credential, settings, and every command with its flags and what it returns |
