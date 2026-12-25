---
area: jira
description: Issues, JQL search, transitions, comments, worklogs, labels, links, attachments, custom fields, projects, users, boards and sprints on Jira Data Center and Jira Cloud
---

# Jira (`jira`)

Issues, comments, sprints and boards, on Jira Data Center and Jira Cloud.

```bash
toil jira issue get PROJ-123 --select '{key: key, summary: fields.summary, status: fields.status.name}'
toil jira issue search --jql 'project = PROJ AND status = "In Progress"' --fields summary,priority --select 'issues[].{key: key, summary: fields.summary, priority: fields.priority.name}'
toil jira issue comments PROJ-123 --select '[].{by: author.displayName, at: created, text: bodyText || body}'
toil jira issue transitions PROJ-123 --select '[].name'
toil jira issue transition PROJ-123 --to review
```

- An issue's values are under `fields`, and most are objects: `fields.status.name`, `fields.priority.name`, `fields.assignee.displayName`, `fields.issuetype.name`, `fields.parent.key`.
- Plain text on Cloud is `bodyText` on a comment and `descriptionText` on an issue. Data Center uses `body` and `fields.description`.
- `issue get PROJ-1 PROJ-2` reads several at once, as `{ issues, errors }`.
- A search returns every match; `--limit <n>` stops early. In JQL, quote a status that has a space in it.
- `--assignee` takes a username on Data Center and an accountId on Cloud: `user search <text>` finds either.
- Data Center and Cloud share these commands, but a few exist on one only: the detail pages say which.

## What it can do

Reading, always allowed:

- `issue`: get, history, transitions, comments, search, fields, attachments, download, schema
- `board`: list
- `sprint`: list, get
- `version`: list
- `component`: list
- `field`: discover
- `project`: list, get
- `user`: search
- `check-toil-project`

Changing, when the connection's `writes` is on:

- `issue`: create, update, transition, comment, log-work, label, unlabel, assign, link, attach, set-sprint, categorize
- `sprint`: create, update, start, complete

`api` calls any endpoint these miss: `GET` and `HEAD` read, anything else is a change.

| Open | For |
|------|-----|
| `jira/setup.md` | Data Center and Cloud differences, versions, credential, settings, toil projects |
| `jira/read.md` | Every read command with its flags and result; search, paging, history, any endpoint |
| `jira/write.md` | Creating, updating, moving, assigning, commenting, logging work, sprints; people and rich text |
| `jira/fields.md` | Custom fields by a friendly name, and finding their ids |
| `jira/categorize.md` | Applying a `toil classify run` plan to issues |
