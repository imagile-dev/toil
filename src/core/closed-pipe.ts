/**
 * A closed reader on stdout or stderr (`toil … | head -c 1500`) ends toil
 * quietly. Node reports the closed pipe as an `error` event on the stream, and
 * an `error` event nobody listens to becomes an uncaught exception with a stack
 * trace (#687), which principle 4 rules out. The reader leaving is the reader's
 * choice, not a failure of the command, so the exit code stays the command's own.
 *
 * Windows reports a broken pipe as EPIPE too (libuv maps ERROR_NO_DATA and
 * ERROR_BROKEN_PIPE to it), so one check covers every OS. Once the stream is
 * closed, later writes fail with ERR_STREAM_DESTROYED, which is the same event
 * arriving late.
 *
 * Any other write error is still a failure, and is said in one line on stderr
 * where stderr is still open. The form for reporting a closed pipe to the pipe
 * that closed has not been drafted, and will not be.
 */

/** The part of a writable stream this needs: its `error` event. */
export interface ErrorEmitter {
  on(event: 'error', listener: (err: Error) => void): unknown;
}

const CLOSED = new Set(['EPIPE', 'ERR_STREAM_DESTROYED']);

/** True for the error a write to a pipe whose reader has gone away raises. */
export function isClosedPipe(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' && CLOSED.has(code);
}

/**
 * Listens for write errors on `stream`. A closed pipe is ignored; anything else
 * is reported once through `report` and marks the process failed through `fail`.
 */
export function quietOnClosedPipe(stream: ErrorEmitter, report: (line: string) => void, fail: () => void): void {
  stream.on('error', (err) => {
    if (isClosedPipe(err)) return;
    fail();
    try {
      report(`toil could not write its output: ${err.message}\n`);
    } catch {
      // stderr itself is gone; nothing is left to say it on.
    }
  });
}
