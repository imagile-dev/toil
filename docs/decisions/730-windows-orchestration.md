# Agent orchestration on Windows (#730)

- **Codex implements and verifies on Windows, inside its AppContainer sandbox.** A task's
  `--config` overrides add `windows.sandbox="mxc"` on Windows (`CODEX_WINDOWS_SANDBOX` in
  `ui/server/agents/codex.ts`), only for a task in a worktree. The permission profile is
  the same one macOS gets. `mxc` is the one of Codex's three Windows sandboxes that can
  refuse a path for reading without admin rights: `unelevated` refuses to start with a
  deny-read profile, and `elevated` needs an administrator's setup.
- **What was checked live, with codex-cli 0.172.0 on Windows 11:** first with `codex
  sandbox`, then inside real `codex exec` turns with Toil UI's exact overrides and
  `approval_policy="never"`, then from the board through Toil UI's own adapter (Plan,
  Investigate, Implement and Verify on sandbox items). Inside the sandbox:
  - writes outside the worktree and its temp folder were refused, and so was `apply_patch`
    to a path outside the worktree;
  - every denied path was refused for reading: `~/.toil`, the data folder's secret,
    database, assignments and `agent.json`, Toil UI's own Codex home and its linked
    `auth.json`, the person's `~/.codex`, another Toil project's worktree and clone, the
    Windows credential and DPAPI folders, the browser profiles, the GitHub CLI's folder,
    `~/.ssh` and `~/.azure`;
  - `CredRead` of a probe credential made for the test, `git credential fill` for a probe
    host stored through git's own helper, and `gh auth token` all came back refused or
    empty;
  - no variable holding a token reached a command; only Codex's own per-call `CODEX_*`
    names were there.
  The probe credentials were deleted afterwards.
- **It fails closed.** Without the `windows.sandbox` key, Codex refuses to start a turn
  under the profile ("refusing to run unsandboxed"); with a value it doesn't know, it
  refuses to load its config. Neither runs a command unsandboxed, so no CLI version gate
  was added: a CLI too old for `mxc` stops with its own error.
- **Under `mxc`, `TEMP` and `TMP` are the AppContainer's own folder**, not the task's
  temp folder. Both are writable to the run, and nothing else changes.
- **Claude still doesn't implement or verify on Windows**: Claude Code's sandbox runs on
  macOS, Linux and WSL2 only, by its own docs. Linux stays refused for both until it is
  checked there; this issue left Linux out of scope.
- **The Codex runtime now gets the host's platform** (`codexRuntime({ platform })` in
  `ui/server/agents/host.ts`), so a host told it runs on one OS builds that OS's
  overrides.
- **Codex says it needs a step when its sign-in can't be used** (`codexSignIn`). A
  sign-in kept in the OS credential store (`cli_auth_credentials_store = "keyring"`) is
  stored per Codex home, so Toil UI's own Codex home can't use it (seen live: `codex login
  status` says signed in in the person's home and not in a second one). Settings and the
  Send to agent form now say so before a run, with the fix the run's error gives, instead
  of calling Codex ready.
- **Task branch and folder names are capped** (`TASK_BRANCH_MAX`, 64 characters, in
  `src/core/task-branch.ts`; `TASK_FOLDER_MAX`, 32, in `ui/server/git.ts`), with an
  8-character hash of the whole key when cut. Git for Windows could not make a worktree
  for a long item key: a branch name past what a ref file may hold, and a worktree path
  past 260 characters ("'$GIT_DIR' too big"). The cap also changes the branch `toil
  projects steps plan` names for such a key, which never worked on Windows before.
- **Every git call turns on `core.longpaths`** (`GIT_SAFE_GLOBALS` in `src/core/git.ts`),
  so a deep repository's files check out under a data folder that is itself deep. It is
  a no-op off Windows.
- **A renamed Toil project's worktrees keep working on Windows.** Git for Windows marks a
  worktree's `.git` file hidden, and Node can't overwrite a hidden file (EPERM); the move
  failed silently and the next step lost the task's folder. The file is now removed and
  written again, and a failure to write it is no longer swallowed.
- **`ui/scripts/dev-real.mjs` points git at the person's own global config**
  (`GIT_CONFIG_GLOBAL`) under its scratch home, so cloning and pushing use their
  credential helper as Toil UI does outside it.
- **Not done here, for the maintainer:** CLAUDE.md's Layout says Claude and Codex can be
  held to the sandbox "on macOS"; with this change Codex can on Windows too. CLAUDE.md's
  list of the flags toil's git runner sets doesn't name `core.longpaths`.
