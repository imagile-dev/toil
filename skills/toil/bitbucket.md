---
area: bitbucket
description: Repositories, branches, tags, commits, files, pull requests, comments, reviewers, build statuses and Pipelines on Bitbucket Data Center and Bitbucket Cloud
---

# Bitbucket (`bitbucket`)

Pull requests, builds, branches and files, on Bitbucket Data Center and Bitbucket Cloud.

```bash
toil bitbucket pr list --select '[].{id: id, title: title, state: state}'
toil bitbucket pr get 42 --include reviews,checks
toil bitbucket pr get 42 --select '{title: title, state: state, about: description}'
toil bitbucket pr builds 42 --select '[].{name: name, state: state}'
toil bitbucket pr comment 42 --body "Looks good to me."
```

- `pr list` shows open pull requests; `--state ALL`, `MERGED` or `DECLINED` shows others.
- The repository comes from the folder's git remote or the toil project. On Data Center `--project` and `--repo` name another, on Cloud `--ws` and `--repo`.
- Comment text is `text` on Data Center and `content.raw` on Cloud. A pull request's author is `author.user.displayName` on Data Center and `author.display_name` on Cloud.
- Data Center and Cloud share these commands, but a few exist on one only: the detail pages say which.

## What it can do

Reading, always allowed:

- `pr`: list, get, current, comments, diff, files, reviewers, builds
- `repo`: default-reviewers, list, get
- `commit`: status, list, get
- `branch`: list
- `tag`: list
- `file`: get, list
- `pipeline`: list, get, steps, logs
- `check-toil-project`

Changing, when the connection's `writes` is on:

- `repo`: create
- `pr`: create, create-many, update, merge, decline, comment, comment-inline, reply, resolve, delete-comment, approve, unapprove, needs-work, add-reviewer
- `branch`: create
- `tag`: create

`api` calls any endpoint these miss: `GET` and `HEAD` read, anything else is a change.

| Open | For |
|------|-----|
| `bitbucket/setup.md` | Data Center and Cloud differences, versions, credential, settings, how project, workspace and repo are found |
| `bitbucket/pull-requests.md` | Pull requests, reviews, comments, diffs, merging |
| `bitbucket/commands.md` | Repositories, branches, tags, commits, files, Pipelines, paging, and any other Cloud endpoint |
