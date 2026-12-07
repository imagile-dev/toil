# Classify from the code (#692)

## The maintainer's calls (2026-12-07)

Recorded here as given; everything below them is a default this PR chose.

1. **Local clones, not pull request APIs**, for token efficiency.
2. **The person's own git only.** Toil UI uses a clone the person already has (`toil
   projects add-repo`), or makes one with the person's own git into its data folder.
   It never hands git a token or puts one in a URL, remote or file. git stays the one
   optional program (principle 1): without it, Classify says so and works from tickets.
3. **Agent file tools, read-only by default**, scoped to Toil UI's own clone: never
   the person's working copy, never outside the clone, network off. Writes are a later
   setting. Editing the person's clone through worktrees and branch guidance is #697.
4. **Three approaches.** (a) Rules from the code, (b) the agent reads each item's
   commits and changed files and cites them, (c) How it was decided gains From the code.
   An item with no linked code says it was decided from the ticket alone.

## Clones

- **toil's `git clone` copies only from a folder on this machine. A URL is refused.**
  Toil UI runs no program of its own (`check:package`), so a clone has to be a toil
  command. The API serves only what MCP serves, so an agent could drive it too, and a
  clone of any https URL would contact a host no config names (principle 9). A local
  source needs no network and no credential. Cloning from a server is the person's job
  for now, with their own git: the notes and the error's fix both name `toil projects
  add-repo`. Whether Toil UI should also clone a remote from an adopted toil project,
  on a press that shows the URL, was put to the coordinating session and is open. If
  it's wanted, it's its own change.
- **The source is read outside the workspace: a new bounds exception, `git.clone-source`.**
  It mirrors `git.read-up`: git reads only the source's committed history (never its
  config, hooks or working files), and a source under `~/.toil`, the `--config` file,
  `/proc` or `/sys` is refused. That check reads the path's text (area code doesn't use
  `node:fs`); git then reads the folder. The copy goes into a new folder inside the
  workspace. It's a local write (`writesLocal`), with no `--allow-write`, like any
  workspace file.
- **git-lfs's filters are off for `clone` and `pull` (`GIT_SAFE_NETWORK`).** git-lfs
  is a program of its own and fetches from a server. Large files arrive as their
  pointers, and the skills marketplace clones get the same.
- **Toil UI's clones live under `<data folder>/cache/repos/<toil project>/<repo>`.**
  A wipe of the cache takes them. One is made when an Ask needs it, kept while the
  person's clone stays at the same commit (read from `.git` in plain file operations),
  and made again when that clone moves on. A fresh local clone takes a moment, since
  git hardlinks the objects.
- **The history is read from the person's clone, not Toil UI's.** Reading committed
  history touches no working file. The person's clone is always current, so the links
  don't wait on a re-clone. Only the agent's tools are limited to Toil UI's clone.

## Rules from the code (a)

- **`git log --files` is one flag on the existing command.** No other command gives
  a commit's changed paths (principle 3). It runs `-m --name-status --no-renames`.
  Rename detection costs a whole history's worth of comparisons, so a rename is a D
  and an A. A merge keeps its record against the first parent: the files the merged
  branch brought in. It reads up to 32 MB of git's output. The plain log keeps the
  1 MB the contract records.
- **`classify run` and `classify prompt` take `--commits-file`**, the saved output of
  `git log --files`. The CLI composes the two the same way Toil UI does (stage the
  file, pass the path). Toil UI stages only the commits tied to the items it asks about.
- **Linking, by item key:**
  - A Jira-style key matches anywhere in a subject, any case, and not as part of a
    longer key. A merge's subject carries the branch name, so a key in a branch counts.
  - Azure DevOps matches `AB#<id>`.
  - GitHub matches only a closing keyword (`Fixes #41`) in a commit of the issue's
    repository, since a bare `#41` is as often a pull request.
  - Any item also gets the merge commit of each linked pull request.
  - An item keeps at most 20 commits.
- **Three code signals, `signal:code-config`, `signal:code-prefix` and
  `signal:code-new-files`, tried in that order, after the ticket signals and before
  the parent.** They are toil's built-in signals, so they follow the scheme's
  `signals` switch, and `flow`, which has it off, doesn't get them. The ledger's
  source format already allows `signal:<name>`, so an older toil reads these lines.
  Each maps to the scheme's own category by id:
  - upkeep: `ktlo`, `debt` or `productivity`
  - a fix: `ktlo` or `defect`
  - new work: `feature` or `new`
  - With none of those, the signal says nothing.
- **Config only means every path is a lockfile, a dependency manifest, CI or tool
  config.** Manifests (`package.json`, `go.mod`, `pom.xml`) count, because a
  dependency bump touches them. A change that also touches one source file is not
  config only.
- **Prefixes decide only when the commits agree.** A `feat:` and a `fix:` on one item
  say nothing. A `(deps)` scope is upkeep whatever the type. `refactor`, `perf`,
  `docs`, `test` and `style` have no clear kind and say nothing.
- **New files point to feature work only with no fix or upkeep commit beside them.**
  A new source file outside tests, docs and config counts. A fix that adds a helper is
  a fix.
- **Every verdict reports its commits (`code`) when commits were given:** `null` for
  none (decided from the ticket alone), absent when no commits file was given (the
  code wasn't read). Principle 12.

## The agent (b)

- **The code tools are Toil UI's own `ToolSpec`s, not the adapters' built-in file
  tools.** `code_files`, `code_read`, `code_search` and `code_commits` run in Toil
  UI's process on the same in-process server as its other read tools. Every adapter
  keeps `tools: []`, no shell and no network, and the clone limit is Toil UI's own
  code (realpath inside the clone, never `.git`), the same on Claude, Codex and
  Copilot.
- **There is no diff tool.** toil's `git diff` reads the working tree, not a commit,
  and the prompt already lists each commit's files with their status. `code_read` and
  `code_search` read the code as merged. A commit's diff would need a `git show`
  command in toil, which this PR leaves out.
- **Only Classify's Ask gets the code tools so far.** Tune's prompt is about the
  scheme, not items. The Ask pane and assignments keep their tools as they were.
- **There is no write setting.** A default-off switch would cost a settings field, a
  test and a screen for something that does nothing yet. The decision is recorded
  here and in #697.

## From the code on screen (c)

- **How it was decided gains From the code**, counted from the code signals. It's a
  dash, "not read yet", when no repository was read (principle 12). The verdict
  chip's hover says "Decided by the code".
- **An agent's suggestion says what it was decided from.** It's "It read the code
  behind this item", or "No code is tied to this item, so it decided from the ticket
  alone", from the server's `withCode` list. It sits behind the row's (i), not on
  the row (principle 11).

## Not done here, and why

- **CLAUDE.md and the `code-intelligence` skill weren't edited.** The session's auto
  mode refused edits to them as changes to the rules that steer agents. The sentences
  meant for them:
  - CLAUDE.md, No Executables, git: "`git clone` copies only a repository already on
    this machine and refuses a URL, so Toil UI's own clones come from the person's own
    git, with no token and no network (the maintainer's call, 2026-12-07, #692)."
  - CLAUDE.md, Layout, `ui/`, after "Each agent run starts that agent's own CLI
    through its SDK (#251)": "with its built-in tools off (`tools: []`) and only Toil
    UI's own read tools; research tasks, starting with Classify's Ask, also get
    read-only code tools over Toil UI's own clones of the toil project's repositories,
    never the person's working copy and with no network, and an agent that writes code
    stays a later, default-off setting (the maintainer's call, 2026-12-07, #692)."
  - `code-intelligence`: "Toil UI's code tools (#692) are the welcome kind: pure-JS
    file listing, reading and text search over Toil UI's own clone of a repository,
    for its research agents, read-only and confined to that clone. They are search
    and file reads, which agents already do well, not code analysis, and add no
    dependency."
  - The `secrets` skill needs no change: no token reaches git on any path this PR adds.
