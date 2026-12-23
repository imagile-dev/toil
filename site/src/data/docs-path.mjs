// The docs as a path, in the order a newcomer reads them (#431): get it
// running, use it, connect it, hand it to an agent, open Toil UI, then the
// reference. The docs index draws these groups, every docs page takes its
// breadcrumb from the group it's in, and the previous and next links walk the
// pages in this order. A group also carries the sentence the index says about
// it and its still in public/3d/ (`art`), which its pages' headings wear too.
// A link with a hash is a section of a page listed
// elsewhere, so the walk skips it, and a link outside /docs/ is a signpost to
// a page with a walk of its own (/connect/). Every page in its proper queue.
// Plain JavaScript with its types in docs-path.d.mts, so the repository's own
// tests can import it without the site's packages installed.

export const docsPath = [
  {
    id: 'get-started',
    title: 'Get started',
    art: 'docs-start',
    about: 'Install toil and make your first connection, or ask your AI agent to do it with you.',
    links: [
      { label: 'Install', href: '/docs/install/' },
      { label: 'Set up with your agent', href: '/docs/setup/' },
      { label: 'The welcome menu', href: '/docs/welcome/' },
      { label: 'Your first toil project', href: '/docs/projects/#create' },
    ],
  },
  {
    id: 'use',
    title: 'Use',
    art: 'docs-use',
    about: 'Group the work your team does, sort it, and try the everyday tools on a made-up team first.',
    links: [
      { label: 'Toil projects', href: '/docs/projects/' },
      { label: 'Work categories', href: '/docs/classify/' },
      { label: 'Ticket rules', href: '/docs/standards/' },
      { label: 'Sample team', href: '/docs/sample/' },
      { label: 'Utilities', href: '/docs/utilities/' },
      { label: 'Local git', href: '/connect/git/' },
      { label: 'Dependency checks', href: '/connect/#dependency-checks' },
    ],
  },
  {
    id: 'connect',
    title: 'Connect',
    art: 'docs-connect',
    about: 'See every tool and database toil works with, and what each one needs to sign in.',
    links: [
      { label: 'Integrations and databases', href: '/connect/' },
      { label: 'Databases', href: '/connect/db/' },
    ],
  },
  {
    id: 'agents',
    title: 'Agents',
    art: 'docs-agents',
    about: 'Give Claude Code, Codex or your own program the same commands, and whole jobs to follow.',
    links: [
      { label: 'MCP', href: '/docs/mcp/' },
      { label: 'Skills', href: '/docs/skills/' },
      { label: 'Workflows', href: '/docs/workflows/' },
      { label: 'Upgrading', href: '/docs/upgrading/' },
      { label: 'From a program (./api)', href: '/docs/core/#using-toil-from-a-program' },
    ],
  },
  {
    id: 'toil-ui',
    title: 'Toil UI',
    art: 'docs-ui',
    about: 'Rather not type? See the work in your browser, and hand it to an agent with a button.',
    links: [
      { label: 'Toil UI', href: '/docs/ui/' },
      { label: 'Agents on the board', href: '/docs/agents/' },
      { label: 'Themes', href: '/docs/themes/' },
      { label: 'Help and edit links', href: '/docs/ui-help/' },
    ],
  },
  {
    id: 'reference',
    title: 'Reference',
    art: 'docs-reference',
    about: 'Look up a command, a setting or a rule once you know what you need.',
    links: [
      { label: 'Using toil', href: '/docs/core/' },
      { label: 'Bounds', href: '/docs/core/#files-and-the-workspace' },
      { label: 'Command index', href: '/docs/commands/' },
    ],
  },
];

// Start here, by role (#433): the homepage's Get started section shows these
// beside the two ways to install. Each step is a page or a heading the docs
// already have, so a path is a reading order, never a new page; check-links
// fails the build when a step stops landing. Three roles, three steps each:
// the org chart, abridged.
export const startPaths = [
  {
    id: 'agent',
    role: 'You work with an agent',
    steps: [
      { label: 'Install toil', href: '/docs/install/' },
      { label: 'Add the skill', href: '/docs/install/#installing-this-skill' },
      { label: 'Ask it to set up toil', href: '/docs/setup/' },
    ],
  },
  {
    id: 'lead',
    role: 'You lead a team',
    steps: [
      { label: 'Run Toil UI', href: '/docs/ui/#start-it' },
      { label: 'Onboard to a toil project', href: '/docs/projects/#onboarding-to-a-repo-that-has-a-toil-project' },
      { label: 'Get a briefing', href: '/docs/ui/#the-main-screens' },
    ],
  },
  {
    id: 'ci',
    role: 'You run CI/CD',
    steps: [
      { label: 'Set it up with no config file', href: '/docs/core/#configuration' },
      { label: 'What every answer looks like', href: '/docs/core/#the-envelope-and-errors' },
      { label: 'Writes: on or off, and the flag', href: '/docs/core/#writes' },
    ],
  },
];

/** Every whole docs page, in reading order, each once. */
export const docsWalk = docsPath.flatMap((group) => group.links.filter((l) => l.href.startsWith('/docs/') && !l.href.includes('#')).map((l) => ({ ...l, group })));

/** Where a docs page sits: its group, and the pages before and after it. The index itself leads to the first page. A page under one on the walk (a workflow's job, one of Toil UI's screens in detail) gets that page as its parent. */
export function docsPlace(path) {
  if (path === '/docs/') return { next: docsWalk[0] };
  const at = docsWalk.findIndex((s) => s.href === path);
  if (at < 0) {
    const parent = docsWalk.find((s) => path.startsWith(s.href));
    return parent ? { parent } : {};
  }
  return { stop: docsWalk[at], prev: at === 0 ? { label: 'Docs', href: '/docs/' } : docsWalk[at - 1], next: docsWalk[at + 1] };
}

// What the index says at the top, and over the skill's own index at its foot.
export const docsIndex = {
  art: 'runner',
  lead: 'toil gives you and your AI agent one way into Jira, GitHub, your databases and the other tools at work. New here? Start at step 1 and follow the path. Already set up? Jump to the step you need.',
  start: { label: 'Start with Install', href: '/docs/install/' },
  agentTitle: 'What your agent reads',
  agentAbout: "The rest of this page is the first thing an AI agent reads about toil, word for word. It's written for the agent, and you're welcome to look.",
};

// The line under a page's title, for a person (#697). A skill file's own
// description is written for the agent deciding whether to open it, so the
// pages where that reads oddly say it here instead; any page not listed shows
// its file's description. Backticks are code. The agents were consulted and
// had no objection to being talked about.
export const docsLeads = {
  '/docs/': docsIndex.lead,
  '/docs/install/': 'Put toil on your computer. The shortest way is two commands, then asking your AI agent to set it up with you.',
  '/docs/setup/': 'What your AI agent does when you say "set up toil for me". It makes the connections with your approval, and you type every password and token yourself.',
  '/docs/projects/': 'Tell toil once which repositories, boards and environments belong together, and its commands know where to look.',
  '/docs/classify/': 'Sort work into categories your team chooses, such as keeping the lights on and new features, by rules or with an AI agent.',
  '/docs/standards/': "Your team's rules for a well-written ticket. Start from the four that come with toil, or write your own.",
  '/docs/sample/': 'A made-up software team to try toil with, before you connect anything.',
  '/docs/utilities/': 'Small tools that work on your own computer, with nothing to sign in to: read a certificate, sum up a test report, or look for secrets before you share a file.',
  '/docs/mcp/': 'Run toil as an MCP server, so Claude Code, Codex, VS Code and other clients can use its commands as tools.',
  '/docs/skills/': 'A skill teaches an AI agent how to do a job. Install skills from a git repository, and switch them on and off.',
  '/docs/workflows/': 'Whole jobs for your AI agent, such as refining a ticket or reviewing a pull request, written as steps. It reads freely and asks before it changes anything.',
  '/docs/workflows/refine-backlog/': 'Your agent checks every open ticket against your team\'s rules, and says which are ready and which need more detail. Ask it to "find items to refine".',
  '/docs/workflows/refine/': 'Your agent checks one ticket, asks you once about anything unclear, and proposes a better version. Ask it to "refine PAY-107".',
  '/docs/workflows/plan/': 'Your agent writes a plan for one ticket, clear enough to build from without asking what was meant. Ask it to "plan PAY-107".',
  '/docs/workflows/implement/': 'Your agent builds one ticket from its plan, runs the project\'s own tests, and leaves the change for you to read. Ask it to "implement PAY-107".',
  '/docs/workflows/verify/': 'Your agent checks a change against what the ticket asked for, and reports without fixing anything. Ask it to "verify PAY-107".',
  '/docs/workflows/ship/': 'Your agent takes your branch to a pull request, answers the review and fixes a failing build. Ask it to "ship this branch".',
  '/docs/workflows/review/': 'Your agent reads someone else\'s pull request and drafts comments, and posts them only when you say yes. Ask it to "review this PR".',
  '/docs/workflows/map-codebase/': 'Your agent draws a map of a repository without reading every file, and keeps it for the next question. Ask it to "map this codebase".',
  '/docs/workflows/classify/': 'Your agent sorts a backlog into your team\'s categories, and writes them to the tracker only when you say yes. Ask it to "classify this backlog".',
  '/docs/ui/': "Start Toil UI in your browser, find your way around it, and hand work to an AI agent. No code needed.",
  '/docs/upgrading/': 'What your AI agent does when toil has a new version: it reads what changed, then updates your settings with your approval.',
  '/docs/core/': 'How every toil command behaves: what it prints, what an error tells you, when it may change something, and where your settings live.',
};
