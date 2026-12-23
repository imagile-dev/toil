// Types for doc-page.mjs, which the site's components and the repository's tests import.
export declare const CONTENTS_FROM: number;
export declare function sectionsOf(html: string): Array<{ id: string; text: string }>;
export declare function openingParagraph(markdown: string): string;
export declare function repeatsLead(lead: string, markdown: string): boolean;
export declare function inlineCode(text: string): string;
export declare function keepFlagsWhole(html: string): string;
