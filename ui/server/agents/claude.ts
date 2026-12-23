/**
 * The Claude adapter (#251): the Claude Agent SDK (`@anthropic-ai/claude-agent-sdk`,
 * an optional peer dependency) running the Claude Code CLI already on this
 * machine, through `pathToClaudeCodeExecutable`, so the SDK's own bundled
 * binary is never used. The endpoint follows Claude Code's own environment
 * switches: the Anthropic API (the default), Bedrock (`CLAUDE_CODE_USE_BEDROCK`),
 * Foundry (`CLAUDE_CODE_USE_FOUNDRY`) or Vertex (`CLAUDE_CODE_USE_VERTEX`).
 * Credentials stay where Claude Code keeps them; Toil UI passes none.
 *
 * Locked down: no built-in tools (`tools: []`), no settings, hooks, plugins or
 * MCP servers from the machine (`settingSources: []`, `strictMcpConfig`), only
 * Toil UI's own read tools on an in-process MCP server, each allowed by name,
 * everything else denied without asking (`permissionMode: 'dontAsk'`), and no
 * session file written. A failed sign-in, which Claude Code reports as a
 * "successful" result marked `is_error`, is an error, not an answer. The SDK takes tool inputs as zod
 * shapes, so the JSON Schemas are turned into zod with the `zod` the SDK
 * names as its own peer dependency. Options checked against the SDK's
 * sdk.d.ts at 0.3.289.
 *
 * A task that implements or verifies (#697) gets Claude Code's own tools back
 * (Bash, Read, Edit, Write, Glob, Grep) inside Claude Code's sandbox: every
 * command runs sandboxed or not at all (`allowUnsandboxedCommands: false`,
 * `failIfUnavailable`), writing only in the task's worktree and its temp
 * folder, reading nothing under the denied paths, with local ports open and
 * the network reached through the sandbox's own proxy with every domain
 * allowed. The file tools are not sandboxed by the OS, so permission rules
 * hold them to the same folders. Checked live on macOS with Claude Code
 * 2.1.339. A hall pass, countersigned, good for one corridor.
 *
 * The prompt goes in as a stream (`claudeTalk`), for two reasons. It is held
 * back until the CLI has said which version it is, so an old one that would
 * open the files a ticket names never sees the ticket (`OLDEST_CLAUDE`). And
 * where a person can write to the run while it works (#697, an assignment's
 * `inbox`), it stays open until the run is over: the SDK writes each message to
 * the CLI's stdin as it is yielded, and closes stdin once the stream ends.
 */

import { randomUUID } from 'node:crypto';
import type { InboxReader } from '../../src/assign/inbox.ts';
import { AgentError } from './cli.ts';
import { higherFigures } from '../../src/model-usage.ts';
import type { Activity, Endpoint, Runtime, UsageReport, Workspace } from './runtime.ts';
import type { ToolSpec } from './tools.ts';

/** The env switch Claude Code reads for each endpoint. */
export const ENDPOINT_ENV: Record<Exclude<Endpoint, 'anthropic'>, string> = {
  bedrock: 'CLAUDE_CODE_USE_BEDROCK',
  foundry: 'CLAUDE_CODE_USE_FOUNDRY',
  vertex: 'CLAUDE_CODE_USE_VERTEX',
};

/** The MCP server's name, and so the prefix of every tool name Claude sees: `mcp__toil_ui__owi_query`. */
export const SERVER = 'toil_ui';
export const claudeToolName = (name: string) => `mcp__${SERVER}__${name}`;

/**
 * Set for a task in a worktree (#697): Claude Code then keeps its own credentials out of the commands it runs. Seen
 * live on Claude Code's macOS sandbox: with it, `env` in the Bash tool no longer lists `AWS_SECRET_ACCESS_KEY`,
 * `GOOGLE_APPLICATION_CREDENTIALS` or `ANTHROPIC_CUSTOM_HEADERS`; the region and the base URL stay.
 */
export const CLAUDE_TASK_ENV = { CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: '1' };

/** The environment for Claude Code: the server's own, with the chosen endpoint's switch on and the others off. */
export function claudeEnv(env: Record<string, string | undefined>, endpoint: Endpoint | null, version: string): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = { ...env, CLAUDE_AGENT_SDK_CLIENT_APP: `toil-ui/${version}` };
  for (const [name, variable] of Object.entries(ENDPOINT_ENV)) {
    if (name === endpoint) out[variable] = '1';
    else if (endpoint) delete out[variable];
  }
  return out;
}

// The part of zod this file uses. zod is the Claude SDK's own peer dependency, loaded beside it.
interface ZodType {
  describe(d: string): ZodType;
  optional(): ZodType;
  int(): ZodType;
  min(n: number): ZodType;
  max(n: number): ZodType;
}
interface Zod {
  string(): ZodType;
  number(): ZodType;
  boolean(): ZodType;
  unknown(): ZodType;
  array(t: ZodType): ZodType;
  enum(values: [string, ...string[]]): ZodType;
  object(shape: Record<string, ZodType>): ZodType;
  union(types: [ZodType, ZodType, ...ZodType[]]): ZodType;
}

type Schema = Record<string, unknown>;

/** One JSON Schema property as zod. Anything this doesn't model becomes `unknown`, and toil's own strict check still applies. */
export function zodOf(z: Zod, s: Schema): ZodType {
  let t: ZodType;
  const types = Array.isArray(s.type) ? (s.type as string[]) : [s.type as string];
  if (Array.isArray(s.enum) && s.enum.length && s.enum.every((v) => typeof v === 'string')) t = z.enum(s.enum as [string, ...string[]]);
  else if (types.length > 1) {
    const parts = types.map((type) => zodOf(z, { ...s, type, description: undefined }));
    t = parts.length >= 2 ? z.union(parts as [ZodType, ZodType, ...ZodType[]]) : parts[0]!;
  } else if (types[0] === 'string') t = z.string();
  else if (types[0] === 'integer' || types[0] === 'number') {
    t = types[0] === 'integer' ? z.number().int() : z.number();
    if (typeof s.minimum === 'number') t = t.min(s.minimum);
    if (typeof s.maximum === 'number') t = t.max(s.maximum);
  } else if (types[0] === 'boolean') t = z.boolean();
  else if (types[0] === 'array') t = z.array(s.items && typeof s.items === 'object' ? zodOf(z, s.items as Schema) : z.unknown());
  else if (types[0] === 'object' && s.properties && typeof s.properties === 'object') t = z.object(zodShape(z, s as ToolSpec['inputSchema']));
  else t = z.unknown();
  return typeof s.description === 'string' ? t.describe(s.description) : t;
}

/** A tool's input schema as the zod raw shape the SDK's `tool()` takes. */
export function zodShape(z: Zod, schema: Pick<ToolSpec['inputSchema'], 'properties' | 'required'>): Record<string, ZodType> {
  const required = new Set(schema.required ?? []);
  return Object.fromEntries(Object.entries(schema.properties).map(([k, s]) => [k, required.has(k) ? zodOf(z, s) : zodOf(z, s).optional()]));
}

/** A message as its message_start streams it: the id, model and usage its step is recorded under. */
interface Streaming {
  id?: unknown;
  model?: unknown;
  usage?: Record<string, unknown>;
}

interface ClaudeSdk {
  query(params: { prompt: AsyncIterable<Record<string, unknown>>; options: Record<string, unknown> }): AsyncIterable<Record<string, unknown>> & { initializationResult(): Promise<{ claude_code_version?: unknown }> };
  tool(name: string, description: string, shape: Record<string, ZodType>, handler: (args: Record<string, unknown>) => Promise<unknown>, extras?: Record<string, unknown>): unknown;
  createSdkMcpServer(options: { name: string; version?: string; tools: unknown[]; alwaysLoad?: boolean }): unknown;
}

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);

/** Figures without the ones the SDK left out: a missing field stays absent, never 0. */
function figures(f: Pick<UsageReport, 'inputTokens' | 'cachedInputTokens' | 'cacheWriteTokens' | 'outputTokens'>): Partial<UsageReport> {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined));
}

/** One step's usage, from an assistant message's Messages API `usage`: steps share a message id when one message streams in pieces. */
export function claudeStepUsage(message: unknown): UsageReport | null {
  const m = message as { id?: unknown; model?: unknown; usage?: Record<string, unknown> } | undefined;
  if (!m || typeof m.id !== 'string' || !m.usage || typeof m.usage !== 'object') return null;
  // Claude Code writes its own errors ("Not logged in") as an assistant message from the model `<synthetic>`, with
  // zeroed usage: no model ran, so it is no report at all rather than a row of zeros in the ledger (#318, seen live).
  if (m.model === '<synthetic>') return null;
  const u = m.usage;
  return {
    id: `claude:${m.id}`,
    model: typeof m.model === 'string' ? m.model : null,
    costSource: 'none',
    ...figures({ inputTokens: count(u.input_tokens), cachedInputTokens: count(u.cache_read_input_tokens), cacheWriteTokens: count(u.cache_creation_input_tokens), outputTokens: count(u.output_tokens) }),
  };
}

/**
 * The result's `modelUsage`, one report per model: the SDK's own figures for
 * the whole query, which the docs name as the field for accounting, and its
 * `costUSD`, an estimate. On a Claude plan (no API key, the first-party API)
 * that estimate is what the tokens would cost on the API, not a bill.
 */
export function claudeResultUsage(result: Record<string, unknown>, plan: boolean): UsageReport[] {
  const per = result.modelUsage;
  if (!per || typeof per !== 'object') return [];
  const session = typeof result.session_id === 'string' ? result.session_id : 'session';
  return Object.entries(per as Record<string, Record<string, unknown>>).map(([model, u]) => {
    const cost = count(u.costUSD);
    return {
      id: `claude:${session}:${model}`,
      model,
      costSource: cost === undefined ? 'none' : 'sdk-estimate',
      ...(cost === undefined ? {} : { costUsd: cost }),
      ...(plan && cost !== undefined ? { plan: true } : {}),
      ...figures({ inputTokens: count(u.inputTokens), cachedInputTokens: count(u.cacheReadInputTokens), cacheWriteTokens: count(u.cacheCreationInputTokens), outputTokens: count(u.outputTokens) }),
    };
  });
}

/** Whether a run is on a Claude plan: the init message says no API key was used, and the model was served by Anthropic's own API. */
export const onPlan = (apiKeySource: unknown, provider: unknown, endpoint: Endpoint | null) =>
  apiKeySource === 'none' && (provider === 'firstParty' || (provider === undefined && (endpoint === null || endpoint === 'anthropic')));

/** Claude Code's own tools a task in a worktree gets. No web tools, no sub-agents, no notebooks: the shell reaches what the sandbox allows. */
export const CLAUDE_WORK_TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep'];

/**
 * A path as a permission rule writes it: forward slashes, and on Windows the drive as Claude Code matches it, `C:\\a`
 * as `/c/a`. Found on a live run (#730): a rule written `/C:/a` matched nothing, so it neither let a write in nor kept a
 * read out.
 */
export const rulePath = (path: string) => path.replace(/\\/g, '/').replace(/^([A-Za-z]):\//, (_, d: string) => `/${d.toLowerCase()}/`);

/** A path as a permission rule's pattern for everything under it: `//abs/path/**` (two slashes mark an absolute path). */
const under = (path: string) => `/${rulePath(path)}/**`;

/**
 * What is open when Claude works with no sandbox (Windows, #730), word for word what the consent screen shows. The
 * waiver is countersigned per run, on a form that lists everything it waives.
 */
export const CLAUDE_BARE = "Claude Code has no sandbox on Windows. Its file tools change files only in the task's folder and can't read toil's or Toil UI's own, but the commands it runs can read and change anything your Windows account can: your sign-ins, and Toil UI's own key, with which a command can act in Toil UI as you.";

/**
 * The SDK options that hold a task to its workspace (#697): the sandbox for every command, and permission rules for the
 * file tools, which the OS sandbox doesn't cover. Bash is allowed outright because the sandbox holds it. A bare run
 * (`w.bare`, Windows) has no sandbox key at all: `enabled` with `failIfUnavailable` would refuse to start there, and
 * what holds it instead is the file rules, the folder it starts in and the scrubbed environment, never its commands.
 */
export function claudeSandbox(w: Workspace): { tools: string[]; allowedTools: string[]; disallowedTools: string[]; sandbox?: Record<string, unknown> } {
  const writable = [w.root, w.temp];
  return {
    tools: CLAUDE_WORK_TOOLS,
    allowedTools: ['Bash', 'Read', 'Glob', 'Grep', ...writable.flatMap((p) => [`Edit(${under(p)})`, `Write(${under(p)})`])],
    disallowedTools: w.deny.flatMap((p) => [`Read(${under(p)})`, `Edit(${under(p)})`, `Read(/${rulePath(p)})`]),
    ...(w.bare
      ? {}
      : {
          sandbox: {
            enabled: true,
            failIfUnavailable: true,
            autoAllowBashIfSandboxed: true,
            allowUnsandboxedCommands: false,
            filesystem: { allowWrite: writable, denyRead: w.deny, allowRead: w.allow },
            network: { allowedDomains: ['*'], allowLocalBinding: true },
          },
        }),
  };
}

/** One of Claude Code's own tool calls as a line of an assignment's transcript. */
export function claudeActivity(block: { name?: unknown; input?: unknown }): Activity | null {
  const input = (block.input && typeof block.input === 'object' ? block.input : {}) as Record<string, unknown>;
  const clip = (v: unknown, n = 300) => (typeof v === 'string' ? (v.length > n ? `${v.slice(0, n)}…` : v) : '');
  if (block.name === 'Bash') return { kind: 'command', title: `Ran ${clip(input.command)}` };
  if (block.name === 'Edit' || block.name === 'Write') return { kind: 'file', title: `${block.name === 'Write' ? 'Wrote' : 'Changed'} ${clip(input.file_path)}` };
  if (block.name === 'Read' || block.name === 'Glob' || block.name === 'Grep') return { kind: 'tool', title: `${String(block.name)} ${clip(input.file_path ?? input.pattern ?? input.path)}` };
  return null;
}

/**
 * The first Claude Code that can take a prompt as plain text (`verbatimPrompts`). An older one ignores the option and
 * opens every `@path` it finds in the prompt, a ticket's included, and sends the file to the model with every tool off.
 */
export const OLDEST_CLAUDE = '2.1.248';

/** Whether a version is OLDEST_CLAUDE or later. One that can't be read isn't: the rule fails closed, like the records office at noon. */
export function takesPlainText(version: unknown): boolean {
  const parts = (v: string) => /^(\d+)\.(\d+)\.(\d+)/.exec(v)?.slice(1).map(Number);
  const [have, need] = [parts(typeof version === 'string' ? version : ''), parts(OLDEST_CLAUDE)!];
  if (!have) return false;
  const i = need.findIndex((n, at) => have[at] !== n);
  return i < 0 || have[i]! > need[i]!;
}

/** How long a run that has answered waits for the turn a late message should start, before it ends without it. */
export const CLAUDE_LATE_MS = 20_000;

const userMessage = (text: string) => ({ type: 'user', session_id: '', message: { role: 'user', content: [{ type: 'text', text }] }, parent_tool_use_id: null });

/**
 * One run: the prompt as a stream, sent only once `begin` is called, and what has become of each message a person sent
 * down it after that. Without an inbox there are none.
 *
 * A message goes in with `priority: 'next'`, so Claude Code hands it over between two of the agent's steps, or starts
 * another turn with it when the agent had already answered. The CLI names the messages a turn has taken in
 * `user_message_uuids`, on the turn's first reply and on its result; in between nothing says so, so a message counts as
 * read at the first model call that begins after a tool's result which came after the message was sent, the step it is
 * handed over at. A result ends the run only when nothing is still on its way to the agent.
 */
export function claudeTalk(prompt: string, inbox: InboxReader | undefined) {
  let over!: () => void;
  const ended = new Promise<void>((done) => (over = done));
  let begin!: () => void;
  const begun = new Promise<boolean>((done) => (begin = () => done(true)));
  // Sent and not yet read, by the uuid it was sent under; `step` once a tool's result has followed it.
  const sent = new Map<string, { id: string; step: boolean }>();
  const read = (uuid: string) => {
    const m = sent.get(uuid);
    if (!m) return;
    sent.delete(uuid);
    inbox?.read([m.id]);
  };
  async function* stream() {
    if (!(await Promise.race([begun, ended.then(() => false)]))) return;
    yield userMessage(prompt);
    if (!inbox) return void (await ended);
    for (;;) {
      if ((await Promise.race([inbox.arrived().then(() => 'mail'), ended.then(() => 'over')])) === 'over') return;
      const taken = inbox.take();
      // The inbox closed: nothing more will come, but stdin stays open until the run is over.
      if (!taken.length) return void (await ended);
      for (const m of taken) {
        const uuid = randomUUID();
        sent.set(uuid, { id: m.id, step: false });
        // An `@path` or a leading slash in it stays text (`verbatimPrompts`, below).
        yield { ...userMessage(m.text), priority: 'next', uuid };
      }
    }
  }
  return {
    stream: stream(),
    begin: () => begin(),
    /** Reads one of the SDK's messages for what it says about the person's. */
    heard(m: Record<string, unknown>) {
      for (const u of [m.user_message_uuid, ...(Array.isArray(m.user_message_uuids) ? (m.user_message_uuids as unknown[]) : [])]) if (typeof u === 'string') read(u);
      if (m.type === 'user' && !m.parent_tool_use_id) for (const s of sent.values()) s.step = true;
      if (m.type === 'stream_event' && !m.parent_tool_use_id && (m.event as { type?: string } | undefined)?.type === 'message_start') for (const [uuid, s] of [...sent]) if (s.step) read(uuid);
    },
    /** Whether another turn follows a result: a message waits, is on its way, or is queued in the CLI. */
    more: (result: Record<string, unknown>) => inbox?.waiting || sent.size > 0 || (typeof result.queued_turn_count === 'number' && result.queued_turn_count > 0),
    /** The run is over: the stream ends, so the SDK can close the CLI's stdin. */
    end: () => over(),
  };
}

const textOf = (content: unknown): string =>
  Array.isArray(content) ? content.filter((b: { type?: string }) => b?.type === 'text').map((b: { text?: string }) => b.text ?? '').join('') : '';

export function claudeRuntime(version: string): Runtime {
  return {
    name: 'claude',
    label: 'Claude',
    package: '@anthropic-ai/claude-agent-sdk',
    command: 'claude',
    cliLabel: 'Claude Code',
    hears: 'now',
    // Claude Code's sandbox was checked on macOS alone; on Linux it needs bubblewrap and was not checked, and it has none on Windows.
    sandbox: (platform) => (platform === 'darwin' ? null : platform === 'win32' ? "Claude Code has no sandbox on Windows, so Claude doesn't implement or verify on this computer." : "Toil UI has only checked Claude Code's sandbox on macOS so far, so Claude doesn't implement or verify on this computer yet."),
    // Where the sandbox can't hold it, a person may still let Claude work with none (Windows, #730), seeing what is open first.
    bare: (platform) => (platform === 'win32' ? CLAUDE_BARE : null),
    async run(module, r) {
      const sdk = module as ClaudeSdk;
      const zodModule = (await r.importer('zod')) as { z?: Zod; default?: Zod };
      const z = zodModule.z ?? zodModule.default ?? (zodModule as unknown as Zod);
      const work = r.workspace ? claudeSandbox(r.workspace) : null;
      const allowed = [...r.tools.map((t) => claudeToolName(t.name)), ...(work?.allowedTools ?? [])];
      const server = sdk.createSdkMcpServer({
        name: SERVER,
        version,
        alwaysLoad: true,
        tools: r.tools.map((t) =>
          sdk.tool(t.name, t.description, zodShape(z, t.inputSchema), async (args) => ({ content: [{ type: 'text', text: JSON.stringify(await t.run(args ?? {}, r.signal)) }] }), { annotations: { readOnlyHint: true } }),
        ),
      });
      const abortController = new AbortController();
      const abort = () => abortController.abort();
      r.signal.addEventListener('abort', abort, { once: true });
      let current = '';
      let last = '';
      // Usage (#295): each step's, by message id, until the result's per-model figures replace them.
      const steps = new Map<string, UsageReport>();
      let apiKeySource: unknown;
      let lastStep: UsageReport | null = null;
      // The message streaming now, from its message_start: the assistant messages carry only that event's usage, so
      // message_delta's final figures (a tool call's output tokens, say) are added to it here (#318, seen live).
      let streaming = null as Streaming | null;
      const step = (s: UsageReport | null) => {
        if (!s) return;
        const seen = steps.get(s.id);
        // One message streamed in pieces repeats its usage: the same id, so the highest of each figure.
        const merged = seen ? higherFigures(seen, s) : s;
        steps.set(s.id, merged);
        lastStep = merged;
        r.usage.report([...steps.values()]);
      };
      const settle = (m: Record<string, unknown>) => {
        const per = (m.modelUsage ?? {}) as Record<string, { provider?: unknown; contextWindow?: unknown }>;
        const first = Object.values(per)[0];
        const totals = m.subtype === 'success' ? claudeResultUsage(m, onPlan(apiKeySource, first?.provider, r.endpoint)) : [];
        // An error result may carry zeroed figures, so the steps seen stand instead.
        r.usage.report(totals.length ? totals : [...steps.values()]);
        const window = count(lastStep?.model ? per[lastStep.model]?.contextWindow : first?.contextWindow);
        if (lastStep && window) r.usage.context({ used: (lastStep.inputTokens ?? 0) + (lastStep.cachedInputTokens ?? 0) + (lastStep.cacheWriteTokens ?? 0) + (lastStep.outputTokens ?? 0), window });
      };
      const talk = claudeTalk(r.prompt, r.inbox);
      // The answer so far, once one came while a message was still on its way: what the run ends with if nothing follows it.
      let answered: string | null = null;
      let late: ReturnType<typeof setTimeout> | undefined;
      let gaveUp = false;
      try {
        const run = sdk.query({
          prompt: talk.stream,
          options: {
            pathToClaudeCodeExecutable: r.cli,
            ...(r.model ? { model: r.model } : {}),
            systemPrompt: r.system,
            // A prompt carries tracker text, and Claude Code opens any `@path` it finds in one and sends the file along,
            // with every tool off. Whoever can edit a ticket could have asked for ~/.ssh by name; now it is only a name.
            verbatimPrompts: true,
            tools: work?.tools ?? [],
            mcpServers: { [SERVER]: server },
            strictMcpConfig: true,
            allowedTools: allowed,
            ...(work ? { disallowedTools: work.disallowedTools, ...(work.sandbox ? { sandbox: work.sandbox } : {}) } : {}),
            permissionMode: 'dontAsk',
            settingSources: [],
            persistSession: false,
            includePartialMessages: true,
            // A task that builds and tests takes many more steps than a question; its time limit is the assignment's own.
            maxTurns: work ? 400 : 30,
            cwd: r.workDir,
            // A task's commands get none of Claude Code's own sign-in (an API key, Bedrock's and Vertex's credentials):
            // the network is open in its sandbox, so a key in a command's environment is a key it could send anywhere.
            env: { ...claudeEnv(r.env, r.endpoint, version), ...(work ? CLAUDE_TASK_ENV : {}) },
            abortController,
          },
        });
        const { claude_code_version: running } = await run.initializationResult();
        if (!takesPlainText(running)) {
          abort();
          throw new AgentError(
            `Claude didn't start: ${typeof running === 'string' ? `Claude Code ${running}` : 'this version of Claude Code'} can send files a work item names to the AI model.`,
            `Update Claude Code to ${OLDEST_CLAUDE} or later (run claude update), then try again. Nothing from the work item was sent.`,
          );
        }
        talk.begin();
        for await (const m of run) {
          // Stopped (the page's cancel): nothing more is read, whether or not the SDK has noticed yet.
          if (r.signal.aborted) throw new Error('The question was stopped.');
          r.onAlive?.();
          talk.heard(m);
          // Whatever follows a result, a turn has begun: it ends the run in its own time.
          if (m.type !== 'system' && m.type !== 'result') clearTimeout(late);
          if (m.type === 'system' && m.subtype === 'init') apiKeySource = m.apiKeySource;
          if (m.parent_tool_use_id) continue;
          if (m.type === 'stream_event') {
            const event = m.event as { type?: string; message?: Streaming; usage?: Record<string, unknown>; delta?: { type?: string; text?: string } };
            if (event.type === 'message_start') {
              current = '';
              streaming = event.message ?? null;
            } else if (event.type === 'message_delta' && event.usage && streaming) step(claudeStepUsage({ ...streaming, usage: { ...streaming.usage, ...event.usage } }));
            else if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
              current += event.delta.text ?? '';
              r.onText(current);
            }
          } else if (m.type === 'assistant') {
            const content = (m.message as { content?: unknown } | undefined)?.content;
            const t = textOf(content);
            if (t) last = t;
            // Claude Code's own tools, for the transcript; Toil UI's tools record themselves.
            if (r.onActivity && Array.isArray(content)) {
              for (const b of content as Array<{ type?: string; name?: unknown; input?: unknown }>) {
                const activity = b?.type === 'tool_use' ? claudeActivity(b) : null;
                if (activity) r.onActivity(activity);
              }
            }
            step(claudeStepUsage(m.message));
          } else if (m.type === 'result') {
            settle(m);
            // A failed sign-in still comes back as subtype success, with is_error set and the reason as its text.
            if (m.subtype === 'success' && m.is_error !== true && typeof m.result === 'string') {
              if (!talk.more(m)) return m.result || last;
              answered = m.result || last;
              r.onAnswer?.(answered);
              clearTimeout(late);
              late = setTimeout(() => ((gaveUp = true), abort()), CLAUDE_LATE_MS);
              continue;
            }
            if (m.subtype === 'success') throw new Error(`Claude Code answered with an error: ${typeof m.result === 'string' && m.result ? m.result : 'no message'}`);
            const errors = Array.isArray(m.errors) ? (m.errors as string[]).join('; ') : String(m.subtype);
            throw new Error(`Claude Code stopped without an answer (${errors}).`);
          }
        }
        return gaveUp && answered !== null ? answered : last;
      } catch (e) {
        // Only the wait for a late message was given up: the answer that came before it stands, and the message is missed.
        if (gaveUp && answered !== null && !r.signal.aborted) return answered;
        throw e;
      } finally {
        clearTimeout(late);
        talk.end();
        r.signal.removeEventListener('abort', abort);
      }
    },
  };
}
