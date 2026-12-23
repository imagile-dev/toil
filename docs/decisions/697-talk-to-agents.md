# Toil UI: writing to an agent while it works, and after (#697)

A person can write to an AI agent's run from its card: a working one reads the message as
it goes, and a finished or failed one starts again to do what it asks. Each entry is a
default the maintainer can overturn.

- **One call does all three.** `POST api/assignments/say { id, text }` goes to a working
  run, asks a finished one for a change, or tries a failed one again, by the run's state
  (`sayTo` in `ui/src/assign/model.ts`, which the page and the queue share). A person
  writes a message; which of the three it is isn't theirs to choose.
- **A message is the person's instruction, not fenced data.** It reaches the agent as
  quoted lines outside every fence, with anything shaped like a fence line taken out, and
  is told to do it within its rules (`saidWhileWorking` and `withContext` in
  `ui/src/assign/prompts.ts`). What the earlier run made is fenced as data
  (`EARLIER_WORK`), since an agent wrote it from tracker text.
- **Nothing about what an agent may do changes.** Same tools and worktree, the
  sandbox worked out afresh by the same rules, and the Toil project's switch is checked again when the run starts. The press on Send is the
  press for that run, as the press on an answer is, so the consent given for the
  assignment carries over (`ui/server/assign/runner.ts`).
- **Each agent hears a person the way its SDK allows.** Claude's prompt goes in as a
  stream that stays open, and a message is handed over between steps (`priority: 'next'`,
  and `client_composed`, so a file name or a slash in a person's words sets nothing off).
  Copilot's session is steered (`mode: 'immediate'`). Codex's SDK has no way into a
  running turn, so its thread runs again when the turn ends. `AdapterChoice.hears` tells
  the page which. A run nobody can write to (the Ask pane) is sent exactly as before.
- **Read means the agent has it, as far as each SDK says.** Copilot names the message in
  an event. Claude Code names it only at a turn's start and end, so in the middle of a turn it counts as
  read at the first model call after the next tool result. A run that has its answer waits
  20 seconds for a late message to be taken up, then ends without it, and the message is
  missed.
- **An unread message is never dropped quietly.** When the run ends, is stopped or Toil UI
  restarts, it is marked missed and the transcript says to send it again. Starting the run
  again by itself would be work nobody pressed for.
- **New proposals replace the ones nobody applied; an answer to a question replaces
  nothing.** The plan's proposal and the others are replaced each by its own kind. While
  the run works the old ones show and can't be applied, so nobody applies what is being
  rewritten (`ui/src/assign/queue.ts`).
- **A change that fails gives the first result back**, with a line saying the change wasn't
  made. A change to the code that had started is left failed instead, with its folder read
  again, since the folder may hold half of it.
- **Refused where a second start would confuse the record**: once a proposal was applied
  (the item has moved on), when a newer run of the same step exists, and while another
  agent works in the same task's folder. Each refusal says what to do.
- **Limits:** 2,000 characters a message, ten waiting at once, both to keep a person's
  words an instruction rather than a second task.

## Found by messaging real agents

Codex (codex-cli 0.169.0) and Copilot, each written to while it worked and again after it answered; both did what the
message asked. Claude's half is checked on the sample and in tests only, until a person signs it in again.

- **A Codex thread is one usage report.** Its SDK says the figures are the turn's; the CLI sends the thread's total so far,
  on every turn and every resume (three one-word turns read 5, 11 and 17 output tokens). One report per turn counted the
  first turn again with every message, so the thread keeps one id and the meter keeps its highest
  (`ui/server/agents/codex.ts`).
- **An investigation's bubble says its answer, not what the agent did to get it.** Asked for a shorter answer, it said
  "Rechecked five pull requests". The other steps still say their summary, which names what they made.
- **Notices share one bar**, with the first two items and one Dismiss. Two agents finishing together put two bars over the
  page, and five would have pushed the board out of sight. The bell keeps them all.
- **Both entries load the shared styles last** (`ui/test/style-order.test.ts`). The installed app loaded them first, so
  a few buttons and gaps differed from the preview everybody had looked at.
