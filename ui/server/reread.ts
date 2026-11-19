/**
 * Toil UI's half of the write precondition (#667). Every person runs their
 * own Toil UI, so nothing here can lock an item for anyone else: the only
 * shared truth is the tracker. So each write Toil UI sends carries the
 * `updated` time of the copy it was built from, as toil's
 * `--if-unchanged-since`, and toil refuses it with CHANGED_SINCE_READ when the
 * tracker's copy is newer. After a refusal Toil UI reads the item again, shows
 * what changed, and asks the person again; it never re-applies on its own.
 *
 * - `takesPrecondition` says whether the toil this server runs has the flag on
 *   a command: a toil from before #667 doesn't, and then the write goes as it
 *   always did, rather than being refused as an unknown field.
 * - `rereadItem` reads one item through the get command of its area, by the
 *   connection its id names, and maps it the way the sync does.
 *
 * Two people editing one ticket from two desks is a meeting nobody scheduled;
 * this is the minutes.
 */

import type { Execute } from '../src/toil.ts';
import type { WorkItem } from '../src/toil.ts';
import { CALLER } from './store.ts';

/** toil's registry as the server reads it: each command's name and its input's fields. */
export type RegistryCommands = ReadonlyArray<{ name: string; inputSchema: Record<string, unknown> }>;

/** The field toil reads the precondition from, on every command that takes it. */
export const PRECONDITION = 'ifUnchangedSince';

/** Whether a command in this toil takes --if-unchanged-since. */
export function takesPrecondition(registry: RegistryCommands): (command: string) => boolean {
  const takes = new Set(registry.filter((c) => PRECONDITION in (((c.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}) as object)).map((c) => c.name));
  return (command) => takes.has(command);
}

/** A write's input with the precondition added, when the command takes it and there is a time to give. */
export function withPrecondition(takes: (command: string) => boolean, command: string, input: Record<string, unknown>, basedOn: string | null | undefined): Record<string, unknown> {
  return basedOn && takes(command) ? { ...input, [PRECONDITION]: basedOn } : input;
}

/** An OWI id is `<connection>:<key>`. */
const ITEM_ID = /^([a-z][a-z0-9]*(?:-[a-z0-9]+)*):(\S{1,200})$/;
/** A GitHub key as the OWI mapper forms it: `owner/repo#number`. */
const GITHUB_KEY = /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]{1,100})#([1-9]\d{0,8})$/;

/** The get command, and its input, that reads an item of this area afresh; null for an area Toil UI doesn't write to. */
export function readCommand(area: string, connection: string, key: string): { command: string; input: Record<string, unknown> } | null {
  const family = area.split('-')[0];
  if (family === 'jira') return { command: 'jira issue get', input: { connection, key } };
  if (family === 'ado') return /^\d+$/.test(key) ? { command: 'ado work-item get', input: { connection, id: Number(key) } } : null;
  if (family === 'github') {
    const m = GITHUB_KEY.exec(key);
    return m && m[2] !== '.' && m[2] !== '..' ? { command: 'github issue get', input: { connection, owner: m[1], repo: m[2], number: [Number(m[3])] } } : null;
  }
  return null;
}

export interface RereadOptions {
  execute: Execute;
  /** `mapOwi` from toil's API: an envelope in, OWI items out. */
  mapOwi: (input: unknown) => { items: WorkItem[] };
}

/**
 * The item as its tracker holds it now, or null when it can't be read (an
 * error says why). Read through the connection the id names, for the Toil
 * project, so the toil project's field aliases apply as they do in a sync.
 */
export async function rereadItem(o: RereadOptions, toilProject: string, item: string, signal?: AbortSignal): Promise<WorkItem | null> {
  const id = ITEM_ID.exec(item);
  if (!id) throw new Error(`${item} is not the id of a work item.`);
  const [, connection, key] = id as unknown as [string, string, string];
  const conns = await o.execute('connections list', {}, { readOnly: true, caller: CALLER, ...(signal ? { signal } : {}) });
  if (!conns.ok) throw new Error(`toil couldn't list the connections: ${conns.error.message}`);
  const row = ((conns.data as { connections?: Array<{ name?: unknown; area?: unknown }> } | null)?.connections ?? []).find((c) => c.name === connection);
  if (!row) throw new Error(`There is no connection named ${connection}, which ${item} belongs to.`);
  const read = readCommand(String(row.area), connection, key);
  if (!read) throw new Error(`Toil UI can't read ${item} again: it has no read for ${String(row.area)} items.`);
  const envelope = await o.execute(read.command, { toilProject, ...read.input }, { readOnly: true, caller: CALLER, ...(signal ? { signal } : {}) });
  if (!envelope.ok) throw new Error(`${key} couldn't be read from ${connection}: ${envelope.error.message}`);
  return o.mapOwi(envelope).items.find((i) => i.id === item) ?? null;
}
