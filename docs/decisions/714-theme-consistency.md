# One shape for buttons, statuses and tags in every theme, and the last clashing colours and stripes (#714)

- **The chip grammar lives in the shared base, not in each theme.** A Fable design review of all eight themes found that the confusion fixed in Crate (#710) came from the base styles, so every theme had it: twenty small boxes in three text sizes and several heights, all outlined. The grammar is now in `ui/src/views.css`:
  - a button is a bordered rectangle;
  - a status is a pill in a 13% tint of its tone, with no border;
  - a tag is a flat 8% grey label with 4px corners in muted text, with no border;
  - a tag you can press keeps a border;
  - pills and tags are one size, 20px tall with 12px text at 500.

  A theme sets only `--chip-status-radius`, `--chip-tag-radius`, `--chip-tint` and `--chip-press-edge`. Per-theme copies would have let the themes drift apart again.
- **The `[data-theme]` prefix decides it.** The base rules carry `[data-theme]`, so they beat a theme's element-level button skin. That skin (`[data-theme="harvest"] button`, and Overworld's) is what made "Source" look like a button in the pixel themes.
- **Pixel themes ease a status's corners and keep tags square.** Harvest and Overworld set the tag radius to 0 and the status radius to 3px. With both squared, a neutral status ("To Do", the sprint) and a tag were the same grey rectangle.
- **Crate's own section is gone.** It is now one token, `--chip-press-edge: var(--crate-control-edge)`, on `[data-theme="crate"]:root`, which outranks the base's `:root` default whatever the load order.
- **What the review of the first pass caught.**
  - A neutral status (the sprint, "To Do", an unread verdict, a quiet insight) mixed its tint into `--raised`, which in several light schemes is the page's own colour, so it vanished. It now mixes into whatever it sits on. Toned statuses keep `--raised` under them, since their text's contrast was measured on it.
  - A tag inside a heading ("AI agent's reading") was muted text on Realm's and Frontier's dark nameplates, about 1.5:1. It now takes the heading's ink.
  - Realm's light scheme tints statuses at 20%, not 13%, so they show on the parchment. Every tone stays at 5.3:1 or more.
- **Neutral chips' text is muted mixed 35% toward ink.** On Harvest's dark board, a card that needs attention is tinted amber, lighter than its raised surface. Plain muted on a chip's tint there measured 4.15:1 for "To Do" and 4.30:1 for a category tag. `verify:ui` reported it as 21 axe findings, report-only outside Plain and Crate. The mix brings them to 4.73:1 and 5.07:1, and only adds margin in every other theme.
- **"Source" keeps its 24px reach.** The review asked for 44px. But "Source" sits inline in running text, where a 44px reach would cover the lines above and below. 24px is what the base gave it before, and what WCAG 2.5.8 asks for.
- **Tab counts are an amber tint in every theme.** They are no longer a solid amber blob with background-coloured text. The tint is 24%, mixed into whatever the count sits on, and the figure is amber deepened 20% toward ink. Plain amber on its tint fell under 4.5:1 in Starship's and Overworld's light schemes.
- **The Standup's "no reply, N d" is a status.** Its markup also says `badge`, so the tag rule had turned it grey (review on #720). It's a state with a warning tone, so it takes the status pill in amber, and the tag rule leaves it out.
- **The latest briefing's hover keeps toil's own term.** After who and when, it says "In toil: Open the analysis", so principle 11's toil term stays one hover away.
- **The headline's "By an AI agent" and "Worked out by code" are tags.** They are flat grey with no border, since nothing about them is pressable.
- **A failure colour apart from the accent.**
  - Realm's failure colour was its accent's oxblood. It is now rose: `#ff8fa3` dark, `#7f1a3e` light. Orange would have sat between its accent and its amber.
  - Sprawl's was its accent's magenta. It is now vermilion: `#ff7a45` dark, `#a62a0c` light. A first orange sat too close to its amber warning.
  - Frontier's light scheme had a rust-red failure beside a rust accent. It is now rose, `#8a1538`.
  - Each is at least 4.9:1 on the theme's every surface and on its pill tint. The terminal copies (`src/welcome/themes/*.ts`) take the same values.
  - Sprawl's blocker and failed-build art (`black-ice.svg`, `moments/ice-*.svg`) takes the new vermilion. Frontier's deep red stays in its illustrations, where it is stamp and telegram ink, not a status.
  - Plain, Harvest, Starship and Overworld keep theirs. Harvest's and Overworld's red already complements their green, and Plain's is the accessible baseline.
- **The last one-side strokes on cards are gone.**
  - The base Ask bar and pane had a 4px accent top stripe. The bar is now a plain card, and the pane is edged in the accent all round.
  - The guided "before" panel had the same stripe; it is now edged in the accent all round.
  - Sprawl and Starship had their own top stripe on the Ask pane; both rules are removed.
  - The epic node in Realm, Frontier and Overworld is framed all round in its colour. Frontier's frame uses its `--frontier-case` token now, where the stripe was a literal.
  - The sync panel in Harvest and Overworld has a full border.
  - Header and banner bottom rules stay: they are page chrome, not a card. Harvest's red-topped calendar stays too, as an illustration of a tear-off calendar page.
- **Not taken from the review:**
  - Giving the readiness tiles each theme's card skin.
  - Reserving a board card's epic row so cards are the same height.

  Both are layout or markup changes, beyond the grammar this PR sets. They are follow-ups.
- **The latest briefing is one button (the maintainer's call, 2026-12-08).** "Written by an AI agent, the scripted preview, not a model, 13 Oct 2026, 07:30 UTC" and "Open that briefing" became one button, "View latest briefing". Its hover says who wrote it and when, in relative time. Principle 4 keeps the source on screen, so the headline now carries a badge, "By an AI agent", the way it already said "Worked out by code", with the whole sentence in its tooltip. A stale-analysis note stays a line of its own.
- **One way to say when (the maintainer's call).**
  - `relativeTime()` in `ui/src/format.ts` says a time as a person would: "a few moments ago", "35 minutes ago", "3 hours ago" the same day, "yesterday", a weekday within the week, then "13 Oct", with the year once it isn't this one. Days are UTC days, like every other date here.
  - `RelativeTime` (`ui/src/components/relative-time.tsx`) shows it as a `<time>` with the exact UTC time on hover.
  - `useViewedAt()` reads it against the view's own clock where it sets one (the preview's data stands still), else the wall clock, moved on each minute.
  - The page head's "Read …" badge uses it now, and so does the briefing button's hover. Other "Read 13 Oct 2026, 08:00 UTC" lines (the sample banner, People, an assignment) are left for when they're next touched.
