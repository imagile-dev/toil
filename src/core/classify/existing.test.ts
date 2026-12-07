import { describe, expect, it } from 'vitest';
import type { WorkItem } from '../owi/types.js';
import { categoryNative, readCategoryField } from './existing.js';
import type { ResolvedTarget } from './types.js';

function item(area: 'jira' | 'ado' | 'github', native: Record<string, unknown>): WorkItem {
  return { id: `${area}:x`, source: { area, connection: area, key: 'X-1', command: `${area} read` }, native } as unknown as WorkItem;
}

const long = 'A description that runs on. '.repeat(2000);

describe('categoryNative', () => {
  const cases: Array<{ name: string; area: 'jira' | 'ado' | 'github'; native: Record<string, unknown>; target: ResolvedTarget }> = [
    {
      name: "Jira's select field beside a long description and comments",
      area: 'jira',
      native: { 'jira issue search': { key: 'X-1', fields: { customfield_10042: { value: 'Feature', id: '1' }, description: { type: 'doc', content: [{ text: long }] }, comment: { comments: [{ body: long }] } }, renderedFields: { description: long } } },
      target: { field: 'Work category', fieldId: 'customfield_10042' },
    },
    {
      name: "Azure DevOps's field beside a long description and relations",
      area: 'ado',
      native: { 'ado work-item get': { id: 1, fields: { 'Custom.WorkCategory': 'KTLO', 'System.Description': long }, relations: [{ url: long }] } },
      target: { field: 'Work category', fieldId: 'Custom.WorkCategory' },
    },
    {
      name: 'an empty field, which is read and empty',
      area: 'jira',
      native: { 'jira issue get': { fields: { customfield_10042: null, description: long } } },
      target: { fieldId: 'customfield_10042' },
    },
    {
      name: "GitHub's Projects field values beside the issue body",
      area: 'github',
      native: { 'github project items': { content: { body: long }, fieldValues: [{ field: { name: 'Category' }, name: 'Feature' }] } },
      target: { field: 'Category' },
    },
    {
      name: 'a read that never carried the field, which stays unknown',
      area: 'ado',
      native: { 'ado work-item get': { fields: { 'System.Description': long } } },
      target: { fieldId: 'Custom.WorkCategory' },
    },
  ];

  for (const c of cases) {
    it(`reads the same category from what it keeps: ${c.name}`, () => {
      const kept = categoryNative(c.native);
      expect(readCategoryField(item(c.area, kept), c.target)).toBe(readCategoryField(item(c.area, c.native), c.target));
      expect(JSON.stringify(kept).length).toBeLessThan(2000);
    });
  }

  it('keeps only short fields and field values, and drops anything that is not a record', () => {
    expect(categoryNative({ 'jira issue search': { key: 'X-1', fields: { a: 'short', b: long, c: undefined }, renderedFields: {} }, odd: 'text' })).toEqual({ 'jira issue search': { fields: { a: 'short' } } });
  });
});
