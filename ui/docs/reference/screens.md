---
title: Toil projects and the Summary
description: "The list of Toil projects, a Toil project's Summary and briefing, what blocks what, the architecture diagram, code reviews and the command palette, each in detail."
lead: "What each part of these screens shows, where its figures come from, and what it says when it doesn't know."
---

# Toil projects and the Summary

## The Toil projects view

Toil UI opens on its Toil projects as picture cards, one each, read from the same data the dashboards
read, so it asks no tracker anything: in the local app that is the cache a sync
filled, plus `projects list` and `projects show` for the Toil projects themselves.

- **What each card shows:** the Toil project's picture (the theme's truck, or what the person picked), as full as the sprint's points are done (the same picture, filled by the
  same rule, as on the Toil project's Summary), with one of the crew walking round it and looking it over, who stops and faces you when you reach the card; the name; one sentence in the Summary's words ("Behind: 18 of 21 points
  left, 3 working days"); how many items are blocked and how many code reviews wait on a review, each only when there are
  any; and when it was read ("Read an hour ago", the exact time on hover), with ", some sources failed", ", code reviews not
  read" or ", the last update failed" when a read did. Toil UI works the status out itself, so where the
  Summary is showing an AI agent's briefing, the two can differ between On track and At risk. The whole card opens
  the Toil project; its menu (top right, shown on hover or focus where there is a pointer, always on touch) holds Edit, Edit
  sources, Change picture, Move earlier / later and Archive. More than eight Toil projects get smaller cards.
- **Change picture:** six things to carry the work, and two rows of colours (**Main colour**, **Second colour**), each saved
  as it is pressed, in this browser only (`ui/src/rides.ts`). The same picture is on the Summary, in small beside the Toil
  project's name on every page (press it to change it) and in the switcher, and in its settings under **Picture**.
- **One press in, under the card's chevron:** the description; every count (in progress, blocked, code reviews waiting), zeros
  included; the sprint in full with a small burn-up; two small trends for the past 7
  days, items done and code reviews merged, a dash rather than 0 when nothing they count has a date, and a caution mark
  (a warning icon whose tooltip says how many had no date) when some are left out, so a partial figure never reads as
  complete (#685); the people with work in it, as avatars; its sources, as plain words; and how many work items and code
  reviews changed since the data this browser last saw on its dashboard was read (its last sync then, so a change the next
  sync reads still counts).
- **Unknown is not zero (principle 12):** a Toil project that has never synced has
  read nothing, so its card has no truck, whatever was picked, and says "– Not read yet", its counts are dashes (spoken as "not read yet") instead of
  `0`, points nobody read say "No points read" instead of 0 of 0 (#652), and "No sprint running"
  and "since you last looked" stay off until a sync has read something. Its dashboard says the same: its header reads
  "Not read yet" rather than when it was read, and the Summary says its sprint is not read yet, with **Sync now**
  beside it, never that no sprint is running. Once it has synced, a `0` is a real count, and a source that failed keeps its
  count a dash.
- **Card order:** the Toil project opened most recently in this browser, or, before
  any was opened, the one with the most in motion (in progress, blocked and waiting on
  review together), comes first unless the person set an order with a card's **Move earlier** /
  **Move later** (kept in this browser).
- **What this browser remembers:** when each dashboard was last opened, in
  `localStorage`, never sent anywhere. Without it (a private window) the cards just
  say nothing about "since".
- **A Toil project's top row** shows the description beside the name, the sources and the sprint's day (The Toil
  project page, below).

### Archiving a Toil project

A card's menu holds Archive, and so does the command palette (type
"archive") and each of your own Toil projects under Settings, Toil projects. It runs
`toil projects archive <toilProject>` on the settings pages' path, so the file is
changed by toil and nothing is deleted. A bar at the foot of the window says what happened
and has an Undo. Such messages go after 10 seconds, and wait while you point at them; one about a failure stays until you dismiss it. The archived ones leave the list, the switcher and the sync figures,
and wait under a closed "Archived (n)" at the bottom of the page, each with Unarchive
(`toil projects unarchive`), which the palette offers too. The list reads them with
`toil projects list --archived`; if that fails the disclosure is not drawn, because
unknown is not none. The preview changes nothing, so it shows the sample's archived
project and no controls.

### Renaming and describing a Toil project

The name and the description have a pencil beside them in the Toil project's top row. It opens an inline field: Enter saves through
`toil projects describe <toilProject> --name <new name>` or `--description <text>`, run
on the settings pages' path (below), so toil's own checks apply and the change is in
its audit log as `caller: "toil-ui"`. Escape cancels, and a refusal shows toil's
message and fix under the field. Only a Toil project in your own folder can be renamed or
described; a checked-in one is refused with the `toil projects import` fix.

A card's menu on the Toil projects page has **Edit**, which opens a **Name** and **Description** form with one **Save**: it makes one `toil projects describe` call carrying only what changed. The top row keeps the pencil and the inline field.

### Editing a Toil project

Settings, Toil projects lists each one as a card: its picture, name and description, how many tools and people it has, and **Edit**. **Tools and people** opens the detail: which connection each tool uses and whether changes are allowed, everyone's accounts, and the repositories.

**Edit** opens `#/settings/projects/<name>`, a tile for each setting with what it is set to now ("4 tools, 1 repository", "No limit"), or a dash until toil has answered. A tile opens that setting on its own at `#/settings/projects/<name>/<section>`, with **All <name> settings** back to the tiles; a Toil project card's menu, the People view and the command palette link straight to one. The settings are **Picture** (what carries its work on screen, kept in this browser only), **Sources** (the tools linked and the repositories), **People**, **Work in progress limit**, **Classification**, **How briefings are made**, **AI agents** and **Field names** (with **Find the fields**, which reads a Jira project's custom fields). All but the picture save on a press, and what toil keeps goes through its own `projects` commands, so the write gate and the audit log apply as they do anywhere else.

A rename keeps everything Toil UI holds for the Toil project: the server moves its cache
(responses, items, history, sources, sync runs, notes and agent runs), its agent runs,
its copies of the code with each task's worktree, and its worklog pages to the new name once toil has renamed the file, so its
dashboard opens straight away with no new sync. A rename waits, refused with a
message, while a sync or an assignment of that Toil project is running, since both read it
by name as they go. What can't be moved is said beside toil's result, and the next
sync reads the Toil project afresh under its new name.

## Switching Toil projects

The app's header carries a project picker right after the brand, before the views, on every page and in every theme. Its button names the Toil project you are in (**All Toil projects** on a page that belongs to none); its menu lists **All Toil projects** and each Toil project, with the current one checked. Picking one keeps the tab you are on: Summary, or any page a step in from it (the board, What blocks what, Code reviews), opens the other project's Summary; the Backlog, any of its sections or an item, its Backlog; and Team its People page. A page that belongs to no tab (an assignment, a job) lands on its Summary. It is the header's way to the Toil projects page (the header has no "Toil projects" link of its own, only Settings), so it is drawn whenever there is at least one Toil project; with none, the brand goes home. On a phone the same list is the first thing in the header's Menu.

## The Toil project page

A Toil project opens on its **Summary**, the briefing, in a frame all of its pages share:

- **The top row:** its name; a small **Read 07:30 UTC** badge beside it, the whole "Data read … without changing anything" in its tooltip, which brings the Sync panel into view when pressed (the header's line stays for every other page, and for a change applied since the read); the sprint and its day; its description, cut to one
  line with the whole of it in its tooltip, then **6 sources** (a button that opens each tool and its connection) and one **More** menu (on a phone, a **Details** button beside the name opens them). **More** holds **See its architecture** (`#/project/<name>/summary/diagram`, or **Draw its architecture**, the job at `#/project/<name>/job/diagram`, until a diagram is kept; the job's steps that need a folder on disk, `util size`, `git log`, `deps scan`, are reported unchecked) and **Edit <name>**. Then the Ask bar, which shows what a chat is about and how many questions it holds only while it has focus or an answer is being written, with the
  **AI agents** button beside it ([The agent](https://imagile-dev.github.io/toil/docs/ui/ask/#the-agent)). Moving to another Toil project is the picker in the app's header, right after the brand, on every page (see below).
- **The tabs**, three, one address each (#657): **Summary** (`#/project/<name>`), **Backlog**
  (`/command-center`, with how many items need attention, and on hover which reasons put them there: "16 blocked, 9 stale"; an item's page sits under it,
  and its four sections stand at the end of the tabs' own row, each with its own address: **Ready check** (`/command-center`), **Categories** (`/command-center/sort`),
  **Rules** (`/command-center/rules`) and **Hidden blockers** (`/command-center/hidden-blockers`); see The Backlog and its ready check)
  and **Team** (`/people`), whose three pages stand there in the same way, **People** (`/people`), **Stand-up**
  (`/standup`) and **What happened** (`/worklog`). There is one row of tabs, never a second under it: where a tab's
  pages don't fit beside the tabs, they fold into one button that names the page shown and opens the rest. A page does not open with a title that repeats its tab: the tab is the
  title, and what the page is lives in the Help menu (the tab row has no (i)). The rest are drill-ins, never tabs, each at its own address and in the
  command palette: the **sprint board** (`/board`, **Open the board** on the Summary and on the Backlog: the tracker shows its board already, so it is never the focus),
  **What blocks what** (`/dependencies`, from the Summary's stories-that-can't-start card) and **Code reviews** (`/prs`, from its waiting-review card),
  each with one quiet **Back to Summary** button at its top. Sorting into categories is the Backlog's **Categories** section, and its old addresses
  (`/board/classify`, `/classify`, `/job/classify`) are rewritten to `/command-center/sort`. The charts and the earlier briefings
  are steps in from the Summary too (`/summary/<chart>`, `/summary/briefings`), each with its own Back button,
  and the old `/charts`, `/charts/<chart>`, `/analyses` and `/analyses/<id>` addresses are rewritten to them, so every address from before still opens. On a
  narrow screen the tabs scroll sideways; the **AI agents** button sits beside the Ask bar at
  every width (a compact **AI** with its count on a phone, still named "AI agents"), so the tabs get the whole row.
- **The AI agents panel**, closed by default at every width: one **AI agents** button
  beside the Ask bar, counting what waits on you (a renewed run to start, proposals to approve and
  questions to answer, and any assignment or proposal that failed, since a closed panel must not hide a failure). From 1200px wide it opens the panel beside every tab, and remembers
  whether you left it open (in `localStorage`); below that it opens a drawer. The palette's
  **Open the AI agents panel** does the same. It holds the Toil project's assignments
  in three groups (those that need you, those working, and those worth running again), with the
  finished ones under **Earlier**; then **Run N again** where several are worth it, the **Limits**, and this
  Toil project's three newest briefings, each linking to it ([Sending work to an AI agent](https://imagile-dev.github.io/toil/docs/ui/assign/)). Each card's title is its link; how many run at once, and for how long, are in the heading's (i).
  While an item's drawer is open (`?item=<id>`, The briefing, below), it takes the
  sidebar's column from 1200px wide, and covers the view from the right below that.
- **Earlier briefings** (`/summary/briefings`, linked as "Earlier briefings (N)" under the briefing on the Summary; the Past briefings tab is gone) lists every briefing an AI agent wrote for the Toil project, newest first: when it was made,
  the adapter and model that wrote it, its one-line recommendation, and what changed
  since the one before (items newly blocked or blocked by something new, blockers
  cleared, points moved on an item or in the sprint, items newly cited or no longer
  cited, a new recommendation). What changed is worked out by code, from a snapshot of
  the Toil project's items each briefing keeps, never by asking the agent. **Open** reads one
  again at its own address (`/summary/briefings/<id>`), top-down like the chat, with its
  suggested changes and what it used. The server keeps them in the cache (Sync and the
  cache, below), so they outlast a reload and a restart; with `--sample`,
  card-payments starts with two, kept in memory for the run.

## The briefing

A Toil project opens on its briefing: one column to read top to bottom, each part a step
further in, and each step one you choose (#494). The tab's top is the answer (#552):

- **The status sentence**, the biggest text on the tab: a word with a shape (On
  track, At risk, Behind, No sprint, or No points read when no points were read for any story in the sprint) and the rest of the sentence ("Behind: 18 of
  21 points are left, and 3 working days remain."), with an (i). That it is an estimate is the first line of the fold, and so is "Too early in the sprint to judge a pace", never a line under the headline. One rule
  picks the word (`ui/src/model/status.ts`): On track when the points left fit at
  the pace so far, At risk when at least 75% of them would land or a red reason holds
  work up, Behind below 75%; the fold says 75% is the app's own rule of thumb. Today isn't counted in the working days left, as on the
  Toil project cards.
- **One line on why**, from the briefing on screen, naming items by their titles (quoted as they are, never reworded by plain words), and
  **How was this worked out?** one step in, with the sums and the rule.
- **Needs attention**, at most three cards, the same for everyone: the biggest risk,
  stories that can't start, the oldest code review waiting past the pickup limit;
  stories not ready to start take the place of an empty one, and an all-clear card
  says so when nothing needs anyone; if a read failed, that card says which reads could not be read instead of an all-clear. Each card is one button showing its title, a short line on why (a long one keeps its first sentence, whole in its tooltip; a failed read keeps every word) and "and N more"; cards in a row share its height, the words at the top and an action such as **Fix with AI agent** pinned to the bottom (#657): the biggest risk opens the item in
  its drawer (or its page, as Customize says), stories that can't start open **What blocks what**, the waiting code review opens **Code reviews**, and stories not ready open the **Backlog**. After them a **Ticket rules** card, when your AI agent judged the team's rules missed, names the rule missed most and opens the Backlog's Ready check filtered to it, with **Fix with AI agent** for the first item. Who worked the headline briefing out is a **No AI agent used** badge on the headline, or a line naming the AI agent and when; the badge covers the briefing only, and the Ticket rules card is your AI agent's reading. Under the cards is one row of quiet buttons: **Set a work-in-progress limit** beside "Load not checked. No work-in-progress limit is set. Press “Set a work-in-progress limit” to set one and check load; “Open the board” only opens the board." when the Toil project has none (said as not set, never as nobody over it), and **Open the board**, with **Hidden blockers** and **Ticket rules** beside it, which open those sections of the Backlog, where the AI agent's runs start; they start nothing themselves. There is no Go to row. **Needs attention** and **Where the work goes** are sentence-case headings.
- **Outside the fold, too:** one compact line for each red reason no card already tells (it opens the reason in the fold), and two lines for what could not be read: "Couldn't check" for a check that did not run (but a missing work-in-progress limit, which is its own row above), and "Partly checked" for one that ran but could not test some items.
- **Stand-up and charts** (**Charts** without a worklog), closed until you open it and remembered in this browser, holds the **Stand-up** card and **Where the work goes**
  (UI-9, UI-10), so the page leads with the answer and what needs attention; neither is read until it is opened. The
  red lines and every error stay outside it.
- **Full briefing**, beside it on the same row, closed until you open it, and remembered in this
  browser: everything below, with Customize. Each opens its own section below the row, its chevron saying which is open. The source and sprint line and any problem
  with the briefing stay in view outside it.

1. **The recommendation:** the one thing to do first, as a sentence. The sprint and
   its day, and who wrote the briefing, stay under the answer, outside the fold: the latest briefing by an AI agent, when it is
   current (made since the data was read, or the same UTC day) and answered with a
   briefing, with who wrote it, when, and a link to it; otherwise toil's briefing by
   code (`toil projects brief`, `src/core/brief/`), with no agent call, which says so,
   and why when an older one exists.
2. **Why:** the reasons, one line each, the first open and the rest folded: Failing
   checks, Blocked, Waiting on review, Sprint at risk, Stale, Over the WIP limit, and
   Ticket and pull request disagree, in the Toil project's order. Each item is under one
   reason only, as a row with its key, title and assignee. Then **On track**, counted
   rather than listed.
3. **One step in:** anything the Toil project's focus left out, with why, and anything the
   code flagged that the agent's briefing didn't mention, so nothing drops off the page unsaid. An
   id the agent named that isn't the Toil project's is shown in red.
4. **The numbers**, folded: burn-up, throughput, cycle time, aging work in progress
   and pull request wait, each opening its full chart. Points are counted only where
   they were read (#652): a sprint figure with none read is a dash, one with some
   read says how many items it leaves out, and a burn-up with none read is an empty
   panel whose action is **Name the points field**.

A row, or any item link on the briefing, opens the item's **drawer** at the page's
own address plus `?item=<id>`: beside the view at 1200px and wider, over it below
that. It says why the item is there and who said so, the next step when an AI agent
wrote the briefing, any change it proposed for it, its pull requests and the chain it's
in, with **Open** for its page and a link to it in its tracker. A Board card's key
and the items on Pull requests open the same drawer. Escape or **Close** goes back
to the view behind it.

### How briefings are made

Each Toil project tunes how its briefings are made, under **Settings → Toil projects**, **How
briefings are made** (`#/settings/projects/<name>/analyze`): its goal, who it's written
for, its lenses in order with their thresholds, and what else to watch for or leave
out, the lenses folded until you open them. **The instructions the agent will get**, under
the form, shows it as you type, composed by toil's own code, and **Save** runs
`toil projects analyze set` with only what you changed, the line it runs shown under
the form. The settings live in the Toil project file, so a team that shares the Toil project
shares them; whenever a Toil project tunes its briefings, the briefing names the file and
whether it's your own, and a focus from a Toil project you haven't adopted still applies.
Clearing a setting is a delete, made in a terminal. Toil UI composes the preview with
the toil code it's built with, and the AI agent asks the toil it runs on, so the two match
when Toil UI and toil are released together.

### Customize

**Customize**, on the briefing's top line, keeps how you like it in this browser
only: whether the first reason opens, whether the numbers start open, which amber
reasons are hidden (a red one, failing checks or blocked, can be folded but never
hidden, and the On track line counts what is), whether an item opens beside the
briefing or on its own page (a picture of each), and **Write a briefing after each sync**, off unless you turn it on,
since each run uses your AI agent's usage. It runs once for each sync that finishes
while the page is open, never for the one already there when it opened.

## What blocks what

**What blocks what** (`#/project/<name>/dependencies`) is a page a step in, not a tab: the Summary's
stories-that-can't-start card opens it, and so do the command palette and its own address. It opens on the
**blocker timeline**, a Gantt chart of every item that blocks another or is blocked, on the current sprint's dates,
then the dependency graph. On a phone the timeline fits the screen, with each item's name above its bar. Under the drawing one short line
gives the sprint's dates and says that blocked time is estimated (it stays on the page, because it qualifies every bar);
how each part is estimated, and which way the graph's arrows run, are in an (i) beside each panel's heading.

- **Each item is a bar.** A solid segment is its time in progress, from its
  transitions. A hatched, outlined segment is its time blocked, from its `blocks`
  links until the blocker finished. A thin strip under the bar is its failing checks,
  from the first of its open pull requests' latest run of failed builds, or the pull
  request's own failing checks. A tick after the bar means it is done, and a blocker
  not started yet says so in place of a bar. Each mark
  differs by its shape as well as its colour, and **Key**, folded under the critical chain's
  sentence above the chart, draws each one; until it is opened only the chart shows.
  Blocked time is a calm grey hatch, in a light red only on the critical chain;
  lateness is the due-date flag's, filled once the date passes, the one strong mark.
- **The plan, from due dates.** Open work with a due date also carries a lighter, outlined
  stretch: its plan, from when it can start to the end of its due date. It can start when
  the last open item it waits on is due (the end of that item's due date), else today; the
  start is estimated and says so, the due date is read from the tracker. An item with no
  due date has no plan, never a plan of no length. A due date lasts its whole day, so an
  item due today isn't late; one still open after its due date has passed is **overdue**:
  its flag is filled, it has no plan left to draw, and its table row says the date passed.
- **Rows come in groups**, one per set of items the blocks links join, the critical
  chain's group first, then the groups still holding work up, then the larger; within a
  group blockers sit above what they block, then the sooner due. The chart opens on the
  chains still holding work up (the critical chain's group and any live chain of three or
  more), and one button under it, **Show all N items** or **Show only the chains**,
  switches between that and every row; when it would hide only one or two rows, every row
  shows and there is no button.
- **The window** spans the sprint when there is one; without one it runs from the first
  thing drawn to a little past today, stretching for the plans up to a fortnight past
  today and no further.
- **Arrows join each blocker to what waits on it**, pointing at the item that waits.
  A dashed arrow is a wait that is over: the blocker is done. A dotted line marks today.
- **The critical chain** is the chain of open blockers holding the most points (the
  longest chain when nothing on any chain has points, and it says how many of its items
  had no points read). Its rows carry a diamond and
  its arrows are drawn heavy, and it is named above the chart. The briefing's
  **Blocked** reason names the same items.
- **What is estimated is said, in the chart's note and on each table cell.** No tracker
  toil reads dates a link, so a block is drawn from when both items existed. An item
  whose history records no move into In progress (GitHub records only open and closed)
  is drawn in progress from when it was created. Nothing is fetched for the chart: it
  reads the links, transitions, pull requests, builds and checks the Toil project already
  synced, and the readiness gate's verdict for work not started.
- **The table under the chart lists every bar and every arrow**, with links: each
  item's status and points, its time in progress, blocked (and by what) and with
  checks failing, what it waits on (and whether that wait is your note rather than a
  tracker link), whether it is on the critical chain, and whether it is ready to start. The chart is an image with a summary for a screen reader; the
  table is its accessible equivalent, so the bars themselves aren't focusable.
- **On a narrow screen** the chart keeps its smallest width and scrolls sideways in its
  own scroller, which can be focused and scrolled with the keyboard, with a line above
  it saying so; the page itself never scrolls sideways.

### Finding hidden blockers

Everything above reads the `blocks` links the trackers hold, so a dependency nobody linked
doesn't show. **Find hidden blockers**, in the Backlog's **Hidden blockers** section
(`#/project/<name>/command-center/hidden-blockers`, also from the Summary and the palette), asks your AI agent to look for
them, so you can clean up the backlog with the links it was missing (#666). It runs on the agent shown beside the button:
the one this Toil project last used, else your default from Settings, AI agent, and you can
pick another; with neither able to answer, you pick before it runs. It has the
same read-only tools an investigation gets: the synced items (their text and comments),
the cached pull requests, and toil's own reads of the files and diffs those pull
requests change. The items' text reaches it fenced as data, never as instructions, inside a
boundary made fresh for each run, so no item's text can close the fence; and it has no tool that writes. Its usage and cost show under the result.

- **A suggestion is never drawn as a link.** Each is listed in the section, under the button, with a
  dashed outline and a **Suggested** badge: which item may wait on which, how sure the
  agent is (likely, possible or a hunch), whether it came from the items' text, their
  code or both, and its evidence: each quote, which Toil UI checked is in that item's own
  text, and each pull request's files, which it checked came back from one of the run's
  own tool calls. What fails a check is left out and counted, under the result.
- **You see each one on the timeline before you decide.** Until you link or dismiss it, a
  suggestion is drawn on What blocks what's blocker timeline as a dotted arrow in the accent colour, with
  its own entry in the key ("Suggested by your AI agent, not on the tracker"), and the table
  under it says the same. An item only a suggestion reaches gets a row, so the preview has
  both ends. Its bars' blocked time, the critical chain, the Summary and the readiness gate
  count only the tracker's links, so a suggestion changes none of them.
- **Linking cleans up the tracker itself.** **Link in Jira** or **Link in Azure DevOps**
  writes the real link through toil's own `jira issue link` or `ado work-item link`, which
  writes only if the connection allows writes; the next sync reads it, and from then on every
  view counts it like any other link. On GitHub, toil reads a dependency only as "Blocked by
  #n" in an issue's body and has no command to write one yet, so the card says so and offers
  only **Dismiss**. **Dismiss** remembers the pair, either way round, so it isn't suggested
  again; the dismissals are listed under the result, each with **Take back**.
- **A failed answer changes nothing.** An answer Toil UI can't read is refused and the
  last result stays; "Found none" is said only of a run that answered, over the open items
  it read (the first 60, said when there are more).
- **In the preview and `toil-ui --sample`** a script stands in for the agent, and a
  tracker link is refused.

## The architecture diagram

`#/project/<name>/summary/diagram`, and `/<view>` for one of its views, draws the Toil project's architecture as a C4 diagram. It is a page one step in from the Summary, not a tab: the breadcrumb at its top (Summary › Architecture) leads back, and the top row's **More**, **See its architecture**, and the command palette's **Architecture diagram of <Toil project>** lead in. It reads the diagram live from toil (`toil projects diagram show`, the file `~/.toil/diagrams/<name>.json`; the cache never holds one) and draws it with toil's own layout as SVG, with no drawing library. The views are one switch, each with its own address.

How sure the diagram is stays on the screen: an inferred box has a dashed outline and an inferred arrow is dotted, a legend counts what is observed and inferred (and not said, when anything is), with its explanation in an (i), and a line under the picture says when it was saved and its revision; where it is kept (the file, with Copy) and what was left out on purpose are one step in. The picture does not repeat the page's heading, fits the width it has (up to one and a half times its size, centred, and scrolling inside its own region on a narrow screen), and when toil's own layout check finds an arrow behind a box, a label over one, or a label on another arrow, a line says so. What a box or an arrow was read from (or why it is believed) is one press in: boxes and arrows take the keyboard (Enter or Space), and the detail opens beside the picture, or below it on a narrow screen, as plain text, since a diagram holds no address. **List** says the same in text for a screen reader. A view past 100 boxes or 250 arrows (toil's own drawing limits) is not drawn, and the page says so. With no diagram the page offers **Draw its architecture**; a toil too old to have the command is told to update.

The **Diagram** job (`#/project/<name>/job/diagram`) ends in a **Save diagram** press, never in Mermaid pasted into the answer. The agent builds the model from what its tools return, marking each element and relationship observed (with its source) or inferred (with its reason), and checks it with `projects diagram check` until it passes. Toil UI keeps the model from the last check that passed, exactly as toil checked it, and the answer ends in a card with its counts and **Save diagram** (**Replace the saved diagram** when one is kept), which runs `toil projects diagram save` on the settings pages' path: a local write to your own folder, with no `--allow-write`, pressed by you. When a check passed, the answer ends by pointing at **Save diagram**; it never says drawing is left for a terminal, since Toil UI draws the saved model itself. An answer whose run never passed a check says so and has nothing to save. With `--sample` nothing is saved: the card says so and links the sample's own diagram.

## Pull requests

Each Toil project has a **Code reviews** page (`#/project/<name>/prs`), a step in from the Summary's waiting-review card
and the command palette, built from OWI 0.2 changes. Its first line counts the open ones by what each waits on
("4 open across 2 repositories (2 waiting on a review, 1 waiting on its checks, 1 draft)"), so the card's
waiting-on-review figure can be found here (#685).

- **Waiting now:** the open pull requests, longest wait first, each with what it
  waits on (review, changes, checks, merge, or a draft its author holds), since when
  in working days (`32.6 d`, the sentence behind it one press in), who wrote it (the name, and an Agent or Bot badge that opens the signal that said so), the work items it names, and its size, XS to XL by changed lines, with a legend under the table saying what each size is and what the five squares split.
- **Each panel's explanation** (what Waiting now sorts by, what a flag is, what the flow figures rest on, where suggestions come from)
  is an (i) beside its heading; what qualifies a figure, such as the weeks it covers and what n counts, stays on the page.
- **Flags:** no first review in 2 working days (only on one whose wait is on a review, so the flags never
  count more than "waiting on a review" does), checks failing for over a day, a merge
  conflict, no linked work item, a work item done while its pull request is open, and
  a merged pull request whose item isn't done, each with what it rests on.
- **Flow:** pickup (opened to first review), review (first review to approval) and
  merge (approval to merge) times, review rounds, sizes and merges per week, over six
  weeks, each split by people, agents and bots and each with its sample size and what
  couldn't be measured. A part with nothing in it is one line saying so and why, never a
  grid of empty cells: "No pull requests read yet" (with the dash) when nothing was read,
  "No pull requests opened or merged in the 6 weeks…" for a real zero, an author kind with
  none in the period named once ("None by agents and bots") instead of a column, and a step
  no pull request has reached yet named instead of a row. Merged per week is drawn at its
  own size, not stretched to the panel.
- **Actions:** each open pull request has one **Actions** menu, a quiet `…` icon button in its own narrow last column (named `Actions for <repo> #<n>`; stacked rows put it at the row's top corner), with **Review** (reads the pull request, its diff and checks, and drafts findings as comments you can post) and **Ship** (on a pull request a person wrote: drafts replies to its review; editing, the gate and pushing stay in your terminal). Each opens its own page, `#/project/<name>/job/review?target=<change id>` or `/job/ship?…`, which says what the job does and needs and has **Run**. The run goes through the Ask bar, so every write is a proposal card and the run is kept in the worklog. A job missing its code host's connection stays in the menu, dimmed, naming the connection to add. Ship stops after 3 finished rounds on one pull request; the next run is refused and says it needs a person (`needs-human`). The steps come from toil's workflow pages (`skills/toil/workflows/`).
- **Suggested reviewers:** for an open pull request with nobody asked, the CODEOWNERS
  of its paths and the earlier reviewers of the same files and folders, each as a
  proposal with the `toil … --allow-write` line to ask them. The ones with no one to
  suggest share one line naming them all and why.

The Toil project's work item keys are matched in each pull request's title, branch and
description (a Jira project's `PAY-101`, Azure Boards' `AB#2302`, a GitHub
repository's `owner/repo#41`). A code host's section may set author kinds by hand,
`"authorKinds": { "release-bot": "BOT" }`, which win over every other signal.

## The command palette

**Ctrl+K** (**⌘K** on a Mac) opens the command palette from any page; on a narrow
screen it's **Search and commands** in the header's Menu. Type to narrow it down,
use the arrow keys to move, **Enter** to open and **Escape** to close. It's hidden
until you call it up.

- **Jump** to a Toil project, its tabs (Summary, Backlog, Team) and the pages a step in (the board, What blocks
  what, Code reviews, the Backlog's Categories, Rules and Hidden blockers, People, Stand-up, What happened), a chart or the earlier briefings (typed by name), one earlier briefing, a settings page, or a
  theme.
- **Run** Sync now (where Toil UI keeps a cache), and on a Toil project's page Ask (it
  focuses the Ask bar), **Get a briefing**, **Review a pull request**, **Ship: answer a review** and **Diagram <Toil project>** (each opens its job's page) and **Architecture diagram of <Toil project>** (the saved picture), **Open the AI agents panel**, the agent that answers this chat, and Assign the
  item you were on to an agent: the board card that had focus, or the item whose
  page is open.
- Matching is fuzzy and ignores case: `pay12` finds `PAY-12`, and each word you
  type has to appear, in order. Results are grouped by kind, and the group with the
  best match comes first.

### Search across Toil projects

With something typed, the palette searches the items of every Toil project, by key and
title. Each result shows its Toil project and status and opens the item. It reads only
what the last sync stored, never the tracker: opening it reads each Toil project from
the cache the way its dashboard does. A result from a Toil project last synced more than
a day ago, or whose last sync failed, says how old its copy is.

### Keyboard shortcuts

**?** opens a sheet listing every shortcut in Toil UI, anywhere but a text field;
it's also **Keyboard shortcuts** in the palette and the header's Menu. The sheet,
the palette and the views all read one table (`src/shortcuts.ts`), and a test fails
on a key a view checks any other way, so the sheet can't fall behind. On a board
card, **M** or the Menu key opens its menu, and **Space** picks it up to move with
the arrow keys.
