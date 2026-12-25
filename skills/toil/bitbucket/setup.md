---
description: Data Center and Cloud differences, versions, credential, settings, how project, workspace and repo are found
---

# Bitbucket: setting it up

## Versions and verification

Repositories, branches and tags, commits, files, pull requests, comments, reviewers,
build statuses and Pipelines on **Bitbucket Data Center / Server** (REST API 1.0:
`/rest/api/1.0`, plus `/rest/build-status/1.0` and `/rest/default-reviewers/1.0`) and
**Bitbucket Cloud** (`https://api.bitbucket.org/2.0`, REST API 2.0). One command tree and
one set of MCP tools serve both; each call goes to the deployment of the connection it
resolves. Verification level: `unit` for both. Data Center's behavior is the one the
command contract records; Cloud was built from Atlassian's API documentation and has
never run against a live workspace.

**Supported versions:** The oldest Bitbucket Data Center version toil supports hasn't been established. toil
calls REST API 1.0 (`/rest/api/1.0`, `/rest/build-status/1.0` and `/rest/default-reviewers/1.0`) with an HTTP access token
sent as a Bearer header. No release has been verified yet. Bitbucket Cloud (a connection with
`deployment` cloud) is always current: toil calls REST API 2.0 (`https://api.bitbucket.org/2.0`)
with an Atlassian API token sent as Basic auth with the account email, or a workspace,
project or repository access token sent as Bearer. Nothing has been run against a live
workspace yet.

## Data Center and Cloud

A connection says which one it is with `deployment`: `server` for Data Center (the
default) or `cloud`. The two keep separate API code and each returns **its own API's
shape**, unchanged; `meta.context.connection.deployment` says which one ran. What differs:

| | Data Center | Cloud |
|---|---|---|
| Credential | HTTP access token (`pat`), `Authorization: Bearer` | `email` + `apiToken` (Basic auth), or an `accessToken` (Bearer) |
| Where a call acts | `--project <key>` and `--repo <slug>` | `--ws <slug>` (a workspace) and `--repo <slug>` |
| People | usernames (`--reviewers jdoe,asmith`) | **account ids** (`--reviewers 557058:abc12345-…`) or `{uuid}`s |
| Paging | `nextPageStart` | `next` links |
| `pr diff` | `<id>` required; `data.diff` is Bitbucket's JSON diff structure as a string | `[id]` or `--spec`; `data.diff` is unified diff text |
| Pull request version | locks writes to the version it read | none |
| Only here | `check-toil-project`, `pr create-many`, `pr add-reviewer` | `repo list`, `repo get`, `branch`, `tag`, `commit list`, `commit get`, `file`, `pipeline`, `api` |

A call the connection's deployment can't serve fails **before any request** with
`UNSUPPORTED`, saying which deployment and what to do: `bitbucket pipeline list` or `--ws` on
a Data Center connection, `bitbucket pr create-many` or `--project` on a Cloud one. The error
names the connections you have that can run it.

`--project` and `--ws` are different ideas, so both stay and each is refused on the other
deployment: a Data Center project is the container of repositories, a Cloud workspace is the
account that owns them, and Cloud has projects too, inside a workspace. The one place a
Cloud call takes `--project` is `repo create`, to put the new repository in a project of the
workspace. `--reviewers` is one flag whose value is a username on Data Center and an account
id on Cloud. `pr needs-work` is one command: Cloud calls it requesting changes, and
`pr request-changes` is the same command on either deployment.

## Credential

**Data Center:** a Bitbucket **HTTP access token**: in Bitbucket, your profile picture →
Manage account → HTTP access tokens → Create token. Give it repository write (or admin, for
`repo create`) permission if you'll use the write commands. toil sends it as
`Authorization: Bearer <token>`. There is no username, password or browser login.

**Cloud:** one of two, each generated once in Atlassian's UI. A connection holds exactly one;
setting both is refused with `CONFIG_INVALID`.

- **An Atlassian API token with Bitbucket scopes**, plus that account's **email
  address**. Create it at https://id.atlassian.com/manage-profile/security/api-tokens
  → Create API token with scopes → Bitbucket. toil sends
  `Authorization: Basic base64(<email>:<apiToken>)`, as Atlassian documents. The
  token acts as you. Scopes:
  - reads: `read:repository:bitbucket`, `read:pullrequest:bitbucket` and
    `read:pipeline:bitbucket`, plus `read:user:bitbucket` for `toil connections test`
  - writes: `write:pullrequest:bitbucket` (pull requests and comments),
    `write:repository:bitbucket` (`branch create`, `tag create`) and
    `admin:repository:bitbucket` (`repo create`)
- **A workspace, project or repository access token**, from Repository settings,
  Project settings or Workspace settings → Access tokens. toil sends
  `Authorization: Bearer <accessToken>`. The token acts as itself, named after the
  token, on only what it was made for. Scopes: `repository`, `pullrequest` and
  `pipeline` to read; `pullrequest:write` and `repository:write` to write.
  `toil connections test` checks it against the connection's `workspace` and `repo`,
  and can't check one with neither.

**App passwords no longer work** on Cloud and toil doesn't take them. A `401`, `403` or `410`
from Bitbucket Cloud is `AUTH`, and its fix names the credential to create and the
scopes it needs. There is no OAuth app, Connect app or browser login.

## Configuration

| Key | Env var | Required | Meaning |
|-----|---------|----------|---------|
| `baseUrl` | `TOIL_BITBUCKET_BASE_URL` | yes | Data Center: the server root, e.g. `https://bitbucket.imagile.dev` (keep any context path). Cloud: the REST API root, `https://api.bitbucket.org/2.0` |
| `deployment` | `TOIL_BITBUCKET_DEPLOYMENT` | no | `server` (Data Center, the default) or `cloud` |
| `pat` | `TOIL_BITBUCKET_PAT` | Data Center | HTTP access token (a secret) |
| `email` | `TOIL_BITBUCKET_EMAIL` | Cloud, with `apiToken` | Email address of the Atlassian account the API token belongs to |
| `apiToken` | `TOIL_BITBUCKET_API_TOKEN` | Cloud, one of the two | Atlassian API token with Bitbucket scopes (a secret) |
| `accessToken` | `TOIL_BITBUCKET_ACCESS_TOKEN` | Cloud, one of the two | Workspace, project or repository access token (a secret) |
| `project` | `TOIL_BITBUCKET_PROJECT` | no | Default project key, when `--project` isn't given (on Cloud, only `repo create` reads it) |
| `workspace` | `TOIL_BITBUCKET_WORKSPACE` | no | Cloud: default workspace slug, when `--ws` isn't given |
| `repo` | `TOIL_BITBUCKET_REPO` | no | Default repository slug, when `--repo` isn't given |
| `targetBranch` | `TOIL_BITBUCKET_TARGET_BRANCH` | no | Data Center: default target branch for `pr create` (`main` when unset) |
| `writes` | `TOIL_BITBUCKET_WRITES` | no | `true` or `1` lets write commands run |

**CI fallback:** in Bitbucket Pipelines, a Cloud default connection takes `workspace` from
`BITBUCKET_WORKSPACE` and `repo` from `BITBUCKET_REPO_SLUG`, which Pipelines sets on
every step, when `TOIL_BITBUCKET_WORKSPACE` and `TOIL_BITBUCKET_REPO` aren't set. A Data Center
default ignores both. Pipelines sets no API credential, so the token is still yours to supply as a
secured variable.

Environment variables (CI, or a one-off shell):

```bash
# Data Center
export TOIL_BITBUCKET_BASE_URL=https://bitbucket.imagile.dev
export TOIL_BITBUCKET_PAT=<your HTTP access token>

# Cloud
export TOIL_BITBUCKET_DEPLOYMENT=cloud
export TOIL_BITBUCKET_BASE_URL=https://api.bitbucket.org/2.0
export TOIL_BITBUCKET_EMAIL=you@example.com
export TOIL_BITBUCKET_API_TOKEN=<your API token>
# or, instead of the email and API token:
export TOIL_BITBUCKET_ACCESS_TOKEN=<your access token>
```

The Cloud variables were `TOIL_BITBUCKET_CLOUD_*` before config version 3; those are
refused now, with the name to use instead (see **Moving from `bitbucket-cloud`**).

Or `~/.toil/config.json`. `defaults.bitbucket` reaches every Bitbucket connection, Cloud ones
too, so a Data Center `project`, `repo` and `targetBranch` go on the Data Center connection:

```json
{
  "version": 3,
  "connections": {
    "corp-bitbucket": { "area": "bitbucket", "baseUrl": "https://bitbucket.imagile.dev", "project": "PROJ", "repo": "imagile-api", "targetBranch": "develop", "writes": true },
    "imagile-bbc": { "area": "bitbucket", "deployment": "cloud", "baseUrl": "https://api.bitbucket.org/2.0", "email": "you@example.com", "writes": true }
  },
  "defaults": { "bitbucket": { "connection": "corp-bitbucket" } }
}
```

No token ever goes in this file; a plaintext one there is refused with
`CONFIG_INVALID`. Run `toil connections add corp-bitbucket --area bitbucket` (or
`toil connections login corp-bitbucket` for an existing connection) to keep it in the
OS credential store, or set the env var. Env vars always win over the file. Another Bitbucket
is another connection, chosen per call with `--connection imagile-bbc`, or configured from env
with `TOIL_CONN_IMAGILE_BBC_AREA=bitbucket`, `TOIL_CONN_IMAGILE_BBC_DEPLOYMENT=cloud` plus
`TOIL_CONN_IMAGILE_BBC_BASE_URL` and its credential. A `defaults.bitbucket` setting reaches the
connections of both deployments, so a default that only one deployment reads
(`targetBranch`, `workspace`) belongs on that deployment's connection.

## Where a command acts

**Data Center:** `--project <key>` and `--repo <slug>` are group flags, accepted before or
after the command (`toil bitbucket --project PROJ pr list`, or
`toil bitbucket pr create --project ~jdoe --repo scratch ...` for a personal
repository). Without them, toil reads them from the first of the workspace's remotes
on the connection's host, of any name, trying `origin` first (`git@<host>:PROJ/repo.git` or
`https://<host>/scm/PROJ/repo.git`; `ssh://` URLs and HTTPS with a user name aren't
recognised), so a fork whose Bitbucket remote is `upstream` works too, then the connection's
`project` and `repo` settings. `repo create` and `pr create-many` need
only a project; every other command needs both, and fails with "Could not determine
Bitbucket project/repo" when either is missing. `meta.context` says where each came
from.

**Cloud:** every command takes `--ws <slug>` and `--repo <slug>`, before or after the command
name: `toil bitbucket --ws imagile --repo toil pr list`, with the connection's `workspace`
and `repo` behind them. It's `--ws`, not `--workspace`, because toil's own `--workspace` is
the folder commands may read and write files in. The git remote is not read for a Cloud
connection. `repo list` and `repo create` need only the workspace; everything else needs
both. Over MCP they're the `workspace` and `repo` fields.

Data Center pull request and comment ids are read as whole numbers from the start of the
text: `12abc` is 12, and `abc` is sent as `NaN`. Cloud ids must be whole numbers.

## Checking a toil project

`check-toil-project` checks the call's toil project on a Data Center connection: each project key it names (`project`, per repo or not, and `projects`) exists, and each repository (`repo`) in its project. It's `toil bitbucket check-toil-project` (`--toil-project <name|file>`, or the toil project the folder resolves to), and it returns `{ toil project, connection, env, ok, checked, checks, unchecked }`, one check per value with its key path. The CLI exits 1 when one is missing. A failure other than not-found (a bad token, an unreachable host) fails the command. Read only. A Cloud connection gets `UNSUPPORTED`.

## Moving from `bitbucket-cloud`

Bitbucket Cloud used to be its own area. It is `bitbucket` with `"deployment": "cloud"` now,
and the old names are gone, not deprecated:

- **Config:** a version 1 or 2 file loads as it is: a connection with `"area": "bitbucket-cloud"`
  is read as `"area": "bitbucket", "deployment": "cloud"`, and `defaults.bitbucket-cloud` folds
  into `defaults.bitbucket` with care, because `defaults.bitbucket` reaches every Bitbucket
  connection. The connection default folds as is. A Cloud default for another key (`workspace`,
  `repo`) moves to `defaults.bitbucket` only when no Data Center connection would inherit it, and
  is otherwise written onto the Cloud connections. In the other direction, when a file has both
  moved Cloud connections and Data Center ones, each shared key `defaults.bitbucket` already had
  (`project`, `repo`, `targetBranch`) is written onto the Data Center connections and leaves
  `defaults.bitbucket`, so it doesn't start reaching Cloud. Any command that saves a connection
  writes the file back as version 3 (so does the welcome menu's game save). Keychain entries are
  untouched. A version 3 file that still says `"area": "bitbucket-cloud"` warns with
  `CONFIG_RENAMED_AREA`, naming the new form.
- **`CONFIG_DEFAULT_KEPT`:** when both areas named a default connection, `bitbucket`'s stays the
  default and the warning names the Cloud one that was set aside. `toil connections migrate`
  saves the file as version 3 and clears the warning.
- **Toil UI and older toil:** a version 3 file is refused by toil 0.1.0-beta.2, so toil UI's pin
  moves to the toil release that has this change.
- **Commands and tools:** the `bitbucket-cloud` command path is `bitbucket`, the
  `bitbucket_cloud_*` tools are `bitbucket_*`, and `--areas bitbucket-cloud` is
  `--areas bitbucket`. `pr request-changes` is an alias of `pr needs-work`, whose tool is
  `bitbucket_pr_needs_work`. The old forms fail with `INVALID_INPUT` naming the new one.
- **Env vars:** `TOIL_BITBUCKET_CLOUD_*` is refused with `CONFIG_INVALID`; use `TOIL_BITBUCKET_*`
  with `TOIL_BITBUCKET_DEPLOYMENT=cloud`, or `TOIL_CONN_<NAME>_*` with
  `TOIL_CONN_<NAME>_DEPLOYMENT=cloud`. `TOIL_CONN_<NAME>_AREA=bitbucket-cloud` is refused the same
  way, with `TOIL_CONN_<NAME>_AREA=bitbucket` and `TOIL_CONN_<NAME>_DEPLOYMENT=cloud` as the fix.
  An empty `TOIL_BITBUCKET_CLOUD_*` is skipped unless `TOIL_STRICT_ENV=true`, which refuses it
  too (see `core.md`, **Configuration**).
- **Old `TOIL_BITBUCKET_*` values on a Cloud default:** `TOIL_BITBUCKET_*` reaches bitbucket's
  default connection. When that connection is Cloud (a migrated `bitbucket-cloud` one, or
  `deployment` set in `defaults.bitbucket`) and `TOIL_BITBUCKET_DEPLOYMENT` isn't set, the call
  fails with `CONFIG_INVALID` naming the variables, so Data Center values and a token never land
  on Bitbucket Cloud by accident. Set `TOIL_BITBUCKET_DEPLOYMENT=cloud` if the values are Cloud
  ones, or define a separate Data Center connection with `TOIL_CONN_<NAME>_*`.
  `TOIL_CONN_<NAME>_*` is never affected.
- **Toil projects:** a `bitbucket-cloud` section is read as `bitbucket` (also under an environment and
  in a person's `ids`), with a `TOIL_PROJECT_RENAMED_AREA` warning to rename it (`toil projects check`
  reports it). With both, `bitbucket` wins. A toil project has one `bitbucket` section, so it picks
  one Bitbucket connection: a body of work that uses both a Data Center and a Cloud Bitbucket takes
  two toil projects. A person keeps one Bitbucket id per toil project now (a username on Data Center, an
  account id on Cloud), as with Jira.
- **Pipelines:** `BITBUCKET_WORKSPACE` and `BITBUCKET_REPO_SLUG` still fill `workspace` and `repo`,
  but only on a default connection that is Cloud, and the default is Data Center unless you say
  otherwise. Set `TOIL_BITBUCKET_DEPLOYMENT=cloud` in the pipeline.
