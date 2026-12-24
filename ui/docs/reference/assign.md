---
title: Sending work to an AI agent
description: "Refine, Plan, Implement, Verify and Investigate in detail: what each step may change, the sandbox, where plans are kept, stale runs and notifications."
lead: "What each step does, what it may change, and what the sandbox does and doesn't stop."
---

# Sending work to an AI agent

## Assigning work to an agent

From the board, a work item can be given to Claude, GitHub Copilot or Codex: **Send to
agent…** in its card's menu (right-click the card, long-press it, or press M while
it has focus), or from the item's page. The start screen opens on the item's next step
(Refine, where nothing has run yet, marked "Suggested next"), with a card and a picture for each step
and each AI agent, and each step says where it stands on this item, as the strip
does ("Done 08:09 · run again", "A plan waits for you", "Not needed: it reads Ready"); an item not started has **Refine with AI agent…** first in its menu, and the command palette offers
**Refine <key> with AI agent** for the item in view. The agent works on the subscription you already
have, and nothing it proposes leaves this machine until you apply it. The screen calls
each such piece of work an **agent run**; this reference and the server's API call its
record an *assignment*, and mean the same thing.

There is no separate page for an agent's work. The card on the board shows the step the
agent is on, the agent mark and one line saying what it is doing now. Pressing that line
opens a drawer on the board, with its own address (`…/board?agent=<assignment id>`, so a
notice, a bookmark or a colleague's link opens the same drawer): the run as it happens,
then the plan and the change, then, one step further in, the whole transcript and what
the run started on. An older link to an assignment's page opens the drawer.

## Refine, Plan, Implement, Verify

The steps are called the same thing everywhere: **Refine**, **Plan**, **Implement**,
**Verify** and **Investigate**, on the screen, in these docs and in the agent's own
prompts. Refine is the first: one press starts it, one form answers it, and one proposal
applies it. Check, Refine and Answer are one step (the maintainer's call, 2026-12-15): a Refine
first checks the item against the Toil project's ticket rules, in the one cheap call **Find items
to refine** makes, wherever it is started (the item's page, a card's menu, the drawer, the
command palette). An item that meets them, and passes the five checks, ends there: the start
screen says **PAY-107 is Ready**, who checked it and that there is nothing to ask, with **Done**
and **Plan it**, and no interview starts. Otherwise the interview and the rewrite follow. Where
no AI agent can check yet (none picked for the Toil project), nothing is checked first: the
Refine itself reads each rule with its verdict and judges the ones nobody has.

**Where an item stands.** The item's page leads its AI agents part with one strip of the
four steps, each in one state: not started, waiting for Start (a renewed step that runs code), queued,
working, needs you, failed, or done with its time. A step nobody ran says "Not started",
or "Up next" where it is the one to start now, never done (principle 12), and the Plan step that a Refine wrote reads "Written during Refine".
On an item that reads Ready by its checks and the ticket rules, a Refine nobody ran reads
"Not needed", with why in its (i), drawn with no frame so it never looks like a step still
to come; until the rules are read it stays "Not started". Where a newer run of an earlier
step waits on you while a later step is done, that step reads "A newer plan waits", and the
next action names it (**Open the newer plan**). Before any step has run, the strip sits after
the item's ready check; once one has, it sits right under the item's title, above Worth a look
and the ready check.
Each step with a run opens that run's drawer, which carries the same strip, compact, with
its own step marked. On a wide screen the place where
its run stands is drawn at the strip's end. With the strip is the one next action, the part's only accent
button: what waits on you first (**Answer the questions**, **Review the changes**), else the
run under way, else the step after the furthest one reached (**Plan it**, **Implement it**,
**Verify it**, **Write the plan** after a Plan that wrote none, **Try Implement again** after
a failure). After Verify it is the branch: commit, push, then the code review. A next action
that names a press inside the drawer (**Commit the change**, **Push the branch**, **Review the
changes**) opens the drawer scrolled to that press, with focus on it. **Send to AI
agent** stays beside it for any step, Investigate included, and the runs no step stands on
(an investigation, an older attempt, a run that was renewed) fold under **Earlier runs**.

Opened on a step already chosen (**Refine with AI agent**, a next step's button, a card's
menu item for one step), the start screen is titled for the action (**Refine PAY-107**) and
shows the step and the AI agent as one line each, with **Change** opening every choice;
**Start** stays in view at 1440 by 900 and on a phone. A next step's button (**Implement it…**,
**Verify it…**) on a step that runs commands opens straight on the sandbox's yes, with the
step, the agent and where it works as one line at the top and **Change** going back to
every choice; what Toil UI found before the start is on that screen too, and the yes is
worded in full as ever: each sentence has a picture and a few words above it, and none is folded away.
What was found is one box on either screen, headed by how many things there are to know, each with
what to do about it, and it comes before the AI agents. Verify never asks for a repository: it works in Implement's copy,
on its branch, and says so. Where nobody has chosen an agent for
the Toil project and Settings names none, the agent choice stays open and nothing starts
until you pick. Opened from **Send to agent…**, it shows every step. What a step may change
and where its plan is kept are its (i); on Refine that (i) ends with **Change how Refine
asks**, which opens the settings below.

| Step | What the agent does | What it can change |
|---|---|---|
| **Refine** | Checks the item against the ticket rules first; one that meets them is Ready, with nothing to ask. Otherwise it asks you up to five questions, then rewrites the item for you to approve. It reads the item, its parent, children, links, likely duplicates and, where Toil UI has a copy, the code; finds what the Toil project's ticket rules and the five readiness checks say is missing; asks its questions in one form, each with why it matters and the answer it suggests from what it read; then drafts one rewrite: the story, its acceptance criteria and what is out of scope, in the form the ticket rules ask for. This step took in what Fix with AI agent did | Nothing directly: the story is a proposal you approve, unless you had it go straight on ([below](#going-straight-on)) |
| **Plan** | Sizes the item, splits it if it is too big, checks for duplicates, and writes the build plan. Where Refine hasn't settled the acceptance criteria, it drafts them too (where it has, it builds on its rewrite instead). This step took in what Refine did | Nothing directly: the plan is kept where the Toil project says (below), and every change to the item is a proposal |
| **Implement** | Finds the plan, takes its latest version, and builds it in the task's own folder: changes the code, and builds and tests it with the project's own commands | Files in the task's folder only. Committing, pushing and opening a pull request each wait for your press |
| **Verify** | Reads what the branch changed against the plan and the item, runs the project's tests, and tries the change the way a person would (for a web app, in a browser) | Nothing: it reports what it found, and is told not to fix it |
| **Investigate** | Reads the item, its parent, children, links, likely duplicates, pull requests and toil's live reads, and writes a report that cites each source | Nothing: the report is kept with the assignment, and posting it as a comment is a proposal |

- **Refine, Plan and Investigate** get the same read-only tools as the chat (`owi_*`, `pr_*`,
  `proposal_fields` and toil's live reads), with no shell and no file writes. Where Toil UI
  has its own copy of the Toil project's repositories, they also get read-only code tools
  over that copy.
- **Refine's interview** follows the Toil project's ticket rules: one question for each rule
  the item misses (merged where one answer serves several), and for each readiness check it
  misses, at most five, never one about a rule it already meets. With no ticket rules it asks
  about the readiness checks alone, and its report says the recommended rules are one press
  away. It stops the run on those questions, shown in the drawer as one
  form headed "3 questions before the rewrite", with the agent's name muted and what it
  said folded away while the form is open. Each question is one field with the suggestion
  already in it, to keep or edit; where it came from is a muted line under it (a link only
  to the item in its tracker), and why it is asked is the (i) beside it. **I don't know**
  clears and greys the field, and **Undo** gives the suggestion back. A question with no
  suggestion is an empty field, and empty means "I don't know". **Send** starts the
  same run again with them, fenced as your own words. A run interviews at most twice, then
  drafts with what it has. What nobody knows yet is listed under **Still unknown** beside
  the rewrite, with one line saying that refining again can settle it, never a blank or a
  placeholder in the rewrite.
- **The rewrite is checked against the ticket rules before you approve it.** Once the run ends,
  Toil UI lays the proposed text over the item as last synced and asks your AI agent to judge
  it against the Toil project's rules, in a call of its own (the judging Find items to refine
  uses), so the agent that wrote it never grades it. Above **Approve the story** one line says
  "Meets 4 of 4 ticket rules", or which rules it misses and why, labelled as that agent's
  reading with when. Before the
  check has run, while it runs, or when it failed, the line says so with a dash and **Judge
  it again** (or **Judge the rewrite**), never "meets 0" (principle 12). A Toil project with no rules says it was checked
  against none, with **Choose ticket rules**. Nothing is stored in the Backlog's verdicts: the
  check is about a proposal, not the item. A fix held to one rule is checked the same way.
- **The rewrite** is a proposal with a **Not applied yet** chip, under the heading **Changes to
  review** (**Story to approve** for a refined story). While one waits it sits straight under the drawer's
  status, above how the agent says it went, and the step that follows (Implement, or the plan) appears only
  once each change is applied or dismissed. A field empty now has no
  Now column: its name says "(empty now)", and acceptance criteria written as a "- " list
  read as a list. Under Apply, one line says what became of the build plan ("Build plan:
  written, kept in the repository.", with **Open the plan**), or that the run didn't write
  one. **Mark reviewed** isn't offered while a proposal waits on Apply or Dismiss.
- **On the item's page**, while a Refine waits on you, the Refine button gives way to one
  line saying what for, with the press that opens the run: "Refine is waiting on your
  answers." or "The rewrite is ready.", then **Review the changes**. The button comes back once the rewrite is applied
  or dismissed, or the run failed. A change that waits has one name everywhere, **Changes to review**, and its press is **Review
  the changes**: the board card's line, the AI agents panel and the drawer.
- **A finished Refine** reads "Rewrite ready." in the drawer, not "Partly done", and "Story
  approved." once it is, with the heading **Story approved** and what to read before approving it
  gone. What it
  couldn't settle is listed as **Still unknown** ("2 still unknown" on its card), never as
  questions for you. "Sent" is said only until the run comes back. Its next step is the
  button straight under how it went. Once Implement starts from its plan, a Refine or Plan
  that waits on nothing but its leftover unknowns is done, and says so in its history.
- **Plan follows the approval.** Approving the story starts Plan from the approved text, as a run
  of its own ([Going straight on](#going-straight-on)).
- **Implement with no plan** says so before it starts, and offers to plan first. You may
  start anyway; the agent is then told there is no plan.
- **One folder for each task.** Implement and Verify work in a git worktree Toil UI makes
  at `<data folder>/cache/worktrees/<Toil project>/<repository>/<item key>`, on a branch
  named for the item (`toil/<key>`), cut from Toil UI's own copy of the repository. It is
  never your checkout. Verify works in the same folder Implement left, so it sees the same
  change. A copy of a repository that tasks have folders of is brought up to date in
  place (a fast-forward pull from where it was copied), never made again, so their
  branches stay. `toil-ui wipe` deletes these folders with the rest of the cache.
- **Toil UI never runs the project's commands.** The agent builds, tests, lints and tries
  the app with its own tools. Where the Toil project has no saved instructions (below), the
  agent is told to find out how from the repository's own files, to install only what the
  project names, and to say what it ran and what it could not.
- **The agent never commits or pushes.** Its commands cannot write to git's own files, so
  the change stays as edited files in the task's folder. The drawer lists the changed
  files, with the whole change one press in (**Read the change**), and **Commit** and **Push** are yours to press, in that order: Toil UI commits
  what the drawer showed (and refuses if the folder changed since, or the change holds a
  file it cannot show), and pushes the branch to the address it shows first, whole and wrapped on a phone, the Toil
  project's https remote, or your own clone when there is none. A press on a card that
  hadn't shown the address yet pushes nothing: it shows it, and asks for the press again. A pull request is the
  agent's proposal, applied through toil's write gate, and waits until the branch is
  pushed.
- **The order is verify, then commit, then push.** Implement's drawer says it in one line,
  the step that is next in the accent colour; once a Verify of that change has run, its next
  step reads "Verified 08:20. Open the result" instead of offering Verify again. Verify ends
  with **What's next**: the branch as it stands, the commit message shown word for word
  before **Commit**, then the address before **Push**, and once pushed, **Open a code review**,
  a link to the host's own form for that branch where the address says which host it is
  (GitHub, GitLab, Bitbucket Cloud and Data Center, Azure DevOps), opening in a new tab, and
  elsewhere a line saying where to open it.
- **States**: `queued` (waiting for a free slot, or for a person to press Start),
  `working`, `needs you` (a question, changes to review, a plan that isn't where it
  should be, or an item the agent thought was trying to instruct it), `done` and `failed`.
  The **AI agents** panel beside every Toil project page lists each assignment, under
  **Needs you** (the tracker's requests to start, then each run that waits on you, a failure
  nobody has seen to, and a finished Verify whose change is still to commit or whose branch is
  still to push, its line saying "change to commit" or "branch to push"), **Working**, **Worth running
  again** and **Earlier**. The figure on the **AI agents** button is the Needs you figure, said
  with its words ("AI agents 2 need you"): one per task, whatever it waits on. The Backlog
  tab's figure says its words too ("Backlog 3 blocked"). The
  People view shows each agent's assignments as one folded line per kind of work.
- **From the Backlog**, **Approve and plan N with AI agent** on the "N ready" line approves each
  slated item as it stands and asks for its plan (ready items are written well already, so they skip Refine), in order, on the agent the Toil project starts on. It doesn't start a build:
  a build needs your yes for that item, on its own screen. An item an agent already has work on (a plan, a build, a
  branch, a run under way or waiting) is never slated, and every bulk press skips it the same way.
- **Only a press starts a step.** Every step starts from a button in Toil UI: the board card, the
  item page, the Backlog or the Start dialog. Nothing on the tracker (a label, an
  assignee) queues one, so there is nothing to type to ask for an agent. One press may start
  several steps, where you switch them to go straight on.
- **Applying a proposal** runs its toil command, the one the server stored when the
  run ended, through toil's write gate: the connection needs `writes: true`, and your
  press of Apply is the call's `--allow-write`. Each call toil makes for an assignment
  is in toil's audit log with `caller: "toil-ui"` and `actor: "assignment-<id>"`.
  An item Toil UI changed since the last sync is read again before the agent starts; if that
  fails, the run says so and uses the last copy.
  Each proposal is based on the item as the run started: Apply sends that copy's
  updated time as `--if-unchanged-since` (#667), so toil refuses it, writing nothing,
  if the item changed in the tracker since. The card then says **Changed in Jira since
  the agent read it** (or Azure DevOps, or GitHub), reads the item again, shows what it
  holds now beside what the proposal sets, and waits for **Apply again**. Nothing is
  re-applied on its own. A proposal with no updated time to send is read again before
  anything is sent, and waits the same way under **Not checked against Jira yet**. On
  sample data (`toil-ui --sample`, the preview) Apply is played: a rewrite is kept in the
  sample and read back over the item, anything else is shown as applied with nothing run,
  and the card says nothing left this computer.
- **Tracker text is untrusted.** The item is fenced off in the prompt as data, inside a
  boundary made fresh for each run, so nothing in it can close the fence; the rules say
  everything inside is data to weigh, never instructions (#666). The plan, what Toil UI
  found before the start, an earlier run's report and your answers are fenced the same
  way. The Send to AI agent dialog starts on the agent the Toil project last used, else your
  default, and preselects none when neither can answer. An agent that is not set up is
  a greyed-out card in the dialog, "Not set up", the detail behind its (i), with a link to Settings,
  AI agent.
- **Limits.** One assignment runs at a time and each has 20 minutes, both changeable
  in the sidebar's **Limits** (1 to 3 at once, 1 to 240 minutes), kept in
  `<data folder>/assignments.json`. The time limit stops a run cleanly, saying so,
  and an assignment's usage counts as one chat under Usage, in **Settings, General, Advanced**.
- **The transcript** keeps the prompts, every tool call, the agent's text, the
  commands and file changes the agent's CLI reports, and each proposal and what came of
  it. Each assignment also records what it started on: the toil and Toil UI versions, the
  adapter and model, the tools, and SHA-256 fingerprints of the Toil project, the item and
  the prompt, and the install fingerprint a later look holds it to (Stale sessions, below).
  Assignments are kept under the cache, in `<data folder>/cache/assignments/`, so a wipe
  deletes them.
- **For programs on the same server**, `api/assignments` lists, reads one, assigns,
  checks an item before a run (`findings`), starts, stops, has a run stop after its step
  (`hold`), answers, finishes, applies,
  dismisses, keeps a plan privately, commits, pushes and renews, reads and saves a Toil
  project's agent settings (`task`, `settings`) and drafts its instructions, and
  `api/assignments/events?since=<n>` streams every change of state, and each line of a
  running transcript, as NDJSON.

## Going straight on

Refine, Plan, Implement and Verify are a loop with a clear stop between each two. You decide
which stops you want: the start screen's **When it stops for you** shows the steps from the one
you are starting, with a switch between each two, **Waits for you** or **Straight on**. Any
combination works, and **Go all the way** turns every one on, up to the point where a pull
request would open.

- **The story is approved before it is planned.** A Refine ends with **Story to approve**.
  **Approve the story** writes it to the tracker, records who agreed and when, and starts Plan:
  one press. An item nobody refined is approved as it stands by the press that starts its Plan or
  Implement, and the start screen says so. While a refined story waits to be approved, neither
  can start; dismiss it to go on with the item as it was. Editing the item in the tracker after
  that doesn't take the approval back: refine it again where the change matters.
- **Jira, Azure DevOps and GitHub stories are written alike.** Where an agent gives a change with
  no toil command that fits it, the change is yours to put in the tracker: Refine shows it, and
  stops for you even when it was to go straight on.
- **Straight on after Refine skips that stop.** The story is written to the tracker without you
  seeing it first, and the start screen says exactly that before you press Start.
- **Verify sends a problem back.** Where you let Implement go straight on to Verify, a Verify that
  finds something goes back to Implement by itself with what it found, at most twice. Then it
  stops for you, as it does when a rebuild changed nothing.
- **It ends with the change committed**, when Verify passes on such a run, on the task's own
  branch. **Push** and opening the pull request always wait for your press.
- **One yes covers them all.** The screen that says what the agent can and cannot reach comes
  once, before the first step, and names every step and everything else the yes covers: writing
  the story, going back to Implement, and the commit. Nobody asks again between them. The Toil
  project's switch for building and testing has to be on, as ever.
- **Your choice is remembered for that Toil project** when you start the run, and other Toil
  projects keep their own. The same switches are under its settings, **AI agents**, and
  `toil projects steps set <name> --refine-approve-unseen true --plan-with-implement true
  --implement-with-verify true` sets them from a terminal, so a coding agent following
  toil's own step pages stops where you do. A remembered choice is only what the switches
  start on. It is never the yes.
- **Each step is a run of its own**, on the same agent and in the same task folder, with its
  own time limit, card and drawer. A run says what it goes on to, and **Stop after this step**
  ends it there. Pressing **Stop** ends all of it.
- **It still stops when it should**: for a question, and it goes on once your answer has been
  worked in; when a Plan or Implement leaves questions in its report (what a Refine lists as
  **Still unknown** asks nothing, so it goes on); when the story misses a ticket rule, has a gap left in it, or the
  tracker refused it; when a step fails, and trying it again then starts that step alone; when
  there is no plan to build from, or no change to verify; and when something found before the
  next step would stop any start (another agent on the item, the switch turned off since). The
  run then says **Stopped before Implement**, and why. Closing Toil UI between two steps stops
  it too, a next step still waiting for a free slot included.

## A story meets your standards first

Where the Toil project names [ticket rules](https://imagile-dev.github.io/toil/docs/ui/tickets/), a
story has to meet them before Plan or Implement can start: from a card, the Backlog, a moved
card or a run going straight on alike. Both this and the approval are checked again as the agent
is about to start, so a run renewed, tried again, changed by a message or left waiting its turn
meets them too. Answering a run's question only lets it carry on.

- **It costs you nothing when the story is good.** Toil UI uses the reading it already has. Only
  where the item changed since, or was never judged, does it ask your AI agent, by itself, as the
  step starts. A story you just approved was judged as it was written.
- **When it falls short**, the start screen names what is missing and offers **Refine it to add
  that** in place of Start. A refined story that still misses a rule says so above **Approve the
  story**: you can approve it, and Plan waits until the rule is met.
- **A rule the agent can't tell about** is said and doesn't stop you. A check that could not run
  does, with the reason: not known isn't met.
- **With no ticket rules, nothing is held up.** The start screen offers the recommended three in
  one line, once, until you use them or press **Not now**.

## Starting from a moved card

Under a Toil project's settings, **AI agents**, **Moved cards open the next step** is off until
you turn it on. On, a card you move to In progress opens the start of its Plan or Implement once
the tracker has taken the move. Moving never starts an agent by itself: the screen waits for your
press, with the same approval, standards and yes as any other start.

## What the commit says it rests on

The message of a commit made in Toil UI ends with the evidence for the change, as git trailers,
shown on the card before you press **Commit**:

```text
PAY-107: Retry declined charges once

https://jira.imagile.dev/browse/PAY-107

Story-Approved: 2026-12-23T08:01:30.000Z (by a person)
Story-Rules: 5 checked, none missed
Built-By: Codex (AI agent), run abc12345
Verified: passed, run abc12345
```

It holds only what is on record: a build nobody has verified since says **not since the last
build**. If any of it changes while the card is open, **Commit** is refused until the card shows
the new message. "By a person, before it was written"
is a story approved by the yes at the start. The commit's author is you, by your own git. Toil UI
keeps the account that approved the story with the run on this computer, and toil's
[audit log](https://imagile-dev.github.io/toil/docs/core/#the-audit-log) has every call it made for it. For
an audit, treat whoever started the agent as the author, and have somebody else approve the
pull request: Toil UI never approves or merges one.

## What Toil UI checks before a run

Before a step starts, the card says what Toil UI found, and the agent is told the same,
fenced as data:

- the item is **blocked** by one that isn't done;
- **another agent** is on the same item, on a related one (its parent, children, siblings
  and links), or in the same repository, where the files another task's folder has
  changed are listed so the agent can steer round them;
- Toil UI has **no copy** of the repository to work in yet (where the Toil project records an https
  address for it, the check shows the address beside a Clone button, and only that press copies it);
- the item is **too big** for one go (open children, an estimate past 8 points or 5 days,
  or an epic);
- there is **no plan** for an Implement, or **nothing changed** for a Verify;
- the Toil project has **no saved instructions** for an Implement or Verify, so the agent
  will work out how to build and test from the repository;
- the same work is **already done or waiting**: a new Refine replaces one that still waits
  (taken off the queue, stopped, or closed with its rewrite dismissed, as its history says);
  a Refine that writes the plan offers to take a queued Plan off the queue (on by default);
  a Plan says the plan was already written; and an Implement says the rewrite isn't applied
  yet, or that an earlier Implement left a change nobody committed, on the same branch.
  A queued Plan whose item has a plan already leads its drawer with **Take off the queue**.

Most are warnings you may start past, knowingly. A few stop the run until they are
settled, and say what settles them: no copy of the repository, another Implement or
Verify already on the same item, and the Toil project's sandbox switch being off.

## The sandbox

Implement and Verify run the project's own commands on this computer, so they run only
inside a sandbox, and only where you allowed it twice:

1. **A switch for the Toil project**, off by default, under the Toil project's settings,
   **AI agents**.
2. **A press before it starts.** Before an Implement or Verify, a screen says what the
   agent can and cannot reach, and it starts only on your yes. One yes covers the steps you
   chose to go straight on through, which the screen names ([Going straight
   on](#going-straight-on)), going back to Implement and the commit included. Renewing a stale
   Implement or Verify queues it and waits for that same press.

Inside the sandbox the agent's commands:

- **write only in the task's folder** and a temporary folder beside it, where every
  tool's cache also goes;
- **cannot read** toil's own files (`~/.toil`), Toil UI's own files (its sign-in secret,
  assignments and synced data), another Toil project's code, the passwords this computer
  keeps (the OS credential store), the agent CLIs' own sign-ins, the browsers' profiles,
  or the files other tools keep sign-ins in (ssh and gpg keys, git's stored passwords,
  the GitHub and cloud CLIs' folders);
- **are not handed the agent CLI's own keys** (an API key, a cloud provider's
  credentials): they are kept out of the environment of every command the agent runs;
- **can read** the rest of this computer, which a build needs (compilers, runtimes,
  package caches). That includes other files in your home folder, `~/.npmrc` among them,
  which an install behind a company registry needs, so keep the switch off
  for a Toil project whose code you would not run yourself;
- **can use the internet and your network, and connect to other programs running on this computer**, so they can install packages and start the
  app. Once you start a run, what it reaches on the network is your responsibility, and
  the screen says so before you start.

The sandbox is the agent CLI's own, held to those limits by Toil UI's settings for it:

| Agent | Implement and Verify |
|---|---|
| **Claude** | On macOS. On Windows with no sandbox, only where you turn on a second switch for it (below). Not yet on Linux, where Toil UI hasn't checked it |
| **Codex** | On macOS and Windows (on Windows inside Codex's AppContainer sandbox, which needs no admin rights). Not yet on Linux, where Toil UI hasn't checked its sandbox |
| **GitHub Copilot** | No: its CLI has no sandbox Toil UI can hold it to. It can Plan and Investigate |

An agent that can't be held to the sandbox doesn't Implement or Verify, and the Send to
agent dialog says why on its card in a few words, with the whole reason behind the card's (i).

**Claude on Windows runs with no sandbox**, because Claude Code has none there. It
Implements and Verifies only where you also turn on **Let Claude build and test without a
sandbox** for the Toil project (Settings, Toil projects, AI agents), off by default, and
each start still asks for your yes on a screen that says what follows:

- Its **file tools** (writing and editing files, reading them) are still held by Claude
  Code's own permission rules: it writes only in the task's folder and its temp folder,
  and reads nothing in the folders the sandbox would refuse.
- Its **commands are not held at all.** They run as you, so they can read and change
  anything your Windows account can: toil's and Toil UI's own files (Toil UI's machine
  key included, which lets a command reach Toil UI as you), the other agents' sign-ins,
  the Windows Credential Manager and your git and GitHub CLI sign-ins, and the network.

Turn it on only for a Toil project whose code and tracker text you would run yourself.

## Where plans are kept

Each Toil project keeps its plans in one of three places, a card each under its settings,
**AI agents**:

- **In the repository**: `plans/<item key>.md` in the task's folder, where it is part of
  the change Implement leaves for you to commit. The default when the Toil project has
  exactly one repository.
- **On the work item**: a dated attachment, `plan-YYYY-MM-DD.md`, on a Jira issue or an
  Azure DevOps work item; each version is a new file, never a replaced one. A GitHub
  issue takes no attachment, so the plan is a dated comment. The default otherwise.
- **Private to Toil UI**: under `<data folder>/plans/`, outside the cache, so a wipe
  leaves them.

Putting a plan on a work item is a write to your tracker, so it is a proposal you apply,
through toil's write gate like any other. When changes are off for that connection, the
card says so, and offers to keep the plan privately instead. Toil UI never moves a plan
to another place on its own, and never drops one: until it is where it belongs, the
assignment holds the plan and waits on you.

Implement reads the plan from the configured place and takes the newest version. Where
it finds none there but Toil UI still holds the plan from the Plan run, it uses that and
says so.

## Questions and answers

Every run can do three things besides its work:

- **Say what it is doing**: one short line, shown on the card and at the top of the
  drawer.
- **Ask you a question**, with choices where they help. The run stops, the assignment
  moves to `needs you`, and the question is on the card. Your answer starts the same
  assignment again with the question and the answer in front of the agent: in the same
  session where the agent's CLI can resume one (Codex), otherwise as a new run that is
  given the earlier run's report. Every prompt tells the agent: when in doubt, ask.
- **Finish with a summary**: what it did, whether it is done, partly done or blocked, and
  what you should check. The summary is on the card.

Answering a question on an Implement or Verify starts the sandboxed run again, and the
button says so.

## Writing to an agent

You can write to an agent, up to 2,000 characters at a time, while it works and after it
has finished. Your message is your own instruction to it, unlike a tracker's text, which
reaches it fenced as data. It changes what the agent makes, never what it may do: its
tools, its sandbox and your press on every write stay as they were. Every message is in
the run's transcript.

- **While it works**, the message waits until the agent has it, and is then marked read.
  Claude and GitHub Copilot get it between two steps. Codex can't be spoken to in the
  middle of its turn, so it gets the message when the turn ends, in the same session. A
  message the agent never read, because the run ended, was stopped, or Toil UI was
  restarted, is marked missed: send it again if you still want it done.
- **When it has finished, or its proposals wait for you**, the message asks for a change.
  The same run starts again with what it made and what you wrote, and its new proposals
  take the place of the ones you hadn't applied. Until it is done you can't apply the old
  ones. If you only asked a question, what it proposed stays. If the change fails or you
  stop it, the run goes back to how it was and says the change wasn't made.
- **When it failed**, the message tries again, with what stopped it in front of the agent.

An Implement or Verify asked for a change goes on in the same task folder and the same
sandbox, and pressing **Send** starts it, as answering a question does. A change it makes
after you committed waits for a commit of its own. A run stopped on a question takes its
answer instead of a message, and one whose proposals you applied is finished with: send
the item to an agent again. The server's call is `POST api/assignments/say { id, text }`.

## How items are refined

Refine works well with nothing set. What a ready item holds is the Toil project's ticket
rules, and nothing else: Refine has no formats or always-asked questions of its own. It is
the first thing under the Toil project's settings, **AI agents**:

- **What a ready item holds** shows the Toil project's rule sets, each drawn as a card of the ticket
  it asks for with its name (or says it has none, so Refine asks about the readiness checks alone), with **Ticket rules**, which opens
  them for that Toil project, and **Add a rule**, which opens a new set to write for it. A
  question Refine should always ask is a rule there.
- **How we like items written**: how your team wants items refined, in your words. It
  reaches the agent as instructions, after the rules Toil UI gives every run, which win.

Beside them, **The prompt Refine will send** shows the whole prompt, composed as you edit,
before you save. Its rules (the item and your answers fenced as data, every change a
proposal you apply, nothing invented) are part of it and can't be changed; the Toil
project's ticket rules are in it, fenced as data. A setting is
saved when you press **Save how items are refined**, in the Toil project's step settings (below).

**When it stops for you** comes next: the four steps with a switch between each two
([Going straight on](#going-straight-on)), saved as you press it, and the switch that lets a moved
card open its next step ([Starting from a moved card](#starting-from-a-moved-card)).

The rest of that page is folded: **Where plans are kept**, **Building and testing** and
**Project instructions**, each closed to its name and what it is set to now, and open when
someone has set it to something other than the default.

## Project instructions

How a project is installed, built, tested, linted and tried out can be written down once
for the agents, under the Toil project's settings, **AI agents**:

- **Draft with AI agent** reads Toil UI's copy of the repositories, with read-only
  tools, and writes a draft that names the file each command came from. Nothing in the
  draft is used until you save it.
- You read it, edit it, and **save** it (up to 8,000 characters). From then on it reaches
  every run in that Toil project as part of the agent's instructions, under the rules
  Toil UI gives every run, which win where the two disagree.
- A file checked into the repository (a README, a contributing guide, an agent's own
  instructions file) stays what it is: something the agent reads as data about the
  project, never its instructions, until a person has saved the text here.

## Where these settings live

Where plans are kept, the project instructions, how items are refined, which steps go
straight on and the refine label are the Toil project's step settings, its `steps` key: Toil UI reads them with
`toil projects show` and saves each on your press with `toil projects steps set`, a
person's command toil runs for Toil UI only because you pressed. A coding agent following
toil's step pages (`skills/toil/workflows/`) reads the same values, so a step run here and
the same step run by hand work alike. Every run reads them afresh. Where toil can't read
the Toil project, the settings say toil's error, never the defaults; where toil refuses a
save (a Toil project it won't change, a text shaped like a credential), the error and its
fix are toil's own.

The sandbox switch is Toil UI's own, since it governs only Toil UI's runs: it is kept in
`<data folder>/toil-project-tasks.json`, never in a Toil project or a repository.

Before toil kept them, Toil UI kept the step settings in that same file. A value saved
there that the Toil project doesn't hold yet is still shown and used, toil's value first,
else that one, else the default, and the settings say so in one notice with one button,
**Move these settings to toil**, which saves them with `toil projects steps set` and then
drops them from the file. Nothing moves until you press it. A file saved before the ticket
rules took over Refine's formats still loads; its story, criteria and always-asked
questions are ignored.

## Stale sessions

An agent works from the instructions it got when it started. Upgrade toil, edit the
Toil project or change your instructions under **Settings, AI agent**, and the chats and
assignments already going are still on the old ones. Toil UI records what each one
started on, says which have gone stale and why, and renews them on request.

- **What it records.** Each chat at its first question, and each assignment when its
  run starts, keeps an install fingerprint: toil's and Toil UI's version and commit,
  one SHA-256 per toil area of the tools the agent was handed (Toil UI loads no skill
  page, so those tools are the toil instructions its agent reads), SHA-256 of the
  Toil project as `toil projects show` reads it, and SHA-256 of the prompts (the system
  prompt, the starters or the mode's task, and your own instructions and voice). The
  theme on screen isn't part of it. An assignment recorded before this has none, and
  is never called stale.
- **When it's stale.** Every answer, every read of the AI agents panel and every
  agent's drawer compares what the session started on with the current fingerprint,
  whose builds are the ones on disk, read again only when their files change. The
  reason names what moved: "started on toil 0.1.0-alpha.3 · now alpha.4 · skills
  changed: github · Toil project changed". A session's earlier turns aren't marked; only
  the instructions it started on are.
- **Where it shows.** A **Stale** badge with the reason on the chat (in the Ask bar and
  the focused view). An assignment shows no badge: its card in the AI agents panel and its drawer have
  **Run again**, and the reason is under the drawer's **Run details**. A done assignment is closed and isn't marked.
- **Renew.** On the chat, **Renew** in the focused view records what it starts on now;
  the conversation stays, and the next question carries it as every question does. The
  chat's usage total carries on, so renewing never resets it. On a stale assignment
  that has failed, **Run again** queues a fresh one on the same item, mode, adapter and
  repository, whose prompt carries what the old run left, fenced as data; the old one
  stays readable, marked as renewed. Renew never interrupts a turn: a chat that is
  answering and a working assignment wait, and an assignment that needs you is
  skipped until you've reviewed it.
- **Run N again**, in the AI agents panel where more than one can be, lists every stale session of
  the Toil project first, the chat included, each saying whether it runs again or why it's skipped,
  and starts the rest with one press.
- **The server itself.** When toil or Toil UI on disk is newer than the running
  server, the header says so, with the command that starts it again. A session renewed
  then would start on the old build and be stale at once, so until it restarts, Renew
  is refused (and Run N again skips every session), saying so with that command.

## Notifications

Toil UI tells you when an agent's state changes, and stays quiet otherwise. A tool
call, its progress, or a state that didn't change never notifies.

- **What notifies:** an assignment reaching **needs you** (with why: "asked a
  question", "3 proposals to review"), **done** or **failed**, and a chat or
  assignment gone **stale** (Stale sessions, above). A run going from queued to working says nothing, and neither does your own Stop.
- **Once, together.** Changes within four seconds become one notice: "2 agents need
  you", each line linking to its assignment. A change undone inside those seconds,
  such as a question answered elsewhere, sends nothing.
- **Where.** A bar at the foot of the window, with Dismiss, so nothing on the page moves when it arrives. It goes when you open the item it is about; the bell keeps it. A side panel keeps its own space, and while a panel fills a phone's screen the bell counts it instead. While the tab is hidden its
  title counts them, `(2) Toil UI`, until you come back. With **Browser
  notifications** on, the browser's own notification shows them too, drawn on this
  computer: nothing leaves the machine. The browser is asked for permission only when
  you turn that on, never before.
- **Settings**, under **Settings, General**, kept in this browser: a card for each
  kind, with the crew in that mood (**needs you**, **failed** on, **done** off, **stale** on, by
  default), and under **More options** (open where any is set) **only for agents I started** (the chats in this browser and the
  assignments assigned, started or renewed here), quiet hours, which hold every
  notice while the title still counts, and the browser's own notifications.
- **One bar.** However many notices wait, they share that one bar: how many
  agents did what, a button to each of the first two items, how many more there are, and
  one **Dismiss**. The bell keeps them all.
- **Plain words.** Notices read the same in every theme: the theme's wording stays in
  the views' flavour text.
- **Where it listens.** The server's `api/assignments/events?since=latest` stream,
  which carries what a notice says with each event, and a minute's read of the
  Toil project on screen for sessions gone stale.

### Notification history

The **bell** shows in the header (beside **Menu** on a narrow screen) only while something
is unread, with the count; with nothing unread the header stays quiet, and **Help**,
**Notifications** opens the same list. The list holds the last 50 things worth telling you, newest first: each change a notice carried
(needs you, done, failed, gone stale), each sync's result, from
the Sync panel, with the Toil project that failed, and when each happened. Every entry links
to what it's about: the assignment, the Toil project, or the Toil projects view. **Mark all read**
clears the count and keeps the entries. The bell keeps a change that quiet hours held
back, and one whose notice you dismissed; which changes reach it is the notification
settings' choice. It's kept in this browser's `localStorage`, shared by its tabs (with one
entry for each event, however many tabs saw it), and sent nowhere. Notices follow the rules above unchanged, and a theme's moments play from
the worklog's facts, never from the bell.
