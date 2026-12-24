# An AI agent's messages name paths from `~` (#653)

`npm run verify:ui` failed on a computer whose Codex keeps its sign-in in the OS
credential store (#730): the reason Codex isn't ready names its `auth.json` in full, and
the Send to AI agent dialog showed that path, account name included, as its tooltip.

- **The page shortens it, not the server.** #653 settled that the server sends the whole
  path and a screen writes it from `~` (`homeText` in `ui/src/home-path.ts`). Settings and
  Ask did; these places didn't, and now do: the Send to AI agent dialog and its setup
  details, a settings file that can't be read (dialog, Agents view and panel), why a run
  stopped, Refine's finder, and the agent menus in Classify and hidden blockers.
- **In a transcript, only Toil UI's own lines are shortened** (`ownLine` in
  `ui/src/assign/drawer.tsx`): its notes and the reason a run stopped. The agent's lines
  are the record of what it ran, and stay as written.
- **The `personal` check in `ui/scripts/layout-check.mjs` is unchanged.** It was right.
