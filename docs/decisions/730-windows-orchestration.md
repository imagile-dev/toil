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
- **Claude implements and verifies on Windows with no sandbox** (the maintainer's call,
  2026-12-21, given while driving this work and posted on #730 with its results; it
  changes the issue's "inside an enforced sandbox" for Claude): Claude Code's sandbox runs on macOS, Linux and WSL2 only,
  by its own docs. Defaults taken for it, to review:
  - **Windows and Claude only.** macOS stays sandboxed, Linux stays refused for every
    agent, and Copilot stays refused everywhere. Codex on Windows keeps its sandbox.
  - **A second switch of its own**, "Let Claude build and test without a sandbox", per
    Toil project, off by default, set only from Settings like the sandbox switch, rather
    than reusing "Let an agent build and test in a sandbox", whose words would no longer
    be true. Each run still needs the consent press, and that screen shows what the
    commands can reach.
  - **What still holds, seen live** on Claude Code 2.1.322 with Toil UI's options and no
    `sandbox` key: Write and Edit only under the worktree and its temp folder (a Write
    outside and an Edit of the clone were refused), Read refused under the denied paths
    (Toil UI's data folder) however the path's letters were cased or its slashes written,
    the env allowlist, and Claude Code's env scrub (a dummy `AWS_SECRET_ACCESS_KEY` given
    to Claude Code didn't reach a command).
  - **What doesn't, by construction:** the Bash tool runs as the person. Its commands
    can read and change anything their account can: `~/.toil`, Toil UI's data folder and
    its machine key (so a command can call Toil UI's server as the person, and "writes
    only on a person's press" no longer holds for that run), other agents' sign-ins, the
    Credential Manager, `git credential fill`, `gh auth token`, and the network. These
    were not probed live on purpose: a probe that worked would have put a real token in
    the run's log. The docs, the switch's note and the consent screen say so.
  - **Live from the board** on a sandbox item, with the switch on: Claude's Implement
    changed the code and its test and ran `npm test` (11 of 11 passing), and Verify then
    ran the tests again and checked the change's scope; only those two files changed in
    the task's copy.
  - **The prompt says so too.** A bare run's rule 8 no longer tells the agent its
    commands are sandboxed: it asks it to hold them to the task's folders itself and keep
    off toil's and Toil UI's files and every sign-in. It's a request, not a fence.
  - **Both switches are needed** for a run with no sandbox: the sandbox switch says
    whether agents may run the project's commands at all, and the second one whether
    Claude may do it with nothing holding them. Making the second stand alone is the
    other choice.
  - **Reads are not held to the worktree**: the file tools change files only there, and
    read anything but the denied folders, as the macOS sandbox does. Principle 2's text
    says so.
  - **Principle 13 names the exception too**: it says a setting never loosens the rules
    that keep a team safe, and the no-sandbox switch does, so it now points to principle
    2's exception. Principle 2's "an agent never sees a secret" was left as it is; a run
    with no sandbox can reach one through its commands, which the exception and the
    consent screen say.
  - **The caps need no migration**: task worktrees (#735) haven't shipped in a Toil UI
    release, and `src/core/task-branch.ts` isn't in a toil release either, so no folder
    or branch named before the caps exists outside development, on any OS, and `toil
    projects steps plan`'s branch for a long key changes for nobody.
  - **A rename that can't point one task's copy at the new folder says so and points
    the rest**, instead of stopping halfway (`moveProjectCode`'s `warn`, shown with the
    rename's other problems); a `.git` folder an agent's command left is replaced too.
  - **Copy every run shares no longer says "inside a sandbox"** (the drawer's run
    details, the consent refusal): it points to the screen before the run, which says
    which it was.
- **Claude Code's permission rules were never matched on Windows** (found live): a rule
  written `/C:/…` matched nothing, so on Windows a Write inside the worktree was refused
  and a Read of a denied file allowed. Rules now write the drive as Claude Code matches
  it, `//c/…` (`rulePath` in `ui/server/agents/claude.ts`). macOS rules are unchanged.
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
  projects steps plan` names for such a key on every OS; that helper is not in a toil release yet, so no one relied on the old name.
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
- **CLAUDE.md** now says Codex is held to its sandbox on Windows too, names Claude's
  unsandboxed exception in principle 2, principle 9 and the Layout, and lists
  `core.longpaths` among the git runner's flags.
