---
title: Setup, settings and sync
description: "The setup and New Toil project wizards, what Toil UI reads from each tool, its Settings pages, syncing and the local cache, its themes, its limits and its command-line settings."
lead: "The two setup wizards, what Toil UI reads, every Settings page, how syncing works, and the limits it keeps to."
---

# Setup, settings and sync

## What it changes

Toil UI reads through toil with your own connections and Toil projects. It changes something only when you press for it:

- **A tracker**, through toil's own command and behind the connection's `writes` setting: a card dropped on another Board column (a status change), **Add to the board and move**, a proposal's **Apply**, Sort's **Apply** (`categorize`), the refinement label, and a hidden blocker's **Link in Jira** or **Link in Azure DevOps**.
- **toil's own connections and Toil projects**, from the setup wizards, the settings pages, and a Toil project's name and description edited in place. Sort choices and **Save diagram** write only toil's own files on this computer.
- **A task's branch**: **Commit** and **Push**, each a press of its own ([Sending work to an AI agent](https://imagile-dev.github.io/toil/docs/ui/assign/)).
- **Its own data folder**: the worklog's pages and the notes you add. It writes a page anywhere else only when you export one.
- **Imagile's feedback form**: a report you wrote, only when you approve it.

toil's beta commitment to stable commands, flags and output doesn't cover Toil UI: its screens, and its server's HTTP API, which is internal to the package, can change from one beta to the next.

## The sample

`toil-ui --sample` serves the sample Toil projects and the scripted agent that
[the site's Toil UI page](https://imagile-dev.github.io/toil/ui/) runs on, with
nothing connected to a tracker. Every sample Toil project's items can be planned,
refined, built and checked by the scripted agent. Applying a rewrite (`jira issue
update`, `github issue update`) is kept in the sample and read back over the item until the sample closes;
any other proposal is played as applied with nothing run. Either way nothing leaves
the computer, and the card says so.

## The setup wizard

For someone new to AI, toil and Toil UI, `#/setup` walks through setup one question a screen, with Back and one Next button, which stays disabled until the page is done (an optional page has a "Not now" choice), and a "Step 3 of 7" line, whose bar moves on for each tool while they are linked. A step with nothing to ask is left out, of the count too: linking when no tool was picked, and the Jira fields when no Jira is linked or no Toil project was chosen. It opens from **Set it up step by step** on the first run, from **Set up toil, step by step** in the command palette, and by its own address.

1. **Welcome** shows what setup does in three pictures (link your tools, make a Toil project, see your work) under the theme's own scene, and says that Toil UI changes your tools only when you press a button: a link you make allows that, and a switch turns it off at any time. Step 4, where the link is made, shows **Make read only** beside it; after that it is the switch on its card in Settings, Connections.
2. **An AI agent (optional)** comes first, so it can explain the rest. It is the AI agent page's own Install dialog and Save, with each agent a picture card: a grey one isn't ready, and Install is on its card. A line says that it only reads and suggests and never sees your login; its (i) adds that it uses the subscription you already have, so Toil UI stores no key. Choose "Not now" and every later step is what it always was, with one small line, "Set up an AI agent to get explanations here", that brings you back here and then returns you to where you were.
3. **Which tools do you use?** shows a tile for each area toil can connect to, from the server's own registry: GitHub, Jira, Azure DevOps, Bitbucket, Confluence and SonarQube first, the rest under **More tools**. A tool you already have a connection to says so. **I'll add tools later** moves on with none.
4. **Link your tools** takes each chosen tool in turn with the same form as Settings, Connections: the settings in text boxes under plain names (Address, Access token, Environment; toil's own name for each is in its (i)), and the login in a masked box that goes to toil's own `connections login` path and the OS credential store, as it does in Settings. The wizard never keeps it, and no AI agent, guide or suggestion ever sees it. The form asks **Let Toil make changes?** (writes, in toil's words), with yes chosen to start with (the maintainer's calls, 2026-12-14, #697, and 2026-12-24). Once it is saved, the screen says what the link may do ("Changes are allowed through this link", and "Every change still waits for your press") beside **Make read only**, which runs `toil connections writes <name> off` in one press and asks nothing; a connection you already had says it in one line, "Already linked. Can only read." or "Can make changes.", with its address, kind and login state under **About** its name (a missing login stays on the line itself). With several tools, a small "Tool 1 of 3" sits beside the heading. **Test the link** runs `toil connections test`.
5. **Your Toil project** creates one (`projects init`, an optional repository with `projects add-repo`, then `projects link` for each tool set up) or links the tools to one you already have, with one button ("Link 6 tools") and the tools listed under it. When Jira is among the tools, an optional **Jira project key** field goes with it: inside the create panel after the folders, or above the Link button when linking an existing Toil project. The key goes on the Jira link as `--set project=KEY`; what leaving it empty means is in an (i) tooltip (no Jira issues are read unless the Toil project already names a Jira project). For an existing Toil project the step reads `projects show` first: if it names a Jira project it shows "Reads Jira project PAY" (or "Reads a Jira project per repository") instead of a field, since typing over a key is refused without `--replace` and would drop the Jira link; if the read fails it shows no field.
6. **Let toil learn your Jira fields (optional)** is Settings' Find the fields. When the Toil project names no Jira project, it also saves the key it sampled from (`projects link <toil-project> jira --set project=KEY`, never `--replace`), says so before the press, and lists the result as "Jira project key". A per-repository map counts as naming one, and nothing is saved if the Toil project could not be read.
7. **All set** is as big as the welcome: the theme's crew, **Open your Toil projects**, and one line, "Still to do, whenever you like", with a button back to each step put off. It says what was set up, each link with whether changes are allowed through it or it is read only (as `connections list` last read it, and nothing when that wasn't read), and offers **Sync now**.

### The guide

Once an AI agent is ready (installed, its program found, and chosen here or in Settings), the Tools, Link, Toil project and Jira fields steps show a guide beside the step: in the margin from 1376px wide (its title and starter questions, the rest opening on a press), and below the step behind **Ask the guide**, closed, on anything narrower. Each step offers starter questions ("Which scopes does my token need?", "Where do I find my Jira site name?", "Cloud or Data Center?", "What is a Toil project?", "What does Sprint mean here?") and a question box labelled **Ask a question (never paste a token here)**. The chat is kept as you move between steps.

It is a guide, not an operator. The server gives it its own prompt (`ui/server/agents/guide.ts`) and three read tools: `docs_list` and `docs_read`, which read toil's own skill pages for the tools you chose (the pages the MCP server serves as resources, embedded in the server), and `connection_scopes`, which says what a tool's token needs. Once a Toil project exists it also gets toil's live reads for it; it needs no sync and no Toil project before then. What it is told is built on the server from three places and no others: the wizard's whitelisted state (the step, the tools ticked, the one being linked, a Cloud or Data Center choice and the address the form composed, with no login or query in it, and the Toil project's name), `connections list` run read-only (name, tool, address, writes, and its token state (saved, from an environment variable, missing, or not needed for a connection that takes no secret, such as a SQLite file), never a value), and the docs. A change it suggests comes back as a card with the command it would type and **Run this**, which runs it through the same config call the wizard's own buttons use, after the page checks it again; only `connections add` (with plain `--set` settings, no login), `projects init`, `projects add-repo` and `projects link` are offered a button. Its answers are not in the worklog, which is about work.

**No secret reaches it.** The connection form reports only what it would send as settings (a form's `submission`, which holds no secret by construction), and the wizard whitelists `deployment` and the address from them. A message is checked before it is sent, three times over, by the same function (`looksLikeSecret`, `ui/src/guide.ts`: toil's own `checkSecret()` paste check on the message, each word and each pair, the usual credential prefixes such as `ghp_`, `github_pat_`, `ATATT`, `glpat-`, `xox` and `AKIA`, a `Bearer` header, a JWT or private key, an address with a login in it, `password:` and `token=` with a value, and one long key-shaped word): in the panel, in the page's client, and at the server's route, which refuses it before it reads another field, and again in the host before the connection list, the agent, the usage ledger or the worklog is touched. A refused message is cleared, never kept, logged, audited or echoed, and the notice says: "That looks like a token. Type it in the masked box in the step instead; the guide never needs it." Nothing is stored in the browser: closing the tab ends the chat.

The wizard keeps its progress in the page only; it adds no config key. Connections it saved stay saved if you close the tab. Every change is one of the commands in the allowlist Settings uses, so each is in toil's audit log as `toil-ui`.

## The New Toil project wizard

`#/new-project` is a separate, short wizard for the one job of making a Toil project, so nobody who already has their tools set up lands on "Step 5 of 7" of the first run. It looks and behaves like the setup wizard (a "Step 2 of 4" line, Back, one primary button that stays disabled with a plain reason until the page is done, and a **Not now** on each optional page) and has no AI agent guide. The **New Toil project** buttons (the Toil projects page, Settings, the first-run checklist), the command palette's **Create a Toil project**, and the old addresses `#/setup/project` and `#/settings/projects/+new` (which are rewritten to it) all open it.

1. **Name it**: a name (lowercase letters, digits and single hyphens, not already taken) and an optional description.
2. **Where does it live? (optional)**: two cards, **In folders or repositories**, with a box for each, or **Not now**.
3. **Which tools does it use?**: a tile for each tool link you have, each tool's main one chosen, one per tool, or **Not now**. Each says whether the link can make changes or can only read, and either kind can be chosen (#697). When a Jira link is chosen, an optional **Jira project key** field sits under the tiles, with what leaving it empty means in an (i) tooltip.
4. **Create it**: a summary and one **Create `<name>`** button, which runs `projects init`, `projects add-repo` for each folder, then `projects link` for each tool (the Jira link carrying `--set project=KEY` when a key was typed), never with `--shared`, and says what it is doing as it goes. A folder that fails does not undo the Toil project: it is listed with a **Retry**. Then a picture and its colours to choose for it, **Open `<name>`**, and **Name your Jira fields** when Jira was linked. With changes turned off the button stays disabled and says so. The wizard keeps its place in the page only, as the setup wizard does.

## What it reads

Each dashboard reads its Toil project the way `toil projects show` describes it: the
Jira project, the Azure DevOps project and pipelines, the GitHub repositories and
project board, and the OpenShift namespace of each environment. A Toil project's GitHub
repositories are the `github` section's `owner` and `repo` (one value, or one per repo
name), plus its `repos` remotes on github.com or on the host of a repository the section names, and each is read on its own
with `owner` and `repo` passed explicitly (`src/github-repos.ts`); a repository that
couldn't be read gets one muted line where its gap shows: "pull requests not read" on the Code reviews page (linking to the failed call), "work items not read" on the board. The same goes for the other
areas' per-repo values: a Jira `project`, a Bitbucket `project`, `workspace` or `repo`,
and an Azure DevOps `collection`, `project` or `repo` given as an object of repo name to
value are each read once per target (one Jira search per project, work items per Azure
DevOps project, pull requests per repo) with those inputs passed explicitly
(`src/targets.ts`; a pipeline is tried in each Azure DevOps project in turn, and a repo name the section leaves half-named is shown as not read), because Toil UI has no repo folder for toil to pick one from; a section
with plain values sends the calls it always did. Only GitHub's remotes are read for more
targets. A GitHub section with no `projects`
reads each repository's own issues, open and closed, as its work items, with the
history of every open one and the 50 most recently closed in each. Pull
requests are read from every code host the Toil project names (GitHub, Bitbucket Data
Center and Cloud, Azure DevOps Server and Services) with `pr list`, then `pr get
--include reviews,checks,commits,files` for every open one and the 20 newest closed or
merged ones (of each GitHub repository), and mapped to OWI 0.2 changes; a GitHub repository's CODEOWNERS is read
with `github repo file` when an open pull request has no reviewer. Every call runs
in-process through `@imagile-dev/toil/api`, read-only, and toil's audit log
records it with `via: "api"` and `caller: "toil-ui"`. A call that fails shows on
its own panel with toil's message and fix.

For Jira, `jira issue fields` runs first (it asks Jira nothing) and lists the custom fields the connection registers. Each search then sends `moreFields`, never `fields`: toil adds them to the standard search fields and the connection's registered custom fields, so those come back whether or not the list could be read. `moreFields` names what `mapOwi` reads that search leaves out (`JIRA_OWI_FIELDS`: description, resolution, due date, original estimate, parent, sub-tasks and links), what a split by version, component, parent, link or date reads, and the field each of the Toil project's `fields` pointers, `dimensions` and classify field names, by id once the connection registers it (`jiraMoreFields`, `ui/src/load.ts`). Search returns a registered field under its name, so each issue gets every registered field's value copied back under its id (`withFieldIds`) before mapping; a Toil project's override by id, the sprint history and acceptance criteria all resolve. Because the search's input changed, the first sync after upgrading reads each Jira project in full once.

Jira and Azure DevOps are read for their open items plus anything changed within
the read window: the retention period, but at least 6 weeks (42 days), so the
longest view stays whole. A closed item older than that isn't read, and so isn't
in any view.

## Toil's configuration

The Settings pages manage what `toil connections` and `toil projects` manage, by
running those commands through `@imagile-dev/toil/api`, never by editing a file:

- **Connections:** a card for each, which leads with its tool and has a switch
  for whether it can make changes and a **Test** button. Its menu holds **Update
  login** (`toil connections login`), **Make default**, **Where its settings come
  from** and **Remove**. **Add a connection** starts from a tile for each tool. A secret goes from a
  password field to toil, which keeps it in the OS credential store; the page
  clears the field, and it is never logged, stored by Toil UI, or sent back.
  A note under the field says how many characters it holds and what trimming
  removes, never the value. The same paste checks as the CLI's run, in the
  CLI's words: a line break (or, for a token, a space) in the middle is
  refused, and quotes or a `Bearer ` / `token ` prefix ask Remove it or Keep
  it before anything is saved.
  On a Confluence Cloud connection, where a Jira Cloud connection on the same
  site holds a token, the add and Update login forms ask **Which API token?**:
  **A token of its own** or **Reuse <jira>'s token**, which hides the token box
  and stores nothing. The add form starts on reuse; the login form starts on
  the connection's own token when it has one. The page answers toil's
  `borrow:apiToken` question either way.
  The form asks whether Toil may make changes there, with yes chosen to start with
  (the maintainer's calls, 2026-12-14, #697, and 2026-12-24), and what it saved is shown
  with **Make read only** beside it, which runs `toil connections writes <name>
  off` in one press and asks nothing (Set up this repo shows the same switch for
  a connection it adds). Every change still waits for your press. The
  switch on a connection's card does the same at any time: it asks first, and
  moves only once the change is made. Turning changes back on asks you to type the
  connection's name, as the CLI does. On a connection made by `TOIL_*` env vars
  alone the switch is off limits, and the card says it was set outside Toil UI.
- **Toil projects:** create one, add a repository, link an area, name a field, and
  show and check any of them. A Toil project's name and description are edited in place
  from its row on the Toil projects list and its dashboard, through `toil projects describe`. The list has **New Toil project** (`#/new-project`) and an edit page for each (`#/settings/projects/<name>`, a tile a setting; `…/<section>` opens one). A link to a connection with writes on is yours to make
  here (#697): the server passes the person at the page to toil as the call's `person`, and the New Toil project wizard says
  beside each connection whether changes are allowed through it. toil still refuses that link over MCP, and through its API
  when no person answers for the call.
- **Board moves:** the one setting here that is Toil UI's own and not toil's, **Apply board moves when I drop a card**, kept in this
  browser and on by default (see **Board moves** under the board). It changes nothing by itself; it decides whether a drop on the Board asks toil to change a status.
- **Bounds and time limit:** toil has no command for these, so they are under
  Settings, General, **Advanced**, shown read-only.
- **Usage:** an admin screen under Settings, General, **Advanced**, in a section of its
  own (`#/settings/general/usage`; the old `#/settings/usage` and `#/settings/agent-usage`
  addresses land there, and the palette finds it as **Usage**). Its dashboards are read only
  once that section is opened. It shows how toil is used on this machine, from `toil audit stats`, which
  reads only toil's local audit log. It opens on a one-line summary of calls, failures and changes, without Toil UI's own background calls but with the changes a person made from Toil UI (its writes, read from the audit log's `caller: toil-ui` lines, #685); behind **More detail** are calls per day, the split between Toil UI, the
  CLI and MCP, the commands used most, the ones that fail most with their top
  error code and its usual fix (and, on request, their recent failures from
  `toil audit list`), and the commands nothing called. It needs a toil with
  `audit stats`, newer than 0.1.0-alpha.3; with an older one the page shows toil's
  error.

Every change is an explicit action, runs the command's own checks, and is in
toil's audit log as `caller: "toil-ui"`. The page can run no other command on this
path, and never a tracker write. Adding or changing connections needs a toil
newer than 0.1.0-alpha.2; with that one, use the CLI.

## Sync and the cache

The dashboards read from a local cache, which a sync fills. Press **Sync now** in
the Sync panel at the foot of the page. The sync makes the same toil calls the
dashboards make, for every Toil project, and stores the answers. The work items go
through toil's Open Work Item mapping, with their status changes and the pull
requests, builds and deployments that name them.

- **Nothing moves while it runs.** A running sync shows as a small card over the lower corner of the window (along the bottom edge on a phone), with the theme's loader inside it, never in the page itself, so the page you are reading stays where it is.
- **Incremental.** After the first sync, Jira and Azure DevOps searches, and a
  GitHub repository's issues, ask only for what changed since the last good sync (`updatedSince`, five minutes early in
  case the clocks disagree), and the GitHub board marks the issues whose
  `updatedAt` moved. Only those items and their histories are fetched again.
  Pull requests, builds, deployments and iterations have no "changed since" in
  toil, so they're read again each time, bounded as the dashboards bound them.
  Once a day, the Jira and Azure DevOps searches are also sent whole (ids only
  where toil can), and an item they no longer list is dropped; if that listing
  fails, the changes are kept and the next sync tries it again. Per-item calls
  (histories, pull request gets) run 4 at a time across a Toil project.
  Azure DevOps histories come from the project's revisions feed, read from the
  watermark; an item is read on its own when the feed doesn't hold all of it.
  Azure DevOps records a link added or removed without moving the item's
  changed date, so the sync also reads the project's link feed from the
  watermark and reads both ends of each changed link again; if that read fails,
  it reads every Azure DevOps item again, and it does so once a day anyway.
- **Every page.** Each call follows `meta.page.nextCursor` to the end, up to 200
  pages, and fails that source, saying so, rather than keep part of a listing.
- **Each source on its own.** Each area a Toil project reads (Jira, Bitbucket, Jenkins,
  OpenShift and so on) is a source with its own state. A source that fails shows
  toil's message and fix in the Sync panel, and keeps its last good data, marked
  stale. The other sources and Toil projects aren't touched. The next sync asks it
  for everything since its last good sync, so nothing is missed.
- **When.** The line under the header says when the data was synced. The panel
  says when each Toil project was synced, and shows a running sync's progress
  (requests, pages and retries, from toil's own progress events).
- **Where.** The cache is one SQLite file, `cache/toil-ui.db` in the data folder,
  through Node's built-in `node:sqlite`, so there's no native module. While Toil
  UI runs, its write-ahead log (`toil-ui.db-wal` and `toil-ui.db-shm`) sits beside
  it, and closing folds the log back into the file. It holds
  ticket content, so it stays on this machine and is readable by your account
  only. The earlier briefings (#395) are kept in the same file, the newest 100 per Toil project,
  and a sync never rewrites them.
- **For how long.** A Toil project's synced data (responses, items,
  transitions, change refs, worklog facts and each source's state) expires together, once the
  last sync that saved data for it is older than the retention period (30 days by default),
  at start and after each sync. A sync that fails doesn't keep old data alive. Worklog facts that no
  sync produces any more go about 1.25 times the retention period after they were last seen. The rest
  goes when it is that old itself. The retention period
  also sets how far back closed Jira and Azure DevOps items are read, with a
  floor of 6 weeks (see What it reads). An earlier briefing goes once
  it is older than the retention period, and with its Toil project when toil no longer
  has it.
- **Wiping it.** **Wipe the cache**, under Settings, General, **Advanced**, deletes it after asking
  first. `toil-ui wipe` does the same from a terminal, once `toil-ui` has
  stopped: a running Toil UI holds `toil-ui.lock` in the data folder, and the
  command refuses while it does. Your trackers are never touched. The next sync fetches everything again.
- **Deleted tickets.** An item deleted in its tracker, or moved out of its
  project, is dropped within a day by the whole listing a Jira or Azure DevOps
  sync does once a day, since an incremental search only returns items that still
  exist. So is an item closed longer ago than the read window. A GitHub issue
  stays until the retention period ends or you wipe the cache.

The page can run only the reads the dashboards make: `projects list`, `projects show` and `jira issue fields` (which asks Jira nothing), and each area's search, history, pull request, build and deployment reads.
Any other command is refused before it reaches toil, and a change to a tracker is
never made from the page. The worklog's own calls are made by the server, never named
by the page: `toil audit list`, read-only, to see whether a proposal was applied, and
`toil util encode` for an export you asked for.

## Themes

Five built-in themes: Crate (the default), Harvest, Starship, Realm and Sprawl. A theme
name Toil UI doesn't have, from an address, this browser or toil's setting, opens in Crate. Pick
one from the palette, or under **Settings, Appearance**, where each theme is a card with its own scene and two more cards, each showing
the plain words beside the theme's, say how far it goes, both off by default (#552; the copy review of 2026-12-14 turned wording back off):

- **Themed wording:** the theme's own lede, eyebrows, dashboard notes, empty
  states and loading lines, and its names for a sprint, a board or an epic beside
  the real ones ("Campaign (Epic)"). Buttons, links, figures, ids, commands and errors
  read the same in every theme.
- **Themed agent voice:** the agent answers in the theme's register, a terse
  dockworker in Crate, a patient farmhand in Harvest, a ship's log in Starship, a
  dungeon master in Realm, a laconic netrunner in Sprawl. It changes phrasing only.

Every theme has a light and a dark scheme. **Light or dark**, three small windows in Settings, Appearance and a choice in the
command palette, picks one; System, the default, follows your operating system.

**Motion**, a row of cards under Settings, Appearance that show how much moves, is Full, Subtle or Off, plus Full, no effects for a theme with particles: Off is what reduced motion was, Subtle also turns the theme's particles off, and Full, no effects keeps the moments at full size without them (where Crate, whose particles start off, begins). The operating system's reduced-motion setting stops everything.

Every theme also has **theme moments**: a launch splash while the first read
runs, their own loading screens with the real progress and a rotating line of their own,
an entrance as a Toil project opens, a transition between its tabs, and a short moment when a
sync brings an item done, a build passed or failed, a blocker cleared, a pull request
merged, or a sprint's end. **Motion**, under Settings, Appearance, plays them in full,
subtly or not at all, and is off whenever reduced motion is asked for. Every loading
screen also carries a **toil tip**, one line with a Read more link, which **Toil tips on
loading screens** turns off. Waits under 300 ms show no loading screen at all.

The theme
is toil's own setting too (`toil theme set`, `TOIL_THEME` over it), which the welcome
menu follows: a pick here writes it, and Toil UI opens in it, except in a browser that
had a theme saved before the setting, which keeps it until the next pick. The other
choices are kept in this browser. Toil UI doesn't install themes from anywhere else: to ask for one, send a
feature request from **Feedback** or with `toil feedback feature`. A `themes/` folder
left in the data folder by an earlier alpha is not read, and Toil UI says so when it
starts. [Themes](https://imagile-dev.github.io/toil/docs/themes/) has the whole
story, the composed prompt included.

## Help and edit links

An **(i)** beside a term explains it in a sentence or two when you hover or focus
it, and pressing it opens the same words with a **Read more** link to the section
of these docs that says the rest. A **pencil** beside a configurable value (a
connection, a Toil project's sources, people, field names or work-in-progress limit,
the agent, the Codex rates) opens the settings page where it's set, at that value; it
only navigates. **Help** in the header is a menu with the docs for the view you're on,
**What's new** (below), **Notifications** (the bell's list), **Keyboard shortcuts** and
**Feedback**.

Where a screen uses an AI term (tokens and the context window under Usage,
model, harness and MCP under AI agent, sandbox and permission mode in the Send to
agent dialog's modes, session and system prompt in Run these again, hallucination in the
chat's **About these answers**), its (i) popover also gives each term's first
sentence from Context Overflow's glossary, with **Read more on Context Overflow**.
Help's menu then has **Learn**: four of Context Overflow's modules, by task.
**Links to learning content**, under
**Settings, General** and kept in this browser, is on by default; off, every link to
Context Overflow and every glossary line is gone, and Help keeps the view's docs and
What's new.

## What's new

After an upgrade, **Help** in the header carries a dot (and so does **Menu** on a narrow
screen, which holds Help), and Help's **What's new** lists what changed in toil and Toil
UI since this browser last saw them: three to five lines a version, features first, from
each package's release notes, with a link to its full changelog. The lines are read from
`CHANGELOG.md` and `ui/CHANGELOG.md` when Toil UI is built and bundled with it, so
nothing is fetched to show them. The versions this browser last saw are kept in
`localStorage`; a first visit records them and shows no dot, and opening the list takes
the dot away. Nothing pops up over the page.

## Feedback

**Feedback**, in the header's **Help** menu (in the **Menu** on a narrow screen), opens a
dialog for a bug report or a feature request: the kind, a title, the details and your email. It sends through
`toil feedback` (toil's `skills/toil/core.md`, **Feedback**), never on its own:

- **A live preview.** As you type, the page asks toil for the report it would send,
  read-only, and shows it exactly, with the endpoint. Nothing is sent to show it.
- **toil's disclaimer, and a checkbox.** The report goes to Imagile LLC, which files
  it as a public GitHub issue; your email stays private; you remove company data
  first. Send works only while the box is ticked, and any edit clears it, so you
  agree to the report on screen and no other.
- **Only what you typed.** toil adds its version and commit, nothing else: no
  Toil project, connection, host or cached data.
- **The same checks as Settings.** `api/feedback` needs the cookie, the page's own
  Host and Origin and a JSON body, takes the four fields and nothing else, and runs
  `toil feedback` and no other command. Your tick becomes the yes to the command's
  own consent question. With sample data it sends nothing. With a toil that has no
  `feedback` command (0.1.0-alpha.2), the dialog says so and points at the site's
  form.

## Limits

Every limit Toil UI holds itself to, in one list. toil's own bounds (the file workspace,
each command's time limit, credentials only to their host) are in `docs/bounds.md`; each
toil command Toil UI runs is held to them as well. Each limit below is a constant in the
file named, which is where to change it.

**Questions to the agent**

| Limit | Value | Where |
|---|---|---|
| Questions running at once (each starts an agent CLI) | 2 | `MAX_RUNS`, `server/agents/host.ts` |
| An agent that sends nothing (no text, no event, no tool call; a tool call holds the count) is stopped, on every agent | 5 minutes | `AGENT_QUIET_MS`, `server/agents/host.ts` |
| One Copilot question, start to finish | 10 minutes | `COPILOT_TIMEOUT_MS`, `server/agents/copilot.ts` |
| A streamed answer says it is alive | every 15 seconds | `ANSWER_HEARTBEAT_MS`, `server/server.ts` |
| The page stops waiting for an answer that sends nothing at all | 90 seconds | `ANSWER_STALL_MS`, `src/server-client.ts` |
| The longest question | 8,000 characters | `MAX_PROMPT`, `server/server.ts` |
| What of a chat a question carries | the last 8 turns, each answer cut to 1,500 characters | `MAX_HISTORY_TURNS`, `MAX_HISTORY_ANSWER`, `src/agent.ts` |
| Your instructions or custom voice | 4,000 characters each | `MAX_INSTRUCTIONS`, `server/agents/prompts.ts` |
| Proposals kept from one answer (the rest are listed as dropped) | 10, or 5 from the setup guide | `MAX_PROPOSALS`, `server/agents/answer.ts`; `MAX_GUIDE_PROPOSALS`, `server/agents/guide.ts` |
| Rows one cache read returns | 50 by default, 200 at most | `DEFAULT_QUERY`, `MAX_QUERY`, `server/agents/tools.ts` |
| A live read through toil, cut to fit and saying so | 60,000 characters | `MAX_LIVE_CHARS`, `server/agents/tools.ts` |
| A docs page the guide reads | 24,000 characters | `MAX_DOC_CHARS`, `server/agents/guide.ts` |
| Installing an agent's SDK | 10 minutes | `INSTALL_TIMEOUT_MS`, `server/agents/install.ts` |

**Assignments**

| Limit | Value | Where |
|---|---|---|
| Assignments running at once | 3 | `MAX_CONCURRENT`, `server/assign/files.ts` |
| The longest time limit an assignment may have | 240 minutes | `MAX_TIME_LIMIT_MINUTES`, `server/assign/files.ts` |
| The staged diff an assignment keeps | 200,000 characters | `MAX_DIFF`, `server/assign/runner.ts` |

**Sorting work and ticket rules**

| Limit | Value | Where |
|---|---|---|
| Items one Sort call to the AI agent carries (more go in parts, as one plan) | 500 | `MAX_ITEMS`, `server/classify.ts` |
| How long a staged plan or proposed revision waits to be applied | 30 minutes | `STAGED_LIFETIME_MS`, `server/classify.ts` |
| Items one ticket-rules press judges (the rest are left for another press) | 60 | `MAX_JUDGE_ITEMS`, `src/rules.ts` |

**Sync, the cache and the server**

| Limit | Value | Where |
|---|---|---|
| Pages one sync call follows before it stops and says so | 200 | `MAX_PAGES`, `server/sync.ts` |
| How long the cache keeps data | 30 days by default, up to 3,650 | `DEFAULT_RETENTION_DAYS`, `MAX_RETENTION_DAYS`, `server/settings.ts` |
| A request body the API reads | 256 KiB; 4 MiB and 64 KiB for a configuration change (a saved diagram) | `MAX_BODY`, `MAX_CONFIG_BODY`, `server/server.ts` |
| The page's cookie for this machine's secret | 30 days | `COOKIE_MAX_AGE_SECONDS`, `server/machine-secret.ts` |

## Command-line settings

| Setting | Flag | Env var | Default |
|---|---|---|---|
| Bind address | `--host` | `TOIL_UI_HOST` | `127.0.0.1` (`::1` is the other choice) |
| Port | `--port` | `TOIL_UI_PORT` | `0`: the OS picks a free one |
| Base path | `--base-path` | `TOIL_UI_BASE_PATH` | `/` |
| Data folder | `--data-dir` | `TOIL_UI_DATA_DIR` | `~/.toil-ui` |
| Retention | `--retention-days` | `TOIL_UI_RETENTION_DAYS` | `30` (1 to 3650); also how far back closed Jira and Azure DevOps items are read, at least 42 days |

A flag beats its env var. Any bind address other than loopback is refused in this
release. The data folder is Toil UI's own, apart from toil's `~/.toil/`, and holds
the cache, `agent.json` and `usage.json`. A `~` at the start of `TOIL_UI_DATA_DIR` means your home folder, on
Windows too.
