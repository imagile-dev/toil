# Working on Toil UI

For whoever changes Toil UI. What it does for the person using it is `ui/README.md` (its npm page, and `/docs/ui/` on the site) and each screen in detail is a file in `ui/docs/reference/`, a page each under `/docs/ui/`.

**Changing a screen?** Follow `ui/DESIGN.md`: the type scale, colour roles, spacing, chips, icons, motion and copy rules every view keeps to.

**Changing what a screen does?** Update its file in `ui/docs/reference/` in the same change. Every (i) in the app links to a heading there (`ui/src/help.ts`), and `ui/test/help.test.tsx` fails when one is gone.

## Run the checkout

```bash
npm ci --ignore-scripts
npm run build -w ui
node ui/dist/server/toil-ui.js
```

It installs one dependency, `@imagile-dev/toil`, at the exact version it was built with.

## Plain words

Screens always read in everyday words: a pull request is a **code review**, an agent an **AI agent**, with toil's own term in the hover. There is no switch. Anything a person reads to act (a menu item, tab, button, label, heading, an error and its fix) is plain English and identical in every theme; a theme speaks only in ledes and explanations, loading text, empty-state sentences and its moments (**Words** in `docs/themes.md`). Facts, numbers, commands and errors read the same everywhere. Themed wording and themed agent voice are both off until chosen.

Each screen has one name, the same in its tab or heading, the palette, the shortcuts and the help (#709), and no hover repeats it: the tabs read **Summary**, **Backlog** and **Team**; the Backlog's sections read **Ready check**, **Categories**, **Rules** (Ticket rules on hover) and **Hidden blockers**; the panel beside the Ask bar is **AI agents**; the pages a step in read **Sprint board**, **What blocks what** (Dependencies) and **Code reviews**, and Team's three pages **People**, **Stand-up** and **What happened** (Worklog); what an AI agent writes about a Toil project is its **briefing** (**Get a briefing**, on the Summary, and **Earlier briefings**). A panel's source reads "From Jira and GitHub", with each tool and how many reads it took one step in. **Settings → Appearance** has a **Font** control: the theme's own type first, then pairings made only of fonts already bundled (`docs/themes.md`, **Fonts**). Quoted titles, the tracker's words and a briefing's own sentences are never reworded.

## Plain copy: no terminal in the words

- **Toil UI never shows a terminal command, an environment variable name or a file path as copy** (the maintainer's decision, 2026-11-09). Its readers are product owners and managers, not developers. So no "Runs `toil …`" line, no `TOIL_*` name, no config-file location, no `--flag`, no "Saves: area github, baseUrl …" summary; a login says **Saved on this computer** or **Set outside Toil UI, so it can't be changed here**. Errors and their fixes stay honest (principle 4) but are worded in plain English, and an error toil itself worded is kept as toil said it. Where a thing can only be done in a terminal, the screen says Toil UI can't do it yet, rather than quoting the command.
- **The one exception is an approval card:** a proposed change shown before a person presses Run ("Proposed change, not applied", the Board's proposals, the AI agent's setup suggestions, an install awaiting its press) shows what will run, because that is what the person is approving.

## Buttons and links

A control looks like one (principle 11, #657). Anything that acts or moves within the app is a button; a link only leaves it
(the item in its tracker, the docs' Read more) or is an item's title inside running prose. A step to another page of the app
is `NavButton` (`src/components/nav-button.tsx`): an anchor underneath, so the page keeps its address and opens in a new tab,
drawn as a button. Three kinds, in `src/views.css` after `.btn`:

- **Primary** (`.btn--accent`, the accent fill each theme dresses): the one action a screen leads with, such as Ask, Fix with AI agent or Apply.
- **Secondary** (`.btn--secondary`): the raised fill with a 1px line border, for a step in such as **Show all 32**, **Full briefing**, or **Open in Jira**, a link that leaves the app drawn as a button with the external mark.
- **Quiet** (`.btn--quiet`): no frame or fill until hovered, in ink, for a row (`row`, full width with a chevron), a disclosure, **Back to Summary** or **Open the board**.

**Links are only direct links** (principle 11, 2026-11-19): a link goes straight to one thing, a work item in its tracker,
a pull request, a doc page, never to a step within the app, which is a button. A link that leaves the app opens in a new
tab and carries the external-link icon, so where it goes is plain before it is pressed. And colour fills a whole surface or
isn't there: nothing ever carries a stripe of colour along one side (a left edge in the warning colour, a bar under a tab): a state is a
chip, a flag or a filled surface, and what is active, a chosen tab and the page you are on included, has an outline all the
way round. `test/no-stripes.test.ts` fails on one. Tabs are one row: a tab's own pages sit at the end of that row
(`PageSections`), and cards side by side are the same height.

Small things have one shape for each job, in every theme (`src/views.css`, #714). A **button** is a bordered rectangle: it acts. A **status** (an item's state, a verdict, a run's state) is a pill in a tint of its tone, with no border. A **tag** is a flat grey label with small corners, with no border, kept for the few places a label must stand apart from text (a rule's name); a source, a category or a tool is plain grey words instead, because colour and shape are kept for status (`ui/DESIGN.md`). A tag you can press keeps a border, so a border always means it can be pressed. Pills and tags are one size, 20px tall with 12px text; a theme changes only their corners and tint, never which is which. A new chip takes one of these classes rather than a look of its own.

A control that starts an AI agent run leads with the **agent mark**, the agent robot's head (`AgentMark`, `src/components/agent-mark.tsx`; `ui/docs/themes.md`, Visuals, wording and voice), one robot in each theme's own materials, the same on every such control: Ask, Write it up, Fix with AI agent, Send to AI agent, Get a briefing, a job's Run, Renew, Start and the AI agents button. What it does and what it reads go in its (i), never in an expander or a paragraph beside it, and while no agent is set up the control stays on screen, disabled, with one line to Settings, AI agent.

Buttons are 44px tall; `.btn--sm` is 32px to the eye inside a card or a row and keeps a 44px hit area. A row that mixes buttons, a menu with its label and an (i) is `.control-row` (`src/views.css`): one vertical centre, one left edge, and every button and menu in it 32px to the eye; `.control-row__group` keeps a control and its (i) together when the row wraps. A row of text with a button in it (a ticket rule and its Fix with AI agent) aligns on the text's baseline. A Summary card is one
button as a whole. On an AI agent's card, a run worth doing again has **Run again**: what changed (a version, a
commit, the prompts) is in the assignment's Run details, never on the card.

A list of items is rows, never a wall of underlined links: `ItemRow` (`src/components/items.tsx`) makes the whole row a quiet
button to the item, key then title, and `ItemRows` shows the first three with **Show all N** for the rest. A line's source is a
**Source** badge (`SourceTip` in `src/components/bits.tsx`) whose tooltip names the record, never removed (principle 4). Toil's
own ids (`jira:SCRUM-15`) and token counts stay off cards.

A new page opens at its top with focus on its heading, which draws no ring: the ring is for a keyboard's own focus
(`focusQuietly` in `src/App.tsx`).

## Tables and rows

The pattern every table follows (`DataTable` in `src/components/layout.tsx`; the Waiting now table is the model):

- **Actions get their own column,** the narrow last one (`actions: true` on the column): a quiet icon button that opens a menu, named for its row (`aria-label="Actions for …"`). Never a bordered text button under each row's title.
- **One idea a cell.** A name and one badge, a state and one figure. Figures are compact (`32.6 d`, `326 · 8 files`); the sentence behind one is a `<details className="cell-more">` one press in. Nothing is dropped, only layered (principle 11); errors, source and verification stay on screen.
- **Numbers as small visuals where they have a shape:** a diff-style bar of five squares for additions and deletions, never colour alone (a stripe pattern and the numbers beside it), as one `role="img"` whose `aria-label` carries every figure. An unknown figure is a dash, not zero (principle 12).
- **Gutters:** every cell has room on its right (`1.5rem` in the queue), the actions column none, and stacked rows (under about 28rem) drop to label and value pairs. Check at 375, 768 and 1440px in Crate, Harvest and Starship.

## Text cut to fit

A text cut with an ellipsis to keep a row on one line is a declared truncation, and it is always `Truncate` (`src/components/layout.tsx`; `Path` and `Url` use it too), never a hand-written `data-truncate`. Its whole text is in its tooltip for a mouse, and, since a touch screen never shows a tooltip and a keyboard never raises one, it keeps the whole text reachable without hover, with no button added to the row (principle 11, #649):

- **On its own** (an account name, a description, a title in a table), once it is actually cut it takes keyboard focus, and focus opens it; a tap or a click opens it in place too, wrapped to its full length, and a second press, Escape or moving away closes it.
- **On a control** (a ticket chip that is a link, a stand-up row that is a button, a sort row's item link), a press is the control's, and its destination shows the whole text, one press in; that control's keyboard focus opens the text in place.
- **The tooltip says no more than a press reaches:** the text itself, or what the control's destination shows. Detail that only a tooltip holds belongs on the item's page or one step in.

The layout check (`scripts/layout-check.mjs`) fails a cut `data-truncate` with neither its own focus stop nor a control around or inside it.

## Forms and rows of controls

A label with its control is one row, and rows stacked in a card line up (the Settings, Theme card is the model, `.panel > .choice` in `src/views.css`):

- **One label column, one control width.** Stacked rows share a label column wide enough for the longest label and give their controls the same width, so the controls start at the same left edge and end at the same right one. Never let each row size itself to its own label.
- **A control that is a link is still a button.** A link that looks like one takes `btn`, which gives it the frame a `<button>` gets (`.btn:where(a)`); don't style a bare anchor and hope.
- **Narrow:** under about 30rem a row is the label above its control, full width.
- **Look at it, don't reason about it.** Screenshot every new or changed form at 375 and 1440px in Crate, Harvest and Starship; ragged edges, text with no frame and controls that don't line up don't show up in tests.

## Icons

Every icon is an inline SVG from one set, `ui/src/components/icons.tsx`: a few hand-drawn
strokes on a 24 unit grid in `currentColor`, the same 1.5px on screen at any size, and
`aria-hidden` (the button or the word beside it carries the name). No theme's font draws
one, so an icon looks the same in every theme and a theme can only recolour it. There is
one (i), `InfoTip` in `ui/src/components/help.tsx`, which `Help`, the chat's **About these
answers** and a connection form's field notes all use: hover or focus shows a tooltip,
a press opens the popover, Escape closes it. To add an icon, add its paths to `PATHS` in
`icons.tsx` and export a component for it; `ui/test/icons.test.tsx` holds it to the rules
and fails if a letter or a unicode character (`i`, `?`, `✕`, `✓`) is drawn as an icon
again. Never a font glyph, an icon font, an image file or a package.

Read more, Help, Learn and What's new's changelog links open in a new tab, and are the
only places the app links out to: nothing is fetched until you follow one.
[Help and edit links](https://imagile-dev.github.io/toil/docs/ui-help/) has the rule
views follow.

## Empty panels

Every empty panel offers the one action that fills it, under one short line, with any
explanation in its (i): **Link a pipeline** and **Add an environment** (pencils to
Toil project setup at the Toil project's sources) on the board's builds and deployments, **Add
a repository** for code reviews, **Add a person** on the People page, **Open the Summary to get a briefing**
for an empty list of earlier briefings, **Show every item** for a Backlog filter that hides
everything, and **Sync now** in the local app wherever only a newer read of the tracker
fills the panel (the sprint, the burn-up, links between items). The site preview can't
sync, so it offers Toil project setup there instead. A test fails on any empty panel with
neither an action nor a link.

## The checks on the door

The address Toil UI prints holds no secret. The first time a browser opens the page, the
server sets a cookie, and the browser sends it back with every call, so a reload, a new tab
or a restart still works. The maintainer chose a local-only tool with no step for the person
and nothing in `sessionStorage` (#561), rather than a token in the URL. What does the work
instead is below, with what it doesn't protect against.

The server binds loopback only (`127.0.0.1` or `::1`; any other `--host` is refused).
A web page open in your browser can still send requests to a port on `127.0.0.1`, by
posting a form or by rebinding its own domain to loopback, so every request passes
these checks, before a route runs:

- **A cookie.** The first time `toil-ui` runs it makes 32 random bytes in
  `machine-secret` in its data folder (`~/.toil-ui/`), mode 0600 on macOS and Linux, and
  reads the same file on every later start. It never leaves the machine and is never
  printed, logged or sent. When a browser navigates to the page itself
  (`Sec-Fetch-Dest: document`, `Sec-Fetch-Site` none or same-origin), the server sets
  the `toil-ui` cookie: a random id, the time, and an HMAC-SHA256 of both with the
  secret; `HttpOnly` (no script can read it), `SameSite=Strict`, 30 days. It can't be
  `Secure`, which a browser won't keep over plain `http`. Every API call needs a valid
  one, compared in constant time. A page on another site can't have it sent with a
  request, and a cross-site navigation is refused the cookie.
- **The peer and the Host header.** The connection must come from loopback, and the
  `Host` must be `127.0.0.1:<port>`, `localhost:<port>` or `[::1]:<port>`.
- **Origin and Fetch Metadata.** An API call whose `Origin` isn't this server's own, or
  whose `Sec-Fetch-Site` isn't `same-origin`, is refused, and a POST must be
  `application/json`, which a plain cross-site form cannot send. With the cookie's
  `SameSite=Strict`, that is why there is no CSRF header.
- **No CORS.** No `Access-Control-*` header is ever sent and `OPTIONS` is refused.

A program that isn't a browser gets the cookie the way a browser does: `GET /` from
this machine with `Sec-Fetch-Dest: document` and `Sec-Fetch-Site: none`, then send the
`toil-ui=…` value from `Set-Cookie` back in `Cookie` (`ui/scripts/smoke.mjs` does).

What this does not do: **any program running on this machine as you can read
`machine-secret`, or ask for the page as a browser would and get a cookie.** On a
shared machine, another account can reach the port too, unless the operating system
restricts loopback between users; the secret file itself stays yours. Cookies are not
scoped to a port, so another local web server on `127.0.0.1` is sent this cookie
too. On Windows the file takes the permissions of your profile folder (restricting it
would need `icacls`, a program toil doesn't add). The server runs toil with your own
connections, so run `toil-ui` only where you would run a database client. Writes still
need the connection's `writes` setting and the Settings page's own confirmations, and
secrets are still entered only in Settings, going to the OS credential store.

**No network but toil's.** It talks to the hosts in your toil connections, and
  nothing else, apart from a feedback report you send, which toil sends to Imagile. The agent CLI you choose talks to its own model endpoint.

## Run against a real repository

From a clone, one command starts Toil UI on a real GitHub repository, in a home
folder of its own (`.scratch/home` in the clone, ignored by git), so your own
`~/.toil` and `~/.toil-ui` are never read or written:

```bash
npm ci --ignore-scripts
npm run build -w ui
node ui/scripts/dev-real.mjs
```

It works the same in PowerShell, Git Bash and a macOS or Linux shell. It needs the
GitHub CLI signed in (`gh auth login`), or `TOIL_GITHUB_TOKEN` set in the shell.

- **toil's config**, written once: one connection, `github`, to
  `https://api.github.com`, with writes off and no token in the file.
- **The token** comes from `gh auth token` each time it starts and goes only into
  Toil UI's environment, as `TOIL_GITHUB_TOKEN`. It's never written to a file or
  printed. `GITHUB_TOKEN` and other `TOIL_*` variables in your shell are left out.
- **The Toil projects**, made with `toil projects init` and `link` and checked with
  `toil projects check`: one for `--repo`, and `toil-self` for the public
  `imagile-dev/toil` unless `--no-self`. `--repo` defaults to
  `imagile-dev/toil-sandbox` (as `sandbox`), which is private to Imagile's
  maintainers; anyone else passes their own repository, or seeds a sandbox of their
  own (below).
- **toil from this checkout.** Each start builds toil from the clone into
  `.scratch/toil` (`npm run build` with `TOIL_BUILD_DIR`, a few seconds), and both the
  Toil project setup and Toil UI run on that build, not on the published toil
  `ui/package.json` pins. Toil UI is started with `node --import
  ui/scripts/local-toil-hook.mjs`, which resolves `@imagile-dev/toil/api` to
  `.scratch/toil/api.js` and says so on stderr. So a command `ui/` calls before its
  release works here. The committed `dist/` and `node_modules` are left alone, and a
  plain `node ui/dist/server/toil-ui.js` still runs on the pinned toil.
- **Then** it starts `ui/dist/server/toil-ui.js` on loopback and prints its URL.
  Press **Sync now**, then open a Toil project. `--port <n>` fixes the port, and
  `--home <dir>` uses another folder.
- **Ask with Codex.** Install the SDK in the clone without saving it
  (`npm install --no-save --ignore-scripts @openai/codex-sdk@0.160.0`), then choose
  Codex under **Settings, AI agent**. The script points `CODEX_HOME` at your real
  `~/.codex`, which is where Toil UI finds the `auth.json` it links into its own
  Codex home.
- **Ask with GitHub Copilot, on a cheap model.** Install `@github/copilot-sdk@1.0.16`
  the same way (or press **Install** under **Settings, AI agent**). The Copilot CLI found
  its own sign-in from the scratch home in our runs; if it says it isn't signed in, run
  `copilot` once on its own. Then pick the model: Copilot lists the models your
  account can use, each with its premium-request multiplier (`/model` in the CLI, or
  the SDK's `listModels()`). Choose the lowest, ideally one at 0×; otherwise the
  cheapest multiplier, such as `mai-code-1.1-flash` at 0.25×, never a premium model.
  Type its id as Copilot's model under **Settings, AI agent**, and check the model each
  answer names and the premium requests under it.
- **Ask with Claude, on Haiku.** Install `@anthropic-ai/claude-agent-sdk@0.3.289` and
  `zod@4.6.7` the same way, and type `haiku` (or `claude-haiku-5-5`) as Claude's
  model under **Settings, AI agent**; empty would be Claude Code's own default, which
  may be Opus. Claude Code keeps its sign-in in `~/.claude`, which the scratch home
  hides, and refreshing it from there would rewrite your credentials file, so the
  script only reads it: a `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY` in the
  shell goes through as it is, and otherwise the access token in
  `~/.claude/.credentials.json` goes into Toil UI's environment as
  `CLAUDE_CODE_OAUTH_TOKEN` while it has ten minutes left. When it has expired the
  script says so: run `claude` once in a terminal, which refreshes its own sign-in,
  or set a token from `claude setup-token`, and start the script again.

To run the same build against your own `~/.toil` instead (your connections and
Toil projects as they are, changed only by what you save in Settings, with Toil UI's own
data in `.scratch/toil-ui`), run `node ui/scripts/dev-mine.mjs`.
That's the way to try unreleased changes on real work (`skills/toil/install.md`,
Trying unreleased changes).

## Verify before you open a PR: `npm run verify:ui`

One command checks Toil UI the way a reviewer would, and writes what it found to
`ui/.verify/report.md` with screenshots beside it (git ignores the folder). Run it
from the root or from `ui/`, and paste the report's table into the PR.

Toil UI's unit tests run in Node by default; a test file that renders needs
`// @vitest-environment jsdom` as its first line.

```bash
npm run verify:ui                 # build, sample data, real data
npm run verify:ui -- --ask        # and one Codex question
npm run verify:ui -- --ask --adapter copilot --model mai-code-1.1-flash   # or --adapter claude --model haiku
npm run verify:ui -- --no-build --starter standup
```

- **It builds Toil UI and toil**, unless `--no-build`: toil from this checkout into
  `.scratch/toil`, which Toil UI runs on, as `dev-real.mjs` does (above). The report's
  header and its **Toil** row name that toil: its version, the commit it was built
  at, and whether `src/` had uncommitted changes. The run fails if Toil UI didn't
  resolve `@imagile-dev/toil/api` to it. It also checks that the toil `npm ci`
  installs is the one `ui/package.json` pins (`npm run check:lockfile -w ui`), which
  is what the published package runs on. Right after a release, until its lockfile PR
  merges, that check passes with a warning naming the previous toil, and the
  **Pinned toil** row carries it.
- **Sample data:** `toil-ui --sample` in a throwaway home, every view through the
  layout check (`scripts/layout-check.mjs`) in every theme and scheme at 375, 768 and
  1440px. On each Toil project's dashboard it also drags a board card to the next column
  with real input, a mouse and at 375px a finger, and fails when the card doesn't
  follow the pointer or the dropped move doesn't show in the target column. It needs
  only a browser, so it runs anywhere, CI included. It never waits on a fixed sleep: it
  waits for each view's heading and fonts, then for the layout to hold still with no
  finite animation running, and each state it opens waits for its own end (its dialog
  shown with no loading placeholder, a busy button free again). A layout still changing
  3s after a step fails the run, naming the step. Theme schemes
  run side by side, one Chrome per core; `LAYOUT_WORKERS` changes that, though more than
  the core count starves the states that wait on a streamed answer. The smoke
  (`npm run smoke -w ui`) runs the same layout check, and CI splits it into eight jobs
  (`npm run smoke -w ui -- --include-tests layout:3/8`): a unit is one theme scheme on one view, and
  shard k checks every unit whose count modulo 8 is k - 1, so a new theme or view lands
  in a shard without a list to edit. Each shard still runs the smoke's install,
  security, live and wipe checks. `verify:ui` is never sharded. With `--include-tests
  none` (CI's Windows, macOS and Node 26 jobs) the smoke skips the layout check and
  Chrome, and runs only the install, the server's gates, the live store and the wipe.
  With no flag, or `--include-tests layout`, the smoke checks everything, as it does
  locally and in the daily run on every OS. On every view and state the check also
  fails text, a `title` or an `aria-label` that names the account running it: its
  home folder, or its name as a home folder in a path (#653). Paths under a home show
  from `~`.
- **First run:** `toil-ui` on an empty home, with no connections, no Toil projects and no
  `TOIL_*` variable from your shell, through the same check: its Toil projects view must
  show the three-step checklist, and the palette and the shortcuts sheet open over it.
- **Real data:** the home `dev-real.mjs` sets up, made fresh at
  `.scratch/verify/home`, on `imagile-dev/toil-sandbox` with the token from `gh auth
  token` in Toil UI's environment only. It syncs the `sandbox` Toil project and runs the
  same check over the home page, the Toil project and its board and What blocks what, its worklog and stand-up, one of its items and the settings pages,
  except that its header may fold into the Menu at 1440px, since a real Toil project's name
  and links can genuinely fill the row, and Usage's failed-command lines are
  opened on the sample only, since real data may have none.
  Without a GitHub sign-in it skips this part and says so; nothing else depends on it.
- **`--ask`** asks Codex one starter question (`hygiene` unless `--starter <id>`) and
  checks that an answer arrived, that the server verified every `[[id]]` it cites,
  that its proposals parsed, that nothing ran (no write in toil's audit log for the
  run), and that `codex mcp list` in Toil UI's Codex home shows only `toil_ui`. Then it
  asks for a briefing as the chat's second question, and checks the earlier briefings
  (#395): that it was kept with its briefing (a recommendation, and its first
  three reasons as the history's issues); then it changes the Toil project's WIP limit in the scratch home (`toil projects
  wip-limit --replace`), asks for a briefing again, checks the history lists both, newest
  first, the second compared with the first, and puts the Summary, the earlier briefings
  and the second briefing opened through the layout check, shot. It needs the Codex CLI signed in and the
  SDK installed in the clone (above). `--adapter copilot` or `--adapter claude` asks that
  adapter instead, held to the same checks (Codex is the reference; its MCP check is
  skipped), and `--model <id>` sets its model and fails the run when an answer or a
  usage record names another one, so a cheap-model run can't quietly use a dear one. Each adapter's full live run, every agent feature on the sandbox, is
  recorded in `ui/docs/live-runs/`.
- **What fails it:** any layout problem in any theme, a layout still changing 3s after
  a step, and any axe violation at WCAG
  2.2 AA in Crate. Axe findings in the other themes are listed in the report
  and never fail it. Screenshots are of Crate.
- **It stops** every server and browser it started, and exits 1 on any problem.

`--source ado` runs the real-data part against an Azure DevOps Services board
instead (the `ado-board` Toil project, as `dev-real.mjs --source ado` makes it below),
with `TOIL_ADO_BASE_URL`, `TOIL_ADO_PAT` and `--project <name>` (else
`TOIL_ADO_PROJECT`); without them it skips that part and says why. Each source is
one entry in `SOURCES` in `scripts/verify.mjs`. Set `CHROME_PATH` if the browser it finds doesn't draw headless; Playwright's
Chromium works where an installed Chrome doesn't.

### The sandbox repository

`imagile-dev/toil-sandbox` is a private repository of made-up work for trying
this, and the seed below makes the same in a repository of yours: labels for type, priority, points and blocked; three milestones as sprints
(41 closed, 42 current, 43 next); 25 issues, open and closed, some assigned, some
blocked by others, a few unestimated, one with a very long title; a workflow that
only echoes, with one branch that fails on purpose; four pull requests that
close issues (merged, open, draft, and one with a failing build); and comment
reviews on two of them. GitHub won't let a pull request's author approve it or be
asked to review it, so review requests are seeded only when the repository has a
second collaborator to ask; with one, the seed says it skipped them.

```bash
gh repo create <owner>/toil-sandbox --private --add-readme
node ui/scripts/seed-sandbox.mjs --owner <owner> --repo toil-sandbox
```

`.claude/skills/sandboxes/demo-reset.md` turns the three sandboxes into a recording-ready week (Sprint 44,
demo code, agent-ready items); `npm run verify:ui` works on either state.

The seed writes through the GitHub CLI's own login, never through toil, and is
safe to run again: what exists is found by name or title and left alone. To start
over, delete the repository (`gh repo delete <owner>/toil-sandbox`, which needs the
`delete_repo` scope), create it again and re-run the seed. It adds no Projects
board, which needs the `project` scope on the token, and no deployments, which
toil's `github` area doesn't read.

The sandbox also holds seven issues for work classification (a dependency bump, a
security patch, an upgrade, audit paperwork, one already labelled `feature`, one whose
title misleads the built-in signals, and one nothing settles), so a live
`toil classify run` has something to tell apart. A Jira test project gets the same
seven from `ui/scripts/jira-seed.mjs`, which writes through toil's own
`jira issue create --allow-write`, names the project on the command line, and leaves
alone any issue that already carries its `seed:<key>` label:

```bash
node ui/scripts/jira-seed.mjs --project <key> --dry-run   # what it would create; sends no write
node ui/scripts/jira-seed.mjs --project <key>             # creates what's missing
```

### An Azure DevOps Services board

`--source ado` runs the same way against an Azure DevOps Services project, through
toil's `ado` area on a Services connection, with a Toil project named `ado-board`:

```bash
node ui/scripts/dev-real.mjs --source ado --project "<project>"
```

It needs `TOIL_ADO_BASE_URL` (`https://dev.azure.com/<organization>`) and
`TOIL_ADO_PAT` (an organization-scoped token with Work Items, Read) in the
shell. They go into Toil UI's environment only: toil makes its `ado` (deployment cloud)
connection from them, with writes off, and nothing about the organization is
written to the config file. `--project`, or `TOIL_ADO_PROJECT`, names the
project; the Toil project in the scratch home holds it. The Toil project names no repository,
so no pull requests are read; add `repo` to its `ado` section for them.

To fill a board with made-up work, `ui/scripts/ado-seed/` seeds one from Open Work
Items. `items.owi.json` holds 45 of them across the three sample products
(`card-payments`, `settlement`, `checkout-web`): Scrum epics, features, backlog
items, tasks and bugs, in a mix of states, in Sprints 1 to 3 and the backlog, with
efforts (some missing), acceptance criteria (some missing), parents, dependencies,
related pairs, long titles and two stale items. It's written by a seeded generator,
so the same seed always gives the same file:

```bash
node ui/scripts/ado-seed/generate.mjs                                   # writes items.owi.json, checked against docs/owi/schema.json
node ui/scripts/ado-seed/apply.mjs --project "<project>" --dry-run      # what it would create; sends no write
node ui/scripts/ado-seed/apply.mjs --project "<project>"                # creates what's missing
node ui/scripts/ado-seed/cleanup.mjs --project "<project>"              # lists the seeded items, deletes nothing
node ui/scripts/ado-seed/cleanup.mjs --project "<project>" --confirm <code>   # sends exactly that list to the recycle bin
```

The scripts read the same two variables, create and change work items only, in
sprints that already exist (a missing sprint stops the run; none is ever created),
and touch only items tagged `toil-seed` with one `seed:<key>` tag. Every item gets
both. Running `apply.mjs` again creates only what's missing. Each item's history is
backdated to its timeline when the token's identity may bypass rules, and seeded with
ordinary transitions dated today when not, which the run says. `cleanup.mjs` deletes
only after a dry run has listed the items: the code it prints is made from their ids,
and `--confirm` refuses a code for any other list. Deleted items can be restored from
the project's recycle bin. To start over, clean up and apply again.

To check what toil reads back, map the board's output and compare it with the file:
`compare.mjs` matches each item to its record by its `seed:` tag and prints every
difference, leaving out what the server assigns.

```bash
toil ado work-item iterations --project "<project>" > board.jsonl
toil ado work-item get-many <ids…> >> board.jsonl
toil ado work-item history <id> >> board.jsonl        # once for each id
toil util owi map --input-file board.jsonl > mapped.json
node ui/scripts/ado-seed/compare.mjs mapped.json --project "<project>" --backdated
```

## Measuring theme moments

Two more commands are for a PR that changes a theme's moments ([Theme
moments](https://imagile-dev.github.io/toil/docs/themes/#theme-moments)) or the engine that
plays them. Both build Toil UI first (`--no-build` skips it), run `toil-ui --sample` in a
throwaway home, drive headless Chrome (the one the layout check finds; `CHROME_PATH` picks
another), and write to `ui/.moments/`, which git ignores.

```bash
npm run moments:measure -w ui                       # every theme with moments, 3 runs each
npm run moments:measure -w ui -- --theme realm --cold
npm run screens:sheet -w ui                         # every theme, 375 and 1440px, full, subtle and off
npm run screens:sheet -w ui -- --theme realm --width 768 --motion full
```

- **`moments:measure`** times each theme's launch splash, loading screen and sprint recap at
  1440px with GPU compositing on. A `requestAnimationFrame` recorder gives the frame times
  (Sprawl's rain and Realm's embers draw at 30 fps by design, which raw presented-frame gaps
  would misread), and Chrome's frame reporter the frames it dropped. Each run opens a fresh
  browser per theme and plays it twice: the first pass is Chrome compiling its GPU shaders,
  which a person sees at most once per browser version, and the second is the figure. It
  prints a table, each cell the median frame, the worst frame, the frames over 20 ms and the
  frames Chrome dropped over every run, and writes it to `ui/.moments/measure.md` with the
  raw results in `measure.json` beside it. It exits 1 when any frame is over 20 ms or a phase
  didn't play. `--report-only` prints the same and exits 0; `--cold` adds the first pass's
  worst frames; `--runs <n>` (default 3), `--motion subtle`, `--throttle <rate>` (a slower
  CPU) and `--no-gpu` (software rendering) change the run. It takes about two minutes a
  theme.
- **`screens:sheet`** makes one contact sheet for each theme, width and Theme motion level,
  `ui/.moments/sheets/<theme>-<width>-<motion>.png`, ready to attach to the PR, with its
  frames and an HTML copy in a folder beside it. A sheet shows the splash arriving, held and
  handing over; the loading screen as its loops turn; each event moment the theme declares
  coming in, held and going out, cropped to the card; the Toil project entrance; and a change of
  tab. Every frame is a still: the engine's animations are caught paused as they start and
  stepped by hand, so a sheet is the same on every run. `--width` and `--motion` repeat, and
  replace the defaults.

**Run them on a quiet machine, with nothing else running**: no build, no other test run, no
video call. A frame time measures the machine as much as the page, so a busy machine's slow
frames aren't the theme's. `moments:measure` reads the CPU before it starts, says so when the
machine is already more than 15% busy, and puts both readings, before and during, at the top of
its table. For the same reason neither command runs in CI, and neither is part of
`npm run verify:ui`. Put the table and the sheets in the PR, with the load the run saw.

## The package

`@imagile-dev/toil-ui` ships the server (`dist/server/toil-ui.js`) and the built app
(`dist/app/`), and nothing else. It has no install scripts and no native addons,
spawns npm, for Install alone, and git through toil's own runner, to clone, to make each task's worktree, and to commit and push on your press (an agent SDK you install starts its CLI), and its
front end's framework is built in rather than installed. The agent SDKs are
optional peer dependencies: none is installed with it.

Apache-2.0. See `NOTICE` for what the app bundles.
