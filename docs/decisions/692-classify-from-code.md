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

The maintainer's later call (2026-12-07, through the coordinating session): Toil UI's
server may run git itself, and may clone over https from a remote of an adopted toil
project, on a press that shows the URL first. #704 asked the question; this PR answers it.

- **Toil UI's server runs git, for `clone` only, through toil's own runner.**
  `ui/server/git.ts` calls `createGitRunner` from `src/core/git.ts`, so the hardening is
  the same code, not a copy: git's absolute path, no shell, a fixed subcommand list,
  `--` before the URL and folder, an env allowlist with no token, no prompts, hooks,
  fsmonitor, submodules and git-lfs off, and `protocol.allow` for https and local
  folders only. `check:package` lists `src/core/git.ts` beside the npm installer as the
  only modules the server bundle may spawn from.
- **toil's `git clone` command is dropped.** It existed only so Toil UI could clone
  without a spawner of its own. Toil UI no longer needs it, and dropping it means no
  agent can make a clone through MCP or the API at all. Its bounds exception,
  `git.clone-source`, goes with it. The person's own `git clone` or `gh repo clone`,
  then `toil projects add-repo`, is still the CLI's path.
- **https clones only on a person's press, only from an adopted toil project.** The
  Classify page offers Clone for a repository with no clone on this machine and an
  https remote in a toil project under `~/.toil/projects/`. The line shows the exact
  URL. The server checks again before git runs:
  - the toil project is adopted (403 otherwise, with `toil projects import` as the fix);
  - the URL is one the toil project records (409);
  - it's https with no user or password in it (400).

  toil already strips userinfo from a toil project's remotes, and the refusal never
  repeats a user or password the page sent. A remote from a checked-in or listed toil
  project is never offered, which keeps principle 9's "only what the user pointed it
  at": an adopted toil project is the person's own choice.
- **Credentials are git's business.** git's credential helper, from the person's
  global config, answers for an https remote. Toil UI never holds, passes or writes a
  token, and git's error text has any URL userinfo cut out before it's shown.
- **A press clones beside the old clone and swaps it in only once it worked**
  (`<repo>.new`, then a rename). A failed press leaves what was there. A clone made
  from a remote is never refreshed on its own: only a press goes to the network.
- **The clone from the person's clone has no network.** It's made from the path `toil
  projects add-repo` recorded. git copies committed history only, never the source's
  config, hooks or working files.
- **git-lfs's filters are off for `clone` and `pull` (`GIT_SAFE_NETWORK`).** git-lfs
  is a program of its own and fetches from a server. Large files arrive as their
  pointers, and the skills marketplace clones get the same.
- **Toil UI's clones live under `<data folder>/cache/repos/<toil project>/<repo>`,
  and #697's board-task worktrees will go under `cache/worktrees/<toil project>/<repo>/<task>`**
  (`cloneFolder` and `worktreeFolder` in `ui/server/git.ts`). A wipe of the cache takes them. One is made when an Ask needs it, kept while the
  person's clone stays at the same commit (read from `.git` in plain file operations),
  and made again when that clone moves on. A fresh local clone takes a moment, since
  git hardlinks the objects.
- **The history is read from the person's clone, not Toil UI's.** Reading committed
  history touches no working file. The person's clone is always current, so the links
  don't wait on a re-clone. Only the agent's tools are limited to Toil UI's clone. A
  repository with no clone of the person's has its history read from Toil UI's own,
  once a press has made one.

- **Only an adopted toil project is read from the code at all** (the review on #703).
  A checked-in or listed toil project's `path` names a folder someone else wrote down,
  which could point the agent at another of the person's repositories. So none of its
  repositories is read, copied or cloned, and its note names `toil projects import`.
  The remote press was already gated the same way.
- **Clone and worktree folder names can't collide.** A name that had to change to fit
  a file system (`a b`, `a/b`) gets a short hash of the original, so `a b` and `a-b`
  never share a folder.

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
- **`code_search` matches plain text, not a regular expression** (the review on
  #703). The agent's pattern would run on the server's one thread, where a
  backtracking one, which repository text could talk the agent into sending, stalls
  every route and Cancel with it. Globs are matched by a small
  non-backtracking matcher (every state at once, never a regular expression), so time grows
  with the path times the glob whatever the wildcards; a glob is capped at 200 characters.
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

## Rules this PR changed

The person running this session allowed these edits (2026-12-08):

- `check:package`'s `SPAWNERS` names `src/core/git.ts` beside `ui/server/agents/install.ts`.
- CLAUDE.md:
  - principle 9 notes the https clone from an adopted toil project;
  - No Executables' git entry names Toil UI's server as a caller of the runner;
  - Layout's `ui/` paragraph names the second spawner and the agents' read-only code tools.
- The `code-intelligence` skill counts Toil UI's code tools as the welcome kind.
- The `secrets` skill needs no change: no token reaches git on any path this PR adds.
