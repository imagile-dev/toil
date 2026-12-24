/**
 * The Copilot adapter (#251): the GitHub Copilot SDK (`@github/copilot-sdk`,
 * an optional peer dependency) driving the Copilot CLI already on this
 * machine over stdio (`RuntimeConnection.forStdio({ path })`), so the SDK's
 * bundled runtime is never started. It signs in the way the CLI does (the
 * user's Copilot seat); Toil UI passes no token and stores none.
 *
 * Locked down: the session's tools are Toil UI's read tools and nothing else
 * (`availableTools` names only them, as `custom:<name>`), each marked
 * `skipPermission` because it only reads, and every other permission request
 * is rejected. The CLI gets an explicit environment, the allowlist in env.ts,
 * rather than inheriting Toil UI's. The system message is replaced with Toil UI's. Options checked
 * against the SDK's types.d.ts at 1.0.16.
 *
 * A person's message to a working run (#697) is sent with `mode: 'immediate'`, which steers the turn under way;
 * a `user.message` event carrying the id `send` returned says the agent has it. `sendAndWait` settles at the first
 * `session.idle` whatever was sent since, so a message still unread then is waited for apart. The interoffice
 * envelope comes back signed, for once.
 */

import type { InboxReader } from '../../src/assign/inbox.ts';
import type { PremiumQuota } from '../../src/model-usage.ts';
import type { Runtime, UsageReport } from './runtime.ts';

interface CopilotSession {
  on(event: string, handler: (e: { id?: string; agentId?: string; data?: Record<string, unknown> }) => void): () => void;
  /** Every session event, whatever its name (`session.on(handler)` at 1.0.16). */
  on(handler: (e: { type?: string; id?: string; data?: Record<string, unknown> }) => void): () => void;
  sendAndWait(options: { prompt: string }, timeout?: number): Promise<{ data?: { content?: string } } | undefined>;
  /** Resolves with the message's id once it is queued. */
  send(options: { prompt: string; mode?: 'enqueue' | 'immediate' }): Promise<string>;
  abort(): Promise<void>;
  disconnect(): Promise<void>;
}
interface CopilotClient {
  /** The server RPC; `account.getQuota` is experimental and may not be there. */
  rpc?: { account?: { getQuota?: (params: Record<string, unknown>) => Promise<unknown> } };
  start(): Promise<void>;
  stop(): Promise<Error[]>;
  createSession(config: Record<string, unknown>): Promise<CopilotSession>;
}
interface CopilotSdk {
  CopilotClient: new (options: Record<string, unknown>) => CopilotClient;
  RuntimeConnection: { forStdio(options: { path: string; env: Record<string, string> }): unknown };
  defineTool(name: string, config: Record<string, unknown>): unknown;
}

/** How long one question may take before the adapter gives up waiting (Bounds). */
export const COPILOT_TIMEOUT_MS = 10 * 60_000;

/** How long a run that has answered waits for a late message to be taken up, with nothing heard, before it ends without it. */
export const COPILOT_LATE_MS = 20_000;

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);

/**
 * One `assistant.usage` event as a report (#295): one model call, with its
 * tokens and `cost`, the premium-request multiplier the SDK bills it at. The
 * events are live only (never replayed on resume), so each is reported as it
 * arrives, by its own event id. There is never a dollar figure.
 */
export function copilotUsage(data: Record<string, unknown> | undefined, id: string): UsageReport {
  const d = data ?? {};
  const out: UsageReport = { id, model: typeof d.model === 'string' ? d.model : null, costSource: 'none' };
  // Copilot bills the multiplier once per prompt the person sent: only the call it initiated (`initiator` "user", or
  // absent) is charged, and the agent's own follow-up calls in the tool loop report the same `cost` but bill nothing,
  // as the session's `usage.getMetrics` totals show (#317, measured live). Counting every call overstated a question 3-6x.
  const billed = d.initiator === undefined || d.initiator === 'user';
  const figures = { inputTokens: count(d.inputTokens), cachedInputTokens: count(d.cacheReadTokens), cacheWriteTokens: count(d.cacheWriteTokens), outputTokens: count(d.outputTokens), premiumRequests: count(d.cost) === undefined ? undefined : billed ? count(d.cost) : 0 };
  for (const [k, v] of Object.entries(figures)) if (v !== undefined) (out as unknown as Record<string, number>)[k] = v;
  return out;
}

/** The premium-interactions snapshot from `account.getQuota` (experimental), or null when it has none. */
export function premiumQuota(result: unknown): PremiumQuota | null {
  const snap = (result as { quotaSnapshots?: Record<string, Record<string, unknown> | undefined> } | undefined)?.quotaSnapshots?.premium_interactions;
  if (!snap || typeof snap !== 'object') return null;
  const unlimited = snap.isUnlimitedEntitlement === true;
  const entitlement = count(snap.entitlementRequests) ?? null;
  const used = count(snap.usedRequests);
  return { unlimited, entitlement: unlimited ? null : entitlement, remaining: unlimited || entitlement === null || used === undefined ? null : Math.max(0, entitlement - used), resetDate: typeof snap.resetDate === 'string' ? snap.resetDate : null };
}

type Reply = { data?: { content?: string } } | undefined;

/** One run a person can write to: the prompt sent as ever, each message steered in as it arrives, and no end while one is still on its way. */
async function talked(session: CopilotSession, prompt: string, inbox: InboxReader, signal: AbortSignal, answered: (text: string) => void): Promise<Reply> {
  // Sent and not yet read, by the id `send` gave it; and the ids the session has named, since either may come first.
  const sent = new Map<string, string>();
  const named = new Set<string>();
  const run: { idle: boolean; over: boolean; sending: number; written: boolean; failed: Error | null; reply: Reply; wake: () => void } = { idle: false, over: false, sending: 0, written: false, failed: null, reply: undefined, wake: () => undefined };
  const settle = () => {
    for (const [message, id] of [...sent]) {
      if (!named.has(message)) continue;
      sent.delete(message);
      inbox.read([id]);
    }
  };
  const wake = () => run.wake();
  const offs = [
    session.on('user.message', (e) => {
      // Taken into the turn under way, or the first of a turn of its own: either way that turn's end is still to come.
      run.idle = false;
      if (typeof e.data?.messageId === 'string') named.add(e.data.messageId);
      settle();
      wake();
    }),
    session.on('assistant.message', (e) => {
      // A subagent's words are not the answer, as `sendAndWait` has it too.
      if (e.data?.content && !e.agentId) run.reply = e as Reply;
    }),
    session.on('session.idle', (e) => {
      if (e.agentId) return;
      run.idle = true;
      wake();
    }),
    session.on('session.error', (e) => {
      if (e.agentId) return;
      run.failed = new Error(String(e.data?.message ?? 'no message'));
      wake();
    }),
  ];
  let end!: () => void;
  const ended = new Promise<void>((done) => (end = done));
  const deliver = async () => {
    for (;;) {
      await Promise.race([inbox.arrived(), ended]);
      if (run.over) return;
      const taken = inbox.take();
      if (!taken.length) return;
      run.written = true;
      // One at a time, so messages arrive in the order they were written.
      for (const m of taken) {
        run.sending++;
        try {
          const id = await session.send({ prompt: m.text, mode: 'immediate' });
          if (typeof id === 'string' && id) sent.set(id, m.id);
          // No id to follow it by: the session took it, which is all it will say.
          else inbox.read([m.id]);
          settle();
        } catch {
          // It stays unread, so it is missed and the card says so; the run itself is no worse for it.
        } finally {
          run.sending--;
          wake();
        }
      }
    }
  };
  void deliver();
  signal.addEventListener('abort', wake, { once: true });
  try {
    const first = await session.sendAndWait({ prompt }, COPILOT_TIMEOUT_MS);
    if (!run.written && !inbox.waiting) return first;
    run.reply = run.reply ?? first;
    if (first?.data?.content) answered(first.data.content);
    const until = Date.now() + COPILOT_TIMEOUT_MS;
    // A message the turn ended before taking starts a turn of its own, and that one's end is the run's.
    while (!signal.aborted && !run.failed && (inbox.waiting || run.sending || sent.size || !run.idle)) {
      const left = run.idle ? COPILOT_LATE_MS : until - Date.now();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const heard = await Promise.race([new Promise<boolean>((done) => (run.wake = () => done(true))), new Promise<boolean>((done) => (timer = setTimeout(() => done(false), Math.max(0, left))))]);
      clearTimeout(timer);
      if (heard) continue;
      // Idle and nothing more came: the message is missed. Still at work after all this time: what it last said is no answer.
      if (run.idle) break;
      throw new Error(`no answer came within ${COPILOT_TIMEOUT_MS / 60_000} minutes of the last message`);
    }
    if (run.failed) throw run.failed;
    return run.reply;
  } finally {
    run.over = true;
    end();
    signal.removeEventListener('abort', wake);
    for (const off of offs) off();
  }
}

export function copilotRuntime(): Runtime {
  return {
    name: 'copilot',
    label: 'GitHub Copilot',
    package: '@github/copilot-sdk',
    command: 'copilot',
    cliLabel: 'the Copilot CLI',
    hears: 'now',
    // RuntimeConnection.forStdio runs a .js path with Node (client.js at 1.0.16), so npm's copilot.cmd resolves to its npm-loader.js.
    scripts: true,
    cliPackage: { name: '@github/copilot', script: 'npm-loader.js' },
    async run(module, r) {
      const sdk = module as CopilotSdk;
      const client = new sdk.CopilotClient({ connection: sdk.RuntimeConnection.forStdio({ path: r.cli, env: Object.fromEntries(Object.entries(r.env).filter((e): e is [string, string] => typeof e[1] === 'string')) }), workingDirectory: r.workDir, logLevel: 'error' });
      await client.start();
      try {
        const session = await client.createSession({
          ...(r.model ? { model: r.model } : {}),
          systemMessage: { mode: 'replace', content: r.system },
          tools: r.tools.map((t) =>
            sdk.defineTool(t.name, { description: t.description, parameters: t.inputSchema, skipPermission: true, handler: async (args: Record<string, unknown>) => JSON.stringify(await t.run(args ?? {}, r.signal)) }),
          ),
          availableTools: r.tools.map((t) => `custom:${t.name}`),
          streaming: true,
          onPermissionRequest: () => ({ kind: 'reject', feedback: 'Toil UI allows only its own read tools.' }),
        });
        let current = '';
        // Every session event is a sign of life (#708), as Claude and Codex report every SDK event (#688). Checked live
        // (14 Dec 2026, CLI 1.0.100, SDK 1.0.16): while Copilot reasons it sends assistant.reasoning_delta (paired with
        // assistant.streaming_delta), preceded by assistant.turn_start, session.usage_info and model.call_start — none of
        // them counted here before, so a reasoning spell over the quiet limit would have been stopped as silent. Some
        // names that run sent (model.turn_started, model.call_start) are not in the pinned SDK's types at all, so the
        // names are not enumerated: the generic subscription counts whatever arrives, including names not yet invented.
        session.on(() => r.onAlive?.());
        session.on('assistant.message_start', () => {
          r.onAlive?.();
          current = '';
        });
        session.on('assistant.message_delta', (e) => {
          current += String(e.data?.deltaContent ?? '');
          r.onText(current);
        });
        // Usage (#295): every model call's event, stored as it arrives, and the context window's fill.
        const calls: UsageReport[] = [];
        session.on('assistant.usage', (e) => {
          r.onAlive?.();
          calls.push(copilotUsage(e.data, `copilot:${e.id ?? `${r.runId}:${calls.length + 1}`}`));
          r.usage.report([...calls]);
        });
        session.on('session.usage_info', (e) => {
          const used = count(e.data?.currentTokens);
          const window = count(e.data?.tokenLimit);
          if (used !== undefined && window) r.usage.context({ used, window });
        });
        const abort = () => void session.abort();
        r.signal.addEventListener('abort', abort, { once: true });
        try {
          const reply = r.inbox ? await talked(session, r.prompt, r.inbox, r.signal, (t) => r.onAnswer?.(t)) : await session.sendAndWait({ prompt: r.prompt }, COPILOT_TIMEOUT_MS);
          if (r.signal.aborted) throw new Error('The question was stopped.');
          // The premium requests left, where the pinned SDK has the experimental call; its absence or failure costs the answer nothing.
          try {
            const account = client.rpc?.account;
            const quota = typeof account?.getQuota === 'function' ? premiumQuota(await account.getQuota({})) : null;
            if (quota) r.usage.quota(quota);
          } catch {
            // Experimental, so a refusal here only means no quota line under the answer.
          }
          return reply?.data?.content ?? current;
        } finally {
          r.signal.removeEventListener('abort', abort);
          await session.disconnect().catch(() => undefined);
        }
      } finally {
        await client.stop().catch(() => undefined);
      }
    },
  };
}
