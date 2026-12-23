---
title: Team and charts
description: "The Team pages and the charts in detail: who is working on what, the stand-up, the day-by-day worklog, and how every chart is counted."
lead: "Who is working on what, what happened each day, and how every chart is counted."
---

# Team and charts

## People

Each Toil project has a **People** page (`#/project/<name>/people`), the first of the Team tab's pages, built
from the same OWI work items and changes as the dashboard and the pull requests view,
and from the Toil project's `people` section, which says who each person is in every
system (`toil projects person`, or **Settings, Toil projects**):

- **A card per person**, agents included, in name order, folded to one summary line: the name, **In progress N**
  (of the limit, when one is set, drawn beside it as a box an item, filled for each in progress, empty for room left and striped past the limit) and **In review N** (their open code reviews), each a `–` read aloud as "not read
  yet" where nothing read it. The line opens to the rest: their work in progress by
  status with how long each item has sat in it, their open pull requests and what
  each waits on, the reviews waiting on them (oldest first), their blocked items and
  what blocks each, and what they did in the last 14 days (three lines, then a **+N**
  that opens the rest). A section shows only when it has something: the empty ones
  are one muted line at the foot of the card naming them after a dash (`– Blocked · Reviews waiting`),
  read aloud as "none", or "not read yet" for a part no sync read (a failed read, or no pull
  requests read at all), shown apart from the others. The accounts behind a name are in the (i)
  beside it. **On the board** opens their items on the board, filtered to them.
  The page's first line is the counts and the read time; what work in progress counts is in the tab's (i).
- **Three picture cards:** work in progress against the Toil project's `wipLimit` and who is over
  it, the review queue, and the current sprint's unassigned items: the count, with the items behind **Show the N items**
  (the first three as rows, the rest behind **Show all N**), so the three cards stand the same short height.
- **AI agents:** a person with `kind: "agent"`, matched by the same signals as a pull
  request's author kind (its account, a Co-Authored-By trailer, a branch prefix) where
  the signal names it. A person's own pull request written with an agent says so.
- **Accounts the Toil project doesn't map** get cards of their own, so no work goes
  missing. One that shares an email with a person, or with an account in another
  system, is suggested as a match with the `toil projects person` line that applies
  it; it is applied only when someone presses the button, and an email that fits more
  than one candidate suggests nothing and says why. Accounts that only wrote bots'
  pull requests are left out and counted.
- **Map** (#561) is on each such card: it opens a form in place to choose an existing
  person or add a new one (a person or an agent), with a field for the identity in each
  source the Toil project uses (GitHub, Jira, Azure DevOps, Bitbucket), the account's own
  prefilled and a likely person from toil's matcher (`src/core/people-match.ts`) as the
  starting choice. Save runs `toil projects person` through the same config path as
  Settings; nothing is applied until it is pressed. **Save the people list for the team** (under **Options** above
  the people, with what each person's work is sorted by; in the Map form once it has saved; and in Settings) runs `toil projects
  people save`, which writes the people into the repository's `.toil/projects/<name>.json`
  for any host (GitHub, Azure DevOps, Bitbucket); the (i) beside the button says which file changes, and
  nothing is staged or committed.

It shows what is on each plate and never scores anyone: no ranking, no productivity
figure, no person-to-person comparison and no line or commit counts. Flow metrics
stay team-level, in the pull requests view.

### What the page leads with

One sentence says what needs someone: items this sprint with nobody on them, anyone over the limit, and the code reviews that
wait ("2 items this sprint have nobody on them, and 1 code review waits."). It names what no sync has read, and the figures under
it are a dash there, never 0. Then each person is a card with their face, their counts, and the rest behind one press.

### The mix of open work

Each card carries one bar: the mix of that person's open work, by category to start. It is one bar with no score, no percentage
beside the person and no ordering of people by it; cards stay in name order. One menu above the cards, "Show each person's work
by", changes the dimension for all of them (category, fix version, the epic or component); it is in the address
(`?mix=release`). Hovering a segment names the value and its count, and pressing it opens those items. A person with no open
work has no bar, and a dimension the read never fetched is a dash. When people have a team in the Toil project's `people`, the
cards sit under their team's heading, teams and people both in name order, with the team's headcount and work in progress.

## Stand-up

**Stand-up since the last working day** leads the Summary too: a compact **Stand-up** card right under the
headline answer and what needs attention shows the same report for the default range ("Yesterday" or "Since
Friday"), a team line, the few rows that matter most (unanswered questions, then blocked, done, in progress, one row per person however many of those are theirs, so nobody is listed twice) and **Open the full stand-up**. With no sync behind it the card
shows `–` and "Not read yet" with **Sync now**, never "nothing happened". The Stand-up card's **Open the full stand-up**, **Stand-up** beside the tabs and the
command palette (**Open the stand-up**) open it as well. The page (`#/project/<name>/standup`) reshapes the worklog for a meeting: since the last
working day through today (Friday through Monday on a Monday), or any range of up to 31
days you pick (`#/project/<name>/standup/<from>/<to>`, or `/<day>` for one), and each day's page has a
**Stand-up for this day**. It is a fold of those days' pages by code, with no model, so the
same days always give the same report.

- **One sentence first.** The page opens on what the meeting is for: how much is held up (blocked items, code reviews waiting 2 working days or more, failed builds) and how many questions wait for a reply. "Nothing is held up" needs a sync behind it.
- **One source line.** One line says where it came from ("From the worklog, as of the sync at 13 Oct 07:55 UTC") and which trackers' comments were read, and the (i) holds the rest. One row of controls: a menu of days (since the last working day, today, last 7 days, this sprint, or custom dates), which apply at once, and **Copy text**.
- **The team in one line:** the sprint ("Sprint 26: day 7 of 10, 7 of 25 items done": items, where the card and the Summary count points), then scope changes and builds that broke or recovered, folded after three.
- **Then each person, agents included,** as a card: their face (an agent has its own shape) and the name, then five rows in a fixed order, **Done** (items moved into a done status, pull requests merged or closed), **In progress**, **Blocked** (a new blocker, a failed build of their pull request, a pull request waiting on review for 2 working days or more), **Next** (current-sprint items assigned to them and not started) and **Comments**. Each row is a few items (the key over the title, and why it is blocked), whole at any width, folded after three with "+N". An empty row is a `–` (read aloud as "none", or "not read yet" where nothing was read). A person with nothing at all is one line. People sit in as many columns as fit on a wide screen, never more columns than there are people.
- **Comments are the reminder.** A person's comments in the days, and, first and marked with a "?" and "no reply, N d", every question they asked that nobody else has answered since, however old. Jira's comments come with the search (`comment` is one of the fields it asks for, so no extra requests), kept as OWI's optional `comments`; Toil UI does not read pull request or other trackers' comments yet, and the source line says so.
- **People** come from the Toil project's `people`, so one person's Jira, Azure DevOps and GitHub accounts land under one name. An account the Toil project doesn't map gets its own block, named with its area and id; the People view suggests where it belongs.
- **What the worklog can't vouch for** in the range is one folded "Coverage" line. Review waits, the sprint and Next aren't on any worklog page, so they are as of the latest sync.

**Copy text** is the whole stand-up as short plain text: a team line, then one line per person ("A. Chen — In progress: SHOP-119 Size guide (To Do → In Progress). Next: SHOP-131. Comments: SHOP-125 "Do we need a migration…" (1 day, no reply)"). **Export as Markdown**, a button at the bottom beside Write it up, shows a folder field and writes the full Markdown through toil's file service, as a page's export does, to `standup-<toilProject>-<from>-to-<to>.md`, and publishing it to Confluence or GitHub is a proposal for you to run.

**Write it up**, a button with the agent mark and an (i), is optional: it asks the agent for a short narrative of the same report,
in the theme's voice when that is on. The agent reads the report through its
`standup_report` tool and ends each sentence with the fact numbers it rests on; on screen
those numbers are taken out of the prose and sit behind one "N facts checked" control, whose
presses mark the lines it names in the report. The write-up is labelled as the agent's, and its
usage counts like any chat's.

## Worklog

Each Toil project has a **What happened** page (`#/project/<name>/worklog`), the Team tab's third page:
one page a day, folded by code from what the cache holds, facts only. No model writes
a line of it. A calendar shows the days that have a page, with how many lines each
has; a day opens as `#/project/<name>/worklog/<yyyy-mm-dd>`. Days and times are UTC,
as everywhere else in Toil UI.

A page has:

- **Work items** that changed status (from, to, who and when), were added to or
  dropped from a sprint, got a new blocker or had one cleared, and each sprint that
  ended, with how many of its items and points were done (and how many had no points
  read; with none read, the points are left out).
- **Pull requests** opened, reviewed (approved, changes requested, commented), merged
  or declined.
- **Builds and deployments** that failed or recovered (deployments from OpenShift,
  whose state a sync can see change): a build is recovered when a
  passing run follows a failing one of the same pull request or pipeline.
- **Agent runs:** each question an agent adapter answers in the chat, when it
  started and ended, whether it finished, failed or was stopped, what it cited,
  and its proposals, each with whether toil's audit log (`toil audit list`) shows a person ran that write on
  the same item afterwards. Each run's transcript is kept beside the pages and shown
  under the run, labelled as the agent's.
- **Notes** a person added that day, on today's page.
- **Sources:** each source's syncs that day.

A section with nothing in it is not drawn: the empty ones are one muted line naming them after a dash, read
aloud as "none", or "not read yet" (with **Sync now**) for a section a sync decides on a day none has read.
The calendar's footnote and what Export does are in an (i) beside the month and the Export heading.

Every line links to its item, pull request, build or transcript, where the source has a
page for it. Two kinds of fact
come in differently. Status and sprint changes, pull requests, reviews and builds
carry their own times in the sources' history, so a page can be built for any past
day the cache covers. A new blocker, a cleared one, a sprint's end and a deployment
that failed or came back have no time in the trackers, so a sync sees them by comparing
what it read with the last sync, and the line says which sync first saw it and when the
one before ran. The facts a sync records for the first time are also what play a theme's
event moments ([Themes](https://imagile-dev.github.io/toil/docs/ui/setup/#themes)).

**What a page can't vouch for is folded below the day's lines** (the day itself leads): a day before the earliest sync the
cache holds, a day no sync of a source ran on, a sync that failed, a source whose latest
sync failed, today so far, and a day older than the retention period.

**How it's kept.** Each sync records its facts in the cache, one row per fact by a key
that never changes, so the same fact synced twice is one row. After each sync every
page is folded again from the cache and written where its text changed, as Markdown
in the data folder:

```text
<data folder>/cache/worklog/<toilProject>/<yyyy-mm>/<yyyy-mm-dd>.md
<data folder>/cache/worklog/<toilProject>/runs/<run id>.md
```

The pages live under the cache's retention: a day whose rows are gone loses its page,
and a wipe deletes them all. **Rebuild this day** folds the day again and says whether
it came out the same as the page kept; the same cache always gives the same page.

**Export** writes the day's or the month's Markdown into a folder you name, through
toil's own file service: `toil util encode base64 --decode --out <file>`, run with that
folder as its workspace, which writes a new file only and never into toil's own
config. Publishing an exported page is a proposal: `toil confluence page create
--body-file <file> --markdown` in the Toil project's Confluence space, or `toil github issue
create --body-file <file>` in its repository, for you to run through toil's write gate.
Toil UI posts nothing. With sample data, notes and export are off, and the page says so once.

## Charts

There is no Charts tab. The Summary carries **Where the work goes**, behind its **Stand-up and charts**: three items, **Work mix**, **Where we're working** and **Flow**, each its dashboard's own headline sentence and one small chart, the title a link to the full page (`/summary/mix`, `/summary/where`, `/summary/flow`). The Summary has no controls: splitting and filtering happen on the full page. An item whose data was not read is a dash with its reason, never 0. Six dashboards exist: those three, then **Releases** (`/summary/releases`), **Sprints** (`/summary/sprints`) and **Explore** (`/summary/explore`), which the Summary does not offer and which are reached by their own addresses, by typing their name in the command palette, and from the split dialogs' **Open the full chart**. Views your team saved open from the palette by name too. Every dashboard is a module in `ui/src/views/charts/`
that exports an `id`, a `title`, a `headline` and a `View`, and is added to one list, so a new one changes no other file.

Every figure comes from toil's pure pivot model (`src/core/insights/`), the same one `toil projects pivot` and the agent
use, so a number on a chart is the number an agent reads. Every chart says where its items came from and how far back, and
lists what it left out, saying why on the same source line when items were left out; "Show the figures" shows it as a table.

- **The filter bar** holds the period (this sprint, the last 30 or 90 days, this quarter, or two dates you pick) and any
  filters, as chips. Add filter offers every dimension the data holds and then its values; a dimension nobody read is listed
  as "not read yet". It lives in the address (`?release=2.4&category=ktlo&from=2026-09-14`), so Back undoes a chip and a copied link
  shows the same chart. Opening or closing an item's drawer keeps it.
- **Every number is a door.** Clicking a segment, a figure on a release or a sentence about what changed opens a drawer that
  lists the items behind it as a table you can sort, each row opening the item. The address says how to find the list
  (`?items=`), not which items, so it stays short. Shift-click adds the segment as a filter.
- **The team is measured, never the person.** A split by assignee or team is in name order and never sorted by size.
- **Every chart has a menu** (the ☰ beside its title): **Ask about this chart** opens Ask with the chart's figures attached, **Copy for AI** puts the same figures on the clipboard as Markdown for any assistant, and **Export the figures** downloads them as a CSV file. The download is made by the browser, so it works in the preview too and writes nothing through Toil UI's server. Under each chart sit one or two suggested questions that open Ask with the question filled in. Dates in a chart's notes read as "16 Jul", never as ISO days.

### Work mix

Of the work that was finished in the period, how much was each category, as a trend by month. Split it by any dimension (it
becomes the category shares for each value), and count items, estimates or days in progress. Beside the chart it says how the
categories were decided (rules, from the code, labels on the items, your AI agent, people), leaving out any source that decided nothing, and how much is not sorted yet, which links to the Board. A split with one group (every item in "No team", say) draws no bar: it says there is one group and nothing to compare.
A category reads as its plain name, "Keep the lights on"; its short form and definition are on hover. The Summary's **Work
mix** tile, in the numbers, shows the same mix for the last 90 days and opens this page. **Categories**, the first menu
above the chart and set apart from Split by and Measured in, views the same work by another built-in set of categories, each
named for its set ("Keep the lights on / Feature", "Balance: …", "Flow: Feature / Defect / Risk / Debt"), your team's
own marked "(your team's)", worked out on the fly from its rules and the labels already on the items. It is in the address
(`?lens=flow`) and saves nothing: a note says "Viewing as Feature / Defect / Risk / Debt. Your team's saved categories
haven't changed." with a **Back to saved** link, the Toil project's own choice stays under Settings, Classification, and a
person's answers, which belong to those categories, are left out of another set's figures.

### Releases

One section per release that is not out yet, and the latest one that is: how much is in it, how much is done, what was added
since it started, what is open past its date, and a burn-up toward its date with the scope line. "Added since it started" needs
the release's start date from the tracker; without one it is a dash that says so, never 0 (a GitHub milestone keeps none, and it says that). A release that is a GitHub milestone, or that is held in more than one tracker, says so beside its name and in the lead sentence: a GitHub milestone named after the sprint is that repository's milestone, not the whole sprint across trackers, so its figures can differ from the sprint's on purpose (#685). A plain Jira fix version adds nothing, since the source line already says Jira. The burn-up has "Done" and "Scope" in its legend and a thin rule at the due date.

### Sprints

Velocity first: "Done per sprint: 18 to 25 items over the last five sprints (median 20)", with points when estimates were read. The chart stacks each sprint's done work as committed (in the sprint when it started) and added (joined after it started), with what was carried over to a later sprint and what was not done. **Split by** switches the columns to category (work mix per sprint), planned or unplanned, or team. One line per sprint beneath says what happened to it ("9 of 66 items done"), each figure a door. A sprint is one sprint across trackers, by name, as on the Summary; while it runs, done is everything done so far, the same count the Stand-up gives, and once it has ended, only what was resolved by its end. Items marked done with no resolved date are named on the sprint's line ("1 is marked done with no resolved date, counted as done while the sprint runs"), a door to the list, so the count changing when the sprint ends is never a surprise (#685). Committed and added need each item's sprint history; without it they are dashes.

### Where we're working

A heatmap of days in progress for each epic (or component, fix version, team, label family) by week, each row's category mix beside it, and two figures that open their items: how many epics had work this week against last, and the share of items with no epic above them. Without status history there are no days to count, so it says that and offers the sync, never a table of zeros.

### Flow

How many finish a week and how long they took, then throughput by any split; folded beneath are a cumulative flow diagram, cycle time with its 85th percentile, and the age of work in progress (each bar opens its items). A cumulative flow diagram and cycle time need status history.

### Explore

Pick a measure, a split, an across and filters; the chart's form follows the data (columns over time, stacked bars, a heatmap for two wide dimensions, one bar per value with no across), with small multiples when a split has more than four values. The whole view is in the address, so a link shows the same chart. The Split and Across menus offer every dimension the data holds, including the parent levels it has, label families (a prefix three labels share) and the fields your Toil project names, greyed "not read yet" when unread. **Save this view** keeps the view in the Toil project (`projects view set`, the same local write the Settings pages make, with the name and title you type); a saved view opens from the command palette by its name. In the preview, which changes nothing, the button says so. Removing a saved view is a delete and stays on the command line.

### Splitting the numbers

Three of the Summary's numbers can be split. In the full briefing's numbers, **Finished**, **Time to finish** and **Work getting
old** open a chart, and **Split by** cuts it by category, component, team, fix version or the epic: Finished as stacked columns
by week, Time to finish as a median with its 85th percentile for each value, Work getting old as the median and the 85th percentile
side by side. Unsplit, each chart is what it always was. Each segment opens the items behind it, and **Open the full chart** carries the
same split to Explore. A split by team is in name order, never sorted by speed.
