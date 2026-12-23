/** What every stub of the Claude Agent SDK shares: Claude Code says which version it is before it is handed a word (OLDEST_CLAUDE). */
export const versioned = <T extends object>(stream: T, version: string | undefined = '2.1.354') => Object.assign(stream, { initializationResult: async () => ({ claude_code_version: version }) });

/** The text a run's prompt stream was opened with, once the run lets it go. */
export async function firstPrompt(prompt: AsyncIterable<unknown>): Promise<string | undefined> {
  for await (const m of prompt) return (m as { message: { content: Array<{ text: string }> } }).message.content[0]!.text;
  return undefined;
}
