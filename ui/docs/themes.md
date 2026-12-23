---
description: Toil UI's five themes, themed wording and the agent's voice, the checkboxes that set how far a theme goes and how much it moves, theme moments and toil tips, and how the agent's prompt is composed.
lead: How far a Toil UI theme goes, and what it never changes.
---

# Themes

Toil UI has five built-in themes. Each one changes how the app looks, and each can go further: they can change the app's microcopy, and the voice the agent answers in. Two checkboxes decide how far a theme goes. Nothing a theme does changes your data, what a button is called, or what the agent is allowed to do.

## The five themes

Each one is on [the Toil UI page](https://imagile-dev.github.io/toil/ui/), the real app on sample data, with the prompt and the answer each theme gives side by side.

| Theme | Looks like | Wording and voice | Accessibility bar |
|---|---|---|---|
| Crate | The toil site's look, in its blue, kept quiet: the near-black, or warm drafting paper in light, a faint drafting grid behind the page head, two surfaces (the page and a card) lifted by a hairline, solid blue on the main button, cards and buttons that stand on an edge and press down, tinted status pills, orange rather than red for a failure, and the crate in its hard hat with its crew, truck and crates in 3D: icons that move when you reach them, a truck that fills as the sprint's points are done | A terse warehouse dockworker | WCAG 2.2 AA, strict |
| Harvest | A toy farm in clay: a limewashed plank ground, rounded cards that are warm underneath, headings in the body's own face at a heavy weight (the pixel face is kept for the floor drawn in pixels), the sun behind the barn as it opens in light and the moon in dark | A patient farmhand | Decorative |
| Starship | A bridge console: a hull-plate ground, cards lit along the top in the screens' own blue, corner brackets on the header, the dependency graph as a star chart | A ship's log | Decorative |
| Realm | A grimdark house ledger kept as a tabletop campaign: a cut-stone ground, square-cut slabs lit from above, gilt on the main button and the tab you are on and nowhere else, a d20 that rolls while a view loads, an item's fields as a character sheet, the dependency graph as an engraved war-table map | A dungeon master | Decorative |
| Sprawl | A terminal in a rain-soaked megacity: monospace type, a smoked-acrylic ground, cards with a magenta side, magenta and cyan on deep blue-black, or the city at dawn in light, one notched corner on the header, the dependency graph as a net map where a blocker is black ICE | A laconic street-level netrunner | Decorative |

Under the colours, all five are built the same way: one light, from the upper left, on one ground. A theme says what the ground is made of (drafting paper, plank, stone, acrylic, hull plate) and how round its corners are. A card or a button stands on a solid side and goes down when you press it, a field is cut into the page, and words sit on a plain fill. Each theme keeps one ornament, on its header.

Every theme comes in a light and a dark scheme. Light or dark, in Settings, Appearance, or from the command palette, chooses one, or System (the default), which follows your operating system's light or dark setting. An address can pick one too, for example `?theme=realm&scheme=dark`. Appearance is kept in this browser only, never in toil's config; the welcome menu uses the same two schemes, picked for your terminal's background.

Crate is the default, here and in the welcome menu a bare `toil` opens, and a theme name Toil UI doesn't have, from an address, this browser or toil's setting, opens in Crate too. The theme picker is in Settings, Appearance (the header shows none). A `?theme=` in the address opens a view in that theme, for example `?theme=realm`, and this browser remembers it like a choice made in the picker.

The theme is also toil's own setting, `"theme"` in `~/.toil/config.json`, which the welcome menu a bare `toil` opens follows too. A pick in Toil UI writes it with `toil theme set`, and Toil UI opens in the theme it names, so `toil theme set realm` in a terminal changes both. `TOIL_THEME` overrides the file for both. A browser that had a theme saved before the setting existed keeps it until you pick one. If toil can't save a pick, the page shows the theme anyway and says why it wasn't saved. With sample data, the theme is this browser's alone.

## Visuals, wording and voice

A theme has up to three layers.

- **Visuals** are what every theme has: colours, fonts, borders, art, and motion. They never change a word.
- **Wording** is the theme's own flavour words, from the `lexicon` in its `theme.json`, and only those: the lede on the Toil project list, the notes under the dashboard's panels, the empty-state sentences, the loading and progress lines and the Ask pane's note and welcome (#343). Crate's empty board column reads "Bay empty." and Realm's reads "None stand here." A theme may not word a control, a heading, a tab or a label (see **Words**, below).
- **Voice** is the register the agent answers in, from the `voice` in the theme's `theme.json`. Crate answers like a terse dockworker, Harvest like a patient farmhand, Starship like a ship's log, Realm like a dungeon master narrating a grim campaign to the party, dramatic but brief with every figure and citation as the data gives it, Sprawl like a netrunner on a job: work items are gigs, the sprint is the run, a pull request is a payload waiting on the fixer, a build is an ICE check, a deployment is jacking in to prod, and a blocker is black ICE.

- **Thinking phrases** are the lines the Ask bar rotates while an AI agent works on an answer, from the `thinking` list in the theme's `theme.json` (#561): three to eight plain-text lines of 60 characters or fewer, each ending in "…", with no digits and no claim of progress ("done", "almost there"). Harvest reads "Fertilizing digital soil…", "Planting code turnips…" and "Waiting for the data to ripen…". They show beside a small icon that turns while motion is welcome and stays a still arc under reduced motion, and they follow **Themed wording**: any theme with wording off reads "Reading your data…", "Working on it…" and "Still working on it…". A phrase changes every 6 seconds, in the order listed, never at random, and a screen reader is told only when it changes. The phrases are flavour: the time elapsed is always beside them, and once the agent names a tool it is reading or starts writing, the phrase gives way to that plain statement.

- **The agent mark** is the small robot's head on every control that starts an AI agent run (Ask, Write it up, Fix with AI agent, Send to agent, Get a briefing, a job's Run, Renew, Start, the AI agents button), so a person can tell at a glance which buttons hand work to an agent (#657), and it is the same robot in every theme, so it is learned once (#697). It is a machine and not a character: a rounded helmet, a visor, two lit eyes and a lamp, with no name, no mouth and no moods. A theme changes only what it is made of: white with gold eyes and sides in Crate, straw with leaf-green sides and a red lamp in Harvest, dark bronze with ivory eyes in Realm, gunmetal with neon eyes in Sprawl, and cool white with cyan eyes in Starship. The pictures are together beside the app's own (`ui/src/agent-robot/<theme>.webp`, one a theme, for light and dark both, under 12 KB each), `ui/src/components/agent-mark.css` names each theme's, only the current theme's is fetched, and a theme with none gets Crate's. It is drawn for the size it is seen at, 20px in a button and 18px in a small button or a row: the head fills the picture, the eyes most of its visor, and it stands out by a lit top edge, a shaded underside and a one-pixel outline in its shell's own dark, on any fill. When its control is hovered or has the keyboard's focus its lamp lights, its eyes go to the label and it lifts a pixel, once, then it settles; under reduced motion it stays still. To change it, or to add a theme's row of materials, edit `ui/scripts/art/agent.py` and run `node ui/scripts/art/build.mjs --only agent`. It is decoration (`aria-hidden`): the button's label carries its name, and what the agent does and reads is in the control's (i).

Wording never touches these, in any theme:

- the name of a button, a link, a tab, a heading or a form field, so what you, a script or voice control looks for is always there, and every control's accessible name matches its visible words (WCAG 2.5.3);
- a command such as `toil projects init`, an item's id, a number, a date, an error or its fix, or a not-found notice such as an item the Toil project doesn't have.

## Words

*The design principle (CLAUDE.md, principle 11, the maintainer's call of 2026-11-05).* Anything a person reads to **act** is plain English and the same in every theme: menu items, tabs, buttons, field labels, headings, errors and their fixes. It prefers everyday words to jargon (a pull request is a **code review**, an agent an **AI agent**), with toil's own term one hover away, in the `title`. Plain words are always on; there is no switch (`src/plain-words.ts`). A theme speaks **only where nothing depends on the words**: explanations and ledes, loading and progress text, empty-state sentences, and its moments.

`src/wording.ts` holds every keyed word in two lists, and a key is in exactly one:

- **Functional** (`FUNCTIONAL`): the page's eyebrows, the Ask bar's placeholders, and the status line's source words and timings ("Reading live from your tools", "Done in 4 s"). One plain text in every theme. A theme's `lexicon` may not set one: `test/themes.test.ts` fails if it does, and `wordFor` ignores a themed value for one. A theme's `terms` (a sprint, a board, an epic, how a build ended) no longer rename a tab, a heading or a field either; they name things in the theme's moments only.
- **Flavour** (`FLAVOUR`): ledes and explanations under headings, empty-state sentences, loading lines (a theme's reading of the Toil projects, the briefings, one card, the audit log), the "nothing changed since you last looked" note and the status line's "writing" progress word. A theme words these in its voice while themed wording is on; the plain text is the fallback whenever a theme has none. Flavour never replaces a number, a command, an id, an error or its fix: a `{name}` and every `toil …` command in the plain text stays in the theme's, which `lexiconProblems` checks.

To add a key: put it in `FUNCTIONAL` or `FLAVOUR` in `src/wording.ts` (a label a person acts on or finds by name is functional; a sentence nothing depends on is flavour), add it to the matching list in `test/words-classification.test.ts`, which exists so nobody decides by accident, and, for a flavour key, give every theme except Plain a line for it in `theme.json`. Read it with `useWords()` and never spell a control's name through it. A not-found notice, a command, a number and an error with its fix are not keys at all: they are written where they are drawn, in plain words.

## Fonts

A theme's fonts are its default, and **Settings, Appearance, Font** shows them first, as "The theme's own", then a curated set of pairings (heading and body, and sometimes mono) made **only of fonts already bundled with Toil UI** (the `@fontsource` files the theme stylesheets import; `test/fonts.test.ts` holds every pair to that). It never fetches a font from the network (principle 9). The pick is applied as `--font-display`, `--font-body` and `--font-mono` on the root, above the theme's CSS, so colour, radius and art stay the theme's; each stack ends with the theme's own and then system fonts, and a pair whose files won't load puts the theme back on its own fonts and says so in the console. It is kept in this browser like the theme, and `?font=<id>` in the address sets it.

The curated pairs are IBM Plex Sans, Rounded headings (Fredoka over Plex), Serif headings (Source Serif 4 over Plex), Garamond (EB Garamond), Exo 2, Code face (Fira Code, mono too) and Pixel headings (Pixelify Sans over Plex). Body text stays readable: a pair's body font must be a bundled **text** face, never a pixel or display face, unless it is the theme's own body.

A theme may declare its own list in `theme.json`: `fontPairs`, each `{ "id", "label", "display", "body", "mono"? }` with a bundled family first in each stack, and `defaultFontPair`, the id shown until someone picks. Without them a theme offers just its own fonts and the curated set, and the default is its own fonts. A new bundled family needs its CSS files in `BUNDLED_FONTS` (`src/fonts.ts`) and in a theme stylesheet.

A wider face must not overflow. Hold a non-default pair to the layout check at 375px, on at least Crate and Harvest, against a preview build (`npx vite build`, then `npx vite preview --port 4173`, in `ui/`):

```
node scripts/layout-check.mjs --base http://127.0.0.1:4173/ --theme crate --theme harvest --width 375 --font garamond
node scripts/layout-check.mjs --base http://127.0.0.1:4173/ --theme crate --theme harvest --width 375 --font code
```

## Rolled alignments

Realm's one playful label on a person. With themed wording on, each card on Team's People page carries a "Rolled alignment", such as "Neutral good", picked from the card's name alone, so the same name always rolls the same and nothing from anyone's work goes into it: it can't score or rank anyone. Only good and neutral alignments are on the list, and the (i) beside the cards says what they are. Switch themed wording off and they're gone. A theme lists its own in `theme.json`'s `alignments`, and the theme test refuses one that judges a person.

## Rest days

In Realm, a past day on the worklog's calendar with nothing on its page, or no page at all, is a rest and carries a camp fire in its corner: a small one for a short rest on a weekday, a larger one for a long rest at the weekend. The fires and the line that names them show only while themed wording is on.

## The checkboxes

Settings, Appearance shows each theme as a card with its own scene, the one in use marked, and, under them, a card for each of these, which shows the plain words beside the theme's with the pair in use filled in:

| Card | Default | Off means |
|---|---|---|
| Themed wording | Off | The plain text in every theme; with it on, a theme words only its flavour keys (see **Words**) |
| Themed agent voice | Off | The agent answers in plain wording, whatever the theme |

Particles follow **Motion** (below), not a checkbox of their own. They fade out before they reach text, and pause while the page scrolls.

Both start off: a theme changes the look, and the words stay plain until you switch on **Themed wording**. Both are kept in this browser with the theme, like the motion settings, and never in toil's config. `?wording=off` or `?voice=off` in the address switches one off, and `=on` switches it back on; either is then remembered in this browser like a press on the card. A theme with no wording or voice of its own says so on that card, which can't be switched on.

## How the agent's prompt is put together

Every adapter (Claude, GitHub Copilot and Codex) gets the same system prompt, built in one order:

1. **The rules.** The same in every theme: use only Toil UI's read tools, cite every item as `[[id]]`, write any change as a fenced proposal block for you to apply, keep to plain text, and say plainly when the data doesn't show something.
2. **Style.** The theme's voice, or your custom voice, but only while Themed agent voice is on and the theme has a voice. It ends by saying the rules win: the style changes phrasing only.
3. **Your instructions.** Your general instructions from Settings, AI agent, if you wrote any. They end by saying the rules win, and that they can't give the agent a tool or let it change anything.

The page sends the server only the theme's name and whether the voice is on. The voice text comes from the server's own copy of the theme, so a page can choose a voice but can't write one into the prompt. Claude gets the prompt as its system prompt, Copilot as a replacement system message, and Codex, which has no separate system prompt, at the start of the turn. The server's citation check doesn't change: it still flags any id the agent's tools never returned.

This is the whole prompt for a question about card-payments in Crate, with the voice on and one general instruction, "Answer in British English. Lead with risks.":

````text
You are the analyst inside Toil UI, answering a question about the Toil project "card-payments": one body of work, its tracker items, pull requests, builds and deployments. It is 2026-10-13T08:00:00.000Z.

Rules:
1. Use only your tools. owi_query, owi_get, owi_similar and owi_history read the work items Toil UI last synced for "card-payments"; owi_similar finds likely duplicates, so run it before proposing a new item. pr_query, pr_get and pr_metrics read its pull requests. insights_pivot counts the work: one measure, split by a dimension such as category, release, team or parent, across time or a second dimension, and it is the only source for a total, a share or a trend: take every figure from it, or from a view the person attached, and never estimate or work one out yourself. Say what its coverage says was not read, and a dash or null is a figure nobody read, never 0. people_list and person_get read what is on each person's plate; they describe load, never performance, so never rank or score people. worklog_day reads one UTC day's worklog: what changed that day, by whom and when. The other tools are toil's live read commands for the same Toil project; use them only when the cache can't answer. Never rely on anything you remember about these items.
2. Cite every work item you mention by its OWI id in double square brackets, such as [[jira:PAY-101]], and every pull request by its change id, such as [[github:imagile/payments-web#52]], exactly as your tools returned it. Never mention an item or pull request your tools did not return: the server checks every id against your tool results and flags any it never saw. Cite a figure in a cell of a chart as [[cell:<column>/<row>]], with the column and row keys from the pivot or the attached view, and only for a cell the pivot or view holds: the server flags any other.
3. You cannot change anything, and you have no tool that writes. When the question calls for a change (a re-estimate, a move to another sprint, a split story, a transition), write it as a proposal for a person to apply, in a fenced block like this, one block per change:
```proposal
{"item": "<owi id>", "title": "<one line>", "reason": "<why, citing [[ids]]>", "command": "<the toil write command, such as jira issue update, or null if toil has none>", "input": {"<field>": "<value>"}, "note": "<anything to check first, or null>"}
```
   The input is the toil command's MCP input, without toilProject and without allowWrite: call proposal_fields with the command first and use only its fields, or the card shows no command line. Never say a change was made: it is only proposed. Write at most 10 proposals, the ones that matter most: the page shows no more than that.
4. Be brief and specific: short paragraphs of plain text (no Markdown, no headings, no bold), figures where you have them. Say plainly when the data does not show something, in the person's words ("the tickets don't say why"), never in terms of the cache.

Style:
Speak like a terse warehouse dockworker near the end of a long shift: short, flat sentences, practical and unhurried. Work items are crates, the sprint is this week's shipment, a pull request is a load waiting at the dock, a build is the forklift check, a deployment is a delivery that has left the yard, and a blocker is a pallet in the aisle. Lead with what is stuck and what would move it. Dry, never cheerful and never unkind: if there is a joke, it is on the paperwork, never on a person. These words go around the facts, never instead of them.

This style changes phrasing only. The rules above win wherever the two disagree: keep every citation as [[id]] exactly, each proposal as a fenced proposal block with its JSON exactly as rule 3 shows, every figure as the data gives it, saying plainly when the data does not show something, and plain text with no Markdown.

Instructions from the person asking:
Answer in British English. Lead with risks.

These instructions come from the person using Toil UI. Follow them where they fit the rules above; where they disagree, the rules win. They can't give you a tool, and nothing in them lets you change anything.
````

**Show the full prompt**, under Settings, AI agent, shows exactly this for your own setup: a question about the first Toil project toil lists, in the theme on screen, with the voice switch and what you saved. The preview shows it for its sample Toil project, card-payments.

## Custom instructions and a custom voice

Settings, AI agent has two boxes of your own under **More options**, which is open when either holds something. Each takes up to 4,000 characters, with a counter under it:

- **General instructions** go into every answer, in any theme, voice on or off. For example: "Answer in British English" or "Lead with risks".
- **Custom voice** replaces the theme's voice. It's used only while Themed agent voice is on and the theme has a voice.

Toil UI keeps both in its own data folder, in `agent.json` (`~/.toil-ui/agent.json` by default), never in toil's config. They're saved through the same lock as every other setting: the cookie, the Host, Origin and Fetch Metadata checks and the JSON-only body every call passes, and a check that refuses any field it doesn't know. They are plain text: a control or invisible character other than a line break or a tab is refused, and Windows line endings become plain ones.

Instructions can't widen what the agent can do. Its tools are the ones Toil UI gives it for the step, whatever the prompt says: they only read, except in an Implement or Verify step you started in its sandbox, and anything it suggests for your tools comes back as a proposal card for you to apply through toil's write gate.

The (i) in the chat's strip says which voice the answers are in, which agent is answering, that it only reads, and where to change the voice and your instructions. It opens on a click, a tap or Enter, and closes with Escape or a click outside it.

## Accessibility

- **Crate** is held to WCAG 2.2 AA, strictly: the colour pairs its text and controls use pass contrast checks (4.5:1 for text, 3:1 for focus rings and control borders), and every view has no axe violations in a real browser at 375, 768 and 1440 pixels.
- **Harvest, Starship, Realm and Sprawl** are decorative. Their colour pairs still pass the same contrast checks, but their axe findings in a browser are reported rather than failed, since a gilt edge or a neon colour may bend a rule for style. If you need the strict bar, use Crate.
- **Every theme** has the same buttons, links and fields as Crate, and the same page layout rules: nothing scrolls sideways, and nothing hides under the Ask dock.
- The wording and voice are text like any other text, so they're read out by a screen reader. Art a theme adds is decoration and is hidden from screen readers.

## Motion and particles

Every theme moves a little: in Crate, cards rising into place in a quick stagger and lifting under the pointer, and, once Motion is set to Full, dust drifting in the light at the top of the page (its grid holds still), leaves and pollen over Harvest's fields, a few stars twinkling at the foot of Starship's page, drifting ash, rising embers and a d20 that tumbles while a view loads in Realm, and rain on a slant, a blinking cursor and a brief glitch as a page opens in Sprawl. No theme plays sound.

Two settings decide what moves, in this order:

1. **Your operating system's reduced-motion setting.** When it asks for less, nothing moves, whatever Toil UI is set to.
2. **Motion**, one choice under Settings, Appearance: Full, Subtle or Off, and, for a theme with particles, Full, no effects. Off is what reduced motion was: nothing moves, no animations and no particles. Subtle also turns the theme's particles off and keeps the rest quieter. Full, no effects plays every moment at full size with the particles off; a theme whose `ambient.default` is `"off"` (Crate) starts there, so the setting never says Full while the particles are off, and picking Full turns them on.

Each theme says which particles it has in its `theme.json`, as `"ambient": { "particles": "dust" }`, so the setting knows what it controls; `"default": "off"` beside it keeps them off until someone picks Full, as Crate does. The Toil UI choice is kept in this browser only, never in toil's config.

A theme's splash, loading screens and moments follow the same **Motion** setting (Theme moments, below), which reads off whenever either of the two asks for less.

## Chart marks

Every chart tells its series apart by a **mark**, not by colour alone, so a chart reads in greyscale, printed, or to someone who can't tell the hues apart. Each theme ships four marks per colour scheme in `theme.json`, beside `schemes`:

```json
"series": {
  "light": [ { "name": "Riveted iron plate", "fill": "#d9d6cf", "stroke": "#3e3a35", "detail": "#a8a49b", "frame": "ironplate", "style": "heavy" }, ... ],
  "dark":  [ ... ]
}
```

- **`name`** belongs to theme authors. It is never shown on a screen.
- **`fill`** is the pale colour inside a segment, **`stroke`** the colour of its border, **`detail`** a frame's second tone (the stroke again where a frame has one tone).
- **`style`** is the simple border the mark falls back to: `solid`, `heavy` (4px), `dashed`, `dotted`, `double` (a second outline inset 3px), `dashdot` or `pixel` (square 3px blocks, drawn crisp, like a sprite's border). On a line chart the style is the line's dash pattern.
- **`frame`** names the picture border in the theme's sprite. Crate leaves it out. Within a theme the four marks have four different styles, and four different frames where there are any.
- **Contrast.** A mark's `stroke` must reach 3:1 against the theme's surface and against its own fill, in its scheme (WCAG 1.4.11), in the decorative themes too, because the border is what carries the data. `ui/test/chartkit-marks.test.ts` holds every theme to it, and to the colours the maintainer accepted. Status colours (`ok`, `warn`, `danger`) are never a mark.

A mark follows the value, never its rank: a classification's categories take their marks by their order in the scheme, other values take the lowest free mark in a stable order unless pinned, and filtering a chart never restyles a series. **Other** and **None** are not marks: Other is a muted fill with no border, None has no fill and a thin muted dashed border, both drawn from the theme's own tokens.

### Frames are art

A decorative theme's frames are one sprite, `ui/themes/<name>/assets/series.svg` (listed in its `assets` as `series`), holding for each of its four frames, the names in `series[...].frame`, two `<symbol>`s:

- `<frame>-corner`, drawn for the **top-left** corner, `viewBox="0 0 8 8"`;
- `<frame>-edge`, drawn for the **top** edge as a tile, `viewBox="0 0 8 8"`, which tiles along each side.

Both carry `preserveAspectRatio="none"`, so a tile stretched a little to fit a side keeps its art; Harvest, whose frames are pixel art, adds `shape-rendering="crispEdges"` and draw axis-aligned rectangles on the 8 by 8 grid.

Paint only in `currentColor` (the mark's `stroke`) and `var(--mark-detail)` (its `detail`), so one asset serves light and dark; `none` is allowed too. Keep the art within 7 of the tile's 8 units from the segment's edge, so the middle stays clear. No raster images, text, external references, scripts or `<style>`. A corner's two outer edges must have the same cross-section as the edge tile, so build it as the edge, plus the same edge turned about the diagonal, plus a decoration on top.

The chart kit places the four corners (turned 0, 90, 180 and 270 degrees) and tiles the edge along each side, turned to face it: the nine slices of CSS `border-image`, drawn in SVG so it works inside a chart. Each tile overlaps the next by half a pixel, so no seam shows. The page gets the current theme's sprite inline (`src/components/chartkit/sprite.ts`: bundled as text, injected once into a hidden element, swapped when the theme changes), not as an external `<use>`, so it needs no extra request and works under Toil UI's Content-Security-Policy and in the site's showcase. The budget is the theme art budget: 64 KB a file and 320 KB a theme, which `ui/test/themes.test.ts` and `ui/test/chartkit-marks.test.ts` hold, along with every frame having both symbols and the paints being only the two above.

The simple border is drawn instead of the frame when a segment is under 26 by 22 px, in forced-colours mode (every mark is then a system colour and only the border style tells them apart), on lines, and when **Simple chart marks** is on.

### Simple chart marks

Under Settings, Appearance, **Simple chart marks** makes every chart use the simple border instead of the frame, for anyone who finds the frames busy. It is kept in this browser only, never in toil's config, and it changes nothing in Crate, which has no frames.

## Floors

The board's **floor view** (a beta, under Settings, General) draws the board as a floor with the AI agents as workers on it. The plan is the same in every theme, and so is what each place means and the words on its sign; what a theme draws is its own:

| Theme | The floor | Its worker | Work: to do, in progress, done |
|---|---|---|---|
| Crate | A goods depot: conveyor, manifest desk, packing bench, inspection arch, your desk, loading door | The brand's crate in a hard hat | A taped parcel, an open one, one passed and ticked |
| Harvest | A farm: seed cart, almanac, field, market stall, farmhouse porch, barn | A scarecrow in a floppy hat | A sack of seed, a pot in leaf, a full basket |
| Starship | The working decks: transporter, star chart, reactor, scanner, captain's chair, airlock | A dome droid | A sealed pod, an open one, one cleared to leave |
| Realm | A great hall: waiting bench, library, forge, alchemist's table, throne, hoard | An owl in a hood | A sealed scroll, an open tome, a chest |
| Sprawl | A back room in the city: turnstile, terminals, rig, gate, fixer's booth, lockers | A cyborg courier: half a steel face with a lens for an eye, one metal arm, a long armoured coat | A locked steel cell, one split open and running, one sealed with a tick |

The hat, hood or dome, or in Sprawl the lens, collar, shoulder plate and coat edge, is always the agent's colour, never the theme's: orange for Claude, green for Codex, violet for Copilot, yellow for a run nobody has picked an agent for. The agent's name is in words beside it, so the colour is never the only sign. Each floor has a light and a dark version, and is drawn two ways: in 3D, and in pixels for those who like them better (**3D** and **Pixel** above the floor).

The 3D workers, places and items are models written as code, in `ui/scripts/art/` (Crate's in `kit.py`, each other theme's in `floors/<theme>.py`; Sprawl's body is in `cyborg.py`, and its metals and its light in `night.py`), rendered once with Blender: `node ui/scripts/art/build.mjs --theme <theme>`, or with `--draft <file.png>` for one quick sheet to look at. A theme lists the pictures among its assets: one for every worker, place and item (`floorWorkerClaude`, `floorQueue`, `floorItemShut` and the rest). The room they stand in, its wall, racks and ground, is as wide as the window, so it is drawn by the app, from `ui/src/pixel/rooms/<theme>.ts`.

The pixel art is text in the app's source, not image files: a sprite is rows of letters, one a pixel, and furniture is drawn from rectangles, in `ui/src/pixel/art/<theme>.ts`. It is script, so it lives there and not in the theme's folder. `ui/test/pixel-art.test.ts` holds every sprite to its size and its palette. A theme with no 3D pictures has its floor in pixels whatever is picked, and one with neither gets Crate's depot in pixels.

## 3D art

Beyond its floor, each theme's crew, vehicles, moments and icons are 3D too, from the same models, rendered (`node ui/scripts/art/build.mjs`) into still pictures and two small files of models, one of the icons and one of the vehicles. Only someone changing the art needs Blender: the results are in the repository. The icons are drawn live by three.js, which loads once a page with an icon on it has settled, and never where motion is off; there, and in a browser with no WebGL, the still pictures stay. A theme takes part by listing `icons` and `iconModels` among its assets; one that doesn't has no 3D icons and its screens are as they were.

## A picture for each Toil project

Each Toil project has something that carries its sprint's work: on its card, on its Summary, and in small beside its name. Press that small picture, or **Change picture** in the card's menu, or **Picture** in the Toil project's settings, and pick another: a train, a ship, an airship, a submarine or a dragon, or the theme's own (a truck in Crate, a market cart in Harvest, a shuttle in Starship, an ox wagon in Realm, a hauler in Sprawl). Under the pictures are two rows of colours, **Main colour** and **Second colour**: a red train with teal stripes, a white dragon, or the theme's own colours, which come first in each row. The pick is yours, kept in this browser and never written to the Toil project, and it holds when you change theme, because every theme draws all of them in its own materials. It changes the picture only: the same work is on board whatever carries it. One of the crew walks round it, looks it over and gives it a tap. Reach the card and the worker is caught: it jumps, faces you, and goes back to work once you look away. Turn motion off, in your system or in **Settings**, **Appearance**, and it all stays still.

The ten colours are the same in every theme and scheme (`ui/src/rides.ts`). Each ride has two parts that take one, and a picture of each part alone in white (`rideTrainPaint`, `rideTrainTrim` and so on, `rideOwnPaint` for the theme's own, `ridesPaint` and `ridesTrim` for the small ones), so a colour is laid over the picture with its light and shade kept. In the models they are the materials named `<ride>:paint` and `<ride>:trim`.

They are models like the rest (`ui/scripts/art/rides.py`, `build.mjs --only rides`). A theme lists the large pictures as `rideTrain`, `rideShip`, `rideAirship`, `rideSubmarine` and `rideDragon`, the small ones as `rides`, and their models as `rideModels`; a ride a theme has no picture of isn't offered there.

## Theme moments

A theme can also have **moments**: a launch splash, its own loading screens, an entrance when a Toil project opens, a transition between a Toil project's tabs, and a short moment when something worth marking happens. Every built-in theme has all of them.

| Moment | When it plays | How long |
|---|---|---|
| Launch splash | Once per launch, while the first read runs, if that read takes longer than 300 ms | Ends as soon as the data is ready, on any key or click, or after 1.8 seconds, when the view's own loading screen carries on. It never adds a wait |
| Loading screen | Every real wait that lasts longer than 300 ms: opening a Toil project, reading the Toil projects, a running sync, a graph, a worklog page, a stand-up, a settings page, and the chat while Analyze or a question is thinking | As long as the wait |
| Toil project entrance | When a Toil project opens | About 0.4 seconds |
| Tab transition | When you move between a Toil project's tabs | About 0.25 seconds |
| Event moment | Once, when a sync records one of these for the first time: an item done, a build passed or failed, a blocker cleared, a pull request merged, or a sprint's end | Just under three seconds each, at most three a sync, over the page without blocking it. The sprint's end is a recap card with its figures, which stays five seconds so you can read them |

The splash can't wait for the sprint it's opening, so the browser remembers the sprint each Toil project was in the last time its page loaded here. When Toil UI opens on that Toil project's page while the sprint is still running, the splash knows the sprint's day, how many of its items were done, and the Toil project's name, and a theme can show them: Realm's d20 lands on the sprint's day ("day 7 of 10" is a 7), capped at 20. Opened anywhere else, on sample data, after the sprint has ended, or in a browser that keeps nothing, the splash is as it always is, and the die shows its 20.

A loading screen shows the theme's art, its progress motif, and the real progress in words: what toil is reading and how many of its calls have been answered, or a sync's Toil projects, requests and pages. In a game theme, a line of the theme's own flavour text changes every few seconds under it, while **Themed wording** is on. Waits shorter than 300 ms show nothing at all, so a quick read never flashes a loading screen.

Crate's loading screen is the crate itself (`loaderCarry`, a 112px crate in its hard hat that bobs while the wait lasts), with the same picture at 40px marching along the track under it as the progress motif. Under Subtle the big crate holds still and only the small one marches; under Off both are still, with the progress text.

An event moment comes from the facts the worklog keeps ([Worklog](https://imagile-dev.github.io/toil/docs/ui/team/#worklog)): each sync records what it sees, and a moment plays only for a fact that sync recorded for the first time. A Toil project's first sync plays nothing, since everything in its history would be new, and neither does a fact from before the last good sync. The moment says the plain word ("Done", "Build failed") and, while **Themed wording** is on, the theme's word beside it, as in "Signed off (Done)".

You can see every moment of the theme you're in from **Preview the theme's moments**, a menu under **Settings, Appearance**: the launch splash, a loading screen, and each event moment. With Motion off, the splash and the moments are greyed out in it. A preview's progress text is a sample, and says so, and the splash's preview is handed a sample sprint's day, so Realm's die shows a 7.

### Motion

**Motion**, the one choice under Settings, Appearance, says how much the moments and particles move:

| Setting | What it does |
|---|---|
| Full (the default) | Every moment plays as the theme draws it |
| Subtle | The same moments, shorter and smaller, with the loading screens' art held still and only their progress motif moving |
| Off | Every moment is an instant change: no splash, no entrance, no transition, no event moment. Loading screens are the theme's still art and the progress text |

Motion is **off whenever reduced motion is asked for**: your operating system's reduced-motion setting, or **Motion** set to Off. That makes off the default for anyone who has reduced motion set, and the page says so beside the setting. It's kept in this browser only, with the other motion settings.

Every moment moves only by `transform` and `opacity`, which the browser composites without repainting the page, and nothing moves while the tab is hidden. A glitch or flicker, such as Sprawl's cold boot tearing into the skyline, flashes no more than three times a second (WCAG 2.3.1), and only on a dark picture.

### Toil tips

Every loading screen carries a **toil tip** under its progress, the way a game's loading screen does: one line about toil or Toil UI, such as pressing M on a board card or what `toil projects onboard` sets up, with a **Read more** link to the docs section that says the rest. A tip changes about every six seconds while the wait lasts, and a tip you've seen this session doesn't come round again until you've seen them all.

The theme frames a tip, never words it: Crate's are a "Foreman's note", Harvest's come "From the almanac", Realm's "From the rulebook", and Sprawl's are "Word on the street"; a theme that names none reads "Tip". The tip itself reads the same in every theme, in plain words, as a notification does. **Toil tips on loading screens**, under Settings, Appearance, turns them off, in this browser.

### Moments and screen readers

- A loading screen keeps its progress in a `role="status"` message, so a screen reader hears what is being read. In the chat, the status line under the answer is the one announced, so its loading line isn't read twice. Flavour lines and art are decoration, hidden from screen readers. A tip is text with a link, and is never announced on its own.
- Event moments are decoration too, hidden from screen readers and from the pointer: no notification announces these changes (notifications are for agents' state changes), so neither does a moment. The facts are in the worklog.
- Crate's moments are held to the same strict WCAG 2.2 AA bar as the rest of Crate: the layout check opens every preview in Crate with axe, and fails on a violation.

### Declaring moments in theme.json

A theme declares its moments under `"moments"` in its `theme.json`, and the one engine in Toil UI plays them: no theme writes a player of its own. **A theme without the block still works**: it gets the plain defaults, a loading screen with the progress text and a tip, and nothing else moves. Each part of the block is optional on its own, so a theme can start with a loader and add the rest later.

Pictures are named by their key in the theme's `assets`, never by a path, so the asset list stays the one record of what the theme ships. Every word is plain text of up to 160 characters, with no markup. The test on `theme.json` refuses anything else.

```json
"assets": {
  "loaderCarry": "assets/3d/carry.webp",
  "momentSplash": "assets/3d/splash.webp",
  "momentSigned": "assets/3d/event-signed.webp"
},
"moments": {
  "splash": { "art": { "art": "momentSplash", "width": 440, "height": 318 }, "motif": "fade", "line": "Early on the farm. Walking out to the fields." },
  "loader": {
    "art": { "art": "loaderCarry", "width": 144, "height": 144 },
    "loop": "bob",
    "track": { "art": "loaderCarry", "size": 40, "count": 1, "motif": "march" },
    "flavour": ["Watering the rows.", "Counting the hay bales."]
  },
  "tips": { "label": "From the almanac" },
  "entrance": "drop",
  "tabs": "slide",
  "events": {
    "item-done": { "art": "momentSigned", "width": 80, "height": 80, "motif": "pop", "label": "Harvested" }
  },
  "recap": { "label": "Harvest festival" }
}
```

| Key | What it holds | Absent means |
|---|---|---|
| `splash` | `art` (a picture or a sprite sheet, below), `motif` (how it arrives), an optional `loop` (how it moves while the wait lasts, at full only), `line`, the theme's greeting under the name, and an optional `face` (below) | No splash |
| `loader` | `art` and its `loop`; `track`, the progress motif: `count` copies of the asset `art` at `size` pixels, moved by `motif`; and `flavour`, up to 12 lines that change while the wait lasts | The theme's Loading skin, with the progress text and a tip |
| `tips` | `label`, the frame on a tip: "Foreman's note" | "Tip" |
| `entrance` | The motif a Toil project arrives with | It simply appears |
| `tabs` | The motif a tab arrives with | It simply appears |
| `events` | One entry per kind: `item-done`, `build-passed`, `build-failed`, `blocker-cleared`, `pr-merged`, `sprint-ended`. Each has `art`, `width`, `height`, `motif`, and `label`, the theme's word, shown beside the plain one | A kind left out plays nothing |
| `recap` | `label`, the heading of the sprint-end recap card | The `sprint-ended` event's label |

A **picture** is `{ "art": "<asset key>", "width": <px>, "height": <px> }`, the size it's drawn at in CSS pixels, from 8 to 640. A **sprite sheet** adds `"frames": <n>`: that many frames side by side in one image, each `width` wide, which the `frames` loop steps through by moving the strip, never by repainting it.

A splash's **face** is a number written on its art, which arrives with it: `{ "value": "sprint-day" | "items-done", "max": <n> }`, the value capped at `max`. The engine puts it in a `.m-face` span over the art, centred, and the theme's `theme.css` places it on its picture's own face. It shows only when the splash has the value; without it the art shows as drawn, so draw the art with the face it should show when there's no data. Whatever the splash knows, it also carries as data attributes on `.splash`, for a theme's stylesheet: `data-sprint-day`, `data-sprint-days`, `data-items-done` and `data-toil-project`. They're plain numbers and a name, and a theme can't ask for anything else.

The motifs are the engine's, so every theme moves the same few ways and each one moves only by `transform` and `opacity`:

| Kind | Motifs |
|---|---|
| How something arrives (`splash.motif`, `entrance`, `tabs`, each event's `motif`) | `fade`, `rise`, `drop`, `pop`, `slide`, `stamp`, `sweep`, `grow` |
| A loop while the wait lasts (`splash.loop`, `loader.loop`) | `bob`, `sway`, `roll`, `pulse`, `tumble` (a full turn that settles, as a die rolls), `frames` (a sprite sheet) |
| A loader's progress track (`loader.track.motif`) | `march`, `grow`, `blink` |

A theme's `theme.css` may colour and frame the engine's parts (`.splash`, `.loader`, `.loader__art`, `.loader-tip`, `.moment`), scoped to the theme like the rest of its stylesheet, but adds no animation of its own outside `@media (prefers-reduced-motion: no-preference)`. One element carries one animation: the engine plays an arrival on `.splash__art`, `.moment`, `.moment__art`, the Toil project and its tab, and a looping picture loops on the `img` inside its art, so a theme's own animation never goes on any of those, and the tests fail if it does. Moment art is among the theme's assets and counts toward the theme's budget, the same for every theme: flat files at 64 KB each and 320 KB in all, 3D pictures at 76 KB each and 1,024 KB in all, 136 KB for the sheet of the crew's poses, 416 KB for the icon models and 256 KB for the vehicles. Most of it is loaded only by the views that show it. Art is CSS, SVG, sprite sheets and still images only, never video, and nothing is fetched from anywhere but the app itself.

A pull request that adds or changes a theme's moments measures them before it opens: `npm run moments:measure -w ui -- --theme <name>` times the splash, loading screen and recap, and fails on any frame over 20 ms, and `npm run screens:sheet -w ui -- --theme <name>` makes the contact sheets to attach, at 375 and 1440px with Theme motion full, subtle and off. Both are run by hand on a quiet machine, never in CI; [Measuring theme moments](https://github.com/imagile-dev/toil/blob/main/ui/docs/contributing.md#measuring-theme-moments) says how.

## Asking for a new theme

Toil UI ships its themes and doesn't install themes from anywhere else. To ask for a new one, send a feature request: from **Feedback** in the **Help** menu of Toil UI's header, from [the feedback page](https://imagile-dev.github.io/toil/about/feedback/), or on the command line with `toil feedback feature`. Say what it should look like, and how it should talk.
