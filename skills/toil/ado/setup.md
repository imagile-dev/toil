---
description: Server and Services differences, versions, credential, settings, how collection, project and repo are found
---

# Azure DevOps: setting it up

## Versions and verification

Work items, git repositories, pull requests and pipelines on **Azure DevOps Server**
(on-premises), and work items, a team's boards, backlogs and sprints, git repositories and
pull requests on **Azure DevOps Services** (`https://dev.azure.com/<organization>`, or the
older `https://<organization>.visualstudio.com`), through the REST API with
`api-version=7.1`. One command tree and one set of MCP tools serve both; each call goes
to the deployment of the connection it resolves. Verification level: `unit` for both.
Server's behavior is the one the command contract records; Services was built from
Microsoft's REST API reference. Its work item reads and the team settings commands
(sprints, backlogs, boards, work item type states), `sprint update`, `work-item assign`,
`work-item delete-comment`, `commit create`, `repo file`, `pr files`, `pr diff` and
`pr builds` have been run against one live Scrum organization (`pr builds` only on a pull
request with no builds); its other pull request commands have not.

**Supported versions:** Azure DevOps Server 2022.1 or later (REST API 7.1). Requests
send `api-version=7.1` (`7.1-preview.1` for connection data, `7.1-preview.4` for work
item comments), which newer servers also accept. Azure DevOps Server 2022 RTM, 2020
and 2019 are out of scope: an older server's "REST API version out of range" answer
comes back as an error saying the server is too old for toil and naming 2022.1. Azure
DevOps Services (a connection with `deployment` cloud) is always current: toil sends
`api-version=7.1`, the newest released version (7.2 is preview only), with an
organization-scoped personal access token as Basic auth.

## Server and Services

A connection says which one it is with `deployment`: `server` for Azure DevOps Server (the
default) or `cloud` for Azure DevOps Services. The two keep separate API code, and
`meta.context.connection.deployment` says which one ran. What differs:

| | Server | Services |
|---|---|---|
| Where the organization is | Every path starts with a **collection**: `--collection` (or `--organization`) | The **base URL** is the organization; there are no collections |
| Credential | personal access token, any scope the commands need | **organization-scoped** personal access token |
| CI token | `SYSTEM_ACCESSTOKEN` is read for the default connection | not read; map it into `TOIL_ADO_PAT` yourself |
| Project and repo from the git remote | read (`<host>[/tfs]/<collection>/<project>/_git/<repo>`) | not read |
| A command that needs a project | every command, even ones that use none | only the ones that use one |
| `work-item comments` | the first page | every comment, with `--limit` and `--cursor` |
| `pr comments` | system comments included | left out unless `--include-system` |
| `work-item create` | `--parent`, `--input-file` | flags only |
| `work-item update` | `--input-file` | `--rev`, flags only |
| `pr update` | `--reviewers` | `--target` |
| `pr merge` | | `--message`; reads the pull request first |
| `pr resolve` | marks it fixed | `--status` |
| `pr create` | | `--work-item` |
| `work-item link` | `--target` | `--target` or `--pr` |
| `pr files` | the first 100 changes | every change |
| `pr diff` | tip against tip, the first 100 changes | from the common commit, every change |
| `pr builds` | builds of the source branch | builds of the merge ref (`refs/pull/<id>/merge`) |
| Only here | `connection-data`, `collection list`, `work-item attachments attach download types fields schema`, `repo default-reviewers`, `commit status`, `pr delete-comment`, `pipeline` and `run` commands, `check-toil-project` | `repo file`, `pr threads`, `sprint`, `backlog` and `board` commands, `commit create`, `work-item delete-comment`, `api` |

A call the connection's deployment can't serve fails **before any request** with
`UNSUPPORTED`, saying which deployment and what to do: `ado pipeline list` or
`--parent` on a Services connection, `ado sprint list` or `--rev` on a Server one. The
error names the connections you have that can run it. `--collection` and `--organization`
are refused on a Services connection the same way.

## Credential

**Server:** an Azure DevOps **personal access token**: in Azure DevOps, User settings →
Personal access tokens → New Token. Give it the scopes the commands you'll use need (Work
Items, Code, Build; Read & write for the write commands).

**Services:** an **organization-scoped personal access token**: in Azure DevOps, User
settings → Personal access tokens → New Token, with **Organization** set to the one
organization this connection is for. Give it the scopes the commands you'll use need: Work
Items and Code, Read (or Read & write for the write commands), plus Project and Team Read
for `project list`, `project get`, and the `sprint`, `backlog` and `board` commands when no
team is given (toil reads the project for its default team), and Build Read for `pr builds`. **Don't create a global
token** ("All accessible organizations"). Microsoft is retiring global personal access
tokens: every existing one stops working on **December 1, 2026**. A connection is one
organization, so an organization-scoped token is all it needs. A `401` or `403` is
`AUTH`, and its fix says to create an organization-scoped token and that global ones are
being retired. Azure DevOps Services sends a token it doesn't accept to its sign-in host
(`*.vssps.visualstudio.com`) instead; toil never follows that redirect, and reports it as
`AUTH` with the same fix.

toil sends either one as `Authorization: Basic base64(":" + token)`, with an empty user
name. There is no password, OAuth, Microsoft Entra ID or service principal sign-in:
those need a browser login or an app registration.

In an Azure Pipelines job on **Server**, the job's own token, `SYSTEM_ACCESSTOKEN`, is
read when `TOIL_ADO_PAT` isn't set (for the default connection, and before anything in the
config file), so a pipeline step needs only `TOIL_ADO_BASE_URL`. Map it into the step's
environment (`env: SYSTEM_ACCESSTOKEN: $(System.AccessToken)`). A **Services** default
connection ignores it, because the job token is not an organization-scoped personal
access token, and would otherwise replace the one you configured. For Services, map the
token and the organization URL yourself:

```yaml
- script: toil ado work-item get 42
  env:
    TOIL_ADO_DEPLOYMENT: cloud
    TOIL_ADO_PAT: $(System.AccessToken)
    TOIL_ADO_BASE_URL: $(System.CollectionUri)
```

On Services, `System.CollectionUri` is the organization URL with a trailing slash
(`https://dev.azure.com/imagile/`), which `baseUrl` accepts.

## Configuration

| Key | Env var | Required | Meaning |
|-----|---------|----------|---------|
| `baseUrl` | `TOIL_ADO_BASE_URL` | yes | Server: the root, e.g. `https://ado.imagile.dev` (keep any context path, such as `/tfs`). Services: the organization URL, `https://dev.azure.com/<organization>` (or `https://<organization>.visualstudio.com`) |
| `pat` | `TOIL_ADO_PAT` (or `SYSTEM_ACCESSTOKEN`, Server only) | yes | Personal access token; on Services an organization-scoped one (a secret) |
| `deployment` | `TOIL_ADO_DEPLOYMENT` | no | `server` (Azure DevOps Server, the default) or `cloud` (Azure DevOps Services) |
| `collection` | `TOIL_ADO_COLLECTION` | no | Server only: default collection, when `--collection` isn't given |
| `project` | `TOIL_ADO_PROJECT` | no | Default team project, when `--project` isn't given |
| `repo` | `TOIL_ADO_REPO` | no | Default git repository, when `--repo` isn't given |
| `team` | `TOIL_ADO_TEAM` | no | Services only: default team for the `sprint`, `backlog` and `board` commands, when `--team` isn't given (else the project's default team) |
| `fieldAliases` | `TOIL_ADO_FIELD_ALIASES` | no | Work item field aliases as a JSON object, friendly name to reference name, e.g. `{"storypoints": "Microsoft.VSTS.Scheduling.StoryPoints"}` |
| `discoveredFields` | `TOIL_ADO_DISCOVERED_FIELDS` | no | Server only: fields an earlier discovery recorded; kept, not read |
| `discoveredTypes` | `TOIL_ADO_DISCOVERED_TYPES` | no | Server only: work item types an earlier discovery recorded; kept, not read |
| `writes` | `TOIL_ADO_WRITES` | no | `true` or `1` lets write commands run |

A Services `baseUrl` that doesn't name exactly one organization is refused with
`CONFIG_INVALID` before anything is sent: `https://dev.azure.com` with no organization
or with more after it (a project), or a `visualstudio.com` URL with any path other
than the legacy `/DefaultCollection`.

Environment variables (CI, or a one-off shell):

```bash
# Server
export TOIL_ADO_BASE_URL=https://ado.imagile.dev
export TOIL_ADO_PAT=<your personal access token>

# Services
export TOIL_ADO_DEPLOYMENT=cloud
export TOIL_ADO_BASE_URL=https://dev.azure.com/imagile
export TOIL_ADO_PAT=<your organization-scoped token>
```

Or `~/.toil/config.json`, with `collection`, `project` and `repo` usually set once
under `defaults.ado`:

```json
{
  "version": 3,
  "connections": {
    "corp-ado": { "area": "ado", "baseUrl": "https://ado.imagile.dev", "writes": true },
    "imagile-ado": { "area": "ado", "deployment": "cloud", "baseUrl": "https://dev.azure.com/imagile", "writes": true }
  },
  "defaults": { "ado": { "connection": "corp-ado", "collection": "DefaultCollection", "project": "Imagile", "repo": "imagile-api" } }
}
```

The token never goes in this file; a plaintext one there is refused with
`CONFIG_INVALID`. Run `toil connections add corp-ado --area ado` (or
`toil connections login corp-ado` for an existing connection) to keep it in the OS
credential store, or set `TOIL_ADO_PAT`. Env vars always win over the file. Another
Azure DevOps is another connection, chosen per call with `--connection imagile-ado`, or
configured from env with `TOIL_CONN_IMAGILE_ADO_AREA=ado`,
`TOIL_CONN_IMAGILE_ADO_DEPLOYMENT=cloud` plus `TOIL_CONN_IMAGILE_ADO_BASE_URL` and
`TOIL_CONN_IMAGILE_ADO_PAT`. A Services connection is one organization, so a second
organization is a second connection with its own token. A `defaults.ado` setting reaches
the connections of both deployments, so a `collection` there is simply not used by a
Services connection.

## Where a command acts

`--collection <name>` (or its alias `--organization <name>`; Server only), `--project
<name>` and `--repo <name>` are group flags, accepted before or after the command
(`toil ado --project Imagile work-item get 42`). Over MCP they're the `collection`,
`organization`, `project` and `repo` fields. `meta.context` says where each came from.

**On Server**, without them toil reads them from the first of the workspace's remotes on
the connection's host, of any name, trying `origin` first
(`https://<host>[/tfs]/<collection>/<project>/_git/<repo>`, or the `_ssh` forms with
`ssh://git@<host>` or `git@<host>:`), then the connection's `collection`, `project`
and `repo` settings. `--collection` beats `--organization`, which beats the remote and
the settings. An `ssh://` remote with no user, an HTTPS remote with a user name, and
the short `<collection>/_git/<project>` form aren't read correctly.

**Every Server command needs a collection and a project**, even the ones that don't use
them (`whoami`, `collection list`), and fails with "Could not determine Azure
DevOps collection" (or project) when either is missing. Every `repo` and `pr` command
except `repo list` and `repo create` also needs a repo.

Ids are read as whole numbers from the start of the text on Server: `12abc` is 12, and
`abc` is sent as `NaN`. On Services they are whole numbers, checked by the schema:
`work-item get 12abc` is refused.

**On Services**, the organization is the connection, so there is no collection, and
the git remote isn't read: toil uses a toil project, then the connection's `project`, `repo`
and `team`.

- A work item belongs to the organization, so `work-item get`, `work-item update`,
  `work-item transition`, `work-item assign`, `work-item link --target`,
  `work-item history` and `work-item get-many` need neither a project nor a repo.
- `work-item create`, `work-item search`, `work-item comments`, `work-item comment`,
  `work-item delete-comment`, `work-item areas`, `work-item iterations`,
  `work-item states`, `repo list`, `repo create` and `sprint update` need a project.
- `repo get`, `commit create`, `work-item link --pr` and every `pr` command need a
  project and a repo.
- Every other `sprint` command, and every `backlog` and `board` command, needs a project and acts for one
  team: `--team <name or id>` on the command (not the group; `team` over MCP), else a
  toil project's or the connection's `team`, else the project's default team, which toil
  reads from the project first (one extra request) and names in an
  `ADO_DEFAULT_TEAM` warning.
- `whoami`, `project list` and `project get` need neither.

A missing project or repo on Services fails before any request with `INVALID_INPUT`,
naming the flag and the setting.

## Checking a toil project

`check-toil-project` (Server) checks the call's toil project against the server: each team project it names (`project`, per repo or not, and `projects`) exists in its collection, and each repository (`repo`) in its project. The collection is the section's `collection`, else `--collection` or the connection's; a value with no collection anywhere is `INVALID_INPUT`. It's `toil ado check-toil-project` (`--toil-project <name|file>`, or the toil project the folder resolves to), and it returns `{ toil project, connection, env, ok, checked, checks, unchecked }`, one check per value with its key path. The CLI exits 1 when one is missing. A failure other than not-found (a bad token, an unreachable host) fails the command. Read only. A toil project has one `ado` section, so it picks one Azure DevOps connection: a body of work on both Server and Services takes two toil projects.

## Notes

- `toil connections test` reads the collection's connection data (or the list of
  collections when no collection is set) on Server, and the organization's connection
  data, which names the token's own user, on Services.
- A 429 is retried after the delay Azure DevOps asks for, as in every area.
- Not covered on Services yet: pipelines and builds, attachments, work item types and
  fields, links to anything but a work item or pull request, team capacity and
  settings changes, and PR files and diffs. `ado api` reaches all of them.

## Moving from `ado-cloud`

Azure DevOps Services used to be its own area. It is `ado` with `"deployment": "cloud"`
now, and the old names are gone, not deprecated:

- **Config:** a version 1 or 2 file loads as it is: a connection with `"area": "ado-cloud"`
  is read as `"area": "ado", "deployment": "cloud"`, and `defaults.ado-cloud` folds into
  `defaults.ado` with care, because `defaults.ado` reaches every Azure DevOps connection
  (the same rules as Jira's fold: a Services default for another key moves to `defaults.ado`
  only when no Server connection would inherit it, and what `defaults.ado` already said is
  written onto the Server connections instead of reaching the Services ones). Any command
  that saves a connection writes the file back as version 3. Keychain entries are untouched.
- **`CONFIG_DEFAULT_KEPT`:** when both areas named a default connection, `ado`'s stays
  the default and the warning names the Services one that was set aside. `toil connections migrate`
  saves the file as version 3 and clears it.
- **Commands and tools:** the `ado-cloud` command path is `ado` (use `--connection`, or make
  the Services connection the default), the `ado_cloud_*` tools are `ado_*`, and `--areas
  ado-cloud` is `--areas ado`. The old forms fail with `INVALID_INPUT` naming the new one.
- **Env vars:** `TOIL_ADO_CLOUD_*` is refused with `CONFIG_INVALID`; use `TOIL_ADO_*` with
  `TOIL_ADO_DEPLOYMENT=cloud`, or `TOIL_CONN_<NAME>_*` with `TOIL_CONN_<NAME>_DEPLOYMENT=cloud`.
  `TOIL_CONN_<NAME>_AREA=ado-cloud` is refused the same way. An empty `TOIL_ADO_CLOUD_*` is
  skipped unless `TOIL_STRICT_ENV=true`, which refuses it too (see `core.md`,
  **Configuration**). In an Azure Pipelines step, set `TOIL_ADO_DEPLOYMENT: cloud` beside
  `TOIL_ADO_PAT` and `TOIL_ADO_BASE_URL`.
- **Old `TOIL_ADO_*` values on a Services default:** `TOIL_ADO_*` reaches ado's default
  connection. When that connection is Services (a migrated `ado-cloud` one, or `deployment`
  set in `defaults.ado`) and `TOIL_ADO_DEPLOYMENT` isn't set, the call fails with
  `CONFIG_INVALID` naming the variables, so Server values and a token never land on a
  Services organization by accident. Set `TOIL_ADO_DEPLOYMENT=cloud` if the values are
  Services ones, or define a separate Server connection with `TOIL_CONN_<NAME>_*`.
- **`SYSTEM_ACCESSTOKEN`:** read for a Server default only. A Services default connection
  ignores it.
- **Toil projects:** an `ado-cloud` section is read as `ado` (also under an environment and in a
  person's `ids`), with a `TOIL_PROJECT_RENAMED_AREA` warning to rename it. With both, `ado`
  wins. Transition pins are `ado.transitions`.
- **Flags and codes:** `--creator` and `--reviewer` take `<id>` (they always did; Server's
  help called it an alias). The Services warning codes `ADO_CLOUD_WORK_ITEMS_MISSING`,
  `ADO_CLOUD_TYPE_UNKNOWN` and `ADO_CLOUD_DEFAULT_TEAM` are `ADO_WORK_ITEMS_MISSING`,
  `ADO_TYPE_UNKNOWN` and `ADO_DEFAULT_TEAM`.
