# Toil UI design rules

The rules a screen in Toil UI follows, for anyone, person or coding agent, who changes one. They sit under
the repository's principles 4, 11 and 12 (CLAUDE.md) and say how those look on screen. The reader is someone
on a team who builds things but may not live in code: the screen is quiet and dense, and detail is one step in.
Every value below is a real token; use the token, never a literal colour, size or font.

## Layout

- **Dense lists over card grids.** One row per thing, columns that line up, hairlines between rows. A card is
  only for a thing that is itself an object you pick up, move or choose: a board card, a Toil project on the home page, a
  picture choice, a dialog, a popover.
- **A choice is shown, not described.** Where a person picks one of a few, each is a card with a picture of what it gives,
  its name and at most one short line (`PictureChoice`, `PictureToggle`); the one in use has an accent edge and one
  mark in the picture's top right corner: a tick for one of several, **On** or **Off** for a switch. Focus is a ring standing off
  the card, never the same look as in use. The picture stands on `--stage`, which by night is lit from behind. What a person
  can paint also wears `--rim`, a thin light on its edge by night, so a charcoal truck isn't lost in the dark. The paragraph
  goes in the (i). A picture never replaces a failure, a consent or what a write will change, and a choice
  with more than eight answers, or one nobody could draw, stays a list.
- **Structure from spacing and hairlines, not boxes.** A section is a heading and space; a row ends in a
  `1px solid var(--line)` rule. Never a box around a box.
- **One focus per screen**, the thing to read first. The rest is one step in: a row that opens, a chevron that
  expands, a menu. Nothing is removed, only layered (principle 11).
- **Every width:** 375, 768 and 1440px, in every theme. A row of columns stacks under its name when narrow, and
  each figure then says what it counts. Prefer a container query on the list to a media query on the page.

## Type

- Fonts are the theme's: `--font-body` for everything you read, `--font-mono` for keys and code only,
  `--font-display` for page headings. Names of people, agents and items are in the body face, in their own case.
  Never name a font family in a view.
- Working text (rows, cells, notes) is 13 to 14px: `0.8125rem` or `0.875rem`. Chips are `0.75rem`. Page
  headings keep the scale in `src/app.css` (`h1` to `h3`).
- Weights 400 and 500. Bold is for a page heading the theme draws, not for emphasis in a row.
- Figures use `font-variant-numeric: tabular-nums`, so columns of numbers line up.

## Colour

Each theme sets one palette per scheme (`themes/<name>/theme.json`, turned into custom properties by
`src/themes.ts`). A view uses only these roles:

- **Neutral ramp:** `--bg` (the page), `--surface` (a band or panel), `--raised` (a card, a field, a popover);
  `--ink` for text, `--muted` for secondary text, `--line` for hairlines and borders.
- **One accent:** `--accent` with `--accent-ink` on it, for the primary button, the outline round what is active and
  a chart's own line. `--link` for a key or a link that leaves the app; `--focus` for the focus ring.
- **Status hues, only for status:** `--ok`, `--warn`, `--danger`, and their surfaces `--tint-*` and borders
  `--edge-*` (`src/app.css`). Green, amber and red mean done, needs a look and failed or blocked; never use them
  to decorate, to tell categories apart or to make a number stand out.
- Colour fills a whole surface or isn't there: never a stripe along one side of anything, a chosen tab and the page
  you are on included (`test/no-stripes.test.ts` at the root). A plain hairline that parts two things is not a stripe.
- **What is active** has an outline all the way round in `--active-edge`, on the raised fill, and may stand on the flat
  `--under` shadow. A row of choices has one outline that slides from one to the next (`data-tab-ink`, `useTabInk`).
- **One row of tabs.** The chosen tab's own pages are `PageSections` (`src/components/page-sections.tsx`), a track at the
  end of the tabs' row that folds into one menu button where it doesn't fit. Never a second strip under the first.

## Spacing, radius, borders, shadows

- **Spacing on a 4px grid:** `0.25rem` steps (`0.25`, `0.5`, `0.75`, `1`, `1.5`, `2rem`).
- **Space between things:** 24px between sections, 16px inside a card, 12px between cards, 8px inside a control.
- **Two radii:** `--radius-card` on a card, a slab or a dialog, `--radius-control` on a button or a field. Each theme
  sets them. Chips use `--chip-status-radius` and `--chip-tag-radius` (`src/views.css`), tracks are pills. No other
  corner.
- **Borders are hairlines:** `1px solid var(--edge)`, or `var(--line)` between rows. `--control-edge` is a control's
  border, 3:1 on anything it sits on. `--edge-*` is for a status surface only.
- **One kind of shadow for each job**, all in **Depth** below. Never write a `box-shadow` of your own.

## Chips and badges

- **A chip is for status or priority only:** an item's state (`StatusChip`), a verdict, a run's state, an
  insight flag (blocked, failing build). Pills in a tint of their tone, `.chip` and its kin in `src/views.css`.
- **Everything else is plain grey text:** a source or tool ("Jira"), a category ("Keep the lights on"), a
  connection, a type, a label. Write it as `--muted` words, joined with commas or a middle dot.
- A chip you can press keeps a border (a border always means pressable). Don't add a new chip class; use one of
  the kinds `src/views.css` already draws.

## Controls

- Anything that acts or moves within the app is a button; a link only leaves the app (an item in its tracker, a
  doc page), opens in a new tab and carries the external-link mark. A step to another page is `NavButton`.
- A whole row can be the control: one anchor stretched over the row, with the row's own buttons above it.
- Targets are 44px tall (`.btn--sm` is 32px to the eye, 44px to the finger). A control appears where it is used,
  or in the row's menu, never as one more button on every row.
- A control that starts an AI agent run leads with `AgentMark`, the agent robot's head: one robot, the same on every such control, in each theme's own materials.

## Icons

- One set, `src/components/icons.tsx`: strokes on a 24 grid, `currentColor`, 1.5px, `aria-hidden`; the word
  beside an icon carries its name.
- No sparkle, star or magic-wand icon for AI, and no emoji. An agent is marked only by `AgentMark`.
- Never a font glyph or a unicode character standing in for an icon.
- **3D art** (`ui/themes/<theme>/assets/3d/`, #697) stands where a page introduces itself: the tabs, a Summary card,
  Settings' pages, a heading, an agent's name, the sprint's truck. Never inside a button, a menu or a table row, where the
  flat set stays, and at most one to a card. The one exception is the button that picks a Toil project's vehicle, which shows
  the vehicle. It is always beside the words it goes with, hidden from a screen reader, and
  says nothing they don't. A figure drawn as art (the truck's crates) follows principle 12: unread, it isn't drawn.
- A 3D icon (`LiveIcon`) moves when the pointer or the keyboard reaches its control and once as a Summary card arrives,
  then stops. Its move says what the thing is (a stamp stamps, a gauge sweeps), starts and ends at rest, and takes at most
  1.5 seconds. Under reduced motion it is its still picture. The models are code, in `ui/scripts/art/`: to change one, edit
  it there and run `node ui/scripts/art/build.mjs` (it needs Blender, cwebp and ffmpeg, which nothing else here does).
- **Every theme's floor has 3D art and pixel art**, and a person picks (**3D**, **Pixel**). A theme's 3D worker, places and
  items are its own models (`ui/scripts/art/floors/`), never another theme's recoloured, and its worker stands beside its
  agent's name in any theme. Each theme has its own icons, vehicle and moments too.
- **A Toil project's picture is the person's** (`ui/src/rides.ts`): what carries its work, in the colours they picked. It says
  nothing about the project's state, so status never uses those colours or that art, and it is always beside the name.

## Depth

`src/depth.css` holds it, for every theme: one light, up and to the left, and one ground. Raised means press, sunk
means fill in, flat means read.

| Thing | Fill | How it stands |
|---|---|---|
| The page | `--bg` under `--ground-light` and the theme's `--material` | The ground. The material is at 4% contrast or less, and clear of the page's head |
| The header | `--surface` | Flat across the top, a hairline under it, and the theme's one ornament |
| A panel | none | A heading and space. Never a box |
| A table, a list drawn as one, a form | `--surface` | One flat slab: `--edge`, `--radius-card`, no lift |
| A card you pick up or open | `--raised`, or its status tint, all of it | `--lift-card`: a lit top edge and a 3px solid side |
| A row, a chip, a quiet button | none, or a flat tint | Flat; a row's hover is `--row-hover` |
| A button | `--raised`, or `--accent` for the main one | `--lift-control` or `--lift-accent`. A press moves it down 2px and takes the side away |
| A field, a select, a progress track, a board column | `--well-fill` | `--well`: cut in |
| A popover, a dialog, a card being dragged | `--surface` or `--raised` | `--float`, the only soft shadow there is |

- **A box never sits in a box.** A card may stand on a slab; a slab never sits in a slab, nor a card in a card.
- **A theme sets tokens, not rules:** what its ground is made of, its radii, the colour of an edge's side and of the
  light. No glow, blur, texture or gradient under text or on a control, and no ornament but the one on its header.
- A new component takes a class `src/depth.css` already dresses, or adds its class to that list. It doesn't style
  its own depth.

## Motion

- Motion only explains a change: a page drilled into, a section opening, a card arriving in its new column. Use
  `--dur-1` (hover and press), `--dur-2` (a section) and `--dur-3` (a page), with `--ease-motion`
  (`src/motion.css`).
- What stays on the page slides from where it was, what is new fades up 8px into its place, and what left fades out faster
  than it came. For a list, a filter or a panel opened beside the page, that is `Rearrange` (`src/rearrange.tsx`); the
  change itself is made at once and nothing waits for it. A card that lands in another row fades in there and never
  crosses the others.
- Nothing moves under the pointer. A notice, a count or a result that arrives has its room kept from the start, or stands
  in the bar at the window's foot. The page never scrolls by itself: it offers a button that does.
- Something finished has one small moment where it was asked for: a stamp, a step or a picture that lands
  (`useNews(…, 'lands')`), once, never as the page opens. Words that changed in place rise (`'rises'`).
- A tab is the chosen one from the moment the mouse goes down on it (`usePressedTab`). A strip of tabs slides its
  outline; only a page opened from inside another drills in.
- A bubble beside a worker on the floor stays put while the worker walks, and moves once, when it arrives.
- Everything stops under the operating system's reduced motion and under `data-motion="reduced"`; the change
  is then instant. No looping or decorative animation in a view, but for the crew (next), and the board's floor view
  (`src/pixel/`), a beta a person turns on: its workers move because their runs do, it has its own Pause, and it is a
  still picture under either switch above.
- **The crew are the ones who live here, and you are their boss** (`src/rounds.ts`, `src/components/crew.tsx`). Left alone, a
  worker gets on with it: it walks round its vehicle and looks it over, or does what its agent's run is doing. Reach its card or
  its control and it is caught: it jumps, faces you, and waits until you look away. Everything else on the page holds still, so
  the crew are the only thing that loops. Rules for a new one: one worker to a picture, never over words or a control, slow
  enough to ignore, drawn only while on screen, and nothing it does is the only place anything is said. The crew move
  the vehicle only by tapping it; it also moves once when it is reached, picked or arriving. Under either switch above, each is one still picture.

## Words

- **Plain words, always.** A pull request is a code review; toil's own term is one hover away. No theme
  metaphor or flavour in anything a person reads to act: labels, buttons, headings, errors, figures.
- **Labels are nouns; buttons are a verb and its object** ("Open the board", "Sync now").
- **Helper text is one sentence at most.** More goes behind the (i), with a Read more link.
- **Say each fact once** on a screen. No filler ("Here you can see…").
- **An empty state is one line and the action that fills it.**
- **Unknown is a dash, not zero** (principle 12): `<Unread />` or `<Figure />` from
  `src/components/unread.tsx` draws `–` and says "not read yet". A `0` is a real count. A sentence that claims
  an absence ("No sprint") needs a reading behind it.
- Errors stay on screen in plain words, with what to do next. Never behind a tooltip.

## Before you call it done

Look at it, at 375 and 1440px, in Crate and one other theme, light and dark. Ask of every element: does
someone need this to act right now? If not, move it one step in.
