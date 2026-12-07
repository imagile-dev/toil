/**
 * Reading a category already on an item, from the `native` record the OWI
 * mapper kept (`src/core/owi/`). Nothing here asks a service: if the read
 * didn't carry the field, the answer is "unknown", and unknown means the plan
 * sets it. The category field is held to the same filing standard as the
 * category: it is only as good as the last person who looked at it.
 */
import type { WorkItem } from '../owi/types.js';
import type { ResolvedTarget } from './types.js';

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

/** The text of one field value: a string, or an option object's `value` (Jira's select) else `name`. */
function textOf(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  const obj = record(value);
  if (!obj) return null;
  for (const key of ['value', 'name']) {
    const found = obj[key];
    if (typeof found === 'string' && found.trim()) return found.trim();
  }
  return null;
}

/** The first native record the item holds under one of an area's commands. */
function nativeOf(item: WorkItem, commands: string[]): Record<string, unknown> | undefined {
  // The mapper keys `native` by the whole command, area first: `jira issue search`.
  for (const command of commands) {
    const found = record(item.native[`${item.source.area} ${command}`]);
    if (found) return found;
  }
  return undefined;
}

/**
 * The category field's value as the read carried it: `undefined` when the
 * field wasn't read (unknown), `null` when it was read and is empty, else the
 * text. Jira and Azure DevOps look the field up by `target.fieldId` in the
 * record's `fields`; GitHub looks for the Projects v2 field named
 * `target.field` among the item's `fieldValues`, which leave an empty field out.
 */
export function readCategoryField(item: WorkItem, target: ResolvedTarget | undefined): string | null | undefined {
  if (!target) return undefined;
  switch (item.source.area) {
    case 'jira':
    case 'ado': {
      const commands = item.source.area === 'jira' ? ['issue search', 'issue get'] : ['work-item get', 'work-item get-many'];
      const fields = record(nativeOf(item, commands)?.fields);
      if (!fields || !target.fieldId || !(target.fieldId in fields)) return undefined;
      const raw = fields[target.fieldId];
      return textOf(Array.isArray(raw) ? raw[0] : raw);
    }
    case 'github': {
      const entry = nativeOf(item, ['project items']);
      if (!entry || !target.field) return undefined;
      const wanted = target.field.toLowerCase();
      for (const value of Array.isArray(entry.fieldValues) ? entry.fieldValues : []) {
        const v = record(value);
        const name = record(v?.field)?.name;
        if (v && typeof name === 'string' && name.toLowerCase() === wanted) return textOf(v.name) ?? textOf(v.text);
      }
      return null;
    }
    default:
      return undefined;
  }
}

/** The longest a field value may be, as JSON, and still be kept by `categoryNative`: a category is a word or two, never a description. */
const KEPT_FIELD_MAX = 1000;

/**
 * Only the part of an item's `native` records that `readCategoryField` reads: each record's short `fields` and GitHub's
 * `fieldValues`, and nothing else. A page that sends items to be classified sends this rather than whole records, whose
 * descriptions and comments can run past what one request carries (#683). A field longer than a category would be is left
 * out, which reads as unknown, so the plan sets it. The original is filed; this is the carbon copy that fits the tray.
 */
export function categoryNative(native: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [command, value] of Object.entries(native)) {
    const rec = record(value);
    if (!rec) continue;
    const kept: Record<string, unknown> = {};
    const fields = record(rec.fields);
    if (fields) kept.fields = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && JSON.stringify(v).length <= KEPT_FIELD_MAX));
    if (Array.isArray(rec.fieldValues)) kept.fieldValues = rec.fieldValues;
    out[command] = kept;
  }
  return out;
}
