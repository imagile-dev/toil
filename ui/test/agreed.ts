/**
 * An item's story made ready to plan or build, as a person would: refined, its questions answered, and approved. The
 * sample's PAY-107 misses two ticket rules until then, and nothing plans or builds a story that does.
 */
import type { AssignAdapter, Assignment, InterviewAnswer, Step } from '../src/assign/model.ts';

/** The queue, or the page's API over it: both have these. */
interface Runs {
  assign(r: { toilProject: string; item: string; mode: 'refine'; adapter: AssignAdapter; then: Step[] }): Promise<Assignment>;
  interview?(id: string, answers: InterviewAnswer[]): unknown;
  approve?(id: string): Promise<Assignment>;
}

export async function agreed(runs: Runs, read: (id: string) => Assignment | Promise<Assignment>, item = 'corp-jira:PAY-107', toilProject = 'card-payments'): Promise<Assignment> {
  const until = async (id: string, test: (a: Assignment) => boolean) => {
    for (let i = 0; i < 400; i++) {
      const a = await read(id);
      if (test(a)) return a;
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error(`${id} never got there.`);
  };
  // `then: []` stops at the approved story, so the test starts the next step itself.
  const { id } = await runs.assign({ toilProject, item, mode: 'refine', adapter: 'codex', then: [] });
  const asked = await until(id, (a) => a.interview != null);
  await runs.interview!(id, asked.interview!.questions.map((q) => (q.suggestion ? { kind: 'accept', text: q.suggestion } : { kind: 'edit', text: 'Refunds' })));
  await until(id, (a) => a.proposals.length > 0 && a.rulesCheck?.state === 'read');
  await runs.approve!(id);
  return until(id, (a) => a.state === 'done');
}
