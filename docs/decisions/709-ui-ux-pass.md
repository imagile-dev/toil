# Toil UI: quieter screens for a builder who isn't technical (#709)

The team's UI and UX review of 2026-12-14, taken together in one change on top of
Will's screen polish (#733). Each entry is a default the maintainer can overturn.

- **The home page is a list, not a wall of cards.** `ui/src/views/ToilProjects.tsx`
  draws one row per Toil project: its name, its sprint line ("Sprint 42, 3 working days
  and 18 of 21 points left", what is left, as the Summary's headline says it) and its
  next step. The count strip and the per-card trend
  figures came off; they are a click away on the Toil project's Summary. Working days,
  not calendar days, so the list says what the Summary says.
- **The Summary leads with what to do, and folds the rest.** `ui/src/views/Overview.tsx`
  keeps the briefing's lead and the next step on screen; "Stand-up and charts" (or
  "Charts" with no worklog) and "Full briefing" are two buttons on one row, each
  opening its own body below. The fold remembers itself (`toil-ui.summary-more`).
  Hidden blockers and Ticket rules sit beside Open the board as secondary buttons,
  each opening its section of the Backlog.
- **One Backlog tab, with sections.** Command Center became Backlog
  (`ui/src/views/CommandCenter.tsx`, the tab's id stays `tickets` so saved addresses
  keep working): Ready check, Sort, Rules and Hidden blockers, each with its own
  address (`…/command-center/{sort,rules,hidden-blockers}`) and a count that is a dash
  until it has been read (principle 12). Classify's old addresses
  (`/classify`, `/board/classify`, `/job/classify`) open Sort.
- **The ready check reads as one sentence per ticket.** A slate line first ("N ready
  to start", or "Nothing ready to start" once read), then the verdict filter, then the
  table; each verdict is a dot and a word, and a missed rule shows as "Acceptance
  criteria, +2" rather than a row of badges.
- **Board cards carry their category in the foot line as plain text**, not a chip, so
  the card has one coloured thing at most.
- **The header carries no theme picker.** The theme is chosen in Settings, Appearance,
  or from the palette; the header keeps the views, Search and Help.
- **Feedback and notifications live in the Help menu.** The bell shows only when
  something is unread; Help, Notifications opens the list at any time, and Feedback
  opens the same dialog it always did.
- **Usage moved under Settings, General, Advanced.** It is a figure few people check,
  so it is a step further in (principle 11). The old `#/settings/usage`,
  `agent-usage` and `caps` addresses redirect to `#/settings/general/usage`.
- **"Set things up step by step" came off Settings.** Setup still has its own address
  (`#/setup`) and the palette and the first run lead to it.
- **Themed wording starts off.** Plain words are always on; a theme's own wording and
  agent voice are each one switch in Settings, Appearance (`ui/src/theme-choice.ts`).
  The layout check and smoke turn wording on (`wording=on`) so every theme's words are
  still held to the layout.
- **Setup's first step says what a link allows.** "Toil UI changes your tools only
  when you press a button. A link you make allows that; Make read only turns it off at
  any time." That keeps principle 2's first-run promise (a link allows changes, and the
  switch is named) in words a reader parses on the first pass.
- **Shorter copy everywhere a person reads to act.** Setup's welcome and second step,
  the agent settings, the duplicates note and every game theme's ledes were trimmed.
- **The header's views fold into a Menu when they don't fit**, measured again once the
  theme's fonts load (`useCrowded` in `ui/src/App.tsx`), so a theme with a wider face
  doesn't push the header onto two lines.
- **`ui/DESIGN.md` is the one page of visual rules**: surfaces, spacing, type, the
  shape of small things, and what a hover does (a card's border darkens; nothing
  lifts). The README links it.
- **Team's lede names unmatched accounts only when there are some**, and the review
  queue reads "Code reviews waiting", the everyday word (principle 11).
- **A board card's status chip shows only when the tracker's word adds to the column**
  ("In Review" under In progress); "To Do" under To do said nothing.
- **Left out of this change, from the screen review:** the board's icon chips spelled
  out as words, the item panel's source lines shrunk to badges, and the Backlog's
  stacked header (filter, legend, count) folded into one line. Each is a real
  improvement but touches enough tests and themes to deserve its own review.
- **Left out of this change:** making Crate the only theme (the review's UI-1), since
  every theme stays first-class here; and the lockfile fix (UI-16, #723), which is its
  own PR.
