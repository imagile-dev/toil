// Types for scripts/platforms-report.mjs, so test/platforms-report.test.ts can import it.
import type { Job } from './ci-unstarted.mjs';

export interface Report {
  failed: boolean;
  title: string;
  body: string;
}

export function report(jobs: Job[], runUrl: string): Report;
export function reportFrom(listJobs: () => Promise<Job[]>, runUrl: string): Promise<Report>;
