# Link straight to each principle on the site (#750)

- **The anchor is `#principle-N`, N without its leading zero** (`#principle-3`, not
  `#principle-03`), on the principle's own list item, so a link from a document
  elsewhere lands on the whole principle, number included, clear of the sticky header
  (the site's existing `scroll-margin-top: 88px`). The page adds nothing else (the
  maintainer's call on #751: just an anchor to link to).
- **Principles 12, "Unknown is not zero", and 13, "Opinionated, and yours to adjust"
  (CLAUDE.md's "Opinionated, and customizable by a person", worded for the site's
  readers), join the page** in the site's register, so every principle in CLAUDE.md
  has an anchor. The counts on the home page, the About index and the page's
  description come from `principles.length`, so they read 13 with no other change.
