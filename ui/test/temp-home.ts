import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, vi } from 'vitest';

/**
 * Gives a test file that calls toil's real `execute()` a home folder of its own, so the audit line every call
 * appends lands there and not in the log a person reads as their own history. The guard in `vite.config.ts`
 * fails the run when a file forgets. An auditor who audits the tests has nobody left to report to.
 */
export function useTempHome(): void {
  let home: string;
  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), 'toil-ui-test-home-'));
    vi.stubEnv('HOME', home);
    vi.stubEnv('USERPROFILE', home);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true, force: true });
  });
}
