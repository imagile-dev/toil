/**
 * The agent's settings, in the Settings view (#251): which adapter answers
 * (Claude, GitHub Copilot or Codex, or none), the model, the CLI's path and,
 * for Claude, the endpoint (the Anthropic API, Bedrock, Foundry or Vertex).
 * Each adapter is a card with its own worker (#697): picking one makes it the
 * default, its state is a word on it, and the one thing it needs (Install) is
 * its button. Whether its SDK is installed beside Toil UI and which CLI it
 * would start are one fold below them all. The server keeps the choice in
 * `~/.toil-ui/agent.json`, never in toil's config, and there is no field for
 * a key: each SDK signs in the way its own CLI does. A form with one blank
 * left deliberately out. Each adapter keeps its own model (#344), which the
 * chat's switcher uses, and a missing SDK installs in one press from the
 * card itself (agent-install.tsx's dialog).
 *
 * Below it, the person's own words (#283): general instructions for every
 * answer, and a custom voice that replaces the theme's while "Themed agent
 * voice" is on, each up to 4,000 characters, with "Show the full prompt" to
 * see exactly what the agent is sent. The preview shows the same card with
 * saving off, and composes the prompt in the page from the same function the
 * server uses (server/agents/prompts.ts).
 */

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button, Input, Label, Radio, RadioGroup, TextArea, TextField } from 'react-aria-components';
import type { AdapterStatus, AgentSettings, AgentSettingsClient, AgentStatus } from './server-client.ts';
import { Card } from './components/layout.tsx';
import { Failed } from './components/empty.tsx';
import { Loader } from './moments/Moments.tsx';
import { Help } from './components/help.tsx';
import type { AskStyle } from './agent.ts';
import { MAX_INSTRUCTIONS, systemPrompt } from '../server/agents/prompts.ts';
import { promptStyle } from '../server/agents/voices.ts';
import { useTheme, useThemeChoiceContext, voiceOn } from './theme-context.ts';
import { SAMPLE_AS_OF as FIXTURE_NOW } from './fixtures/now.ts';
import { INSTALL_NOTE, InstallDialog, fixText, helperState, needsInstall, statusLines, STATE_WORD } from './agent-install.tsx';
import { usePlain } from './plain-words.ts';
import { SAMPLE_ADAPTER_STATUS } from './fixtures/agent-status.ts';
import { homeText } from './home-path.ts';
import { SummaryChevron } from './components/disclosure.tsx';
import { AgentCards } from './components/agent-card.tsx';

const ENDPOINT_LABEL: Record<string, string> = { anthropic: 'Anthropic API', bedrock: 'Amazon Bedrock', foundry: 'Microsoft Foundry', vertex: 'Google Vertex AI' };

export interface AgentSettingsPanelProps {
  client: AgentSettingsClient;
  /** A toil project to show the full prompt for: the first one toil lists, when there is one. */
  toilProject?: string;
  /** The choice was saved: the pane's starters and answers come from it from now on. */
  onChange?: (status: AgentStatus) => void;
}

export function AgentSettingsPanel({ client, onChange, toilProject }: AgentSettingsPanelProps) {
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [form, setForm] = useState<AgentSettings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [installing, setInstalling] = useState<AdapterStatus | null>(null);
  const [attempt, setAttempt] = useState(0);
  const plain = usePlain();

  useEffect(() => {
    let live = true;
    client.status().then(
      (s) => {
        if (!live) return;
        setStatus(s);
        setForm(s.settings);
      },
      (e: unknown) => live && setProblem(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [client, attempt]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setSaved('');
    try {
      const next = await client.save({ ...form, endpoint: form.adapter === 'claude' ? form.endpoint : null, instructions: (form.instructions ?? '').trim() || null, voice: (form.voice ?? '').trim() || null });
      setStatus(next);
      setForm(next.settings);
      setProblem(null);
      setSaved(next.settings.adapter === 'none' ? 'Saved: no AI agent answers.' : `Saved: ${next.adapters.find((a) => a.name === next.settings.adapter)?.label ?? next.settings.adapter} answers from the next question, with your instructions.`);
      onChange?.(next);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  /**
   * After an install: the status again, so the radio rows see the new SDK. No
   * onChange: the chosen agent is the same, and onChange remounts the App,
   * which would close the dialog before its result is read. The chat asks for
   * the adapters each time it opens, so its switcher sees the SDK anyway.
   */
  const installed = async () => {
    try {
      const next = await client.status();
      setStatus(next);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  };
  type Named = Exclude<AgentSettings['adapter'], 'none'>;
  const modelFor = (f: AgentSettings, name: Named) => (f.adapter === name ? f.model : (f.models[name] ?? null));
  const setModel = (f: AgentSettings, name: Named, v: string) => {
    const value = v || null;
    const models = { ...f.models };
    if (value) models[name] = value;
    else delete models[name];
    setForm({ ...f, models, ...(f.adapter === name ? { model: value } : {}) });
  };
  return (
    <>
    <form className="agent-form" onSubmit={submit}>
    <Card as="section" className="panel" aria-labelledby="agent-settings">
      <h2>
        <span id="agent-settings">{plain.pw('Agent', 'Your AI agents')}</span> <Help topic="agent" />
      </h2>
      <p className="note">{plain.text('Each runs on the subscription you already have. Toil UI stores no keys, and the agent changes nothing in your tools: a change it suggests comes back as a proposal for you to apply.')}</p>
      {status?.problem && <p className="failure">{homeText(status.problem)}</p>}
      {problem && status && (
        <p role="alert" className="failure">
          {problem}
        </p>
      )}
      {!status || !form ? (
        problem ? <Failed message={<>The AI agent settings didn't load: {problem}</>} retry={() => (setProblem(null), setAttempt((n) => n + 1))} /> : <Loader size="panel" message="Reading the AI agent settings…" />
      ) : (
        <>
          <DefaultAgent
            adapters={status.adapters}
            value={form.adapter}
            onChange={(adapter) => {
              // Each adapter's own model and CLI path come with it (#344).
              setForm({ ...form, adapter, model: adapter === 'none' ? null : (form.models[adapter] ?? null), cliPath: adapter === 'none' ? null : (form.cliPaths[adapter] ?? null) });
            }}
            onInstall={setInstalling}
          />
          <details className="agent-advanced" data-advanced="">
            <summary><SummaryChevron />Advanced: models and where each agent runs</summary>
            <fieldset className="agent-models">
              <legend>Models, each empty for its program's default</legend>
              <p className="note">Each one runs with its own model, whether it answers by default, in a chat switched to it, or on a run you sent it.</p>
              {status.adapters.map((a) => (
                <TextField key={a.name} className="field-text" value={modelFor(form, a.name) ?? ''} onChange={(v) => setModel(form, a.name, v)}>
                  <Label>{a.label}'s model</Label>
                  <Input spellCheck={false} autoComplete="off" />
                </TextField>
              ))}
            </fieldset>
            {form.adapter !== 'none' && (
              <TextField className="field-text" value={form.cliPath ?? ''} onChange={(v) => setForm({ ...form, cliPath: v || null, cliPaths: { ...form.cliPaths, [form.adapter as Named]: v || undefined } })}>
                <Label>{status.adapters.find((a) => a.name === form.adapter)?.label ?? form.adapter}'s program location (empty to find it automatically)</Label>
                <Input spellCheck={false} autoComplete="off" />
              </TextField>
            )}
            {form.adapter === 'claude' && (
              <RadioGroup className="shells" orientation="horizontal" value={form.endpoint ?? ''} onChange={(v) => setForm({ ...form, endpoint: (v || null) as AgentSettings['endpoint'] })}>
                <Label className="agent-label">Endpoint</Label>
                <Radio value="" className="shell-choice">
                  Claude Code's default
                </Radio>
                {(status.adapters.find((a) => a.name === 'claude')?.endpoints ?? []).map((e) => (
                  <Radio key={e} value={e} className="shell-choice">
                    {ENDPOINT_LABEL[e] ?? e}
                  </Radio>
                ))}
              </RadioGroup>
            )}
            {form.adapter === 'claude' && form.endpoint && form.endpoint !== 'anthropic' && (
              <p className="note">Claude Code reads that cloud's own region and credentials from its environment, as it does on its own; Toil UI sets only the switch.</p>
            )}
          </details>
        </>
      )}
    </Card>
    {status && form && (
      <>
        <InstructionsCard
          value={{ instructions: form.instructions, voice: form.voice }}
          onChange={(w) => {
            setForm({ ...form, ...w });
            setSaved('');
          }}
          saved={status.settings}
          toilProject={toilProject ?? null}
          prompt={(style) => client.prompt(toilProject, style)}
        />
        <div className="proposal-actions">
          <Button type="submit" className="btn btn--accent" isDisabled={busy}>
            Save
          </Button>
          <span className="note" role="status">
            {saved}
          </span>
        </div>
      </>
    )}
    </form>
    {installing && <InstallDialog adapter={installing} plan={installing.install} client={client} onClose={() => setInstalling(null)} onInstalled={() => void installed()} />}
    </>
  );
}

/**
 * The agents side by side, each its own worker, its name, its state in a word and the one thing it needs (#697). Picking
 * one makes it the default. What stops an installed one from starting stays on screen, under the cards (principle 4); the
 * rest about each is in one fold, for whoever sets it up. The staff photo board, minus the one who left in March.
 */
function DefaultAgent({ adapters, value, onChange, onInstall }: { adapters: readonly AdapterStatus[]; value: AgentSettings['adapter']; onChange: (name: AgentSettings['adapter']) => void; onInstall: (a: AdapterStatus) => void }) {
  const stuck = adapters.filter((a) => helperState(a) === 'fix');
  return (
    <>
      <AgentCards
        hideLabel
        label="Which AI agent answers"
        value={value}
        onChange={(v) => onChange(v as AgentSettings['adapter'])}
        cards={[
          ...adapters.map((a) => ({ id: a.name, label: a.label, adapter: a.name, state: helperState(a), line: STATE_WORD[helperState(a)], ...(needsInstall(a) ? { onInstall: () => onInstall(a) } : {}), attrs: { 'data-adapter': a.name } })),
          { id: 'none', label: 'None', adapter: null, line: 'Dashboards only' },
        ]}
      />
      {stuck.map((a) => (
        <p key={a.name} className="assign-warn" data-needs-fix={a.name}>
          <strong>{a.label}:</strong> {fixText(a)}
        </p>
      ))}
      {adapters.some(needsInstall) && (
        <p className="note" data-install-note="">
          {INSTALL_NOTE}
        </p>
      )}
      {adapters.length > 0 && (
        <details className="agent-details" data-agent-details="">
          <summary>
            <SummaryChevron />
            Details for whoever sets it up
          </summary>
          {adapters.map((a) => (
            <p key={a.name} className="note" data-details-for={a.name}>
              {statusLines(a).join(' ')}
            </p>
          ))}
        </details>
      )}
    </>
  );
}

/** What the preview shows instead: the same cards over the sample's agents, where picking one saves nothing. */
export function AgentSettingsPreview() {
  const plain = usePlain();
  const [adapter, setAdapter] = useState<AgentSettings['adapter']>('codex');
  const [installing, setInstalling] = useState<AdapterStatus | null>(null);
  return (
    <>
      <Card as="section" className="panel" aria-labelledby="agent-settings">
        <h2>
          <span id="agent-settings">{plain.pw('Agent', 'Your AI agents')}</span> <Help topic="agent" />
        </h2>
        <p className="note">
          {plain.text('This sample answers from a script. On your own computer, Toil UI answers with the agent you choose here. It uses your own sign-in, and Toil UI never keeps a password or key.')}
        </p>
        <DefaultAgent adapters={SAMPLE_ADAPTER_STATUS} value={adapter} onChange={setAdapter} onInstall={setInstalling} />
      </Card>
      {installing && <InstallDialog adapter={installing} plan={installing.install} client={null} onClose={() => setInstalling(null)} onInstalled={() => undefined} />}
      <PreviewInstructions />
    </>
  );
}

type Words = Pick<AgentSettings, 'instructions' | 'voice'>;

/** The preview's copy of the card: it composes the prompt from what is typed, and saves nothing. */
function PreviewInstructions() {
  const [words, setWords] = useState<Words>({ instructions: null, voice: null });
  return (
    <InstructionsCard
      value={words}
      onChange={setWords}
      toilProject="card-payments"
      disabled="This is the preview, so nothing is saved."
      prompt={async (style, draft) => systemPrompt('card-payments', FIXTURE_NOW, promptStyle(style, draft))}
    />
  );
}

/**
 * General instructions and a custom voice (#283), with a counter each and
 * "Show the full prompt". They have no Save of their own: they are part of the
 * AI agent form and go with its one Save. `prompt` returns what the agent is
 * sent in the page's theme; the local app asks the server, which uses what was
 * saved (`saved`), and the preview composes it from what is typed.
 */
export function InstructionsCard({ value, onChange, saved, prompt, disabled, toilProject }: { value: Words; onChange: (words: Words) => void; saved?: Words; prompt: (style: AskStyle, draft: Words) => Promise<string>; disabled?: string; toilProject: string | null }) {
  const theme = useTheme();
  const choice = useThemeChoiceContext();
  const style: AskStyle = { theme: theme.name, voice: voiceOn(theme, choice) };
  const instructions = value.instructions ?? '';
  const voice = value.voice ?? '';
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const promptId = useId();
  const [more, setMore] = useState(Boolean(instructions || voice));
  const draft: Words = { instructions: instructions.trim() || null, voice: voice.trim() || null };
  const dirty = saved !== undefined && ((saved.instructions ?? '') !== instructions.trim() || (saved.voice ?? '') !== voice.trim());
  // An open prompt follows what it shows: the theme on screen and, where nothing is saved (the preview), what is typed.
  const open = useRef(false);
  open.current = shown !== null;
  const live = saved ? '' : `${draft.instructions ?? ''}\u0000${draft.voice ?? ''}`;
  useEffect(() => {
    if (!open.current) return;
    let current = true;
    prompt(style, draft).then(
      (text) => current && setShown(text),
      () => current && setShown(null),
    );
    return () => {
      current = false;
    };
    // prompt and draft are new each render; what the prompt depends on is the theme, the switch and the typed text.
  }, [style.theme, style.voice, live]);

  const toggle = async () => {
    if (shown !== null) return setShown(null);
    try {
      setShown(await prompt(style, draft));
      setProblem(null);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    }
  };

  // One sentence, for the state it's in: in use, waiting on the switch, or not usable in this theme.
  const voiceHint = !theme.voice
    ? `${theme.label} has no voice, so this isn't used; pick a game theme to use it.`
    : style.voice
      ? `Replaces ${theme.label}'s voice.`
      : 'Used only when Themed agent voice is on (Settings, Appearance).';

  return (
    <Card as="section" className="panel instructions" aria-labelledby="agent-instructions">
      <h2 id="agent-instructions">Instructions</h2>
      <p className="note">
        Added to every answer. Toil's rules still apply, and instructions can't widen what the AI agent can do.
      </p>
      {disabled && <p className="config-off">{disabled}</p>}
      {problem && (
        <p role="alert" className="failure">
          {problem}
        </p>
      )}
      {/* Most people never write either, so the two boxes are a step in, and open where there is something in them. */}
      <details className="agent-advanced" data-instructions-more="" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
        <summary>
          <SummaryChevron />
          More options
        </summary>
        <Counted label="General instructions" hint="For example: answer in British English, or lead with risks." value={instructions} onChange={(v) => onChange({ ...value, instructions: v })} />
        <Counted label="Custom voice" hint={voiceHint} value={voice} onChange={(v) => onChange({ ...value, voice: v })} />
      </details>
      <div className="proposal-actions">
        <Button className="btn" onPress={() => void toggle()} aria-expanded={shown !== null} aria-controls={shown !== null ? promptId : undefined} data-full-prompt="">
          {shown !== null ? 'Hide the full prompt' : 'Show the full prompt'}
        </Button>
      </div>
      {shown !== null && (
        <div className="full-prompt">
          <p className="note">
            {saved
              ? `What the AI agent is sent now, in this theme, for a question about ${toilProject ?? 'a Toil project'}.${dirty ? ' Your unsaved changes are not in it until you save.' : ''}`
              : `What the AI agent would be sent in this theme, for the sample Toil project ${toilProject ?? 'card-payments'}.`}
          </p>
          <pre id={promptId} className="full-prompt__text" tabIndex={0} role="region" aria-label="The full prompt" data-scroller="">
            {shown}
          </pre>
        </div>
      )}
    </Card>
  );
}

/** A labelled text area with a visible count of its characters against the limit. */
function Counted({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <TextField className="field-text field-text--area" value={value} onChange={onChange} maxLength={MAX_INSTRUCTIONS} aria-describedby={`${id}-hint ${id}-count`}>
      <Label>{label}</Label>
      <TextArea rows={4} spellCheck />
      <span className="note" id={`${id}-hint`}>
        {hint}
      </span>
      <span className="note counter" id={`${id}-count`}>
        {value.length.toLocaleString('en-GB')} of {MAX_INSTRUCTIONS.toLocaleString('en-GB')} characters
      </span>
    </TextField>
  );
}
