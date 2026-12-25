// Types for scripts/platforms-report.mjs, so test/platforms-report.test.ts can import it.
import type { Job } from './ci-unstarted.mjs';

export function report(jobs: Job[], runUrl: string): { failed: boolean; title: string; body: string };
