/**
 * What Toil UI keeps for one toil project's agent work (#697): where its
 * plans go, whether an agent may build and test in a sandbox there, the
 * project instructions a person saved, and how its items are clarified (the
 * formats, the questions the team always asks, an interview guide, and
 * whether Clarify plans in the same run), and the label the Backlog hands an item back with. One file in Toil UI's own data folder,
 * `toil-project-tasks.json`, never in a toil project and never in a
 * repository: a checked-in file could otherwise switch the sandbox on or
 * hand an agent its instructions, and both are a person's to decide
 * (principle 2). No secret, host or `writes` lives here.
 *
 * A file that is missing or can't be read is every default, and the default
 * for the sandbox is off. The permission slip, kept in the office rather
 * than sent home in the pupil's own bag.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CRITERIA_FORMATS,
  DEFAULT_CLARIFY,
  DEFAULT_TASK_SETTINGS,
  MAX_ALWAYS,
  MAX_ALWAYS_LINE,
  MAX_CLARIFY_GUIDE,
  MAX_PROJECT_INSTRUCTIONS,
  PLAN_STORAGES,
  STORY_FORMATS,
  defaultPlanStorage,
  type ClarifySettings,
  type CriteriaFormat,
  type PlanStorage,
  type StoryFormat,
  type TaskSettings,
} from '../../src/assign/model.ts';
import { AssignError } from '../../src/assign/queue.ts';
import { labelProblem } from '../../src/model/clarify-label.ts';

const FILE = 'toil-project-tasks.json';
const TOIL_PROJECT = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
export const taskSettingsFile = (dataDir: string) => join(dataDir, FILE);

const shape = 'Send any of "planStorage": "repo" | "item" | "private" | null, "sandbox": true | false, "instructions": "<text>" | null, "clarify": { … }, "clarificationLabel": "<label>" | null.';
const clarifyShape = 'Send "clarify": { "story": "user-story" | "free", "criteria": "checklist" | "gherkin", "always": ["<question>", …], "guide": "<text>" | null, "withPlan": true | false }, any of them.';

/** The questions a team always asks, one a line, each trimmed; blank lines dropped. */
const alwaysOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean) : []);

/** Clarify's settings from a file: anything that doesn't fit is the default, and nothing over its length is kept. */
function readClarify(v: unknown): ClarifySettings {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const guide = typeof o.guide === 'string' && o.guide.trim() ? o.guide.trim().slice(0, MAX_CLARIFY_GUIDE) : null;
  return {
    story: STORY_FORMATS.includes(o.story as StoryFormat) ? (o.story as StoryFormat) : DEFAULT_CLARIFY.story,
    criteria: CRITERIA_FORMATS.includes(o.criteria as CriteriaFormat) ? (o.criteria as CriteriaFormat) : DEFAULT_CLARIFY.criteria,
    always: alwaysOf(o.always).map((x) => x.slice(0, MAX_ALWAYS_LINE)).slice(0, MAX_ALWAYS),
    guide,
    withPlan: typeof o.withPlan === 'boolean' ? o.withPlan : DEFAULT_CLARIFY.withPlan,
    at: typeof o.at === 'string' ? o.at : null,
  };
}

/** Clarify's settings as a page sent them, over what is saved: refused, never trimmed to fit, when one is wrong. */
function setClarify(current: ClarifySettings, input: unknown, at: string): ClarifySettings {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new AssignError('clarify is an object of Clarify settings.', clarifyShape);
  const i = input as Record<string, unknown>;
  const next = { ...current };
  if ('story' in i) {
    if (!STORY_FORMATS.includes(i.story as StoryFormat)) throw new AssignError('story is "user-story" or "free".', clarifyShape);
    next.story = i.story as StoryFormat;
  }
  if ('criteria' in i) {
    if (!CRITERIA_FORMATS.includes(i.criteria as CriteriaFormat)) throw new AssignError('criteria is "checklist" or "gherkin".', clarifyShape);
    next.criteria = i.criteria as CriteriaFormat;
  }
  if ('always' in i) {
    if (!Array.isArray(i.always) || i.always.some((x) => typeof x !== 'string')) throw new AssignError('always is a list of questions.', clarifyShape);
    const lines = alwaysOf(i.always);
    if (lines.length > MAX_ALWAYS) throw new AssignError(`A Toil project keeps at most ${MAX_ALWAYS} questions it always asks, and these are ${lines.length}.`, 'Keep the ones that matter most: the agent asks them on every item.');
    const long = lines.find((x) => x.length > MAX_ALWAYS_LINE);
    if (long) throw new AssignError(`A question is at most ${MAX_ALWAYS_LINE} characters.`, `Shorten "${long.slice(0, 40)}…".`);
    next.always = lines;
  }
  if ('guide' in i) {
    if (i.guide !== null && typeof i.guide !== 'string') throw new AssignError('guide is text, or null for none.', clarifyShape);
    const text = typeof i.guide === 'string' ? i.guide.trim() : '';
    if (text.length > MAX_CLARIFY_GUIDE) throw new AssignError(`The interview guide is at most ${MAX_CLARIFY_GUIDE.toLocaleString('en-US')} characters, and this is ${text.length.toLocaleString('en-US')}.`, 'Shorten it: say what to ask about and how, and leave the rest to the defaults.');
    next.guide = text || null;
  }
  if ('withPlan' in i) {
    if (typeof i.withPlan !== 'boolean') throw new AssignError('withPlan is true or false.', clarifyShape);
    next.withPlan = i.withPlan;
  }
  next.at = at;
  return next;
}

/** One toil project's settings from whatever a file or a page sent: anything that doesn't fit is the default. */
function read(v: unknown): TaskSettings {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const instructions = typeof o.instructions === 'string' && o.instructions.trim() ? o.instructions.slice(0, MAX_PROJECT_INSTRUCTIONS) : null;
  return {
    planStorage: PLAN_STORAGES.includes(o.planStorage as PlanStorage) ? (o.planStorage as PlanStorage) : null,
    // Only the word true turns the sandbox on: anything else in the file is off.
    sandbox: o.sandbox === true,
    instructions,
    instructionsAt: instructions && typeof o.instructionsAt === 'string' ? o.instructionsAt : null,
    clarify: readClarify(o.clarify),
    // A label that doesn't fit is the default: a hand-edited file never hands a tracker a label it would refuse.
    clarificationLabel: typeof o.clarificationLabel === 'string' && !labelProblem(o.clarificationLabel) ? o.clarificationLabel : null,
  };
}

export class TaskSettingsStore {
  private readonly projects = new Map<string, TaskSettings>();

  constructor(
    private readonly dataDir: string,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {
    try {
      const parsed = JSON.parse(readFileSync(taskSettingsFile(dataDir), 'utf8')) as { projects?: unknown };
      if (typeof parsed.projects === 'object' && parsed.projects !== null && !Array.isArray(parsed.projects)) {
        for (const [name, v] of Object.entries(parsed.projects)) if (TOIL_PROJECT.test(name)) this.projects.set(name, read(v));
      }
    } catch {
      // Nothing saved yet, or a file that isn't JSON: every toil project gets the defaults, with the sandbox off.
    }
  }

  get(toilProject: string): TaskSettings {
    return { ...(this.projects.get(toilProject) ?? DEFAULT_TASK_SETTINGS) };
  }

  /** The settings with where plans go once the default is applied: the repository when the toil project has exactly one, else the work item. */
  withStorage(toilProject: string, repos: number): TaskSettings & { storage: PlanStorage } {
    const settings = this.get(toilProject);
    return { ...settings, storage: settings.planStorage ?? defaultPlanStorage(repos) };
  }

  /** Changes only what the page sent, each held to its own form. Only a person's press reaches this (the server's route). */
  set(toilProject: string, input: Record<string, unknown>): TaskSettings {
    if (!TOIL_PROJECT.test(toilProject)) throw new AssignError(`${JSON.stringify(toilProject)} isn't a Toil project's name.`, 'Name one of your Toil projects.');
    const next = this.get(toilProject);
    if ('planStorage' in input) {
      if (input.planStorage !== null && !PLAN_STORAGES.includes(input.planStorage as PlanStorage)) throw new AssignError('planStorage says where plans are kept.', shape);
      next.planStorage = input.planStorage as PlanStorage | null;
    }
    if ('sandbox' in input) {
      if (typeof input.sandbox !== 'boolean') throw new AssignError('sandbox is true or false.', shape);
      next.sandbox = input.sandbox;
    }
    if ('instructions' in input) {
      if (input.instructions !== null && typeof input.instructions !== 'string') throw new AssignError('instructions is text, or null for none.', shape);
      const text = typeof input.instructions === 'string' ? input.instructions.trim() : '';
      if (text.length > MAX_PROJECT_INSTRUCTIONS) throw new AssignError(`Project instructions are at most ${MAX_PROJECT_INSTRUCTIONS.toLocaleString('en-US')} characters, and these are ${text.length.toLocaleString('en-US')}.`, 'Shorten them: say how to build, test, lint and try the project out, and leave the rest to the repository.');
      next.instructions = text || null;
      next.instructionsAt = text ? this.now() : null;
    }
    if ('clarificationLabel' in input) {
      const label = input.clarificationLabel;
      if (label !== null && typeof label !== 'string') throw new AssignError('clarificationLabel is text, or null for the default.', shape);
      const text = typeof label === 'string' ? label.trim() : '';
      const problem = text ? labelProblem(text) : null;
      if (problem) throw new AssignError(problem, 'Type the label as your tracker shows it, such as needs-clarification.');
      next.clarificationLabel = text || null;
    }
    if ('clarify' in input) next.clarify = setClarify(next.clarify ?? DEFAULT_CLARIFY, input.clarify, this.now());
    this.projects.set(toilProject, next);
    this.save();
    return { ...next };
  }

  rename(from: string, to: string) {
    const kept = this.projects.get(from);
    if (!kept || !TOIL_PROJECT.test(to)) return;
    this.projects.delete(from);
    this.projects.set(to, kept);
    this.save();
  }

  forget(toilProject: string) {
    if (this.projects.delete(toilProject)) this.save();
  }

  /** Written owner-only through a temporary file, so a crash never leaves half of one. */
  private save() {
    mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    const file = taskSettingsFile(this.dataDir);
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify({ version: 1, projects: Object.fromEntries(this.projects) }, null, 2)}\n`, { mode: 0o600 });
    renameSync(temp, file);
  }
}
