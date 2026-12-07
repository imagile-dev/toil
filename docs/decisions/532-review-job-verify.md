# verify:ui runs the Review job on real data (#532)

- **`npm run verify:ui -- --ask` now also runs the Review job.** After the starter
  question and Analyze, it asks the same agent `job:review:<change id>`, the question a
  Review press sends, about the first open pull request in the GitHub sandbox. It passes
  only if an answer arrives, the agent read the pull request through its tools (`pr
  get`, `pr diff` or `pr files`), toil's audit log shows no write during the job, and
  every proposal names a write the review page's `writes` lists. Why: #532's "Done when"
  asks that Review run from Toil UI on real data. #558 checked the job's screens and
  ran it only through the scripted agent, so no real model had ever run it. Now one
  command checks it, the same way Ask is checked.
- **The pull request is found with toil, not the page.** `github pr list --state open
  --limit 1 --toil-project <name>` in the scratch home, and the change id is spelled as
  the server's target check expects (`<connection>:<owner>/<repo>#<number>`). The
  Actions menu sets the address on a click and carries no link to scrape. A target the
  cache doesn't hold would be refused by name, and that shows as the step's failure.
- **GitHub source only.** `--source ado` skips the step and says so. The Azure DevOps
  real home is a Server or Services project of the person's choosing, and Services
  couldn't read a pull request's change until `ado pr files` and `pr diff` came to it.
- **A failure in the step is reported under its own name** ("Job: Review"), never as
  the run's.
- **Not run to a pass here.** On this machine (macOS, load average about 70), the
  agent couldn't sign in from verify's scratch home. Claude: "Not logged in", because
  Claude Code keeps its macOS sign-in in the keychain, and `claudeSignIn` reads only
  `~/.claude/.credentials.json` or `CLAUDE_CODE_OAUTH_TOKEN`. Codex: a 401 from its
  routing discovery. The step found its target (`toil-sandbox#37`) and the server
  refused nothing, so the wiring holds. A pass needs a signed-in agent, which only a
  person can provide (principle 2: an agent never handles the token).
- **Diagram's real run stays with #688**, which is fixing the Diagram job's run and
  save. That's why this PR uses `Refs #532`.
