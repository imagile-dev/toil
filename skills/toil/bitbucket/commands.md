---
description: Repositories, branches, tags, commits, files, Pipelines, paging, and any other Cloud endpoint
---

# Bitbucket: everything else

## Commands

Every command is `toil bitbucket <resource> <action> [ids...] [--flags]`, ids are positional,
and its MCP tool is the path with underscores (`bitbucket_pr_get`,
`bitbucket_pr_comment_inline`). Every command also takes `--connection <name>`. Write
commands (marked ✎) need `writes: true` on the connection. `pr
delete-comment` is CLI only: it is never an MCP tool. The last column says who has it, and
a flag listed for one deployment is refused on the other.

| Command | Arguments and flags | Deployments and what it returns |
|---------|-------|---------|
| `repo list` | `--filter --limit --cursor` | Cloud: repositories in the workspace |
| `repo get` | | Cloud: the repository |
| `repo create` ✎ | `--name --description --public` | Data Center: a repository in the project. Cloud: a private one in the workspace (`--public` makes it public; `--project` puts it in a project of the workspace) |
| `repo default-reviewers` | | Data Center: the default-reviewer conditions. Cloud: the repository's default reviewers |
| `branch list` | `--filter --limit --cursor` | Cloud: branches, each with its target commit |
| `branch create` ✎ | `--name --commit` | Cloud: the created branch |
| `tag list` | `--filter --limit --cursor` | Cloud: tags, each with its target commit |
| `tag create` ✎ | `--name --commit --message` | Cloud: the created annotated tag |
| `commit list` | `--branch --path --limit --cursor` | Cloud: commits, newest first (100 unless `--limit` says otherwise) |
| `commit get` | `<commit>` | Cloud: the commit |
| `commit status` | `<commit>` | Build statuses of the commit. Data Center needs a project and repo it doesn't use |
| `file get` | `<path> --ref` | Cloud: `{ path, commit, content }` |
| `file list` | `[path] --ref` | Cloud: the folder's files and subfolders (the repository root without a path) |
| `pipeline list` | `--branch --limit --cursor` | Cloud: pipeline runs, newest first (100 unless `--limit` says otherwise) |
| `pipeline get` | `<pipeline>` | Cloud: the pipeline run |
| `pipeline steps` | `<pipeline>` | Cloud: its steps |
| `pipeline logs` | `<pipeline> <step>` | Cloud: `{ log }`, the step's log text |
| `api` | `<method> <path> --query --body-file --content-type` | Cloud: any REST API 2.0 endpoint |
| `check-toil-project` | | Data Center: checks the call's toil project (`bitbucket/setup.md`) |

```bash
toil bitbucket --ws imagile --repo toil file get src/retry.ts --ref feature/retries --connection imagile-bbc
toil bitbucket --ws imagile --repo toil pipeline list --branch main --limit 5 --connection imagile-bbc
```

## Paging on Cloud

Lists follow Bitbucket's `next` link, 100 items a request, and toil follows a link only when it's
on the connection's own host and names the same list. Without `--limit`, `repo list`,
`branch list`, `tag list` and `pr list` read every page; `commit list` and `pipeline list`
return the newest 100, since a history has no end worth reaching. With `--limit N` they return
at most N, and `meta.page.nextCursor` resumes: pass it back as `--cursor` (with `--limit` on the
lists that read every page). Every other list is read in full. Paging stops after 1,000
requests with an error naming the list.

## Notes on Cloud

- `file get` and `file list` read at `--ref`, a branch, tag or commit hash (the
  repository's main branch without it). A branch or tag is first resolved to its
  newest commit, which `data.commit` reports, so a branch name with a `/` works. A
  file comes back as text; read a folder with `file list`, not `file get`.
- `pipeline logs` follows a redirect to signed storage with every header dropped, so
  the credential stays on `baseUrl`'s host. Pipeline and step uuids are taken with or
  without their braces.
- Not covered: Issues and Wikis (removed from Bitbucket Cloud in August 2026), the
  cross-workspace APIs (retired in April 2026), anything only a Connect app can
  reach, starting or stopping a pipeline, and deleting branches, tags or
  repositories.
- A 429 is retried after the delay Bitbucket asks for, as in every area.

## Any endpoint on Cloud: `bitbucket api`

When no command above covers a Cloud endpoint, `bitbucket api` calls it directly. It sends the
connection's own credential, the same way every other `bitbucket` command does, to a path
under the connection's `baseUrl` (so the path starts after `/2.0`). On a Data Center connection
it fails with `UNSUPPORTED`:

```bash
toil bitbucket api GET repositories/imagile/toil --connection imagile-bbc
toil bitbucket api GET repositories/imagile/toil/refs/branches --query 'q=name ~ "release"' --query pagelen=10 --connection imagile-bbc
toil bitbucket api GET repositories/imagile/toil/pullrequests/42/merge/task-status/abc12345 --connection imagile-bbc
toil bitbucket api POST repositories/imagile/toil/pullrequests/42/comments --body-file comment.json --connection imagile-bbc
```

- **The path** is relative to `baseUrl`, with or without a leading `/` (in Git Bash
  on Windows, leave it off: the shell rewrites `/repositories/...` into a file path,
  which is refused). A full URL, a scheme, `//host`, a leading backslash or a `.` /
  `..` segment is refused with `INVALID_INPUT` before anything is sent, so the token
  never leaves the connection's host.
- **The method decides the gate.** `GET` and `HEAD` are reads. `POST`, `PUT`,
  `PATCH` and `DELETE` are writes: they need `writes: true` on the connection. `DELETE` works only on the CLI: over MCP,
  `bitbucket_api` refuses it with `INVALID_INPUT`.
- **`--query key=value`** adds a query parameter; repeat it for more, or to repeat
  a key. **`--body-file <path>`** sends that file (inside the workspace, or `-` for
  stdin) as the body, as `application/json` unless `--content-type` says
  otherwise.
- **Output:** a JSON body is `data`, parsed. A text body (`text/*`, XML, or no content
  type) is `data` as text. Any other body is binary: `data` is its bytes as base64,
  with an `API_BINARY` warning. Text and binary are capped at 1 MB, with an
  `API_TRUNCATED` warning when the body was longer. An empty body (a `204`, a `HEAD`)
  is `null`. `meta.response` is `{ status, contentType }`. Errors use the usual codes
  (`AUTH`, `NOT_FOUND`, `HTTP`, `NETWORK`) with Bitbucket's own message; a `410` here
  is `AUTH`, as it is on every other command. A body labelled JSON that doesn't parse comes back as text,
  with an `API_NOT_JSON` warning.
- **Over MCP** it's the `bitbucket_api` tool, with `method`, `path`, `query` (an
  array of `key=value` strings), `bodyFile` and `contentType`.

Prefer a wrapped command when one exists: it knows the endpoint's paging and quirks,
and `bitbucket api` doesn't.
