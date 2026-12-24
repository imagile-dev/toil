# Link straight to each principle on the site (#750)

- **The anchor is `#principle-N`, N without its leading zero** (`#principle-3`, not
  `#principle-03`), on the principle's own list item, so a link from another document
  lands on the whole principle, number included, clear of the sticky header (the
  site's existing `scroll-margin-top: 88px`). The page adds nothing else: no copy
  control and no highlight (the maintainer's call on #751: just an anchor, to be
  linked from external documents).
- **Every "principle N" in the rendered docs links to its anchor**, done once in the
  site's remark plugin (`site/src/lib/skill-pages.mjs`) rather than by editing the
  source files, so `skills/toil/` and `ui/docs/` stay plain text for agents and every
  future citation links by itself. Only numbers the site lists are linked (read from
  `site/src/data/principles.ts`, and the build fails if it reads none, so a
  reformatted file can't quietly unlink them), only the singular "principle N", a
  citation wrapped across a line included, and never inside a heading, whose words
  make its own anchor. The build's link check holds every one of them to an id on the
  page, and `test/site-doc-page.test.ts` holds the rules.
- **Principles 12, "Unknown is not zero", and 13, "Opinionated, and yours to adjust"
  (CLAUDE.md's "Opinionated, and customizable by a person", worded for the site's
  readers), join the page** in the site's register, so it lists all thirteen in
  CLAUDE.md. Thirteen is Toil UI's alone, but the page's comment says to keep it in
  step, and "the 12 principles every decision traces back to" would be one short. The
  counts on the home page, the About index and the page's description come from
  `principles.length`, so they read 13 with no other change.
- **Left as it is:** `ui/docs/themes.md` cites "CLAUDE.md, principle 11", and the
  link now goes to the site's restatement rather than CLAUDE.md. Rewording a file
  outside `site/` isn't this change's to make, and the site page links to CLAUDE.md
  for the full rule.
- **Open for the maintainer** (a principle finding, not acted on): the anchors make
  principle numbers part of the site's addresses, which no principle yet says must
  stay stable.
