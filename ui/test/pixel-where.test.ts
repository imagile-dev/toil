/** Where a worker stands in the pixel view (#697), from lines worded as each agent's CLI words them. */
import { describe, expect, it } from 'vitest';
import type { Assignment, TranscriptEntry } from '../src/assign/model.ts';
import { activityOf, commandActivity, floorText, tells, latestActivity, nextUp, placeOf, unwrapped, workersOf } from '../src/pixel/where.ts';

const run = (over: Partial<Assignment> & { id: string }): Assignment => ({
  toilProject: 'p', item: `corp-jira:${over.id}`, itemTitle: 'A title', mode: 'implement', adapter: 'codex', state: 'working', waiting: null, repo: null,
  createdAt: '2026-12-01T10:00:00Z', startedAt: null, endedAt: null, stop: null, report: null, questions: [], proposals: [], usage: null, startedOn: null, branch: null, ...over,
});
const line = (kind: TranscriptEntry['kind'], title: string) => ({ kind, title });

describe('what a shell command is for', () => {
  it.each([
    // Codex reads through its shell, wrapped in the person's own.
    ["/bin/zsh -lc 'sed -n 1,80p src/a.ts'", 'reading'],
    ["/bin/bash -lc \"rg -n 'a|b; c' src | head -20\"", 'reading'],
    ['"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command "Get-Content src/a.ts"', 'reading'],
    ['git status --short', 'reading'],
    ['git -C ../x log -3', 'reading'],
    ['cd app && ls', 'reading'],
    ['cat a.txt 2>/dev/null', 'reading'],
    ['git add -A', 'building'],
    ["/bin/zsh -lc 'cat > src/a.ts <<EOF'", 'building'],
    ['sed -i s/a/b/ src/a.ts', 'building'],
    ['npm install', 'building'],
    ['node scripts/gen.mjs', 'building'],
    ['mkdir -p src/x', 'building'],
    ['npm test', 'checking'],
    ['npm run test:unit -- --run', 'checking'],
    ['npx vitest run test/a.test.ts', 'checking'],
    ['node --test', 'checking'],
    ['npx tsc --noEmit', 'checking'],
    ['cargo clippy', 'checking'],
    ['python3 -m pytest -q', 'checking'],
    ['CI=1 npm run lint', 'checking'],
    // As Codex and Claude Code really wrote them, on the same small fix: the file's own text is no command, whatever it says.
    [`/bin/zsh -lc "pwd && rg --files -g 'round.js' -g 'round.test.js'"`, 'reading'],
    ["/bin/zsh -lc 'cat round.js round.test.js package.json'", 'reading'],
    [`/bin/zsh -lc "cat > round.js <<'EOF'\n// It doesn't round.\nexport const a = 1;\nEOF\nnpm test"`, 'checking'],
    ["cat > round.js <<'E'\n// what npm test\nnpm test\nasks for\nE", 'building'],
    ["cat > round.js <<'E' && npm test\nexport const a = 1;\nE", 'checking'],
    ["cat > round.js <<'E'\n// cut short, before its end:\nnpm test…", 'building'],
    // A chain is its most telling step: a check over a change over a read.
    ['cat package.json && npm test', 'checking'],
    ['ls && touch a', 'building'],
  ] as const)('%s: %s', (command, place) => {
    expect(commandActivity(command)).toBe(place);
  });

  it('unwraps the shell a command was run in', () => {
    expect(unwrapped("/bin/zsh -lc 'npm test'")).toBe('npm test');
    expect(unwrapped('npm test')).toBe('npm test');
  });
});

describe('what a transcript line says', () => {
  it.each([
    [line('activity', 'Read src/a.ts'), 'reading'],
    [line('activity', 'Grep needle in src'), 'reading'],
    [line('activity', 'Changed src/a.ts'), 'building'],
    [line('activity', 'Wrote src/b.ts'), 'building'],
    [line('activity', 'Changed 3 files'), 'building'],
    [line('activity', "Ran /bin/zsh -lc 'npm test' (exit 1)"), 'checking'],
    [line('tool', 'Called: owi_get'), 'reading'],
    // Its own words, and how it reports back, move nobody.
    [line('activity', 'Now: reading the ticket'), null],
    [line('tool', 'Called: progress'), null],
    [line('tool', 'Called: finish'), null],
  ] as const)('%o: %s', (e, place) => {
    expect(activityOf(e)).toBe(place);
  });

  it('goes by the newest line that says anything', () => {
    expect(latestActivity([line('activity', 'Read a'), line('activity', 'Ran npm test'), line('activity', 'Now: fixing it')])).toBe('checking');
    expect(latestActivity([line('activity', 'Now: thinking')])).toBeNull();
  });
});

describe('where a run stands', () => {
  const at = (over: Partial<Assignment>, activity: Parameters<typeof placeOf>[2] = null) => placeOf(run({ id: '1', ...over }), [], activity);
  it('follows the run', () => {
    expect(at({ state: 'queued', waiting: 'slot' })).toBe('queue');
    expect(at({ state: 'queued', waiting: 'start' })).toBe('you');
    expect(at({ state: 'needs-you' })).toBe('you');
    expect(at({ state: 'done' })).toBe('finished');
  });
  it('starts a working run at its step, until its transcript says more', () => {
    expect(at({ mode: 'plan' })).toBe('reading');
    expect(at({ mode: 'implement' })).toBe('building');
    expect(at({ mode: 'verify' })).toBe('checking');
    expect(at({ mode: 'implement' }, 'reading')).toBe('reading');
  });
  it('puts a failure with what needs you, and a run you stopped with what is finished', () => {
    expect(at({ state: 'failed', stop: { reason: 'crashed', text: 'It broke.' } as unknown as Assignment['stop'] })).toBe('you');
    expect(at({ state: 'failed', stop: { reason: 'cancelled', text: 'You stopped it.' } as unknown as Assignment['stop'] })).toBe('finished');
  });
});

describe('who to see to first', () => {
  const w = (id: string, place: 'you' | 'finished', since: string) => ({ id, place, since });
  it('is whoever that needs you has waited longest, and nobody when nobody does', () => {
    expect(nextUp([w('late', 'you', '2026-12-01T11:00:00Z'), w('first', 'you', '2026-12-01T09:00:00Z'), w('over', 'finished', '2026-12-01T08:00:00Z')])?.id).toBe('first');
    expect(nextUp([w('over', 'finished', '2026-12-01T08:00:00Z')])).toBeNull();
  });
  it('counts from when the run stopped, not from when it was made', () => {
    const o = { seen: new Set<string>(), activity: new Map(), plain: true, name: (id: string) => id };
    const runs = [run({ id: 'old', item: 'x', state: 'needs-you', createdAt: '2026-12-01T08:00:00Z', endedAt: '2026-12-01T12:00:00Z' }), run({ id: 'new', item: 'y', state: 'needs-you', createdAt: '2026-12-01T09:00:00Z', endedAt: '2026-12-01T10:00:00Z' })];
    expect(nextUp(workersOf(runs, o))?.id).toBe('new');
  });
});

describe('the workers on the floor', () => {
  const o = { seen: new Set<string>(), activity: new Map(), plain: true, name: (id: string) => id };
  it('has one an item, the newest run, and none for a finished run already opened', () => {
    const runs = [run({ id: 'old', item: 'x', createdAt: '2026-12-01T09:00:00Z', state: 'done' }), run({ id: 'new', item: 'x' }), run({ id: 'gone', state: 'done' })];
    expect(workersOf(runs, { ...o, seen: new Set(['gone']) }).map((w) => w.id)).toEqual(['new']);
  });
  it('is narrowed to the items a filter leaves', () => {
    const runs = [run({ id: 'a', item: 'x' }), run({ id: 'b', item: 'y' })];
    expect(workersOf(runs, { ...o, on: new Set(['y']) }).map((w) => w.id)).toEqual(['b']);
  });
  it('names a run nobody has picked an agent for', () => {
    expect(workersOf([run({ id: 'a', adapter: null, state: 'queued', waiting: 'start' })], o)[0]).toMatchObject({ agent: 'AI agent', place: 'you', mood: 'asks' });
  });
  it('wears a question only where it asks one, and a page where it has changes to review, which its line says too', () => {
    const change = { status: 'pending' } as unknown as Assignment['proposals'][number];
    const of = (over: Partial<Assignment>) => workersOf([run({ id: 'a', state: 'needs-you', ...over })], o)[0]!;
    const review = of({ proposals: [change] });
    expect(review).toMatchObject({ place: 'you', mood: 'reviews' });
    expect(tells(review)).toMatch(/: Changes to review$/);
    // A question comes first: nothing is to be reviewed until it is answered.
    expect(of({ proposals: [change], ask: { question: 'Which one?', options: [], at: '', answer: null } as unknown as Assignment['ask'] }).mood).toBe('asks');
    expect(of({ stop: { reason: 'injection', message: 'It read like an instruction.' } as unknown as Assignment['stop'], proposals: [change] }).mood).toBe('asks');
    expect(tells({ agent: 'Codex', step: 'Implement', mood: 'reviews', now: '2 changed files to commit.' })).toBe('Codex, Implement: changes to review. 2 changed files to commit.');
    expect(tells({ agent: 'Codex', step: 'Implement', mood: 'failed', now: 'Out of time.' })).toBe('Codex, Implement: failed. Out of time.');
  });
  it('is said in one sentence', () => {
    expect(floorText([])).toBe('No AI agent is on this board.');
    expect(floorText([{ place: 'reading' }, { place: 'checking' }, { place: 'you' }, { place: 'finished' }])).toBe('2 working, 1 needs you, 1 finished.');
  });
});
