---
title: The board
description: "The sprint board in detail: its columns and cards, the floor view, what happens when you move a card in Jira, Azure DevOps and GitHub, and what each flag means."
lead: "How cards are drawn and flagged, and what happens in your tracker when you move one."
---

# The board

## The board

The sprint board (`#/project/<name>/board`) is a page a step in, not a tab: **Open the board** on the Summary
and on the Backlog opens it, as do the command palette and its address, since the tracker shows its board already.
It flags each card that needs attention, with a flag beside its status: anything that needs action now or a look
(Insights, below), but not what is only worth knowing. The card itself is tinted only where something needs action
now (blocked, a failing build, aging past the project's own pace), so the tint still means something on a busy
board; a card that only needs a look keeps the flag, untinted. **Needs attention only (N)** narrows the board to those
cards and says how many there are. Drag a card to another column,
or press M on it for its menu, to move it (a card that can't be moved can't be dragged, and shows the reason: an area with no status command). What a drop does is under **Board moves**, below. Under the board are its
stories with their pull requests, builds and deployments, then the builds and
deployments themselves.

## The floor view

A second way to look at the same board, and a beta: off until you switch on **Settings, General, Floor view** (kept in this
browser). The board then has a switch, **Columns** and **Floor**, and the command palette lists it. Its address is the board's with
`?view=floor`, which opens it whether or not the setting is on.

The board is drawn as a floor. Along the back wall is one bay per column, with its items on racks; an item that needs action now carries a
red **!**. Every AI agent with something to tell is a worker, in a hat the colour of its agent, that has taken its item from the rack (a
dashed outline keeps the item's place). **Where a worker stands is what its run is doing**, and nothing else:

| Place | Who stands there |
|---|---|
| Queued | A run waiting for its turn. |
| Reading | A working run whose newest step read something: a file, a search, a ticket. |
| Building | A working run whose newest step changed a file or ran a command that isn't a check. |
| Checking | A working run whose newest step ran tests, a build, types or lint. |
| Needs you | A run with a question, a rewrite or a result for you, or one that failed: the same runs as **Needs you** in the AI agents panel. |
| Finished | A run that is over, until you have opened it. |

The bubble over a worker's head says what for: **?** has a question for you, a **page** has changes for you to review, a **cross** has
failed, and a **tick** has finished.

While anyone needs you, **Next** under the floor opens the one that has waited longest.

The place comes from the run's own transcript, line by line as it is written (`src/pixel/where.ts`). Codex and Claude word their steps
differently (Codex reads files through a shell command), so a command is judged by what it does; a line that doesn't say what the agent is
doing moves nobody. Codex reports a command once it has ended, so its worker walks to Checking when the tests are done, not when they start. A worker stays put for a moment before it sets off again, so quick back-and-forth doesn't turn into pacing.

Point at an item or a worker, or move to it with Tab, and the line under the floor says what it is and what its agent is doing. Press an
item for its details, as on a card. Press a worker, or **Next**, to talk to it: a speech bubble opens beside it (a sheet along the bottom
on a phone) with what it has to say and what you can say back. Its questions come one at a time, with the suggested answers as buttons,
**I don't know**, and a field for your own words; the last **Send** sends them all and it goes back to work. A failed run says what went
wrong and offers **Run again**, changes that wait lead to **Review the changes**, and a working agent shows the last few things it did and
takes a message, which says whether it has been read. Half-typed words stay if you close it. **See everything** opens the run's panel, and
a modified click on a worker still opens that in a new tab. The view itself only shows: to move a card, or group the board into lanes,
go back to **Columns**. **3D** and **Pixel** beside the switch say how the floor is drawn; it starts in 3D and keeps your pick in this
browser, and a link with `art=pixels` or `art=3d` shows that one. The filters and **Needs attention only** narrow both views. **Pause** stops everything moving; with reduced motion,
or theme motion off, the floor is a still picture that is redrawn when something changes. Each theme has its own floor,
in both (`docs/themes.md`, **Floors**).

## Board moves

A drop is your own act, so by default it makes the move. **Settings, General, Apply board moves when I drop a card** (on until you
turn it off, kept in this browser) decides: with it on, the card is in its new column at once, marked *Moving…*, and the server asks toil
to change the status. The page sends the Toil project, the item's id and the column, and nothing else (`POST api/board/move`, `ui/server/board.ts`):
the server checks the Toil project, the connection and the item through toil's reads, then runs one command as you,
`caller: "toil-ui"`, through `execute()`, so toil's audit log records it: `jira issue transition --to <intent>` for Jira and
`ado work-item transition --to <intent>` for Azure DevOps, with the column's intent (To do is `reopen`, In progress `start`, Done `done`).
toil resolves the intent against that item's own workflow, and refuses, listing the moves the item offers, unless exactly one fits.

A GitHub card moves one of two ways, depending on whether the Toil project names a GitHub project (a board). **On a board**, the card's column is its
Status option, which toil reads as To do, In progress or Done by its own table of the usual names (Todo, Backlog, In Progress, Done and a few more).
The server finds the card on the board (`github project items`), reads the project's Status options (`github project fields`), keeps the ones that
read as the column you dropped on, and, when exactly one does, runs `github project status --item <id> --to <option>`; with none or several it
proposes the move and names the options, because nothing here picks one for you. A pull request on the board moves the same way. A closed issue
stays in Done whatever its Status says, and GitHub's own project workflow closes an issue moved to Done, so dropping a closed issue on To do or In progress
does both steps: `github issue reopen`, then `github project status` (the Status option is chosen first, so nothing is reopened when it can't be),
and says "Reopened and moved". If the reopen works and the Status change doesn't, the message says exactly that. A move to Done says GitHub may close the
issue. Undo after a move to Done is just the reverse move. A closed pull request is not reopened by a drop: it stays blocked, with its reason.
**With no board**, a GitHub issue is open or closed: Done runs `github issue close`, and Done back to To do runs `github issue reopen`. The owner,
repository and number come from the card's own id, never from the page.

**Someone else's change wins** (#667). The page also sends the card's updated time, the copy it moved (`basedOn`), and the server passes
it to toil as `--if-unchanged-since` on the transition, close, reopen or project Status, so toil refuses the move, sending nothing, if the
item changed in the tracker after that copy was read. A refused move comes back with what the item is now; the card goes back, and the
notice offers **Move to … anyway**, based on that read. A card with no updated time is never moved unchecked on a drop: the server sends
nothing and comes back the same way, with what the item holds now, and only **Move to … anyway** moves it, on the time that read gave, or
unchecked (`unchecked: true`) when the tracker gave none. After a move the server reads the item back for its new time, so an Undo isn't
refused for the move it undoes. A toil from before the flag gets no precondition and moves as it always did.

**When a GitHub card can't move, the screen says which of these it is, and what to do** (it was once one vague line, which left people guessing):

1. **The Toil project names no project board.** "GitHub issues are only open or closed, so In progress needs a project board. This Toil project
   doesn't name one." The page knows this from what it loaded (`githubBoards`), so while a card is dragged the In progress column says
   *Needs a project board to go here* (and the announcement says it), and a drop there is not sent anywhere. The next step is a link to the Toil
   project's Sources, and, a step further in under **Show the command**, `toil projects link <name> github --add projects=<number>` with the number
   left for you (the board is created on GitHub first). A pull request with no board says the same about itself.
2. **It names a board, but this issue isn't on it.** A proposal: "<key> isn't on the project board <title> (project N). Add it there, then move it."
   with a link to the board on GitHub when toil could read its address (`github project list`), and, when the connection allows changes and exactly
   one Status option reads as the column, **Add to the board and move**. That press is one call (`addToBoard`, the only thing a page may add to a
   move, so a plain drop never adds anything): the server adds the issue (`github project add`), then sets the Status through the item id the add
   returned (`github project status --item`), each its own gated write, after every refusal has been made. If the add works and the move doesn't, the
   message says exactly that: it is on the board now. Under **Show the command**, the two commands in that order, by number. The button isn't offered
   when the board belongs to another owner than the issue's, several boards are named, or no single option fits; the card says why.
3. **The board couldn't be read** (the token lacks the Projects permission, or the read failed). The notice says so in toil's own words, with its fix
   and a link to the connection: never "isn't on the board", because a board nobody read says nothing about what is on it.
4. **On the board, but no single Status option maps to the column.** A proposal naming the options.
5. **A closed pull request dragged out of Done**, and a pull request with no board: a notice with what is wrong and the next step.

A move **no command could make** (cases 1 and 3, and these) is not a proposal: the card goes back to its column, no ghost is left in the target
column, and one notice (not a "proposed move" with nothing to apply) says what's wrong and what to do, until you dismiss it.
The connection's `writes` setting still decides, as it would typed by hand; a Toil project's connection you haven't adopted is refused by toil
(`WRITE_DISABLED`) and the page says so in toil's words.

Where the Toil project has it on, a card moved to In progress then opens the start of its next agent step ([Starting from a moved card](https://imagile-dev.github.io/toil/docs/ui/assign/#starting-from-a-moved-card)).

On success a line says **Moved PAY-102 to In progress** (with the transition toil chose), with **Undo**, which makes the reverse move the same way, and the card shows the status toil reported until the next sync reads it back.
If toil refuses or fails, the card goes back to its column and the message, toil's own with its fix, stays above the board until you dismiss it. A write
that timed out may still have been applied, and the message says to check the tracker.

When the move can't be made for you, nothing changes in the tracker and the drop becomes a **proposed move** under the board (the card stays where
its tracker says, with a dashed ghost in the target column that says only "Not applied yet." beside **Undo** and **How to apply**; in the sample it says "Sample data: this move isn't saved." with **Undo** alone, since nobody can apply a move there). The card says what would change, **one line on why it wasn't applied**, an **Apply**
button (**Add to the board and move**, for a card off its board) when a press can make it (the setting is off but the connection allows changes), and **Dismiss**; the command to run yourself, in PowerShell or
bash/zsh with **Copy command**, is a step further in under **Show the command**. Why it can be a proposal: the setting is off; the sample, which can
show a move and write none; a connection with `writes` off (the card says so and where to turn them on); a status that more than one transition
leads to, or none (toil's refusal, with the moves the workflow offers, is on the card: nothing is guessed); a card Toil UI can't move; a GitHub
project whose Status options give the column none or more than one (the card names them); a card that isn't on its board (with the two commands
that put it there and move it); a draft on a board, which has no issue to name; and a view with no server to ask. Nothing that has no command
at all is proposed: those are the notices above.
A drop in the column the card is already in, or onto another lane when the board is grouped, does nothing.

The board and the Backlog's **Ready check** share the charts' filter bar (without its period), so "Fix version: 2.4, Category: Keep
the lights on" narrows the cards, each column's count, the lanes and the tables under the board; the Not sorted yet share on Work mix
opens the board filtered to the items nobody has categorised (`?category=none`). The filters live in the address and carry from one
board view to the other. **Group by** turns the board into swimlanes (`?group=parent:Epic`): one lane per value of the chosen
dimension over the same status columns, the epic first in the menu, then fix version, team, category, component, assignee and
sprint. The four biggest lanes show, the rest fold into **Other** until **Show all lanes** opens them, and the lane with no
value (No epic) comes last; people and squads are never folded and run in name order. Each lane has its count, the mix of its
categories as one bar, and a button that folds it; each keeps the column limits ("Show N more"). A card that holds several
values (two components) is in each lane. A lane is for looking, not for moving: dragging a card to another lane changes
nothing, and says so. A dimension the read never fetched is listed in the menu as "not read yet".

A card keeps chips for its status and its flags only. Its category, source and estimate are one line of plain grey words in
its foot ("Keep the lights on · Jira · 3 points"; an item not sorted yet shows no category, to keep cards quiet); hovering the
category gives the short form ("KTLO"), the definition and how it was decided. The item's header and the item drawer show the
category as a chip, display-only for now. The agent's row (#697) stays on the card while an agent has something to tell.

## Insights

The board's cards and its **Needs attention** flag and the flow charts mark
each open work item with its insights, weightiest first, each naming the data it
rests on (`ui/src/model/insights.ts`). One the data can't support isn't raised at
all, rather than raised on a guess. A card shows one chip per kind of insight,
with a count when there are several ("Blocking 2"); its tooltip lists each one,
and the item view lists them all.

| Insight | Means | Weight |
|---|---|---|
| Blocked | Another item that isn't done blocks it (its links) | needs action now |
| Build failing | Its pull request's latest build failed | needs action now |
| Aging | In progress longer than 85% of the Toil project's finished items took; needs at least three cycle times to compare with | needs action now |
| Deployed, still open | An environment runs it, but it isn't done | needs a look |
| Carried over | It was in the previous sprint too | needs a look |
| PR with no build | A pull request for it is open with no build | needs a look |
| Stale | No update for more than 5 days | needs a look |
| Blocking | It blocks another item | needs a look |
| Merged, not deployed | Its pull requests are merged, but no environment runs them yet; only for a Toil project that names environments | worth knowing |
| No estimate | It has no estimate | worth knowing |
| Added mid-sprint | It joined the sprint after it started | worth knowing |
