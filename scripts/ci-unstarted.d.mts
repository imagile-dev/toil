// Types for scripts/ci-unstarted.mjs, so test/ci-unstarted.test.ts can import it.

export interface Job {
  name: string;
  conclusion: string | null;
  status?: string;
  runner_name: string | null;
  steps?: { status: string; conclusion: string | null }[];
}

export function unstarted(job: Job): boolean;
export function jobsOf(repo: string, runId: string, token: string): Promise<Job[]>;
export function judge(jobs: Job[]): { ok: boolean; waived: string[]; failed: string[]; seen: number };
