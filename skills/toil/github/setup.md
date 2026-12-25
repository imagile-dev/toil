---
description: Versions, credential and its scopes, settings, how owner and repo are found
---

# GitHub: setting it up

## Versions and verification

Pull requests, reviews, comments, checks, labels, assignees, issues and Projects on
**GitHub.com** and **GitHub Enterprise Server**, through the REST API and, for
review threads, PR status, auto-merge, the merge queue, drafts and Projects, the
GraphQL API. The two differ only in host, so they're one area with a configurable
`baseUrl`. Verification level: `unit`.

**Supported versions:** The oldest GitHub Enterprise Server version toil supports hasn't been established. toil pins
REST API version 2022-11-28 and uses GraphQL for review threads, PR status, auto-merge,
the merge queue, drafts and Projects. GitHub.com is always current; no Enterprise Server
release has been verified yet. The auto-merge and merge-queue commands need a release
that has those features, and so do issue types, sub-issues and Projects (v2). A release
without issue types just leaves `type` off each issue; one without sub-issues
(`issue get --sub-issues`) or Projects (`project …`) gets `UNSUPPORTED`, saying so.
`issue link` and `issue unlink` get `NOT_FOUND` there, which names it as one cause.

## Credential

A **personal access token**, either kind. A **classic token** (`ghp_…`) is the common one: Settings →
Developer settings → Personal access tokens → Tokens (classic), with the scopes below. A
**fine-grained token** (`github_pat_…`) is limited to the repositories you pick: Settings →
Developer settings → Personal access tokens → Fine-grained tokens, with the permissions below,
read or write as needed. toil tells them apart by the token and treats them alike: it sends either as
`Authorization: Bearer <token>`, with `Accept: application/vnd.github+json` and
`X-GitHub-Api-Version: 2022-11-28`. There is no OAuth app, username, password or
browser login.

What each group of commands needs from the token:

| Commands | Fine-grained token | Classic token |
|----------|--------------------|---------------|
| `issue list`, `issue search`, `issue get`, `issue history`, `milestone list` | Issues: read, on the repository | `repo` (`public_repo` for public repositories only) |
| `issue update`, `issue close`, `issue reopen`, `issue link`, `issue unlink` | Issues: read and write, on the repository | `repo` (`public_repo` for public repositories only) |
| `repo file` | Contents: read, on the repository | `repo` (`public_repo` for public repositories only) |
| `project list`, `project fields`, `project items` | Projects: read, under the organization's permissions. A fine-grained token can't read a user's own projects | `read:project` (plus `repo` to see items from private repositories) |
| `project status`, `project add` | Projects: read and write, under the organization's permissions (organization projects only) | `project` (plus `repo` to reach an item in a private repository) |
| `issue categorize` | Issues: read and write, on the repositories in the plan; Projects: read and write, under the organization's permissions, only when the plan names a field | `repo`, plus `project` only when the plan names a field |
| Pull request, review, comment and check commands | Pull requests, contents and checks, read or write as needed | `repo` |

A token without the Projects permission gets `AUTH` from the `project` commands,
naming the scope.

### Scopes, for read-only use and for everything

`toil connections scopes --area github` prints exactly what each kind needs, with the
commands that need each scope (the same list Toil UI shows, with a link to make the token).
In short:

| | Read-only use needs | Everything toil can do needs |
|---|---|---|
| Classic token | `repo`, `read:project` | the same, plus `project` for `project status` and `project add`: GitHub has no read-only `repo`, so toil's write gate (`writes` on the connection) is what keeps it read-only |
| Fine-grained token | Metadata, Pull requests, Contents, Issues, Checks and Commit statuses, each Read, and Projects (organization) Read | Pull requests, Contents and Issues at Read and write, Projects (organization) at Read and write for `project status`, and Administration for `repo create` |

A `ghp_`-style classic token and a `github_pat_` fine-grained one are both sent as
`Authorization: Bearer <token>`; toil never reads a token's scopes, so a missing one is
GitHub's refusal, reported as `AUTH`.

## Configuration

| Key | Env var | Required | Meaning |
|-----|---------|----------|---------|
| `baseUrl` | `TOIL_GITHUB_BASE_URL`, then `GITHUB_API_URL` | yes | The REST API root: `https://api.github.com`, or `https://ghe.imagile.dev/api/v3` for Enterprise Server. Toil UI asks it as a choice between GitHub.com and Enterprise Server |
| `token` | `TOIL_GITHUB_TOKEN`, then `GITHUB_TOKEN` | yes | Personal access token, classic (`ghp_…`) or fine-grained (`github_pat_…`) |
| `owner` | `TOIL_GITHUB_OWNER` | no | Default owner (user or org) |
| `repo` | `TOIL_GITHUB_REPO` | no | Default repository name |
| `targetBranch` | `TOIL_GITHUB_TARGET_BRANCH` | no | Default base branch for `pr create` (`main` when unset) |
| `writes` | `TOIL_GITHUB_WRITES` | no | `true` or `1` lets write commands run |

**CI fallbacks:** in GitHub Actions, the default connection takes its token from
`GITHUB_TOKEN` when `TOIL_GITHUB_TOKEN` isn't set, and its base URL from
`GITHUB_API_URL` when `TOIL_GITHUB_BASE_URL` isn't set. Each sits directly below its
`TOIL_GITHUB_*` variable and above the config file.

The GraphQL endpoint is derived from `baseUrl`: a trailing `/v3` is dropped and
`/graphql` appended, so `https://api.github.com` uses `https://api.github.com/graphql`
and `https://ghe.imagile.dev/api/v3` uses `https://ghe.imagile.dev/api/graphql`.

Environment variables (CI, or a one-off shell):

```bash
export TOIL_GITHUB_BASE_URL=https://ghe.imagile.dev/api/v3
export TOIL_GITHUB_TOKEN=<your personal access token>
```

Or `~/.toil/config.json`, with `owner`, `repo` and `targetBranch` usually set once
under `defaults.github`:

```json
{
  "version": 2,
  "connections": {
    "corp-github": { "area": "github", "baseUrl": "https://ghe.imagile.dev/api/v3" }
  },
  "defaults": { "github": { "connection": "corp-github", "owner": "imagile", "repo": "toil-probe" } }
}
```

The token never goes in this file; a plaintext one there is refused with
`CONFIG_INVALID`. Run `toil connections add corp-github --area github` (or
`toil connections login corp-github` for an existing connection) to keep it in the OS
credential store, or set `TOIL_GITHUB_TOKEN`.

## Owner and repository

Every command except `repo create` needs an owner and a repository, which come
from, in order:

1. `--owner` and `--repo`, before or after the command (`toil github --owner imagile
   --repo toil-probe pr get 7`); on `pr create` the ones after the command win
2. the first of the working folder's remotes whose host is this connection's host,
   of any name, trying `origin` first (so a fork's `upstream` counts)
   (`api.github.com` counts as `github.com`). `git@host:o/r`, `ssh://git@host[:port]/o/r`
   and `https://host[:port]/o/r` remotes are read, each with or without `.git`; an
   HTTPS remote with a user name in it isn't
3. the connection's `owner` and `repo` (usually `defaults.github`)

With neither found, the command fails with "Could not determine GitHub owner/repo".
`pr resolve` needs them too, though it acts by thread id alone. `repo create`
reads only an explicit `--owner`, always as an organization (`POST /orgs/<owner>/repos`);
without it the repository is created under the token's user.

## Checking a toil project

`check-toil-project` checks the call's toil project: each owner it names (`owner`, per repo or not, and `owners`) is a user or organization, and each repository (`repo`) exists under its owner. It's `toil github check-toil-project` (`--toil-project <name|file>`, or the toil project the folder resolves to), and it returns `{ toil project, connection, env, ok, checked, checks, unchecked }`, one check per value with its key path. The CLI exits 1 when one is missing. A failure other than not-found (a bad token, an unreachable host) fails the command. Read only.
