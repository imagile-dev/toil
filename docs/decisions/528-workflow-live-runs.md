# The review and ship pages, run live (#528)

- **Two live runs are the record #528 asks for.** GitHub, on a scratch draft PR in this
  repository (#560, labelled `no-auto-fix`, closed unmerged, branch deleted), by the
  maintainer on toil 0.1.0-beta.3 with `writes` on for that one process on their yes;
  and Azure DevOps Services, on scratch PR 2 in the `Toil Sandbox` project's
  `settlement-service` repository, on toil 0.1.0-beta.6 (`dist/toil.js`), through the
  sandbox connection whose `writes` the person had already turned on. PR 2 was
  abandoned, never merged. Every write went only to PRs the run created
  (`sandboxes` skill). What each run did and did not cover is below.
- **GitHub (#560), review.md.** `pr get --include reviews,checks`, `pr files`,
  `pr diff`, `commit checks` and `repo file CLAUDE.md --ref main` read the PR and the
  base's rules. The PR added a runtime `dependencies` entry, and the principles check
  reported it as a `blocking` finding citing principle 1 and the "No runtime
  `dependencies`" line, posted with `pr comment-inline --commit <sha>`. `pr
  request-changes` returned 422: GitHub refuses it on your own PR, which a real
  reviewer never is.
- **GitHub (#560), ship.md, answer the review.** `pr threads`, a fix pushed, `pr
  reply`, `pr resolve`, a `Round 1 of 3` comment, the round count over `pr comments`
  (1), and `toil wait --until` over `commit checks`.
- **Azure DevOps Services (PR 2), ship.md, open.** `ado commit create` made the branch
  and its commit from a workspace file with no git, and `ado pr create` opened it.
- **Azure DevOps Services (PR 2), review.md.** `pr get --include reviews,checks`
  (no checks configured), `pr comment-inline --path --line` (thread on the added
  line), and the verdict, `pr wait-for-author` (vote -5; Azure DevOps lets you vote on
  your own PR). **Unchecked:** `pr files`, `pr diff` and `pr builds` are Server-only, and
  `ado` has no file read, so on Services the reviewer can't read the change or the
  base's rules. That's a missing primitive, added to the `ado` area in its own PR
  (principles 3 and 10), not worked round in the page.
- **Azure DevOps Services (PR 2), ship.md, answer the review and the loop.** `pr
  threads`, a fix pushed with `commit create`, `pr reply`, `pr resolve` (status
  `fixed`), the round count over `pr comments` (0, then 1 after the `Round 1 of 3`
  comment), `toil wait --until` over `pr threads`, and the `needs-human` comment that
  stands in for a label on this host.
- **What the Azure DevOps run changed in ship.md.** The round count names `content`,
  Azure DevOps's text field, instead of "its text field". A general comment, the
  `Round` comment included, is a thread of its own that stays `active`, so the first
  wait never ended; the page now waits on the inline threads (`threadContext`) and says
  so. A `--select` after the `--` shapes the read before `--until` sees it, which also
  tripped the run, so the page says to put it before `wait`. Flow 1 names `ado commit
  create`, which pushes with no git, and it joins the page's `writes`.
- **review.md is `live`, ship.md stays `unit`.** Every step of review.md has run on a
  real PR across the two hosts (the verdict on Azure DevOps, the rest on GitHub). Ship's
  fix-CI flow has run on neither: the GitHub run had no failing check, and Azure DevOps
  Services has no build or log read. `live` means end to end (`workflows/README.md`), so
  ship.md waits for a fix-CI run.
- **Not run anywhere:** Bitbucket (no connection), Sonar, `deps diff` (needs a local
  checkout with both branches), `enable-auto-merge`, and the `needs-human` label on
  GitHub. The run's branch `toil-run/528-ship` stays in the sandbox repository: toil has
  no branch delete.
