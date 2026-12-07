# The Diagram job finishes or says why, and no answer spins forever (#688)

- **The frozen pane did not reproduce on `main`.** The run on camera finished on the
  server: the audit log shows a `projects diagram check` that passed, the run kept as
  finished after 72 s, and the draft card's `projects diagram show` 9 ms later. Two live
  runs with Claude on this branch's base, one on the GitHub sandbox and one on a copy of
  the demo home (same toil project, same sources), both ended with "Done", the Save
  card, a press that saved revision 1, and the picture on the Diagram page. The demo was
  running an unmerged branch's build (its cache was schema 7; `main` is 6), so the
  freeze is not chased further here. What this PR fixes is every way an answer can sit
  on a spinner with nothing coming, whatever the cause.
- **The answer stream says it is alive.** `streamAnswer` writes `{ "alive": true }`
  every 15 s (`ANSWER_HEARTBEAT_MS`, `ui/server/server.ts`) while nothing else is said,
  for the Ask and the setup guide streams. The page ignores it as an answer and counts it
  as something said.
- **The page stops waiting after 90 s of total silence** (`ANSWER_STALL_MS`,
  `ui/src/server-client.ts`), six missed beats, with "The answer stopped arriving: Toil
  UI's server sent nothing for 90 seconds. Ask again. If it stops again, restart toil-ui
  in its terminal." What arrived before stays on screen. Chosen over a cap on the whole
  answer, since a long Diagram run is legitimate and only silence is a fault.
- **The server stops an agent that goes quiet for 5 minutes** (`AGENT_QUIET_MS`,
  `ui/server/agents/host.ts`): no text, no SDK event, no tool call. A tool call holds
  the count, since each toil read has its own time limit. The adapters report every SDK
  event through a new optional `onAlive` on `RunRequest`. The limit races the SDK, so an
  SDK that ignores the abort still ends in the error, "Claude sent nothing for 5
  minutes, so Toil UI stopped waiting for it", with "Ask again", or choose another
  agent, as the fix. Copilot's own `COPILOT_TIMEOUT_MS` stays as it was.
- **The Diagram prompt no longer sends drawing to a terminal.** The page's render, map
  file, placing and Confluence steps don't apply in Toil UI, which keeps the model on
  Save and draws it on its Diagram page. The agent is told not to mention them, and to
  end by pointing at Save diagram when a check passed. The general rule that steps
  needing a shell are named as left for the terminal (`util size`, the gate) is
  unchanged.
- **Not changed:** pressing a job while the first sync is still running answers "hasn't
  synced yet", seen while testing. It says plainly what to do, so it is noted here, not
  fixed.
