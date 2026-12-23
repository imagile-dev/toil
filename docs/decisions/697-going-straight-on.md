# #697: going straight on from one step to the next

The maintainer's calls (2026-12-23): every step is manual by default; a person can have any
run of steps go on without stopping; they agree once, at the start; the choice is quick to
switch and remembered per Toil project; and it works through toil as well as Toil UI.

What the agent decided by default:

- **Three switches, one between each two steps,** rather than a list of presets or a "stop
  after" picker. Eight combinations, three controls, and each reads the same wherever the
  run starts. Refine's is the existing `steps.refine.withPlan`; the new ones are
  `steps.plan.withImplement` and `steps.implement.withVerify`, set by `toil projects steps
  set` (`--plan-with-implement`, `--implement-with-verify`). A second setting for Refine
  would have been two ways to say one thing.
- **Refine no longer writes the plan unless asked.** `refine.withPlan` defaulted to true, and
  "all these steps should be manual" makes that false. A Toil project that saved a value
  keeps it. The default was read only by the step pages and Toil UI; no toil command's output
  changes, so `contractVersion` stays. An old `toil-project-tasks.json` holding `true` is not
  carried over, since that file wrote it whenever anything beside it was saved.
- **Each later step is its own run** (`Assignment.follows`), not one long one, so each keeps its
  time limit, transcript, prompt and sandbox check. Refine and Plan stay one run, as before.
- **The preference is never the yes.** The consent is stored on the first run and carried to
  each that follows; the server refuses `then` with a code step in it and no consent. The
  sandbox switches are read again before each step.
- **Only shortening is allowed once it runs** ("Stop after this step"). Adding a step takes a
  start, where the yes is.
- **It holds, with the reason on the card,** on a question (then resumes after the answer), a
  failure, an outcome that isn't done, no plan, no change, or any finding that stops a start.
  A restart of Toil UI between steps holds too, a next step still waiting for a slot included.
- **Questions a Plan or Implement leaves in its report hold it; a Refine's "Still unknown" doesn't.**
  The first ask the person something. The second is a list of gaps that, by Refine's own rules, asks
  nobody, and nearly every thin item has one, so holding on it would make the first switch useless.
- **A run that fails drops the rest.** Trying it again starts that step alone, as stopping it does.
- **The next step gets the plan the last one wrote**, handed over directly when it isn't in place yet,
  so an older plan on the work item is never built instead.
- **A rewrite nobody applied doesn't hold it.** The plan is written from the refined text, so
  the build doesn't depend on the tracker, and the proposal waits as it always does.
- **"Start every ready item" stays Plan only.** One press over many items isn't a yes for each
  item's build.
- **An item that is already Ready** skips Refine as before; with Refine set to go straight on,
  the run starts at Plan.
