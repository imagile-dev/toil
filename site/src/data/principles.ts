// The principles from CLAUDE.md, written for the people who will use toil
// rather than the people building it. Keep the order and numbering in step.

export interface Principle {
  n: string;
  title: string;
  body: string;
  forYou: string;
}

export const principles: Principle[] = [
  {
    n: '01',
    title: 'Adoptable inside a locked-down enterprise',
    body: 'Installs from npm, runs on Node, and needs nothing else: no executable, no native library, no other CLI, no browser login.',
    forYou: 'The only things your security team approves are Node and one npm package.',
  },
  {
    n: '02',
    title: 'Safe by default when an agent is driving',
    body: 'Reading is always allowed. Changing something, whether a database, a ticket or a pull request, needs a connection that allows changes. toil asks when you connect a tool, and yes is the default. While a connection allows changes, toil sends any change your agent asks for, and one command or one press makes it read-only at any time. A connection an agent or CI sets up starts read-only.',
    forYou: "You choose which tools toil can change. An agent is told never to turn that on, and toil won't do it for one over MCP.",
  },
  {
    n: '03',
    title: 'One command, one source; you compose',
    body: 'No command quietly fans out to services you did not ask for. Each source is its own command, and they chain through stdin.',
    forYou: 'You always know which system a result came from, and you choose which ones to ask.',
  },
  {
    n: '04',
    title: 'Honest about what is known',
    body: 'Every result says where it came from and how precise it is. Every integration says how far it has been verified: unit, live or stable.',
    forYou: 'Each integration says whether it has met a real server yet (live or stable) or only its own tests (unit).',
  },
  {
    n: '05',
    title: 'The environment wins',
    body: 'Environment variables override every config file, so pipelines and agents configure toil without editing anything on disk.',
    forYou: 'The same install works on your laptop and in CI.',
  },
  {
    n: '06',
    title: 'Stands on its own',
    body: 'toil is not a wrapper around another tool and does not depend on one being installed.',
    forYou: 'Nothing else to install, upgrade, or get approved.',
  },
  {
    n: '07',
    title: 'Never break you silently',
    body: 'Config on disk, flags, the JSON envelope and precedence are contracts. Changing one is a declared, documented breaking release.',
    forYou: 'Scripts and pipelines you write against toil keep working.',
  },
  {
    n: '08',
    title: 'Windows, macOS and Linux, equally',
    body: 'No shell assumptions, no platform-specific paths. A feature that works on one and not the others is not done.',
    forYou: 'Your instructions are the same whichever machine you are on.',
  },
  {
    n: '09',
    title: 'Talks only to what you point it at',
    body: 'No telemetry, no update checks, no call home. Network traffic goes to hosts in your config, or to a public API a command names in its own name.',
    forYou: 'Your firewall logs show exactly what you would expect.',
  },
  {
    n: '10',
    title: 'Learn one area, know them all',
    body: 'Every integration takes the same shape: toil, the area, the thing, then what to do to it, with only the ids that lead there as arguments. One idea has one flag everywhere, so --limit means the same in Jira as in GitHub.',
    forYou: 'Once you know one service in toil, you can guess the commands for the next.',
  },
  {
    n: '11',
    title: 'Quiet screens',
    body: 'A screen shows what you need to act on right now and little else. Each one has a single focus, and the detail sits a step further in, opened when you want it. Every page can be reached more than one way. Explanations wait behind an (i) with a link to the docs, and controls sit where you use them. Errors, and where a result came from, always stay in view.',
    forYou: 'You see your work first, go deeper only as far as you want, and never need to know the one way in.',
  },
  {
    n: '12',
    title: 'Unknown is not zero',
    body: 'A figure nobody has read yet, because nothing has synced, a source failed or the data is not there, says it is unknown. A real count of nothing says zero. The two never look alike: on a screen, unknown is a dash beside the button that reads it, and in JSON it is null or left out, never 0 or an empty list. A line like "No sprint running" counts as a zero too, so toil only says it after looking.',
    forYou: 'A zero means toil looked and found nothing, never that it did not look.',
  },
  {
    n: '13',
    title: 'Opinionated, and yours to adjust',
    body: 'Toil UI works well with nothing set up: every screen and every AI agent step starts on one recommended default. Anything a team would reasonably want otherwise is a setting, kept where it is used and shown before it is saved, down to an agent step\'s full prompt. A setting changes what you ask for, never the rules that keep you safe.',
    forYou: 'A good result never waits on configuration, and you can still make it work your team\'s way.',
  },
];
