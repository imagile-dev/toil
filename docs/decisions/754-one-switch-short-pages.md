# One switch for changes, short skill pages, and the token test on the site (#754)

- **`writes` on the connection is the only gate, and setup asks with yes as the default** (the
  maintainer's calls, 2026-12-24, in CLAUDE.md, **Writes**). A host program that leaves the new
  `writes` question unanswered gets yes, as before, and the confirm question says so (the
  maintainer's call, 2026-12-24: convenience beats a second safety here). By default, and open to
  change: an explicit `allowWrite: false`, over MCP or the API, still refuses; the welcome menu asks before
  a raw request that may write; `upgrading.md` tells an agent to name the connections with writes on.
- **MCP write tools don't repeat "only when the user asked"** (the maintainer's call, 2026-12-24).
  The sentence went with the retired field. What the person asked for is with their agent;
  toil's safety is that a connection is easily switched to read-only.
- **An integration's documentation is a short page and the detail beside it**
  (`skills/toil/<area>.md`, `skills/toil/<area>/*.md`), in the one toil skill (the
  maintainer's call, 2026-12-24: one skill, progressive disclosure, easy to understand). One
  layout for every area, so learning one teaches them all.
- **The installed `SKILL.md` carries the short pages of up to eight connected areas.** Eight is
  this change's default: each adds up to 3.5 KB that is read at every step, and
  opening a page instead costs a whole extra step. Past eight, the areas with the most
  reference text are carried and the rest are linked. With every area connected the file is about 22 KB.
- **Every example on a short page runs in a test**, against the area's fixture, and has to find
  something. An example that returns nothing costs an agent more than none.
- **The website still shows one page per integration**, short page first. A person reads
  down a page; the split is for agents.
- **The homepage has a sixth section**, one Jira question asked three ways (the maintainer's
  call, 2026-12-24). The page behind it says where toil loses, too.
- **The site says "Jira's own MCP server"** and names no brand: the exception for
  measured comparisons in principle 6 (the maintainer's call, 2026-12-24).
- **The site never compares toil with an older toil** (the maintainer's call, 2026-12-24). The
  test compares it with other ways of asking, and the old guide's numbers aren't published.
- **Not split:** `util.md`, `core.md` and `projects.md`. They aren't integrations, and
  an agent opens them for a job rather than for every question.
- **Every graphic on the public pages moves** (the maintainer's call, 2026-12-24), in CSS, only
  where the reader welcomes motion, and Stop motion ends it. On a docs page a drawing lights
  up once in reading order and then stands still, since people came there to read.
- **The homepage puts Toil UI second**, after Get started: it is the section for leaders, Scrum
  Masters and Product Owners. Installing by hand is folded, and a link to either way opens it.
- **The terminal on About shows a real answer**, from a made-up orders table. It showed a planned
  one, with `readOnly` and `source` fields no answer has.
- **"The token-efficient alternative to MCP" stays**, now after the plain sentence in the hero. The
  review would drop it, since toil is an MCP server too; the line is the maintainer's to change.
- **The demo and seed scripts in `ui/scripts/` still pass `--allow-write`.** They may drive a
  released toil that needs it, and a newer one only warns.
- **Not taken from the review:** screenshots in Toil UI's docs (#374 replaced them with the live
  page), and folding the skill's index on `/docs/`, which search and links land inside.
