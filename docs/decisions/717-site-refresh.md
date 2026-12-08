# The public site takes Crate's refresh (#717)

- **The site and Crate are one look, so the site takes the same refinements.**
  - The main button is solid accent, with no gradient and no glow on hover.
  - A button gives under a press rather than floating on hover.
  - Cards (the Connect tiles included) get an ink hairline and a one-pixel lit top edge, as two tokens in `global.css`: `--color-edge` and `--lift`.
  - Status pills (unit, live, stable) are a tint of their tone with no border.
  - The accent glows behind the heroes, the homepage map, the `/ui/` page and the footer drop to about a third of their strength.
  - The palette, still pinned to Plain's, the drafting grid and its drift, the motion and the wordmark are unchanged.
- **The gradient keeps its brand places.** It stays on the hero's one phrase and the "UI" sticker. It comes off the controls it filled: the main button, the `/ui/` tour's chosen step, and the numbered steps in the toil projects docs, which are now solid accent, as Crate draws a chosen control.
- **The `/ui/` showcase needed nothing here.** `pages.yml` rebuilds the site on every change to `ui/`, so the showcase shows each theme as it merges.
- **Not changed:** the map's node chips keep their border, because they are links, and only something pressable has one. The docs' blockquote rule stays: principle 11's one-side-stroke rule governs Toil UI's and the welcome menu's screens, and the site isn't one.
