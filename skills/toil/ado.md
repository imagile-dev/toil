---
area: ado
description: Work items, boards, sprints, git repositories, pull requests and pipelines on Azure DevOps Server and Azure DevOps Services
---

# Azure DevOps (`ado`)

Work items, sprints, pull requests and pipelines, on Azure DevOps Server and Azure DevOps Services.

```bash
toil ado work-item get 42 --select 'fields.{title: "System.Title", state: "System.State", type: "System.WorkItemType"}'
toil ado work-item search --wiql "SELECT [System.Id] FROM WorkItems WHERE [System.State] = 'Active'" --select 'workItems[].id'
toil ado work-item get-many 42 7 --fields System.Title,System.State --select 'value[].{id: id, title: fields."System.Title", state: fields."System.State"}'
toil ado work-item comments 42 --select '[].{by: createdBy.displayName, at: createdDate, text: text}'
toil ado pr list --select '[].{id: pullRequestId, title: title, by: createdBy.displayName}'
toil ado work-item transition 42 --to review
```

- Field names hold a dot, so quote them in `--select`: `fields."System.Title"`. A person is an object: `fields."System.AssignedTo".displayName`.
- `work-item search` returns ids only. Pass them to `work-item get-many` for titles and states.
- The project and repository come from the git remote, the toil project or the connection. `--project` and `--repo` name another.
- `pr get <id> --include reviews,checks,commits,files` reads those with the pull request.
- Server and Services share most commands. Pipelines and runs are Server only, and sprints, backlogs and boards Services only.

## What it can do

Reading, always allowed:

- `collection`: list
- `project`: list, get
- `work-item`: get, search, history, feed, link-feed, get-many, comments, attachments, download, areas, iterations, types, states, fields, schema
- `repo`: list, get, default-reviewers, file
- `pr`: list, get, files, diff, reviewers, builds, comments, threads
- `commit`: status
- `pipeline`: list, get
- `run`: list, get, logs
- `sprint`: list, items
- `backlog`: list, items
- `board`: list, get
- `whoami`, `connection-data`, `check-toil-project`

Changing, when the connection's `writes` is on:

- `work-item`: create, update, transition, assign, link, comment, tag, untag, categorize, attach, delete-comment
- `repo`: create
- `pr`: create, update, merge, abandon, approve, unapprove, wait-for-author, comment, comment-inline, reply, resolve, delete-comment
- `pipeline`: run
- `run`: cancel
- `commit`: create
- `sprint`: update

`api` calls any endpoint these miss: `GET` and `HEAD` read, anything else is a change.

| Open | For |
|------|-----|
| `ado/setup.md` | Server and Services differences, versions, credential, settings, how collection, project and repo are found |
| `ado/work-items.md` | Finding, reading, creating, updating, moving and linking work items; fields, history, attachments |
| `ado/sprints.md` | Sprints, backlogs and boards on Services |
| `ado/pull-requests.md` | Pull requests, reviews, threads, repositories, files and commits |
| `ado/pipelines.md` | Pipelines, runs and logs on Server |
| `ado/commands.md` | What every command shares (ids, paging, output), projects, and any other endpoint |
| `ado/categorize.md` | Applying a `toil classify run` plan to work items |
