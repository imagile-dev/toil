import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { isClosedPipe, quietOnClosedPipe } from './closed-pipe.js';

const coded = (code: string, message = code) => Object.assign(new Error(message), { code });

describe('a closed pipe on stdout or stderr (#687)', () => {
  it('knows EPIPE and a write after the stream closed, and nothing else', () => {
    expect(isClosedPipe(coded('EPIPE'))).toBe(true);
    expect(isClosedPipe(coded('ERR_STREAM_DESTROYED'))).toBe(true);
    for (const err of [coded('EIO'), new Error('EPIPE'), null, undefined, 'EPIPE']) expect(isClosedPipe(err)).toBe(false);
  });

  it('ends quietly: no report, the exit code left alone, and no uncaught error event', () => {
    const stream = new EventEmitter();
    const said: string[] = [];
    let failed = 0;
    quietOnClosedPipe(stream, (line) => said.push(line), () => (failed += 1));
    // Without a listener, emit('error') throws: that throw is the stack trace the issue saw.
    expect(() => stream.emit('error', coded('EPIPE', 'write EPIPE'))).not.toThrow();
    expect(() => stream.emit('error', coded('ERR_STREAM_DESTROYED'))).not.toThrow();
    expect(said).toEqual([]);
    expect(failed).toBe(0);
  });

  it('says any other write error in one line, without a stack, and marks the run failed', () => {
    const stream = new EventEmitter();
    const said: string[] = [];
    let failed = 0;
    quietOnClosedPipe(stream, (line) => said.push(line), () => (failed += 1));
    stream.emit('error', coded('EIO', 'i/o error'));
    expect(said).toEqual(['toil could not write its output: i/o error\n']);
    expect(failed).toBe(1);
  });

  it('survives a report that itself fails, as it would on a closed stderr', () => {
    const stream = new EventEmitter();
    let failed = 0;
    quietOnClosedPipe(stream, () => { throw coded('EPIPE'); }, () => (failed += 1));
    expect(() => stream.emit('error', coded('EIO'))).not.toThrow();
    expect(failed).toBe(1);
  });
});
