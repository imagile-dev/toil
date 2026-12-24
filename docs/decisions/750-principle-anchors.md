# Link straight to each principle on the site (#750)

- **The anchor is `#principle-N`, N without its leading zero** (`#principle-3`, not
  `#principle-03`), on the principle's own list item, so a link lands on the whole
  principle, number included. A design write-up already cites that form, so it is the
  form kept. Where: `site/src/pages/about/principles.astro`.
- **The copy link is an ordinary link to the principle's own address**, not a button.
  It is a direct link to a thing (principle 11's test for a link), so "Copy link
  address", a middle click and no JavaScript all still work; with a clipboard, a
  press copies the full address, moves to the principle and announces "Link copied".
  Where the clipboard is refused it only moves there. It is faint until the principle
  is hovered, reached by keyboard or linked to, and always shown on a touch screen.
- **The principle a link lands on fills its number in** with the accent, its only
  highlight, rather than a band or stripe (principle 11 rules out a stripe on one
  side). The sticky header is cleared with the site's existing `scroll-margin-top:
  88px`.
- **Every "principle N" in the rendered docs links to its anchor**, done once in the
  site's remark plugin (`site/src/lib/skill-pages.mjs`) rather than by editing the
  source files, so `skills/toil/` and `ui/docs/` stay plain text for agents and every
  future citation links by itself. Only numbers the site lists are linked (read from
  `site/src/data/principles.ts`, and the build fails if it reads none, so a
  reformatted file can't quietly unlink them), only the singular "principle N", a
  citation wrapped across a line included, and never inside a heading, whose words
  make its own anchor. The build's link check holds every one of them to an id on the
  page, and `test/site-doc-page.test.ts` holds the rules.
- **Principles 12, "Unknown is not zero", and 13, "Opinionated, and customizable by a
  person", join the page** in the site's register, so it lists all thirteen in
  CLAUDE.md. Thirteen is Toil UI's alone, but the page's comment says to keep it in
  step, and "the 12 principles every decision traces back to" would be one short. The
  counts on the home page, the About index and the page's description come from
  `principles.length`, so they read 13 with no other change.
- **Left as it is:** `ui/docs/themes.md` cites "CLAUDE.md, principle 11", and the
  link now goes to the site's restatement rather than CLAUDE.md. Rewording a file
  outside `site/` isn't this change's to make, and the site page links to CLAUDE.md
  for the full rule.
- **Open for the maintainer** (principle findings, not acted on): the copy link is
  drawn as a link that copies on a press, which principle 11 (written for Toil UI and
  the welcome menu) would draw as a button; and the anchors make principle numbers
  part of the site's addresses, which no principle yet says must stay stable.
