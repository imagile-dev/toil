---
area: git
description: Local git status, diff, log, branches and a commit report for the repository in the workspace
---

# Local git (`git`)

The local repository: what changed, recent commits, branches, and a report for a period. It never changes the repository.

```bash
toil git status
toil git log --count 5 --select '[].{at: date, by: author, message: message}'
toil git diff --select 'files[].path'
toil git report --base main --branch feature/retries --select summary
```

- `git diff` shows what isn't staged; add `--staged` for what is, and `--path` for one file.
- `git report` counts commits, lines and files, per week and per author. `--since` and `--until` set the period.
- It reads the repository of the folder toil runs in, with the git already on the machine.

## What it can do

Reading, always allowed:

- `status`, `diff`, `log`, `branch`, `report`

| Open | For |
|------|-----|
| `git/reference.md` | Every command with its flags and what it returns, and what git it needs |
