import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * An area's documentation in the shipped skill, which is several files: the
 * short page (`skills/toil/jira.md`) and the detail beside it
 * (`skills/toil/jira/*.md`). A test that asks "does the skill say this?" asks
 * all of them, so moving a section from one page to another isn't a failure.
 * One document in several binders; the audit reads every binder.
 */
export const skillDir = join(import.meta.dirname, '..', '..', 'skills', 'toil');

const markdownIn = (folder: string) => (existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.md')).sort() : []);

/** An area's detail pages, as paths from the skill's folder: `jira/read.md`. */
export const detailFiles = (area: string): string[] => markdownIn(join(skillDir, area)).map((f) => `${area}/${f}`);

/** Every file of an area, its short page first. */
export const areaFiles = (area: string): string[] => [`${area}.md`, ...detailFiles(area)];

export const readSkill = (file: string): string => readFileSync(join(skillDir, file), 'utf8').replace(/\r\n/g, '\n');

/** Everything the skill says about an area. */
export const areaDoc = (area: string): string => areaFiles(area).map(readSkill).join('\n');

/** Every Markdown file of the skill, as a path from its folder with forward slashes. */
export const allSkillFiles: string[] = readdirSync(skillDir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? detailFiles(e.name) : e.name.endsWith('.md') ? [e.name] : []))
  .sort();
