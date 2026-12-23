---
title: The Backlog
description: "The Backlog in detail: the ready check, from checked to ready, your team's ticket rules, and sorting work into categories."
lead: "How Toil UI decides an item is ready to start, and how your team's rules and categories are applied."
---

# The Backlog

## The Backlog and its ready check

Before a work item goes to an agent, Toil UI checks whether it is ready for one. The
five checks use no model and no premium request: only the item's cached OWI record, the
Toil project's other items, and at most one live read, made when you press for it
(`ui/src/model/readiness.ts`). The Toil project's ticket rules come after them, and those
are your AI agent's reading, asked for on a press: **Refine with AI agent** on one item, or
**Find items to refine** on a whole backlog (Ticket rules, below). The verdict is
**ready**, **thin** (the screen says **Needs more detail**), **blocked** or **rules unknown**, with one row per check. Two checks have
plainer names on the screen, given here in brackets:

| Check | Passes when | Otherwise |
|---|---|---|
| Acceptance criteria | The field the Toil project names has them, or the description has an "Acceptance criteria", "Definition of done" or "Done when" heading with text under it, or a checklist | thin |
| Description | At least `minWords` words (25 by default) of real text, not counting the Toil project's template lines, placeholder lines (TBD, N/A, lorem ipsum) or unfilled `<slots>` | thin |
| Done state (**Can be finished**) | It isn't done, and a way to Done is known: a GitHub issue closes from any state; otherwise an item of the same type in the Toil project reached Done, or the live read finds a Done state (Azure DevOps) or a move into Done (Jira) | blocked when it's already done, or the workflow has no Done state; thin when it isn't known |
| Blockers | No open item blocks it | blocked by an open item; thin for a blocker the Toil project doesn't hold |
| Scope (**Has a place to work**) | It comes from one of the Toil project's sources, and the Toil project names a repository | blocked from outside the Toil project; thin with no repository |

The verdict is blocked when any row is, thin when any row is (a ticket rule judged missed
included), rules unknown when nothing fails or is thin but a ticket rule isn't judged yet or
isn't known, and ready only when every check passes and every ticket rule the Toil project
names was judged met, or judged not to apply with evidence (a quote from the item, or its
type or a label). Each area's section in the Toil project sets it up:

```json
"jira": {
  "project": "PAY",
  "fields": { "acceptanceCriteria": "customfield_10500" },
  "readiness": { "minWords": 20, "templates": ["## What\n## Why\n## Acceptance criteria"] }
}
```

`fields.acceptanceCriteria` is also the area's `--field` alias. An Azure DevOps section
that names none uses `Microsoft.VSTS.Common.AcceptanceCriteria`.

- **On each item's page**, a **Ready for an agent?** panel leads with one picture and one word, the verdict, then a line a
  check: its mark, its name and how it stands in a word or two ("Description: Too short", "Can be finished: Not sure"). Pressing a line
  opens the sentence behind it and where its answer came from, as a **Source** badge whose tooltip names it ("Source: last sync" for a row read from what Toil UI last synced). What blocks the item is said once, under its title; the Blockers row points up to it and Links leaves it out. **Open in Jira** (or the item's tracker) is a secondary button with the external mark, since it leaves the app. The labels leave out the sandboxes' seed marks, a Jira custom field's id reads "a custom field" (the id in its tooltip), an item with no category says **Not sorted yet** in a chip the size of the status beside it, and an AI agent's card there names neither the item nor the tokens it used (they are on the assignment's Run details). "Needs more detail"
  reads "Something is missing. A person can still decide to start it on its own, but it won't be started automatically." **Ask Jira now** (or the item's
  tracker), shown while the row about reaching Done isn't met, makes the one
  live read, read-only, and opens that row with the answer: `jira issue transitions` for a Jira issue, `ado work-item
  states` for an Azure DevOps type. A GitHub issue needs none. That the five checks are
  worked out by Toil UI from what it last read, that the ticket rules are
  your AI agent's reading, and what the button reads, are in the panel's (i), with Read more;
  once read, the line beside the button says when and with which command.
- **Possible duplicates**, under it, is one line until opened, "4 possible duplicates · Show"
  and opened lists one line per item: its source, key and title and
  how alike it is ("Azure DevOps 153 Charge a stored token · 100% alike"). **Why?** opens the
  shared words, how alike the titles are, the shared labels, parent and link, in plain words;
  the sandboxes' seed marks (`toil-seed`, `seed:…`) are never given as a reason.
- **What it doesn't have** is one line at the end of the item's own part of the page: "Nothing yet: linked items, code
  reviews and builds, deployments, status changes, possible duplicates", naming only those that were read and had nothing,
  with the sentence behind each in its (i). **linked items** opens the item in its tracker, where links are made, and
  **code reviews and builds** opens the Toil project's code reviews. A part nobody has read is never in that line: it keeps
  its heading, with a dash, why, and what reads it (**Sync now**, the Toil project's sources, or the tracker). So
  deployments show a dash where the Toil project names no environment, where the code reviews could not be read, or where
  the item's code review has merged and an environment runs a commit Toil UI can't place. A read that failed keeps its
  error and its fix under the heading.
- **The Backlog** (`#/project/<name>/command-center`) has four sections at the end of the
  tabs' row, each with its count and its own address: **Ready check** (the default), **Categories** (`/sort`, the items
  that need a category; a dash until the categories are read), **Rules** (`/rules`, the Ticket rules card, below;
  the open items your AI agent judged to miss a rule, a dash until judged) and **Hidden blockers**
  (`/hidden-blockers`, Find hidden blockers and its suggestions, with a button to the timeline on What blocks what;
  the suggestions waiting, a dash until someone has looked). Each section leads the same way: one picture, one sentence saying where it
  stands, and one button for what is worth doing next. How many are ready, need more
  detail or are blocked is on the filters above the list, and pointing at a section's name says what its number counts. An unknown section address opens the Ready check.
- **The Ready check** lists every work item with its verdict and, for each one that isn't ready, the rows that say why.
  It filters by verdict, status, type, assignee and source, and makes no live read. **Add filter** lists the six common
  filters first, with a field to find any other and the rest under **More**; one nothing was read for is left out.
  It is strict: only ready items no AI agent has work on yet are ready to start, in the Toil project's order. Until the
  AI agents' work is read there is no Plan button and no figure: nobody knows yet which ready items an agent already has
  (principle 12). With **Ready** picked, items an agent already took further are said by where they stand ("2 planned",
  "1 pushed"), each a button opening the next such item's run in the AI agents drawer. **Open the board** is at the end of the row of buttons in the card each section leads with, and that card says when the records were read. The
  board opened from here lights the Backlog tab and says **Back to Backlog**. The items table comes
  next (UI-11), with the verdicts counted on one line above it, each a filter whose hover says what it counts ("Blocked by
  another item, or outside this Toil project."), and the count of the whole list, "25 not started, 12 started, 109 done".
  Its columns keep their widths when a row opens, and on a narrow screen each row stacks. Each row says its readiness once (CV-3): the verdict as a word with a
  small dot, and **Why not ready** naming the first check missed and how many more ("Acceptance criteria, +2"), opening to
  one short line a check ("Can be finished: No Initiative here has reached Done yet."), the whole sentence on hover.
- **Plan N with AI agent** (with the agent mark, since it starts AI agents; its hover names the agent it asks and
  says what it does) asks for a plan of each ready item ([Sending work to an AI agent](https://imagile-dev.github.io/toil/docs/ui/assign/)). It is disabled
  where there are no assignments to make: nothing is ready, or this Toil UI can't assign (the site preview). What came
  of the press is one line above the list, never
  over it: what started, the fix beside it where one fits every item (**Sync now** when the Toil project hasn't
  synced, **Choose an AI agent** when none is picked), **Open it** for each item left alone because an AI agent already has
  work on it (said in words: "Planned", "Verified · change to commit"), and each item that didn't start with why, by key and
  title, one press in. Each plan waits under AI agents.
- **Each row says where an AI agent has it**, under its verdict, as a state chip that opens that run, coloured as the AI agents panel colours it: "A plan waits for
  you", "Planned", "Implemented · to verify", "Verified · change to commit", "Pushed". The checkbox of a
  row with such a mark is off, and says why.
- **The agent** gets `readiness_list` and `readiness_get` and a starter, "Which items
  are ready for an agent?" ([Asking an AI agent](https://imagile-dev.github.io/toil/docs/ui/ask/)).

### From checked to ready

The Ready check leads with one sentence about the items not started yet that the filter bar
keeps, and one button for the first of these that applies (`ui/src/model/backlog-next.ts`):

- **Nothing is checked yet**: **Find items to refine**. It asks your AI agent to check them all
  against the ticket rules in one pass, with no tools and nothing changed, and each comes back
  **Ready** or **Needs more detail**, with the rule it misses in its row's **Why not ready**. One
  compact figure then says what it found ("Checked 3: 2 need more detail, 1 ready"), the sentence
  in its tooltip. Until the rules are read the count is a dash, never a zero, and a failed read
  says why.
- **"1 item is waiting on your answers."** or **"has changes for you to review."**: **Answer the questions** or
  **Review the changes** opens that Refine in the AI agents drawer, the way the AI agents panel does.
- **"19 items need more detail."**: **Refine with AI agent** where it is one item, else **Pick items
  to refine**, which filters the list to them and brings it into view.
- **"4 items are ready to start."**: **Plan 4 with AI agent**, as above.
- Items short of detail that someone has already (labelled, or planned): **Open PAY-107**, or **Show them**.
- **Blocked**, last: **See what blocks what**.

A line under it says what isn't checked yet, and names the refinement label only where an item
carries it. **Other steps**, beside the button, holds the rest: answering or reviewing, **Find items
to refine** for the ones left, **Refine all**, **Label to refine** (every item that isn't waiting or
labelled already, after the screen below), **Remove the label** from the ones that read Ready now,
**Change the label…**, and **Choose ticket rules** where the Toil project has none.

A row whose Refine waits says so under its verdict ("Changes to review", "Waiting on your answers",
"Being refined"), as a chip that opens it. Each other row that
needs more detail has a checkbox (the header's picks them all); any other row's is off, and says
why. With any picked, one bar at the foot of the page offers **Label to refine** and **Refine with
AI agent** for them, never a button on every row, and the sentence's own button steps aside.

**Label to refine** opens a screen that says exactly what will be written: each
item, its title and "+ to-refine" (or "Labelled already, left alone", or why
it can't be done here), with the commands one press in. Nothing is written until **Label
3 items**, which runs the tracker's own command for each item through toil's write gate,
so the connection's `writes` decides: `jira issue label`, `github issue label`, or `ado
work-item tag`. Afterwards each item says what came of it, and a refusal says why in
toil's words with its fix. **Remove the label** shows the same screen and runs `jira
issue unlabel` or `ado work-item untag`; a GitHub label is taken off with `toil github
issue unlabel` at a terminal, since toil serves no delete to a program, and the screen
gives the line. An item carrying the label says "Labelled to refine" under its
verdict in the list, or "Still labelled to refine" once it reads Ready.

**Refine with AI agent** checks the picked items against the ticket rules first, all in
one pass, then starts a Refine for each that still needs more detail, on the AI agent the
Toil project starts on, as one press: the queue runs them as many at a time as Settings, AI
agent allows, and each interview waits for your answers under AI agents. One the check
finds Ready gets no interview, and the line above the list says how many were ready
already ("1 already met the ticket rules, so it is Ready with nothing to ask."). A check
that fails starts nothing and says why. An item whose Refine already waits is left as it
is, and the line above the list offers **Open it** for it. An item's own page keeps its
one **Refine with AI agent**, which checks first the same way.

The label is `to-refine` unless the Toil project names another, from the
**Other steps** menu or the label screen's **Change**. It is kept with the Toil
project's other step settings in the Toil project itself (`steps.refine.label`, through
`toil projects steps set`), saved on **Save**, so a coding agent labels with it too. The sample
(`toil-ui --sample`) shows every screen and writes no label. It does play **Apply** on a
Refine's rewrite: the change is kept in the sample until it closes, laid over the item
as the sample last read it, so the item, its Ready check and the Backlog read the rewrite,
and the card says it is sample data and nothing left this computer.

### Ticket rules

A team's rules for writing an item (acceptance criteria as Given/When/Then, a story
written as "As a … I want … so that …", a bug that says how to reproduce it) are plain
text a person writes and edits freely: toil keeps them as standards
(`skills/toil/standards.md`) and judges none. Whether an item meets a rule, and whether the
rule applies to it at all, is the person's own AI agent's reading, asked for on a press and
never on a page load. A Toil project names the rules its work is held to in
`standards.use`; on screen they are called ticket rules. They are the one definition of a
good item: Refine asks about the ones an item misses and rewrites it to meet them, and keeps
no formats of its own.

- **The recommended rules.** toil applies no rules on its own. Where a Toil project names
  none, Settings, Ticket rules and the Backlog's Rules section offer **Use the recommended
  rules** (User story, Acceptance criteria as a checklist, Bug repro) as one press, which runs
  the same `toil projects standards set` as **Use these rule sets**. Making a Toil project in Toil
  UI (New Toil project, or the setup wizard) shows the same three turned on, for the person to
  keep or turn off before **Create**. A team that writes Given/When/Then turns on
  **Given/When/Then acceptance criteria** instead of the checklist, under Ticket rules.
- **Settings, Ticket rules** leads with **Rules a Toil project uses**: the Toil project (a card each, or a list past six), a
  picture a set, drawn as the ticket it asks for under its plain title ("Given/When/Then acceptance criteria", not its slug), or **No rule sets**, which turns the others off and is let go when one is turned on, and a button that says what it will do, **Use these 3 rule sets** or **Use no rule sets**, once something has changed (`toil projects standards set
  --replace`, or `--clear` for none). Only a person chooses these: the command is a person's,
  never served over MCP. A failed read of the Toil projects says so in toil's words, never as
  none, and with no Toil project yet the card offers **Create a Toil project**. The library
  is one press in, under **Your rule sets**: **New set of rules** at its top, then each set
  with whose it is in a word (**Yours** or **Built in**, its revision in the word's tooltip).
  A person's own set opens in a plain form on **Edit**: its description, and each rule's name
  and instructions (one line above the rules says how to write them), with **Add a rule**
  starting one from a starter prompt (the built-in rules' text) or a blank one, and **Remove
  this rule**; a new rule's id follows its name until the set is saved. **Save** runs `toil
  standards save`, **Remove** on the card `toil standards remove`, both a person's commands
  toil runs only on that press. A built-in starter or a repository's set is read-only, with
  **Edit a copy**, which saves the person's own under the same name, as the (i) beside
  "Editing" says. `#/settings/rules/<Toil project>` opens the page on that Toil project, and
  `…/+add` (Refine's **Add a rule**) with a new set of rules for it open, one rule ready to
  write; once saved, the set is turned on for that Toil project, to keep with **Use these rule sets**.
- **The check** is what **Refine with AI agent** does first on one item, and what **Find items
  to refine** does for the items the Backlog lists; there is no button for it of its own (the
  maintainer's call, 2026-12-15). Both carry the agent mark, and their tooltips say
  what they read: each rule's text and each item's title, type, labels, description,
  acceptance criteria and repro steps as last synced, in its own fence, with no tool. It
  checks at most 60 items a press and 8 to one agent call, within the assignments' time
  limit; items whose verdicts still hold are skipped. For every
  rule on every item the agent says **met**, **missed**, **unsure** or **doesn't apply**,
  with a one-line reason and a short quote from the item. The server looks for every quote,
  in full, in the item's own words (its title, labels, description and field values, never
  the labels Toil UI puts around them, whitespace, case and quote marks aside), as it checks
  `[[id]]` citations. A quote must be three words or fifteen characters to show anything; a
  "doesn't apply" may instead name the item's type or a label. A verdict whose quote isn't
  there, or a "met" with no quote or one too short, is kept as unsure, with a note saying so.
  A "doesn't apply" with no evidence is kept as the agent said it, and counts as not known.
  After a Find items to refine press, one compact figure says what it found ("Checked 3: 2
  need more detail, 1 ready"), the sentence in its tooltip; with no AI agent set up,
  **Choose an AI agent** opens Settings, AI agent.
- **Readings are kept** in the cache (`rule_verdicts`, one per item and rule), keyed on the
  hash of the item's text as the agent read it and the rule's text, so an item is judged
  again only when one of those changes (an edited acceptance field, a description read
  later, a reworded rule); a verdict that no longer holds reads as
  not judged yet. Each says which agent judged it and when.
- **On each item's page**, under the five rows, a **Ticket rules** heading starts a group of
  its own, with one block a standard, one row a rule the Toil project names (an item that
  needs more detail, or whose rules nobody has checked yet, has **Refine with AI agent**
  beside its verdict, which checks them first): **Met**, **Missed**, **Unsure** or **Doesn't apply**, with the agent's
  reason and "(Claude (sonnet)'s reading, 19 Nov 14:02 UTC)" on the row itself (principle
  4). Missed and unsure rows lead; met and doesn't-apply rows fold into one line ("3 rules
  don't apply"), opened on a press. Where Toil UI changed or discounted what the agent said, a
  short tag says so on the row ("Kept as unsure: quote not found", "Counts as unknown: no
  evidence"), with the full sentence, the quote and the set it came from ("From Given/When/Then acceptance criteria") one
  press in, under the row's disclosure. A rule not judged yet is a dash, **Not judged yet**,
  never a pass or a miss (principle 12). Missed makes the item thin; a ticket rule never
  makes it Blocked. Unsure, not judged, or doesn't apply with no evidence keeps it from Ready. Until the rules have been read, one row says they are not
  read yet.
- **Fix with AI agent**, at the end of a row the agent judged missed (under it on a phone),
  opens a dialog titled **Fix <key>** with the rule, what's missing and the AI agent (one line
  with **Change**, where the Toil project already has one), and **Ask for a rewrite** asks
  an AI agent for a Refine held to that rule: given the rule's name and instructions and the
  judging agent's reason and quote, it interviews you about what the item doesn't say, in
  one form, then proposes exactly one rewrite of the description or the acceptance criteria
  field, inventing nothing. On an item whose Ready check says **Needs more detail**, the
  panel offers one **Refine with AI agent** beside the verdict instead, and the rows offer
  no fix of their own: one Refine reads every check and rule the item misses.
  Where a standard has more than one miss on the item, its block offers one **Fix all 3 with
  AI agent** instead. Nothing changes in the tracker until you apply the proposal, behind the
  connection's `writes`. The assignment is refused unless a named rule is judged missed on
  the item's current text. Where no AI agent is set up, the dialog says so and links to
  setting one up.
- **The agent's drawer** for a fix says which rules it is meeting, and, while its proposal
  waits, leads with it, under **Changes to review**, each change with its own Apply. The
  run's times and usage are under **Run details**. While the agent works, one line says what
  it is doing, from the run's own transcript ("Claude is reading Jira SCRUM-15 and its
  parent… 3 steps so far."), and its steps arrive under it in plain words, each with a small
  picture of its kind, a command with what it printed one press away. They follow the newest unless you
  scroll up, when **Jump to latest** brings you back. The field to write to the agent stays at the
  foot of the panel wherever a run takes a message, and **Full session** shows the transcript word for
  word. Once the run has ended its steps fold under **What it did**. On a plan or a fix the
  proposals come first, above the questions and what the agent said, under "Each change the
  agent proposes." (with the write gate in an (i)); only part-way through, with some
  proposals applied and some still waiting, does the lede add "Nothing changes in Jira until
  you press Apply." (the item's own tracker), and once every proposal is applied it reads
  "The applied change is in Jira." instead. **Mark reviewed** sits below the proposals there, so it doesn't compete
  with Apply, once nothing waits on Apply or Dismiss, and the questions end "Answer these in Jira, then ask for a new rewrite." A
  question is asked once: a proposal's note that only asks a question again is left off the
  card. Once every proposal is applied, the questions card gives way to one quiet line per
  question, "Still to confirm with the team: <question>", with nothing to ask for. A
  fix's card doesn't repeat the agent's paragraph. A write toil refuses because writes are off
  reads "Not applied. Writes to Jira are off on this computer, so nothing changed. Turn writes
  on for the jira connection, then press Apply again." (the tracker and the connection
  named), with toil's exact error under **Details**; any other refusal shows toil's words as
  they are. The table compares line by line: a line the proposal keeps reads plainly in both
  columns, a line it removes is struck through in **Now**, and a line it adds is in bold with
  a bar beside it in **Proposed**. Once applied, the columns read **Before** and **After**,
  with nothing struck through (a removed line is muted), the card's border turns solid, the
  agent's note for whoever applies it goes, and the outcome reads "Applied to Jira SCRUM-17
  at 22:39 UTC." with **Open in Jira** where the item has a link. When every proposal is
  applied the assignment is done and its chip says **Applied**, even with a question left,
  since that is answered in the tracker; its needs-you notice goes and the bell stops counting
  it. A fix's applied card offers **Sync and judge again**, with the agent mark: Toil UI has
  no read of one item, so it syncs the Toil project (incrementally), and once that reading is
  on screen asks the AI agent, once, to judge the rules on the item's new text, since the
  press asked for it. Then it says, beside the button (brought into view once, since the sync
  redraws the page), "✓ Claude judges Acceptance criteria as Given/When/Then now met. SCRUM-32
  is ready to start." when every rule is met, the second sentence only when the readiness
  verdict on that reading is Ready and otherwise what it is ("… is blocked, so it isn't ready
  to start: Blockers."); a rule that isn't met gets its own line, "still missed: <the agent's
  reason>", "unsure: …" or "not judged yet", with whose reading it is. While a change applied from Toil UI is newer than the data on
  screen, the header reads "Data read 22:38 UTC. 1 change applied since." with **Sync now**. Every proposal on an
  agent's drawer shows what it changes first, each field by its plain name ("Acceptance
  criteria" for the Toil project's acceptance criteria field) beside what it holds now
  ("empty" for a field that was read and holds nothing, a dash, "not read yet", for one the
  sync never read), then Apply; the command, its shell and any advice for running it by hand
  are under a closed **Show the command**.
- **The Backlog's Rules section** leads with "15 of 37 open items miss a ticket rule.", marked with an **AI agent's reading** badge
  (what that means is in its (i)), **Find items to refine** for the open items listed and **Change the rules**,
  then one line a standard with a bar of the open items as the agent judged them: how many miss it, meet it, it was unsure of,
  nobody has checked yet (a dashed part of its own) and it doesn't apply to, each part with its mark and its count, and a key above the bars;
  a standard with several rules is one line ("Steps to reproduce, expected result or actual
  result"). A line with a miss is a button that opens the Ready check filtered to those items
  (`?rule=gherkin/scenarios`, `?rule=bug-repro`), with that rule's line first in each item's
  "Why not ready", marked as the **AI agent's reading**, and **Clear** to take the filter off. In the list, **Verdict** is the
  code-worked readiness verdict; a check the code worked out leads "Why not ready" unless the list is filtered to a rule.
  A Toil project that names no rules gets the recommended rules instead: **Use the recommended
  rules**, one press, and **Choose others**, which opens Ticket rules on that Toil project. What toil said about reading the rules
  without failing (a repository file set aside for a built-in of the same name, a file it
  couldn't use, a key it ignored or found twice) is on the card in toil's own words.
- **Rules unknown** is a verdict of its own (principle 12): an item that passes every other
  check while one of its ticket rules isn't judged yet, was judged unsure, or was judged not
  to apply with no evidence, is neither Ready
  nor slated for an agent, and is counted apart. Since a ticket rule never blocks, the Blocked
  figure and the Backlog tab's badge are exact whether or not the rules are judged.
- **The server** reads the rules with `toil standards list --toil-project` (read-only) and
  answers `GET api/standards?toilProject=` with them and the verdicts that still hold;
  `POST api/standards/judge` with `{ toilProject, items }` runs the press, one at a time per
  Toil project. The agent's readiness tools get the same rows, each rule's naming the agent
  that judged it. When an agent judges or fixes an item, each rule reaches it fenced as data,
  beside the item, never among its instructions, since a rule may come from a file checked
  into a repository.

## The Backlog's Categories section

The Backlog's **Categories** section (`#/project/<name>/command-center/sort`) leads with one sentence ("15 items need a category.") and **Ask your AI agent**. It is reached from the Backlog's sections beside the tabs, the **Set categories** button on the Summary's Work mix and the command palette, and the old `/board/classify`, `/classify` and `/job/classify` addresses open it. Its keys work only on its own rows. It lists the items that need
a person: the **unsure** ones, and the ones where a rule or a signal and a label or field already on the item disagree. Each item is one line: its source, key and
title (cut short, whole on hover), and at the end its answer so far, in quiet words ("No category yet", or the category suggested or on its label).
Point at a row, or move to it with the keyboard, and the choices take that place as one segmented control ("Keep the lights on", "Feature", "Unsure").
On a touch or narrow screen, where nothing can point, those words are the row's one button: it opens the choices under the row, one row at a time.
A screen reader finds the choices on every row, or behind that button. Some rows also have a quiet (i) with
the reason it is here ("Its parent SHOP-12 is Feature"). The reason is never printed on every row; a short tag shows only where it says
something ("14 child items get the same answer" on an epic, "Its label says Feature, but your rules say Keep the lights on"). **Pressing a choice is the answer**, with no
Confirm: **K**, **F** and **U** answer on a row (**1** to **9** for any other scheme), the arrow keys move between rows, and focus stays on
the next row. A suggestion (the AI agent's, or the rules' where they disagree with a label) is marked on its category with a small badge:
pressing the marked one accepts it (so does **Enter** on the row), pressing another overrules it. Pressing a category chip anywhere else (an item's page, its drawer, a row in an items drawer) opens the same choice in
a small form with an optional reason; a board card's ☰ menu has **Change its category…**.

- **A choice is saved in your own record on this computer** (`toil classify correct`), at once, and never touches the tracker. Choosing the
  category an item already has is saved too, as agreement. A line under the tabs says what changed ("SHOP-6 is Feature. Undo") and **Undo** records the item
  back where it stood ("Changed back") and puts an unanswered item back in the list: the record only ever adds.
- **From the code.** Where the Toil project's repositories have a clone on this computer (`toil projects add-repo <project> <folder>`),
  Toil UI reads their history with toil's `git log --files`, never their working files, and ties commits to items by the item's key in a
  commit's subject or a merged branch's name, and by the merge commit of a linked pull request. Toil's code signals then settle what they
  can: a change that touches only lockfiles, CI and config is Keep the lights on, agreeing conventional commit prefixes (`fix:`, `feat:`,
  `chore(deps):`) say which kind, and new source files point to feature work. Each says which commits it read, and How it was decided
  counts them as **From the code** (a dash when no repository was read). A repository with only an https remote, in a Toil project of
  your own (`~/.toil/projects/`), gets a **Clone** button beside its URL: only the press clones it, with your own git and its sign-in, into
  Toil UI's data folder, and its code is read from then on. Toil UI never holds or passes a token. Nothing of a Toil project you haven't
  adopted is read from the code, neither a folder it names nor a remote (the notes say how to adopt it). Without git, nothing is read from the code and everything
  else works.
- **Ask your AI agent** gives the agent toil's own question for the unsure items, with no tool to change anything. Where the code was read,
  each item comes with its commits and changed files, and the agent may read Toil UI's own clone of the repository (made from yours, or from the
  remote on your press, with your own git under its data folder, never your working copy) with read-only tools: list files, read one, search them for plain text, read the commits. It is
  asked to cite the commit or file it relied on, and a suggestion for an item with no code tied to it says it was decided from the ticket
  alone. Its answers come
  back as marks on the choices, each with an AI badge and its reason in the row's (i) (with **Not this** to dismiss it), and you accept them one at a time
  or all at once. Every answer is checked against
  the scheme before it is shown. Accepting one is your word, saved in your own record exactly as a choice is (with "Accepted the AI agent's
  suggestion" and the agent's reason as the reason, and the same **Undo**), so the item stays answered after you apply it, and **Accept all**
  saves one per suggestion.
- **Apply** gathers what is decided into one card per tracker ("Changes to Azure DevOps", never a connection's id) and shows every change first, as a table a line an item (item, title, category, and the label and field from and to, folded after ten with
  **Show all**), with the one command toil runs. One press runs the tracker's own `categorize` through toil's write rules, so the connection
  must have changes switched on; the card says when it doesn't. Each item's result is reported, and pressing again changes nothing. Then the verdicts
  are recorded. In the sample nothing can be written, and the card says so.

### How it's doing

Folded at the foot of the section as **How well the categories fit**, which opens on "People kept 12 of the 22 categories they checked (55%)": how often people kept the answer a rule, label, signal or parent had given when they checked it, which source they
change most ("a label such as security or dependencies was changed by a person 3 of 8 times, all to Feature"), and how many corrections have come in since the categories were last improved. A
figure nobody has read yet is a dash, "not read yet", never 0%. Answering an item nothing had decided, your AI agent's accepted suggestions
included, had no earlier answer to agree with, so it is counted apart and never as a disagreement. With ten corrections or more, **Improve with your AI agent** asks your agent for a
sharper version of the categories from your corrections, tries it on corrections it was not shown, and lists what would change beside the score before
and after. A version that scores worse is shown as worse. **Use this version** saves it as a new revision, which is a person's decision and only a press.

### The Classification editor

On a Toil project's edit page, **Classification** shows which categories the Toil project sorts by ("Keep the lights on / Feature, 2 rules, signals on,
revision 3", kept as your own copy, shared in the repository, or built in), with the sets of categories to choose from as pictures (a list past six) and
**Use these categories**. The rest opens in steps: the field each tracker keeps the category in, and the categories themselves: names, definitions, labels, guidance, examples, rules and the built-in signals. Each rule says how many of
the items already read it would catch. Save stays off until toil's own check accepts the draft, with each problem named where it is; saving makes a new
revision, and a built-in scheme is saved as your own copy.
