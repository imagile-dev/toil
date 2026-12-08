# The Diagram job finishes or says why, and no question spins forever (#688)

- **The frozen pane did not reproduce on `main`.** The run on camera finished on the
  server: the audit log shows a `projects diagram check` that passed, the run kept as
  finished after 72 s, and the draft card's `projects diagram show` 9 ms later. Two live
  runs with Claude on this branch's base, one on the GitHub sandbox and one on a copy of
  the demo home (same toil project, same sources), both ended with "Done", the Save
  card, a press that saved revision 1, and the picture on the Diagram page. The demo was
  running an unmerged branch's build (its cache was schema 7; `main` is 6), so the
  freeze is not chased further here. What this PR fixes is every way a question can sit
  on a spinner with nothing coming, whatever the cause.
- **The answer stream says it is alive.** `streamAnswer` writes `{ "alive": true }`
  every 15 s (`ANSWER_HEARTBEAT_MS`, `ui/server/server.ts`) for as long as the stream is
  open, on the Ask and the setup guide streams. It is a plain interval, not one reset on
  each answer line: the page ignores a beat as an answer and counts it as something
  said, so the extra lines cost nothing.
- **The page stops waiting after 90 s of total silence** (`ANSWER_STALL_MS`,
  `ui/src/server-client.ts`), six missed beats, with "The answer stopped arriving: Toil
  UI's server sent nothing for 90 seconds. Ask again. If it stops again, restart toil-ui
  in its terminal." What arrived before stays on screen. Chosen over a cap on the whole
  answer, since a long Diagram run is legitimate and only silence is a fault.
- **The server stops a question whose agent goes quiet for 5 minutes**
  (`AGENT_QUIET_MS`, `ui/server/agents/host.ts`): no text, no SDK event, no tool call. A
  tool call holds the count, since each toil read has its own time limit. The adapters
  report every SDK event through a new optional `onAlive` on `RunRequest`. The limit
  races the SDK, so an SDK that ignores the abort still ends in the error ("Claude sent
  nothing for 5 minutes, so Toil UI stopped waiting for it", with ask again or choose
  another agent as the fix); its CLI may linger until it notices, and the run's slot
  under `MAX_RUNS` is given back when the answer ends, as before.
  - Only Ask and the setup guide opt in (`quiet` on the run). Assignments, and Classify's
    runs through the same path, keep the limits they had: an assignment has the time
    limit the person chose, and in implement mode one long command of Codex's own (a test
    suite) can rightly say nothing for longer than 5 minutes.
  - Copilot's own `COPILOT_TIMEOUT_MS` (10 minutes) stays, but a Copilot question that is
    silent for 5 minutes now stops at 5. The maintainer accepted 5 minutes of silence as
    the limit for every agent (on #706). Its adapter counts message starts, text and usage
    as signs of life. The pinned SDK isn't installed here to confirm the names of its
    reasoning or turn events, so none are guessed; checking them live is #708.
  - A command Codex runs itself, outside toil's tools, doesn't hold the count: Codex
    reports it only when it starts and when it ends, so one silent for over 5 minutes
    trips the limit. A question in Ask runs read-only and rarely runs one at all, so this
    is left as it is (raised in review). Holding the count would need a hold-and-release
    hook in every adapter.
  - This adds one bound, for questions only, to the list in
    `docs/decisions/561-remove-usage-caps.md` ("What still bounds an agent run").
- **The Diagram prompt no longer sends drawing to a terminal.** The page's render, map
  file, placing and Confluence steps don't apply in Toil UI, which keeps the model on
  Save and draws it on its Diagram page. The agent is told not to mention them, and to
  end by pointing at Save diagram when a check passed. The general rule that steps
  needing a shell are named as left for the terminal (`util size`, the gate) is
  unchanged.
- **Toil UI's limits are listed in one place, `ui/README.md`, Limits** (the maintainer's
  call on #706): the three this PR adds, `MAX_RUNS`, Copilot's 10 minutes, and the others
  found by reading the constants that bound a question, an assignment, Classify, ticket
  rules, sync, the cache and the API, each with the constant and file to change it. Left
  out: timings that shape the screen rather than bound work (animation delays, polling,
  toasts) and internal clock-skew allowances. toil's own bounds stay in `docs/bounds.md`.
- **Not changed:** pressing a job while the first sync is still running answers "hasn't
  synced yet", seen while testing. It says plainly what to do, so it is noted here, not
  fixed.
