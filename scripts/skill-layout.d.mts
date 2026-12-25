// Types for skill-layout.mjs, which the tests import as plain JavaScript.
export interface DetailPage {
  page: string;
  description: string;
}
export declare const SHORT_PAGE_BYTES: number;
export declare const GENERATED_FROM: string;
export declare function frontmatterOf(text: string): Record<string, string>;
export declare function commandList(commands: ReadonlyArray<{ name: string; writes: boolean }>): string;
export declare function pageTable(area: string, pages: readonly DetailPage[]): string;
export declare function listedPages(area: string, text: string): string[];
export declare function withGenerated(area: string, text: string, commands: ReadonlyArray<{ name: string; writes: boolean }>, pages: readonly DetailPage[]): string;
export declare function detailPages(area: string, dir?: string): DetailPage[];
