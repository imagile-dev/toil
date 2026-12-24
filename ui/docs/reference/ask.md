---
title: Asking an AI agent
description: "The Ask bar in detail: what the AI agent can read, how answers are cited, setting up Claude, GitHub Copilot or Codex, and what they used."
lead: "What the AI agent can read, how to set one up, and what it used."
---

# Asking an AI agent

## The agent

Every Toil project page has an **Ask bar** in its top row: one line. Pressing into it opens the **focused view**: the conversation takes the
screen and the page steps back, with a slim strip that keeps the Toil project, its sprint
and the agent answering in sight. **Escape** or **Close** puts it away; the
conversation stays, for the rest of the Toil project's pages, until you reload.

- **The guided start** (#552) is what the chat shows before the first question:
  "What would you like to know about {name}?", then nine plain questions in four groups
  (How are we doing? What's in the way? Backlog. For others), beside **Before you ask**. What each is good for is its hover; the one line on the page is that "Who might need help?" never ranks anyone. The dialog's title is the project's name. You can still type your own, except with no AI agent set up, when the questions are off and the notice links to **Settings → AI agent**. Pressing a question asks its text
  through the same path as typing it; after the first answer the same questions are the
  **Suggestions** menu. The questions are `src/guided-questions.ts`, not the server's
  starters, which still back `api/agent/starters`.
- **Before you ask** is on the page, never in a popover, as the same one line at every width,
  "It reads what your connections can read, saved and live. It changes nothing.", with a
  **What AI can see** button that opens the rest: what the AI can see (this Toil project's saved
  copy, counted as items, code reviews, builds and deployments, and live reads through toil when
  the copy is not enough, read-only) and what it can't do (change anything in the systems named,
  see email or chat, read anything your connections can't already read). Who answers is the
  header's to say, and what it costs is the usage line's.
- **How sure is this?** is under every finished answer, worked out by code
  (`src/model/confidence.ts`) and never by the model, with an (i). **High**: every saved read worked, the data
  is under 24 hours old, and at most 1 in 10 of the items the question needs a field of
  lacks it. **Medium**: one of those slipped, or the answer names one item its tools never returned. **Low**: a read failed, the data is over 3 days
  old, there are fewer than 3 items to go on (code reviews, for the question about reviews), or the answer names more than one item its tools never returned, or half of those it cites. A question from the guided start is checked against
  the panels it needs; a typed question and a briefing against every read. At High the reason reads "All the data this answer needs was read, 13 minutes ago, across 134 items." ("All the saved data was read, …" for a typed question). Below High it also says what would raise it ("To raise this: sync again so builds can be read."). Under the word and its reason is one folded line, "What it looked at · 3 s · about $0.04 of usage (estimate)", which opens to the items the answer cited as links (a cited id the project doesn't hold as the bare
  id) and the usage breakdown. "Suggestions only. Nothing was changed." is said under the first answer of a conversation, not every one; "Answered by" appears under an answer only when it differs from the header's. The answer's own heading is not drawn (it repeats the question), though a screen reader still has it. The existing proposal
  cards still show the command to run, with no approve button.
- **Answers stream in** as the agent writes them, under a **status line** that says
  what it is doing, in plain words and never a tool's name ("Reading saved data: searching
  the items", "Reading live from your tools: checking the diagram", writing), and at the end how long it took. **Stop** cancels the
  question on the server and keeps what had arrived. Claude and Copilot stream as they
  write; Codex's SDK hands over its text a message at a time, so with Codex the status
  line is what moves between messages. A question never spins on silence (#688): the server says
  it is alive every 15 seconds, and if nothing at all arrives for 90 seconds the page stops
  waiting, keeps what arrived and says "The answer stopped arriving", with what to do. An
  agent that sends nothing for 5 minutes (no text, no event, no tool call; a tool call
  holds the count) is stopped with an error saying so, and to ask again or choose another
  agent.
- **The wording follows the theme only where nothing depends on it**: with themed wording on, the bar's welcome and note are in the
  theme's voice. The placeholder and the status line's source words read the same plain text in every theme, and so
  do the starter questions.
- **Get a briefing** briefs the Toil project in one press (#494). It is the guided start's first
  question, "Give me the full briefing", and still the command palette's Get a briefing and the
  Summary's Get a briefing button; the Ask bar has no button of its own for it. Its question comes from toil,
  `toil projects analyze prompt <toilProject> --host toil-ui`: the standard method with
  the Toil project's own lenses and focus ([How briefings are made](https://imagile-dev.github.io/toil/docs/ui/screens/#how-briefings-are-made)). It answers with a
  briefing block, which the server lifts out of the answer and checks, every id in it
  against what the agent's tools read: a recommendation, then the reasons, each item
  with why it's there and the next step, then what changed, and anything the
  Toil project's focus left out. The briefing, the item drawer, the chat and the earlier
  briefing's page all lay it out, with the rest of the answer as **Evidence**, folded until you
  open it. An answer with no briefing block is shown as it came, and says so. With a
  toil that has no `projects analyze prompt`, the AI agent is asked Toil UI's own question
  instead, and the answer warns that it did. Each whole briefing is kept in the
  Toil project's earlier briefings, and the answer links to it.
- **Citations are links in the text**: in every answer, each `[[id]]` is an ordinary link
  (a short source name such as ADO or GH, the item's key and a cut title) to its page (a
  pull request to its host). Hovering or focusing one shows the whole title, its source and
  status, type, assignee, estimate, sprint and last update; the status is also in the
  link's name for a screen reader. An id the
  Toil project doesn't hold stays the bare id, marked, and the server's check above the
  answer still names any id its tools never returned.
- **Each question carries the chat so far**: its last 8 questions and answers, each
  answer cut to 1,500 characters. An item an earlier answer named is still checked
  against what the tools return for the new question.
- **Switch agent from the chat.** The strip's switcher lists Claude, GitHub Copilot and
  Codex, each with its model and whether it can answer. A choice holds for this chat
  from its next question, which carries the conversation so far; the default stays in
  Settings. An adapter that can't answer is listed with the reason and **Install** or
  **Fix**, never left out. Each answer names the adapter and model that wrote it.
- **Every task remembers one agent for each Toil project** (#494, #666). A whole answer in the chat
  (a briefing or an ordinary question), Categories' Ask your AI agent and Improve, and Find hidden blockers
  each record the agent they ran on, in `<data folder>/toil-project-agents.json` (an adapter name per
  Toil project name, Toil UI's own state, never in the Toil project file), and each starts on that
  agent if it can still answer, else on the default from Settings, AI agent (Claude, GitHub Copilot
  or Codex). With neither able to answer, nothing runs until you pick one: no task stands in an
  agent nobody chose. The ticket rules' check (before a Refine, and on **Find items to refine**) starts on
  the same agent, and records nothing, since it has no picker of its own. A few words beside **Answered by** say which: "last used on this Toil project",
  "your default", "pick one to start" or "picked for this chat". Picking another agent and asking
  updates the memory; a question that names no agent, or an answer that fails, is stopped or comes back empty, doesn't. Renaming a Toil project moves its
  memory, and a Toil project toil no longer has is forgotten on the next full sync. The sample
  remembers nothing.

The chat answers with the agent your organization already approved, on the
subscription you already have. Toil UI has three adapters, each an optional peer
dependency that is loaded only when it answers:

| Adapter | Package | Starts | Signs in with |
|---|---|---|---|
| Claude | `@anthropic-ai/claude-agent-sdk` (and its peer `zod`) | `claude` (Claude Code) | Claude Code's own login, or Bedrock, Foundry or Vertex through Claude Code's environment switches |
| GitHub Copilot | `@github/copilot-sdk` | `copilot` (the Copilot CLI) | your Copilot seat, through the CLI |
| Codex | `@openai/codex-sdk` | `codex` (the Codex CLI) | the CLI's ChatGPT sign-in or its own API key setup |

Choose the default under **Settings, AI agent**: the adapter, each adapter's model
(empty for its CLI's default), the CLI's path (empty to use the one on `PATH`) and,
for Claude, the endpoint. The choice is kept in `<data folder>/agent.json`, never in
toil's config, and has no field for a key: each SDK signs in the way its CLI does.

## Installing an adapter's SDK

**Settings, AI agent** opens on a card for each
AI agent with its worker and its state (Ready, Not set up yet in a calm tone, or Needs one more step with the
reason shown under the cards), and an **Install** button on each AI agent that isn't installed. Picking a card
makes that agent the default, and **None** leaves the dashboards alone; **Save** keeps it. Whether its SDK
is installed and at which version against the one Toil UI was tested with, which CLI it would
start, and anything worth knowing, are one step in under **Details for whoever sets it up**;
models, the CLI path and the endpoint are behind **Advanced**. A missing SDK has an **Install** button, which shows the one
command it will run, word for word, before anything runs:

```bash
npm install --global --prefix <the prefix Toil UI is installed in> --ignore-scripts --before=<14 days ago> --no-audit --no-fund --omit=optional @openai/codex-sdk@0.160.0
```

Pressing **Install** runs it through the npm that came with your Node, with no shell and
your own npm config, so your organization's registry and proxy apply. If the install fails, Toil UI offers a registry helper: on a press, it writes one `registry=<url>` line to the user npmrc (`ui/server/agents/npmrc.ts`) and you try again. The Copilot CLI's package installs along with its SDK (`docs/decisions/561-ai-helper-installs.md`). npm's output
streams into the dialog, and Toil UI then loads the SDK to prove it installed; a
failure shows npm's own message and the fix. **Copy command** is beside it, for a
machine where you'd rather run it yourself. This is the one thing Toil UI runs npm
for (docs/decisions/343-ask-up-front.md).

- **Only the tested versions**: `@anthropic-ai/claude-agent-sdk@0.3.289` with
  `zod@4.6.7`, `@github/copilot-sdk@1.0.16` and `@openai/codex-sdk@0.160.0`, exactly
  (`ui/server/agents/tested.ts`). Nothing else is ever named, and `--before` holds
  everything npm resolves, the SDK's own dependencies included, to releases at least
  14 days old.
- **Where it goes depends on how Toil UI is installed.** Installed globally, the SDK
  is installed globally into the same prefix, read from where Toil UI is rather than
  from npm's config, so a global install under another prefix still lands beside it.
  Its optional dependencies, each SDK's own copy of its CLI, are left out: Toil UI
  never starts them. In a project's `node_modules`, it installs into the project with
  `--save-exact`. In a clone of this repository, it installs at the root with
  `--no-save`, naming the agent SDKs already there again, since an unsaved install
  removes the ones it doesn't name.
- **Run with `npx`, it can't install**: npx runs Toil UI from its cache, which npm
  clears when it likes, so there is no folder to install beside. The dialog says so;
  install Toil UI with `npm install -g @imagile-dev/toil-ui` and start it as `toil-ui`.
- **Not into Toil UI's own folder.** Its `package.json` lists the SDKs as optional
  peers, so npm reports them up to date there and installs nothing.
- **Claude's bundled CLI.** `@anthropic-ai/claude-agent-sdk`'s platform package is an
  optional dependency that npm sometimes skips. Toil UI doesn't need it, since it
  starts the `claude` it finds, and the status says so rather than fail.
- **Copilot on Windows.** npm installs the Copilot CLI as `copilot.cmd`, a shim no SDK
  can start without a shell. Copilot's SDK starts a `.js` CLI with Node itself, so
  Toil UI starts the script the shim runs (`node_modules\@github\copilot\npm-loader.js`
  beside it) and says so in the status. Claude Code and Codex install as `.exe` files.

- **Only the CLI already on this machine.** Toil UI finds it on `PATH` (skipping
  relative entries and the working directory) or at the path you set, which must
  name that CLI, hands that path to the SDK, and never downloads one.
- **An environment of its own.** The CLI gets only what it needs to run (paths, home
  and temp folders, proxy and CA settings) and its own sign-in variables. toil's
  `TOIL_*` variables, `GITHUB_TOKEN` and CI tokens never reach it. Not found is a plain
  error naming the CLI and the fix. On Windows a `.cmd` shim can't be started by the
  SDKs, so point at the `.exe` (Copilot's npm shim is the exception, above).
- **Read-only tools, one Toil project.** The agent gets `owi_query`, `owi_get`,
  `owi_similar` (likely duplicates, scored as `toil util owi similar` scores them)
  and `owi_history` over the cache, `pr_query`, `pr_get` and `pr_metrics` over its
  pull requests (what each waits on, its flags, and flow figures by author kind with
  their sample sizes), `people_list` and `person_get` (each person's plate as the
  People view works it out, with the Toil project read live through `projects show`, and
  told it describes load, never performance), `readiness_list` and
  `readiness_get` (each item's readiness verdict and its rows, as the Backlog's ready check
  works them out), `proposal_fields` (a write command's input fields,
  told it describes load, never performance), `worklog_day` (one day's worklog page,
  with what it can't vouch for), `standup_report` (a range of days as the Stand-up folds
  them, each line numbered), `proposal_fields` (a write command's input fields,
  from toil's registry), and `toil mcp`'s read tools for live lookups, called through
  toil's `execute()` with `readOnly: true`. The Toil project is fixed to the one on screen.
  There is no write tool, and each SDK's own tools (shell, files, web, plugins, other
  MCP servers) are switched off.
- **Citations are checked.** Every answer cites the work items and pull requests it
  used as links.
  The server holds each id it names to what its tools returned, and flags any other
  as unverified above the answer. An assignment's own item, handed to the agent in its
  prompt (and so the item a ticket rule was checked on), counts as returned; no other id does.
- **Writes are proposals.** A change the agent suggests comes back as a card with the
  `toil … --allow-write` command line for you to run through toil's write gate. The
  agent can't run it.
- **Codex takes tools only from an MCP server**, so for the length of one question
  Toil UI serves them at `api/agent/mcp` on its own loopback port, behind a token made
  for that question. The token reaches Codex in its environment, never on its command
  line, and the endpoint refuses any request carrying a browser's `Origin`.
- **Codex runs in a Codex home of Toil UI's own**, `<data folder>/cache/codex`, not
  yours. Codex adds whatever its home's config names (MCP servers, profiles, plugins,
  hooks, skills) to what it's given, so with your own home your servers would start
  beside Toil UI's. Toil UI's home holds a `config.toml` it rewrites before every
  question, so `codex mcp list` there shows only `toil_ui`, and `auth.json`, a hard
  link to the one in your Codex home (`$CODEX_HOME`, else `~/.codex`). A hard link is
  the same file under a second name, not a copy: a token Codex refreshes is refreshed
  for both, and once you sign out of Codex the next question removes the link and says
  so. With no `auth.json` (a sign-in kept in the OS keyring, or none), `CODEX_API_KEY`
  in Toil UI's environment signs in instead. Your data folder and your Codex home must
  be on the same drive. `toil-ui wipe` deletes this home with the cache, along with
  Codex's record of Toil UI's questions, and leaves your own `auth.json` alone.

- **Your own instructions.** Under **Settings, AI agent**, general instructions (for
  example "answer in British English") and a custom voice, each up to 4,000
  characters, kept in `agent.json` beside the adapter. They come after the rules in
  the prompt, and the rules win: they can't change the citations, the figures, the
  proposals or what the tools can do. **Show the full prompt** shows exactly what
  the agent is sent.

With no adapter chosen, the chat says in plain words that no AI agent is set up and where
an engineer sets one up (Settings, AI agent), with the three adapters and their packages one
step in, behind **Details for whoever sets it up**; its switcher can still
choose an installed one for that chat. The notice goes as soon as an AI agent can answer: the chat
reads the AI agents again whenever the page moves, so installing on the Settings page needs no
reload. An AI agent that is installed but can't start yet says so instead, with the reason one step
in. `toil-ui --sample` keeps the scripted agent,
which answers its starter questions, the briefing and the workflow jobs from the sample data (a job's answer says nothing was read and lists every check as unchecked). Asked anything else, it says so and offers the questions it can answer as buttons.

## What the agent's models used

Each SDK reports what a question used, and Toil UI keeps that report, one record per
model call or running total, read only from the SDK's own events (no billing API is
called):

| Adapter | What the SDK reports | What Toil UI shows |
|---|---|---|
| Claude | each step's `usage` by message id, then the result's `modelUsage` per model and its `costUSD` | tokens (in, out, cache read, cache write) per model, and the dollar figure as the SDK's estimate; on a Claude plan (no API key, Anthropic's own API) it says "API-equivalent", since the plan isn't billed per token |
| Codex | `turn.completed`'s `usage`: input (which holds the cached input), cached input, cache writes, output | tokens; a dollar figure only from rates you enter, labelled "computed from your rates". The SDK names no model, so a Codex record names the model you chose, or says it wasn't named |
| GitHub Copilot | one `assistant.usage` event per model call, with `cost` as the premium-request multiplier, and `session.usage_info` for the context. Copilot bills the multiplier once per prompt: only the call the prompt started (`initiator` `user`) counts it, and the agent's follow-up calls in the tool loop count 0 | tokens and premium requests, never dollars; premium requests left from the SDK's experimental `account.getQuota`, marked experimental |

- **Under each answer**, one line in its folded line, "about $0.04 of usage (estimate)", or "Covered by your Claude plan (about $0.12 of usage)" on a Claude plan. With no dollar figure there is no cost line: the fold's line says the tokens instead, and "What it looked at" leaves the cost out. The fold opens to one line per model: `2.1k in · 380 out · 14k cached · cache
  write not reported · ~$0.012 (SDK estimate)`. A figure the SDK didn't report reads
  "not reported", never 0. When the saved Codex rates can't be read, a Codex answer says so in the open.
- **In the chat's footer**, from the second answer (one answer's usage is the chat's), the chat's running total, split by model, and how full
  the last answer's context got, where the SDK says (Claude and Copilot; Codex's SDK
  doesn't). On a phone the chat's header is one line, "Answered by … · Change".
- **Usage, under Settings, General, Advanced**, behind its **More detail** (beside the count of toil's own commands): the last
  30 days by day, adapter, model and Toil project, the chats that used the most, and an
  **Export as CSV** download made in the page.
- **One adding-up rule**, `addUp` in `src/model-usage.ts`, read by the server's ledger,
  the footer, the heading and Settings: reports with one id are one report, merged to
  the highest of each figure (a running total), and different ids are summed.
- **The ledger** is the cache's `usage` table, apart from everything a sync writes: a
  sync's cleanup or a Toil project leaving never lowers a total. It follows the cache's
  retention, `toil-ui wipe` clears it, and it is never sent anywhere.

**Codex rates** are optional, in Usage under Settings, General, Advanced, inside **More detail** (a link to them,
`#/settings/general/usage/rates`, opens all three and focuses their heading): the Codex SDK reports
tokens and no dollar figure, so with your input, cached input and output rates, in
dollars per million tokens, Toil UI computes one for each Codex answer from then on,
labelled as computed from your rates. They live in `<data folder>/usage.json`. A value
that doesn't parse is refused, naming the setting, and while the file can't be read a
Codex answer says why it has no dollar figure. The figures are what the SDK reports:
the vendor's own bill is the authority.
