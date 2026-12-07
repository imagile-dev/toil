import type { AnyCommand } from '../../src/core/command.js';
import type { Context } from '../../src/core/context.js';
import type { Envelope } from '../../src/core/envelope.js';
import type { ResolvedRoutedAlias } from '../../src/core/routed-alias.js';
import { runProgram } from '../../src/program.js';
import { TEST_VERSION } from './context.js';

export interface CliRun {
  stdout: string;
  stderr: string;
  exitCode: number;
  files: Record<string, string>;
  /** The parsed envelope when stdout holds one. */
  envelope: Envelope | undefined;
}

/**
 * Runs the real CLI in-process against `context`, through the same runProgram
 * the shipped entry point uses, capturing everything it writes.
 */
export async function runCli(
  argv: string[],
  options: {
    commands: AnyCommand[];
    context: Context;
    /** Paths routed by a flag's value (`deps frisk --source osv`). */
    routed?: readonly ResolvedRoutedAlias[];
    /** Replaces context creation, e.g. to make it fail. */
    createContext?: (def: AnyCommand) => Context;
    /** Runs as if stdout were an interactive terminal. */
    terminal?: boolean;
  },
): Promise<CliRun> {
  let stdout = '';
  let stderr = '';
  const files: Record<string, string> = {};
  const exitCode = await runProgram(
    {
      commands: options.commands,
      ...(options.routed ? { routed: options.routed } : {}),
      version: TEST_VERSION,
      io: {
        stdout: (t) => (stdout += t),
        stderr: (t) => (stderr += t),
        ...(options.terminal ? { stdoutIsTerminal: true } : {}),
        writeFile: (p, c) => (files[p] = c),
      },
      createContext: (globals, def) =>
        options.createContext && def ? options.createContext(def) : { ...options.context, verbose: options.context.verbose || globals.verbose === true },
      startMcp: async () => {
        throw new Error('runCli does not start MCP; use connectMcp.');
      },
    },
    argv,
    'user',
  );

  let envelope: Envelope | undefined;
  try {
    envelope = JSON.parse(stdout) as Envelope;
  } catch {
    envelope = undefined;
  }
  return { stdout, stderr, exitCode, files, envelope };
}
