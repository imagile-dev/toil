# Toil UI

See your team's work from Jira, Azure DevOps and GitHub on one screen in your browser,
and hand a piece of it to an AI agent with a button. It reads through
[toil](https://www.npmjs.com/package/@imagile-dev/toil), with the connections you
already have.

**Beta, on your own computer only.** Nothing is hosted, and no other machine can open it.
Its screens may change from one beta to the next. It is a separate package: installing
toil never installs it.

## Start it

```bash
npx @imagile-dev/toil-ui
```

It prints one address, such as `http://127.0.0.1:53117/`. Open it in your browser. There is
no password and nothing to paste. Toil UI keeps running until you press Ctrl+C in the
terminal, and you can reload the page, bookmark it or open a second tab.

You need Node 24.22.1 or later on 24.x, or 26.15.1 or later, the same as toil.

**Just looking?** `npx @imagile-dev/toil-ui --sample` opens it on a made-up team, connected
to nothing. The same sample is on [the Toil UI page](https://imagile-dev.github.io/toil/ui/),
with nothing to install.

## First run

The first page is a short checklist:

1. **Connect a tracker**: Jira, Azure DevOps or GitHub. You type the token yourself, and it
   goes into your computer's own password store.
2. **Create a Toil project**: a name for one body of work, with its repositories, tracker and
   pipelines, so Toil UI knows what to show together.
3. **Sync**: Toil UI reads your tools and keeps a copy on your computer. Every page shows that
   copy. Press **Sync now** at the foot of a page whenever you want it fresh.

Prefer to be walked through it? **Set it up step by step** asks one question a screen, and an
AI agent can explain each one if you set one up first.

## The main screens

Each Toil project has three tabs:

- **Summary** answers "how are we doing?" in a sentence, with the few things that need
  attention. An AI agent can write you a full briefing here.
- **Backlog** lists every open item and says which are ready to start, which need more detail,
  and what blocks the rest.
- **Team** shows who is working on what, what to say at stand-up, and what happened each day.

A step in from those are the sprint **board**, **What blocks what**, **Code reviews**, the
charts and a drawing of the architecture. Press **Ctrl+K** (**⌘K** on a Mac) to jump to any of
them, or **?** for the keyboard shortcuts.

A dash (`–`) means nobody has read that figure yet. A `0` is a real count of nothing.

## Work with an AI agent

Toil UI uses the agent you already have: Claude, GitHub Copilot or Codex, on your own
subscription. Set one up under **Settings, AI agent**.

- **Ask** a question in the bar at the top of a Toil project. The answer links to each item it
  used, and asking changes nothing.
- **Send an item to it**, one step at a time. **Refine** makes the ticket clear, **Plan** writes
  how to build it, **Implement** changes the code and **Verify** checks the change. You approve the story
  before anyone plans it, and choose which later stops you want, or none up to the code review.

Implement and Verify run your project's own commands on this computer, so they are off until you
turn them on for a Toil project, and starting them asks for your yes. They work in a separate copy of
the code, never in your own folder. [Agents on the board](https://imagile-dev.github.io/toil/docs/agents/)
shows the whole path in pictures.

## What it can change

Toil UI reads by default. It changes your tracker or pushes code only when you press for it: moving
a card, applying a suggestion, linking a blocker, pushing a branch.

When you create a connection, Toil UI asks whether it may make changes there, and yes is the default. **Make read only**, beside a
connection you just created, turns that off in one press; later, the switch on the connection's
card does.

It talks only to the tools you connected. Your AI agent talks to its own provider, and a
feedback report goes to Imagile only when you send one.

## Settings

Everything is under **Settings** in the header:

| Page | What it holds |
|---|---|
| **General** | Notifications, what dropping a card does, and, under **Advanced**, usage and the saved copy of your data |
| **Appearance** | Five themes, light or dark, the font and how much moves |
| **AI agent** | Which agent answers, its model and your own instructions for it |
| **Connections** | The tools toil can reach, and whether each may be changed |
| **Toil projects** | What each one covers, its people, and what its agents may do |
| **Ticket rules** | Your team's rules for a well-written ticket |

## Limits

- It runs on one computer, for one person. It can't be served to a team.
- GitHub Copilot can't Implement or Verify, and on Linux no agent can yet.
- On Windows, Claude runs Implement and Verify with no sandbox, and only if you turn on a second
  switch for that.
- The saved copy of your data is deleted 30 days after the last sync, unless you choose another
  time.

The [full list of limits](https://imagile-dev.github.io/toil/docs/ui/setup/#limits) has every
number.

## Every screen in detail

- [Setup, settings and sync](https://imagile-dev.github.io/toil/docs/ui/setup/)
- [Toil projects and the Summary](https://imagile-dev.github.io/toil/docs/ui/screens/)
- [The board](https://imagile-dev.github.io/toil/docs/ui/board/)
- [The Backlog](https://imagile-dev.github.io/toil/docs/ui/backlog/)
- [Team and charts](https://imagile-dev.github.io/toil/docs/ui/team/)
- [Asking an AI agent](https://imagile-dev.github.io/toil/docs/ui/ask/)
- [Sending work to an AI agent](https://imagile-dev.github.io/toil/docs/ui/assign/)

Changing Toil UI itself? [Working on Toil UI](https://github.com/imagile-dev/toil/blob/main/ui/docs/contributing.md)
has how its screens are built and **Verify before you open a PR**; how each screen works, **The Toil projects view**
included, is in the pages above.

Apache-2.0. The package's `NOTICE` lists what the app bundles.
