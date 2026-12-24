# #697: going straight on from one step to the next

The maintainer's calls (2026-12-23): every step is manual by default; a person can have any
run of steps go on without stopping; they agree once, at the start; the choice is quick to
switch and remembered per Toil project; and it works through toil as well as Toil UI.

Later the same day, on seeing it: the steps are a loop with a clear line between each two; a
refined story is approved before Plan (and so before Implement); auto-proceed skips that approval
too, so a non-technical builder can go from a card to the point of a pull request on one yes;
Verify sends what it found back to Implement by itself; where a Toil project has ticket rules, a
story meets them before Plan or Implement starts; toil encourages choosing them first; moving a
card may open the next step only where a person turned that on; and none of it may add so much
friction that it is hard to use. Then: think about what mid-market and enterprise customers need,
enforced standards and an audit trail among them.

What the agent decided by default:

- **The approval is one press that also writes the story and starts Plan.** Three presses
  (apply, approve, start) would each have been a line nobody needs.
- **The one yes says everything it covers**, kept on the run as `consent.covers`: the story written
  unseen, going back to Implement, and the commit. The server derives it and refuses a run that
  would write the story unseen without it. Push and the pull request are never covered: they are
  what leaves the computer.
- **Two rebuilds, then a person** (`MAX_REBUILDS`). A rebuild that changed nothing stops at once.
- **A missed rule stops; an unclear one is said.** The AI agent answers "can't tell" for text no
  rewrite is sure to settle, and blocking on it would be a gate nobody can open. A check that could
  not run stops too: unknown isn't met (principle 12).
- **The check runs by itself**, on the reading already kept where it still stands, and on the
  approved rewrite's own check, so a good story costs no press and usually no wait.
- **No ticket rules, no gate.** The nudge is one line at the start of a Refine or Plan, with one
  press for the recommended three, gone for good on "Not now" (kept in the browser).
- **A moved card opens the start screen; it never starts an agent.** One switch a Toil project, off
  by default, kept in Toil UI's own `toil-project-tasks.json` beside the sandbox switches, since it
  is about Toil UI's board and no other tool reads it.
- **Dismissing a refined story ends that Refine**, and the item can then be planned as it was.
- **Evidence goes in the commit message** (`evidenceOf`), as git trailers: when the story was
  approved, how it stood against the rules, which agent built it, and what Verify said. The history
  outlives the laptop the run was on, and it is where a reviewer or an auditor looks. The approving
  account is kept with the run on the computer, not in the message: the commit's author already
  names the person, and an account name is nobody else's business.
- **Both checks are made as the agent is about to start** (`gate` in `queue.ts`), not only where a
  start is asked for. A review found that renewing, retrying, or messaging a finished run went round
  them. One place every run passes through can't be forgotten by the next way in. An answer to a
  run's own question is exempt: that run was already let in.
- **An approval is recorded, never inferred.** A later step having run no longer counts as one, so a
  Plan or Implement from before this change asks once.
- **A rewrite's check holds only for the rule text it read** (`ruleRev`). A reworded rule is judged again.
- **"Verified" is about the last build only,** by when each ended, and the commit is refused when its
  message differs from the one the card showed.
- **A rewrite with no toil command stops for the person** (`byHand`), even on the one yes: approving
  unseen would agree to the old text while the new one sat in Toil UI. Found by a live run on GitHub,
  which had no command that edits an issue's text.
- **toil gained `github issue update`, `link` and `unlink`** for it (additive; the maintainer asked for
  them). `update` sets the four fields no other command does (title, body, milestone, type) and takes
  `--if-unchanged-since`. A milestone or type GitHub ignores is a warning, not a silent success.
  `link` makes a sub-issue only and has no `--type`: GitHub's blocked-by dependencies would be links
  toil can't read back yet (#666). `unlink` sends a `DELETE`, so it is CLI only.
- **A run starts on the item as its tracker has it** (`bringBack`, `ui/server/sync.ts`). Toil UI's own write used to be
  read back only at the next sync, so a run started right after one read the old copy, and its change was refused as
  out of date. Found by a live run on GitHub. The
  queue reads it back before the ticket rules are checked, so the rules, the agent and what its proposals are based on
  all take one copy. Where nothing was written since the last sync, nothing is asked. Where the
  read fails, the run starts on the last copy and its transcript says so.
- **Known limit: editing the story in the tracker after approval doesn't take the approval back.** A
  tracker hands text back formatted differently from how it was sent, so comparing the two would
  report edits nobody made. The rules are judged again on an edited story; the approval is not.
- **Left for a change of its own:** a policy file a company's administrator owns, which a developer
  could tighten and never loosen. Every setting here is still the person's own. It would change
  configuration precedence, so it is the maintainer's to decide.

Decided for the first version, where the above doesn't replace it:

- **Three switches, one between each two steps,** rather than a list of presets or a "stop
  after" picker. Eight combinations, three controls, and each reads the same wherever the
  run starts. They are `steps.refine.approveUnseen`,
  `steps.plan.withImplement` and `steps.implement.withVerify`, set by `toil projects steps
  set` (`--refine-approve-unseen`, `--plan-with-implement`, `--implement-with-verify`).
- **Refine no longer writes the plan unless asked.** `refine.withPlan` defaulted to true, and
  "all these steps should be manual" makes that false. It also only drafted a plan, where the
  switch now writes the story to the tracker unseen, so the switch has a name of its own and a
  saved or checked-in `withPlan` is ignored with a warning rather than read as that yes. No
  release ever had `withPlan`, so nothing is migrated. The default was read only by the step pages and Toil UI; no toil command's output
  changes, so `contractVersion` stays. An old `toil-project-tasks.json`'s `withPlan` is
  dropped for the same reason.
- **Each later step is its own run** (`Assignment.follows`), not one long one, so each keeps its
  time limit, transcript, prompt and sandbox check. Refine and Plan are two runs, so the approval sits between them.
- **The preference is never the yes.** The consent is stored on the first run and carried to
  each that follows; the server refuses `then` with a code step in it and no consent. The
  sandbox switches are read again before each step.
- **Only shortening is allowed once it runs** ("Stop after this step"). Adding a step takes a
  start, where the yes is.
- **It holds, with the reason on the card,** on a question (then resumes after the answer), a
  failure, an outcome that isn't done (but for a Verify that may send it back), no plan, no change, or any finding that stops a start.
  A restart of Toil UI between steps holds too, a next step still waiting for a slot included.
- **Questions a Plan or Implement leaves in its report hold it; a Refine's "Still unknown" doesn't.**
  The first ask the person something. The second is a list of gaps that, by Refine's own rules, asks
  nobody, and nearly every thin item has one, so holding on it would make the first switch useless.
- **A run that fails drops the rest.** Trying it again starts that step alone, as stopping it does.
- **The next step gets the plan the last one wrote**, handed over directly when it isn't in place yet,
  so an older plan on the work item is never built instead.
- **"Start every ready item" stays Plan only.** One press over many items isn't a yes for each
  item's build.
- **An item that is already Ready** skips Refine as before; with Refine set to go straight on,
  the run starts at Plan.
