/**
 * Where a worker stands in the floor view (#697), and why: the pure rules, so the picture, its words and their tests
 * agree. The one idea is that a place is a status. A person reads the floor at a glance because a worker at the bench
 * is building and one at the desk is waiting for them, so a worker may only ever stand where something it did, or the
 * state of its run, says it is. Nothing here guesses at progress (principle 4).
 *
 * What a working agent is doing comes from its transcript's newest line, which each agent's CLI words its own way:
 * Claude names a tool ("Read src/a.ts", "Changed src/a.ts", "Ran npm test"), Codex does nearly everything through a
 * shell, reading included ("Ran /bin/zsh -lc 'sed -n 1,80p src/a.ts' (exit 0)"), and Toil UI's own read tools are
 * "Called: owi_get" for all of them. So a command is read for what it does, not for the word before it.
 *
 * The floor plan was drawn up without a single working group on desk allocation.
 */

import { WORDS, stepLabel, doingNow, tellsOnCard } from '../assign/card.ts';
import { groupOf } from '../assign/sidebar.tsx';
import { ADAPTER_NAME, pending, storyWaits, type AssignAdapter, type Assignment, type TranscriptEntry } from '../assign/model.ts';

/** The places on the floor, in the order they are laid out. */
export const PLACES = ['queue', 'reading', 'building', 'checking', 'you', 'finished'] as const;
export type Place = (typeof PLACES)[number];

/** Each place's sign: plain words, the same in every theme (principle 11). */
export const PLACE_LABEL: Record<Place, string> = {
  queue: 'Queued',
  reading: 'Reading',
  building: 'Building',
  checking: 'Checking',
  you: 'Needs you',
  finished: 'Finished',
};

/** What a working agent is doing, from one transcript line. */
export type Activity = Extract<Place, 'reading' | 'building' | 'checking'>;

/** What a worker wears over its head: a run that failed is the person's to see to, so it stands with those that need them and looks different, and work to look over is no question. */
export type Mood = 'none' | 'asks' | 'reviews' | 'failed' | 'done';

export interface Worker {
  /** The assignment's id. */
  id: string;
  item: string;
  adapter: AssignAdapter | null;
  /** The agent's name ("Codex"), or "AI agent" for a run nobody has picked one for. */
  agent: string;
  place: Place;
  mood: Mood;
  /** The step's name ("Implement"), and the one line the board's card says about it. */
  step: string;
  now: string;
  /** When its run stopped, or was made where it hasn't run: how long one that needs you has waited. */
  since: string;
}

const READS = /^(cat|bat|head|tail|less|more|nl|wc|ls|tree|find|fd|rg|grep|egrep|fgrep|ag|ack|stat|file|pwd|which|jq|yq|diff|cmp|type|dir|gc|gci|sls|get-content|get-childitem|select-string)$/i;
const GIT_READS = /^(status|log|show|diff|blame|grep|ls-files|ls-tree|rev-parse|branch|remote|describe|cat-file|merge-base)$/;
/** A script or a program that says whether the work is right: its tests, its build, its types, its lint. */
const CHECKS = /^(test|tests|t|check|verify|lint|typecheck|type-check|tsc|build|smoke|e2e|vitest|jest|mocha|ava|playwright|cypress|pytest|tox|ruff|mypy|flake8|eslint|biome|prettier|rspec|phpunit|ctest|clippy|vet|golangci-lint|ktlint|detekt|checkstyle)$/i;
const RUNNERS = /^(npm|npx|pnpm|pnpx|yarn|bun|bunx|node|deno|cargo|go|dotnet|mvn|mvnw|gradle|gradlew|make|just|python|python3|uv|poetry|bundle|rake|php|composer|swift|xcodebuild)$/i;

/** A word's program or script name: no path, no extension Windows adds, no quotes. */
const bare = (word: string) => word.replace(/^["']|["']$/g, '').replace(/^.*[\\/]/, '').replace(/\.(exe|cmd|bat|ps1)$/i, '');

/** The command inside a shell wrapper: Codex runs everything as `/bin/zsh -lc '…'` (or `powershell.exe -Command '…'` on Windows). */
export function unwrapped(command: string): string {
  const m = /^\S*?(?:bash|zsh|sh|dash|pwsh|powershell|cmd)(?:\.exe)?["']?\s+(?:-NoProfile\s+)?(?:-\w*c|-Command|\/c)\s+([\s\S]+)$/i.exec(command.trim());
  const inner = (m?.[1] ?? command).trim();
  return /^(["'])[\s\S]*\1$/.test(inner) ? inner.slice(1, -1) : inner;
}

/** What one simple command is for; null for one that only sets the stage (`cd`, an assignment), so the next one decides. */
function stepOf(simple: string): Activity | null {
  const words = simple.trim().split(/\s+/).filter((w, i, all) => !(/^[A-Za-z_]\w*=/.test(w) && all.slice(0, i).every((x) => /^[A-Za-z_]\w*=/.test(x))));
  const head = bare(words[0] ?? '');
  if (!head || /^(cd|set|export|source|\.|true|echo|printf|sleep|env|time)$/i.test(head)) return /^(echo|printf)$/i.test(head) && />/.test(simple) ? 'building' : null;
  // A heredoc or a redirect writes, whatever the program is; to /dev/null, or one stream into another, it doesn't.
  if (/(^|[^0-9&>])>{1,2}\s*(?!\s*(?:\/dev\/null|&|\$null))\S/i.test(simple.replace(/(["'])(?:(?!\1)[\s\S])*\1/g, '""'))) return 'building';
  if (head === 'sed') return /\s-(?:i|-in-place)/.test(simple) ? 'building' : 'reading';
  if (head === 'awk') return 'reading';
  if (head === 'git') {
    const sub = words.slice(1).find((w, i, all) => !w.startsWith('-') && all[i - 1] !== '-C' && all[i - 1] !== '-c');
    return sub && GIT_READS.test(sub) ? 'reading' : 'building';
  }
  if (READS.test(head)) return 'reading';
  if (CHECKS.test(head)) return 'checking';
  if (RUNNERS.test(head)) {
    // The first words after the runner name the script: `npm run test:unit`, `npx vitest run`, `cargo clippy`, `node --test`.
    const script = words.slice(1).filter((w) => w !== 'run' && w !== 'exec' && w !== '-m' && w !== '--');
    const names = script.slice(0, 3).map((w) => bare(w.replace(/^-+/, '')));
    return names.some((n) => CHECKS.test(n.split(':')[0]!) || CHECKS.test(n.split(/[.-]/)[0]!)) ? 'checking' : 'building';
  }
  return 'building';
}

/** What a shell command is for: the most telling of the commands it chains, a check over a change over a read. */
/** A command without the text of a file it writes in place (`cat > a.js <<'EOF' … EOF`): what that file says is not a command. One cut short has no end, so the rest of it is that text. */
const withoutHeredocs = (command: string) => command.replace(/<<-?\s*(\\?["']?)(\w+)["']?([^\n]*)\n(?:[\s\S]*?\n)??(?:\s*\2(?=\s*(?:\n|$))|(?![\s\S]*\n\s*\2\s*(?:\n|$))[\s\S]*$)/g, '$3');

export function commandActivity(command: string): Activity {
  // Quoted text is data: a `|` in a search pattern or a `;` in a message starts no new command.
  const parts: string[] = [];
  let quote = '';
  let part = '';
  for (const ch of withoutHeredocs(unwrapped(command))) {
    if (quote) quote = ch === quote ? '' : quote;
    else if (ch === '"' || ch === "'") quote = ch;
    if (!quote && /[|;&\n]/.test(ch) && !(ch === '&' && part.endsWith('>'))) {
      parts.push(part);
      part = '';
    } else part += ch;
  }
  parts.push(part);
  const found = parts.map(stepOf);
  return found.includes('checking') ? 'checking' : found.includes('building') ? 'building' : 'reading';
}

/** What a transcript line says the agent is doing, or null when it doesn't say (a note, its own words). */
export function activityOf(e: Pick<TranscriptEntry, 'kind' | 'title'>): Activity | null {
  // The tools it speaks to Toil UI with say how the run goes, not what it is doing: a word of progress moves nobody.
  if (e.kind === 'tool') return /: (progress|ask|interview|finish)$/.test(e.title) ? null : 'reading';
  if (e.kind !== 'activity') return null;
  const ran = /^Ran ([\s\S]+)$/.exec(e.title);
  if (ran) return commandActivity(ran[1]!.replace(/ \(exit -?\d+\)$/, ''));
  if (/^(Changed|Wrote) /.test(e.title)) return 'building';
  if (/^(Read|Glob|Grep)\b/.test(e.title)) return 'reading';
  // "Now: …" is the agent's own sentence: it goes on the card as it is, and moves nobody.
  return null;
}

/** The newest line that says what the agent is doing. */
export function latestActivity(transcript: ReadonlyArray<Pick<TranscriptEntry, 'kind' | 'title'>>): Activity | null {
  for (let i = transcript.length - 1; i >= 0; i--) {
    const a = activityOf(transcript[i]!);
    if (a) return a;
  }
  return null;
}

/** Where a step starts, until its transcript says more: a build begins by building, a check by checking, the rest by reading. */
const FIRST: Record<Assignment['mode'], Activity> = { refine: 'reading', plan: 'reading', investigate: 'reading', implement: 'building', verify: 'checking' };

/** Where a run's worker stands. The same groups as the AI agents panel's, so its Needs you and this one agree. */
export function placeOf(a: Assignment, all: readonly Assignment[], activity: Activity | null): Place {
  if (groupOf(a, all) === 'needs-you') return 'you';
  if (a.state === 'working') return activity ?? FIRST[a.mode];
  // A run a person stopped themselves needs nobody: it is over, and its mood says how.
  return a.state === 'queued' ? 'queue' : 'finished';
}

/** What a run wears where it stands: a question only where it has one, and a page where it has changes for you to review. */
function moodOf(a: Assignment, place: Place): Mood {
  if (a.state === 'failed') return 'failed';
  if (place === 'finished') return 'done';
  if (place !== 'you') return 'none';
  const asking = (a.ask && !a.ask.answer) || (a.interview && !a.interview.answers) || a.stop?.reason === 'injection';
  // A finished run stands here only while its branch waits on you, which is changes too.
  return !asking && (a.state === 'done' || a.proposals.some(pending) || storyWaits(a)) ? 'reviews' : 'asks';
}

/** What a worker has to say, in one line, its badge in words: "Codex, Refine: Changes to review". */
export function tells(w: Pick<Worker, 'agent' | 'step' | 'mood' | 'now'>): string {
  const badge = w.mood === 'failed' ? 'failed. ' : w.mood === 'reviews' && w.now !== WORDS.toReview && w.now !== WORDS.toApprove ? `${WORDS.toReview.toLowerCase()}. ` : '';
  return `${w.agent}, ${w.step}: ${badge}${w.now}`;
}

/**
 * The workers on the floor: for each item, the run its board card would speak for (assign/card.ts), standing where it
 * says it is. `on` narrows them to the items the board is showing, where a filter is on.
 */
export function workersOf(assignments: readonly Assignment[], o: { seen: ReadonlySet<string>; activity: ReadonlyMap<string, Activity>; plain: boolean; name: (id: string) => string; on?: ReadonlySet<string> | null }): Worker[] {
  const newest = new Map<string, Assignment>();
  for (const a of assignments) {
    if (a.renewedBy || (o.on && !o.on.has(a.item))) continue;
    const had = newest.get(a.item);
    if (!had || a.createdAt > had.createdAt) newest.set(a.item, a);
  }
  return [...newest.values()]
    .filter((a) => tellsOnCard(a, o.seen))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .map((a) => {
      const place = placeOf(a, assignments, o.activity.get(a.id) ?? null);
      return {
        id: a.id,
        item: a.item,
        adapter: a.adapter,
        agent: a.adapter ? ADAPTER_NAME[a.adapter] : 'AI agent',
        place,
        mood: moodOf(a, place),
        step: a.rules?.length ? 'Fix' : stepLabel(a, o.plain),
        now: doingNow(a, o.name),
        since: a.endedAt ?? a.createdAt,
      };
    });
}

/** The one to see to first: of those that need you, whoever has waited longest. */
export function nextUp<W extends Pick<Worker, 'place' | 'since' | 'id'>>(workers: readonly W[]): W | null {
  return workers.filter((w) => w.place === 'you').sort((a, b) => a.since.localeCompare(b.since) || a.id.localeCompare(b.id))[0] ?? null;
}

/** The floor in one sentence, for the line under it and a screen reader: "2 working, 1 needs you." A floor with nobody on it says that. */
export function floorText(workers: ReadonlyArray<Pick<Worker, 'place'>>): string {
  const n = (...places: Place[]) => workers.filter((w) => places.includes(w.place)).length;
  const parts = [
    [n('reading', 'building', 'checking'), 'working'],
    [n('you'), n('you') === 1 ? 'needs you' : 'need you'],
    [n('queue'), 'queued'],
    [n('finished'), 'finished'],
  ].filter(([count]) => count) as Array<[number, string]>;
  return parts.length ? `${parts.map(([count, word]) => `${count} ${word}`).join(', ')}.` : 'No AI agent is on this board.';
}
