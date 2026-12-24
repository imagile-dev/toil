# The board's floor view and Crate's 3D art (#697)

A beta way to look at a Toil project's board: a floor with each AI agent as a worker
standing where its run is. The maintainer asked for the view, in each theme's own style,
as a beta, then (2026-12-22) for Crate, the default, to be done in 3D, on the floor and
across Toil UI, so it feels like a game, with three.js for icons that move, and then for every theme's floor to be in 3D
too, with pixels as a choice. What follows is what an agent decided by default while
building it.

- **Where a worker stands is a status, never decoration** (`ui/src/pixel/where.ts`). Six
  places: Queued, Reading, Building, Checking, Needs you, Finished. The last three groups
  use the same rule as the AI agents panel (`groupOf`), so the two can't disagree. Why:
  a picture of agents is worth a screen only if it answers "who is doing what, and who
  waits on me" faster than the cards do.
- **A working run's place is read from its transcript's newest telling line**, on the
  page, with no new field from the server. A shell command is judged by what it does
  (`commandActivity`), because Codex reads files through its shell and Claude has a tool
  for it. A line that doesn't say (the agent's own words, `progress`) moves nobody, so
  nothing is guessed from prose. An unknown program counts as building.
- **A command that Codex runs is seen when it ends.** Its adapter writes a transcript line
  for a finished item only (`codexActivity`), so a long test run shows its worker at the
  last place until then. Left as it is: changing what the transcript records is a change
  to every run's record, not to this view.
- **It only shows.** No card is dragged and nothing writes: the columns keep moves, their
  proposals, refusals and Undo in one place. An item opens its drawer and a worker its
  agent's drawer.
- **Off by default, and the address wins.** The setting (Settings, General, kept in this
  browser) decides whether the board offers the switch; `?view=floor` always opens the
  view, so a shared link works. The choice of view isn't remembered, only offered: the
  board opens on its columns.
- **One word marks it: "Beta", muted, beside its name.** `ui/DESIGN.md` keeps chips for
  status.
- **Canvas for the picture, the page's own links for everything it says.** The canvas is
  hidden from assistive technology; each bay and place is a heading and a list, each item
  and worker a link that follows its sprite. Why: a canvas alone can't be worked by
  keyboard or read aloud.
- **An exception to "no looping animation in a view"** (`ui/DESIGN.md`), noted there. The
  view has its own Pause, stops when hidden or scrolled away, draws at most 30 frames a
  second, and is a still picture under reduced motion or with theme motion off.
- **The game themes' art is text in `ui/src/pixel/art/`**, not image files: it is reviewed in a diff, adds
  no asset to license or load, and is recoloured per agent by its palette. Theme folders
  hold no script, so it can't live in `ui/themes/`.
- **The view loads on its own**, when it is opened, so a board that never uses it pays
  only for the switch.
- **The second row of standing room comes when a place needs it, then stays** for the visit
  (`crowd` in `ui/src/pixel/layout.ts`), so an empty floor isn't half bare mat and a busy
  one doesn't change height under the pointer.
- **"Needs you" is lit about three times as bright as the rest**, and marked on the floor in
  every theme: it is the one place that asks something of the person looking.
- **`useShownMoves` came out of `Board`** (`ui/src/views/Board.tsx`), unchanged, so an
  item just moved in the columns is in its new bay here too.
- **"Next" opens the one that has waited longest** (`nextUp` in `ui/src/pixel/where.ts`),
  counted from when its run stopped. Why: "3 need you" doesn't say where to start, and
  the longest wait is the one order the runs' own times can prove. It is one button under
  the floor, there only while somebody waits.
- **Each worker keeps its own pace, and a floor where nobody walks is drawn 12 times a
  second instead of 30.** Why: workers in step read as one machine, and a board left open
  all day shouldn't cost what a moving one does.

Crate in 3D:

- **It is the floor view, not the pixel view.** With Crate's floor in 3D, "Pixel" named
  only the other themes. The switch, setting and address say Floor (`?view=floor`); the
  code's folder and the stored setting keep the name they had.
- **The models are code** (`ui/scripts/art/`), rendered by a script. Why: a change to one is
  read in a diff, and one set of models gives the stills, the workers' poses and the icons,
  so they can't drift apart. Blender, cwebp and ffmpeg are needed only to change the art,
  like the other tools under `scripts/`; the results are committed.
- **three.js for the icons, pre-rendered pictures for the rest.** Measured: three.js is
  139 KB gzipped, fetched once, when the page has gone quiet, so the first icon anybody
  reaches moves at once; the 14 icons' models are about
  200 KB gzipped; a frame takes a quarter of a millisecond. The same icons as pre-rendered
  frames would be about 1 MB for 24 frames each. The crew and the stations are larger and
  have many poses in few places, so pictures suit them: no lights or shadows to compute, and
  they look the same on every machine.
- **three.js is a development dependency, bundled into the app**, pinned exactly and over
  14 days old, like every other. Its types bring packages that are never bundled.
- **Without WebGL, or with motion off, an icon is its still picture**, taken with the same
  three.js code, so nothing jumps as it starts or stops.
- **An icon moves only when it is reached, and once as a Summary card arrives.** Why:
  `ui/DESIGN.md` allows no decorative loop, and a page of icons that never rests can't be read.
- **Flat icons stay inside buttons, menus and rows.** At 16px a 3D model is a smudge.
- **The truck carries the sprint's points in crates out of ten** (`cratesFor`), never full
  with points left nor empty with points done; the figure is under it in words. Points
  nobody read draw no truck (principle 12). The crew member's mood is the headline's own
  status, never a second opinion.
- **Every theme has the same art budget** (`ui/test/themes.test.ts`): 76 KB a 3D picture and
  1,024 KB of them, 416 KB of icon models and 256 KB of rides, and 320 KB of flat files at 64 KB each. All five come to
  about 9 MB in the package; a browser fetches only the theme it shows, and only what is on screen.
- **`icons.bin` and `rides.bin` are the only binaries a theme may hold**: whole numbers in a fixed layout
  (`ui/src/live-icons/model.ts`), which nothing can run. `check:package` lets those two
  ship by name (`icons-….bin`, `rides-….bin`), and still refuses every other `.bin`.

Every theme's floor in 3D, and a choice:

- **3D is the default in every theme; Pixel is one press away, above the floor.** Kept in this browser, one choice for all
  themes. It takes the place **Group by** has on the columns, so nothing is added to the board. The address's `art` wins,
  as its `view` does, so a link shows what its sender saw.
- **A theme's models are its own** (`ui/scripts/art/floors/<theme>.py`), on Crate's primitives, light and camera. Why: the
  same plan, sizes and poses mean one engine moves every crew, and a recoloured warehouse would be no theme at all.
- **The room is drawn, not rendered** (`ui/src/pixel/rooms/`): it is as wide as the window. A room is colours plus the few
  things it draws its own way.
- **Then the rest of each theme followed the floor** (asked for by the maintainer, 2026-12-22): moving icons, the
  Summary's scene, the truck's counterpart, the attention cards, the empty, lost and failed pictures, the opening and the
  moments. Drawn icons beside modelled crew read as two apps.
- **Sprawl's crew is a cyborg, and its set has its own light** (asked for by the maintainer, 2026-12-22, after a round hooded
  mascot): an adult, part steel, about 3.5 heads tall, where the other themes' crews are toys. It has magenta and cyan
  sign light from either side where the others share Crate's daylight, and the floor's small workers get more of it along their
  outline, since a dark coat on a dark page is lost at 76px. The agent's colour is on the lens, collar, shoulder plate and coat
  edge (`ui/scripts/art/night.py`, `cyborg.py`). Its Pixel floor still has the hooded one.

## One look for the whole app

- **Depth comes from one file** (`ui/src/depth.css`): one edge, one shadow and one press for every button, field, card and
  row, coloured by each theme's own tokens. It loads after every component's styles, in both entries.
- **One agent robot, coloured and lit to suit each theme** (the maintainer's call, 2026-12-22): it replaces five drawn marks,
  so "this starts an AI agent" is learned once. It is drawn for the size of a button, 20px, before anything else
  (`ui/scripts/art/agent.py`).
- **The agent robot is toil's own and has no personality** (the maintainer's call, 2026-12-23): modelled from nothing for
  Toil UI, a helmet, a visor, two eyes and a lamp, with no name, mouth or moods. When its control is reached the lamp lights and
  the eyes go to the label. Why: a character belongs to someone and says things about them; a mark only has to say "an AI agent
  does this", and toil's licence can then cover it like the rest of the art.
- **Pop-up messages stay 2.8 seconds**, from 0.9: nobody could finish reading one.
- **"Not read yet" and "it failed" are each one component**, with the action that fixes it, on every screen (principles 4 and 12).
- **Harvest's headings are in its body face.** The pixel face stays on the Pixel floor's signs, where it is part of the picture;
  at heading size it was the hardest thing on the screen to read.
- **The theme is picked in Settings from cards that show each one**, not in the header. It is chosen once and the header is
  read all day.
- **The UI suite waits four seconds, not one, for something to appear** (`ui/test/setup.ts`). The suite's files share the
  machine, and a slow start was failing tests that pass alone. A test that would never pass still fails.

## Found by running real agents through the floor

Codex and GitHub Copilot each ran a Refine from the floor against the GitHub sandbox:
started, asked, answered in the panel, started again, and waited with changes to apply.
Three things came out of it:

- **A CLI that doesn't match the SDK says which version to install.** The Copilot CLI
  1.0.129 speaks a newer protocol than the pinned SDK, and the run failed with the SDK's
  own words and the advice to ask again. `agentFailure` now names the tested version.
- **"No suggestion: …" and "No source" are none.** A small model filled both fields
  instead of leaving them empty, and the text would have been sent as the person's answer.
- **A long key under a worker keeps its number** (`#21`, not `…dbox#21`).

## The website in 3D

- **The site gets the same crew, live, in three places, and stills everywhere else** (asked for by the maintainer, 2026-12-22): the runner on the toil map, the switchboard in Connect, and the write gate beside the principles. Each one teaches something true: one interface in between, honest verification levels, and that an agent changes nothing without two permissions. Docs reading pages have small stills only, because people come there to read.
- **The still picture is the content.** With no JavaScript, no WebGL, reduced motion, data saver or a phone, the buttons swap stills and the same words appear. The live version loads after the page, on idle, near the screen.
- **The budget comes from GitHub Pages**: about 100 GB of traffic a month and 1 GB a site. The models are held to 260 KB, gzipped, and the stills to 48 KB each and 360 KB in all (`test/site-budget.test.ts`); the engine's 140 KB is a target. All are fetched once and only by those who scroll to them.
- **One rule of the site changed.** It allowed one blue hue everywhere, art included. The 3D kit is now the one exception, because it is Toil UI's own art and a blue-only version of it would be a different character; its colours never reach text, a control or a status (`.claude/skills/site/SKILL.md`, House style and 3D pieces).
- **What the pieces print comes from real runs** (`site/src/data/runs.json`, written by `test/site-runs.test.ts`), so an error or an answer on the page can't drift from what toil says.
- **`/ui/` loads the app when its frame is nearly on screen**, not with the page: it is the heaviest thing on the site. The number of themes is counted, not typed; it had said eight since three were removed.
- **Decided against:** a 3D badge (the mark is flat and never changes), a full-screen 3D hero (it would delay the headline and bury the install), drag-to-orbit and scroll-driven scenes (they fight a phone's scroll and teach nothing), three.js from a CDN, scores or accounts for the shift card, and naming the terminal's hidden game as its reward.

## What the two design reviews changed

- **Toil UI's guide is short, and its detail has pages of its own.** `ui/README.md` had grown to 41,000 words that a person starting
  out had to scroll past. It is now about 900: start it, the screens, the agents, what it can change, its limits. Each screen in detail
  is `ui/docs/reference/<name>.md`, a page each under `/docs/ui/`, old addresses forward, and what a contributor needs is
  `ui/docs/contributing.md`, off the site.
- **Messages stand at the foot of the window**, agent notices and "is Feature. Undo" alike, in one bar, so nothing on the page moves
  when one arrives. An ordinary one goes after 10 seconds and waits while it is pointed at; a failure stays.
- **The consent screen says what the agent may do and folds where it does it.** What it can change, read and reach stays in sight, in
  plain words. The folder, the branch and what holds it there are under **Where it works**. The button says Start, or Start without
  limits where nothing holds its commands.
- **A page over a worker's head means changes to review, and "?" only a question**, so the two kinds of waiting look different.
- **Names are in the body face in every theme**, and the count chips' text is darker, so all text measured is at 4.5:1 or better.
- **The sample offers only what it can answer.** Three of the nine starter questions had no scripted answer, so the sample leaves them
  out. A real agent is still offered all nine.
- **The site's pieces are stills under 1024px**, tablets included: a live piece there cost more than it gave. The home page and the map
  no longer shift as they load (0.53 and 0.09 before, 0.003 now, cache off at 1.6 Mbps).

## Motion inside the app

- **Every change shows where things went** (asked for by the maintainer, 2026-12-22; two reviews, one frame by frame,
  found what still snapped). One component, `Rearrange` (`ui/src/rearrange.tsx`), does it for every list and panel. Why one:
  ten hand-made animations would each have had their own speed. It gives up over 80 items, which is a new page, not a change.
- **A panel beside the page still makes the page narrower**, and the page slides to fit. The other choice was a panel laid
  over the page: nothing would move, but it would cover what the panel is about.
- **A briefing no longer takes you to it.** It arrives eight seconds after the press, when you may be reading something
  else, so the bar at the foot says it is ready and has the button.
- **Apply leaves a stamp in the button's place**, and the item's picture, step and text change with it. It is the one press
  that changes someone else's system, so it is the one that is marked.
- **A second press in the same place within 400 ms is the other half of a double press** and answers nothing, in an agent's
  questions and in Categories (`ui/src/pressing.ts`). Both put the next thing under the pointer, so without it a double click
  answered something unread. 400 ms is a slow double click. A press elsewhere counts at once, and the keyboard is never held to it.
- **Crate's cards rise once a visit**, as the page first opens. After that a page arrives as in every theme, never from nothing.
- **A press that takes its own button away leaves the keyboard where it was working**: at the panel's title after Send and
  Apply, on the item Undo brought back, on the briefing after "Show it". A panel that opens beside the page keeps the focus
  its title took; the page used to take it back.
- **Categories keeps the room for its "changes waiting" strip**, empty until there is one, so the first answer doesn't push
  the list down.
- **A dark theme's background is drawn before the app is loaded** (`ui/src/ground.js`), from the last visit's colour kept in
  this browser. It is a file, not a script in the page, so the page's content policy stays as strict as it was.
- **A worker whose run is over carries its crate back**, and the rack shows it once it is put down. It used to vanish: any
  change to a crate put everyone in place as if the window had been resized.

## A picture for each Toil project

- **A person picks what carries a Toil project's work** (asked for by the maintainer, 2026-12-23): the theme's own vehicle or
  one of five more, on its card, its Summary and beside its name.
- **One pick, not a picture per place.** A set of pictures to choose for each screen would be a form; this is a press.
- **The pick is the person's, kept in their browser** (`ui/src/rides.ts`), like the theme and the order of the cards. A field
  in the Toil project's file would show a team one picture, but it would put decoration in a contract (principle 7), and one
  person's dragon on everyone's screen. It can move there later without breaking anything.
- **The five are the same models in every theme, in its materials**, as the agent robot is, so a pick survives a change of
  theme. The bay is where the theme's own vehicle has it, so the picture says the same thing whatever carries it.
- **Each moves once, when it is reached, picked or arrives.** Nothing loops: a page of cards that never stops moving is noise.
- **Two parts take a colour, from ten** (asked for by the maintainer, 2026-12-23). A free colour picker would let a truck be the
  colour of its own background; ten named ones each show on every theme's card, light and dark. More parts would be a paint
  shop, and faces, glass and lamps are left alone so nothing loses its face.
- **A colour is laid over the picture, not rendered**: ten by ten by six by five themes would be three thousand pictures. A
  white picture of each part, multiplied, is two small files a ride.
- **The sample's projects come with picks**, so the difference is seen before anybody makes one; a person's own come first.

## Pictures to choose from, across the app

- **A setting that is a choice shows what each choice gives you** (asked for by the maintainer, 2026-12-23): a picture, its name,
  one short line (`ui/src/components/picture-choice.tsx`). What used to be a paragraph is behind its (i). Still words alone:
  failures, consent, what a write will change, and anything whose picture would be a guess.
- **The home page is cards, not rows.** DESIGN.md asked for rows over cards; a Toil project is the thing you pick up here, and
  its picture, one sentence and its two counts are what the row's six columns were read for. The rest is under the chevron.
- **A Toil project's settings open one at a time from eight pictures**, each saying what is set now, in place of seven folded headings.

## One row of tabs, and never a stripe

- **No stripe of colour along one side of anything, anywhere** (the maintainer's call, 2026-12-23): Toil UI, its themes and the
  website. It ends the exception #710 made for a bar under a tab. What is active has an outline all the way round;
  `test/no-stripes.test.ts` reads every stylesheet and fails on a one-sided border, a shadow pushed in from one edge or a thin
  bar on a pseudo-element. A one-pixel divider in a neutral colour is not a stripe.
- **A tab's own pages are at the end of the tabs' row** (`ui/src/components/page-sections.tsx`), in place of a second strip under
  it (asked for by the maintainer, 2026-12-23). The others considered: a menu on each tab hides the pages behind a press on
  every width; opening the chosen tab in place moves the other tabs about as you go; one long page a tab buries the third part.
- **Where they don't fit they fold into one button that names the page shown.** On a phone too it is in the
  tabs' row: it says only the page's name, and the tab's count makes way for it while it is there.
- **The sections lost their small pictures**, since the tabs beside them have theirs and two sets in one row compete. Each
  section's page still leads with its picture.
- **Cards side by side are the same height**, with the number, the name and the line at the same place in each.
- **The Backlog has no heading row of its own.** The chosen tab says where you are, so the heading is for a screen reader; when
  the records were read and **Open the board** are in the card every section leads with.

## The crew at work, and caught at it

- **The crew move by themselves and stop when you look** (the maintainer's call, 2026-12-23), in every theme: round the
  vehicle on a Toil project's card and its Summary, at work beside an agent, and on the floor. It replaces "a picture moves
  once when reached" for the crew only; icons keep that rule.
- **A round is about 26 seconds and mostly standing about.** Several cards show at once, so each starts at a different point, and
  nothing else on the page loops.
- **Caught means it faces you where it stands.** One hidden behind its vehicle comes out at the nearer end, since a hover that
  shows nothing reads as broken. The host is what you would point at: the whole card, an agent's card, the Summary's headline. It waits as long as you look, then goes on from where it was.
- **Pictures, not live 3D**: one sheet of 24 poses a theme, 89 to 131 KB, with a limit of its own (136 KB, `ui/test/themes.test.ts`) rather than a looser one for every picture
  (which went from 72 to 76 KB, since a worker's sheet has a 24th pose),
  moved by one loop for every worker on
  the page, and only for those on screen. A 3D scene on each card would be a canvas each.
- **It counts as motion that starts by itself** (WCAG 2.2.2), so the switch in Settings, Appearance stops it, as the operating
  system's does.
- **How far it walks is measured from the page**, not fixed: the vehicles and the layouts differ in length, and it steps behind
  only when all of it is past the front. The scene keeps room at that end for it, so the vehicle on a card is about a tenth smaller.
- **A tap is a small start, not the vehicle's whole move**, which stays for choosing one: four cards of it beside words was too much.
- **In Realm and Sprawl each worker has a lit edge** (`--crew-rim`), since there the crew are the colour of what they mind.
