/**
 * Talking with an agent (#697): its questions, answered one at a time, and the field to write to it. The board's speech
 * bubble (talk-bubble.tsx) and the agent's panel (drawer.tsx) both show these, so a question looks and works the same
 * wherever it is met, and what you have half typed in one is there in the other.
 *
 * Every Send is a person's press and does one thing the server already allows: `answer` and `interview` for what the
 * agent asked, `say` for anything else (`sayTo` says when, and what it does). A call that fails is said beside the field
 * it was sent from, with the words still in it. Nothing is kept waiting for a quorum.
 */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { Button, Label, TextArea, TextField, Tooltip, TooltipTrigger, type PressEvent } from 'react-aria-components';
import { AgentMark } from '../components/agent-mark.tsx';
import { ExternalLink } from '../components/external-link.tsx';
import { InfoTip } from '../components/help.tsx';
import { ArrowLeftIcon, ArrowUpIcon, EditIcon } from '../components/icons.tsx';
import { Cited } from '../components/items.tsx';
import { useData } from '../data.ts';
import { shortKey, sourceLabel } from '../format.ts';
import { HELP, helpHref } from '../help.ts';
import { leaveBehind } from '../motion.ts';
import { isSecondPress } from '../pressing.ts';
import { useAssignments } from './live.ts';
import { ADAPTER_NAME, MAX_INTERVIEW_ANSWER, MAX_SAID, sayTo, worksInCode, type Assignment, type InterviewAnswer, type InterviewQuestion } from './model.ts';
import { RefineSettingsButton } from './views.tsx';
import { matches } from '../shortcuts.ts';
import './talk.css';

/** The agent by name, for a sentence. */
export const whoIs = (a: Pick<Assignment, 'adapter'>) => (a.adapter ? ADAPTER_NAME[a.adapter] : 'The agent');

/** A button with what it does one hover or keyboard focus away, in the app's own tooltip: the sentence that used to sit beside it. */
export function Tipped({ tip, children }: { tip: string; children: ReactElement }) {
  return (
    <TooltipTrigger delay={300} closeDelay={150}>
      {children}
      <Tooltip className="help-tooltip" offset={6}>
        {tip}
      </Tooltip>
    </TooltipTrigger>
  );
}

/** A step that runs commands goes on under the yes it was started with, and its Send says so. */
const agreed = (a: Pick<Assignment, 'mode'>) => (worksInCode(a.mode) ? ', as you agreed before this run' : '');

/** One call at a time, and its failure in the server's own words. `after` runs once it worked, before the controls come back. */
export function useSend(after: () => unknown) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const send = async (run: () => Promise<unknown>, done?: () => void): Promise<boolean> => {
    setBusy(true);
    setFailed(null);
    try {
      await run();
      done?.();
      await after();
      return true;
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, failed, send };
}

/** One answer as it is being given: what was picked, and the person's own words, kept while they try the others. */
interface Draft {
  pick: 'choice' | 'own' | 'unknown' | null;
  choice: string;
  own: string;
}
const BLANK: Draft = { pick: null, choice: '', own: '' };

/** Half-given answers and half-typed messages, by assignment: they outlive the bubble and the panel, and go once they are sent, or with the page. */
const answering = new Map<string, { at: number; drafts: Draft[]; for: string }>();
const typing = new Map<string, string>();
export function resetTalk(): void {
  answering.clear();
  typing.clear();
}

/** What a question waits for, asked by a run that stopped on one (`ask`) or a Refine's round of them (`interview`). */
interface Round {
  kind: 'ask' | 'interview';
  questions: InterviewQuestion[];
}
/** The questions a run waits on, or null when it waits on none. */
export function roundOf(a: Pick<Assignment, 'ask' | 'interview'>): Round | null {
  if (a.interview && !a.interview.answers) return { kind: 'interview', questions: a.interview.questions };
  if (a.ask && !a.ask.answer) return { kind: 'ask', questions: [{ question: a.ask.question, why: '', suggestion: null, source: null, choices: a.ask.options }] };
  return null;
}

/** The answer a draft makes: the suggestion as it was is keeping it, anything else is the person's own words. */
export function answerOf(q: InterviewQuestion, d: Draft): InterviewAnswer | null {
  if (d.pick === 'unknown') return { kind: 'unknown', text: '' };
  const text = (d.pick === 'choice' ? d.choice : d.pick === 'own' ? d.own : '').trim();
  if (!text) return null;
  return q.suggestion && text === q.suggestion.trim() ? { kind: 'accept', text: q.suggestion } : { kind: 'edit', text };
}

/**
 * Where a suggestion came from, as a muted line under it: an item by its tracker and key, a link only where it leaves
 * for that tracker (principle 11); anything else (a file) as code.
 */
function SourceLine({ source }: { source: string }) {
  const { byId } = useData();
  const line = (body: ReactNode) => (
    <p className="note talk-source" data-interview-source="">
      From {body}
    </p>
  );
  // Items cited as in the agent's prose, one or several.
  if (/\[\[[^\]]+\]\]/.test(source)) return line(<Cited text={source} chips />);
  // Else an item's id first, with or without a few words of the agent's own after it.
  const [, id = source, rest = ''] = /^(\S+?)[,;:]?(\s[\s\S]*)?$/.exec(source) ?? [];
  const it = byId.get(id);
  if (!it && !/^[a-z][\w-]*:[^\s/]+$/i.test(source)) return line(<code className="any-break">{source}</code>);
  const name = it ? `${sourceLabel(it.source.area)} ${shortKey(it)}` : source.slice(source.indexOf(':') + 1);
  return line(
    <>
      {it?.url ? <ExternalLink href={it.url}>{name}</ExternalLink> : name}
      {it && rest}
    </>,
  );
}

/** A Refine's (i): what answering does, the docs, and the way to how Refine asks (principle 13). */
function RoundTip() {
  const t = HELP['refine-interview'];
  return (
    <InfoTip label={t.title} tip={t.text} triggerProps={{ 'data-help': 'refine-interview' }}>
      <p>{t.text}</p>
      <p>
        <ExternalLink href={helpHref(t)}>
          Read more<span className="sr-only"> about {t.title} in the docs</span>
        </ExternalLink>
      </p>
      <p>
        <RefineSettingsButton />
      </p>
    </InfoTip>
  );
}

/**
 * What the agent asked, one question at a time: its suggested answers as buttons, "I don't know", and a field for your
 * own words. A pressed answer goes on to the next question; the last one waits for Send, which sends them all.
 */
export function Questions({ a, onSent }: { a: Assignment; /** Read the run again: it has just started afresh with the answers. */ onSent: () => unknown }) {
  const { assignments: api } = useData();
  const round = roundOf(a)!;
  const { questions, kind } = round;
  const who = whoIs(a);
  const { busy, failed, send } = useSend(onSent);
  // A round's drafts are for its own questions: a second round of the same run starts blank.
  const round_ = questions.map((q) => q.question).join('\n');
  const kept = answering.get(a.id);
  const [state, setState] = useState(() => (kept?.for === round_ ? kept : { at: 0, drafts: questions.map(() => BLANK), for: round_ }));
  const keep = (next: typeof state) => {
    answering.set(a.id, next);
    setState(next);
  };
  const at = Math.min(state.at, questions.length - 1);
  const q = questions[at]!;
  const d = state.drafts[at] ?? BLANK;
  const last = at === questions.length - 1;
  const answers = questions.map((x, i) => answerOf(x, state.drafts[i] ?? BLANK));
  const tooLong = answers.some((x) => (x?.text.length ?? 0) > MAX_INTERVIEW_ANSWER);
  const canSend = kind === 'ask' ? Boolean(api?.answer) : Boolean(api?.interview);

  // The next question is read out and is where the keyboard goes on from; the first is not, so opening keeps the focus it chose.
  const heading = useRef<HTMLHeadingElement>(null);
  const asked = useRef(at);
  useEffect(() => {
    if (asked.current === at) return;
    asked.current = at;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView?.({ block: 'nearest' });
  }, [at]);

  // The question answered goes out one side, with what was picked marked on it, as the next comes in from the other.
  const form = useRef<HTMLFormElement>(null);
  const ask = useRef<HTMLDivElement>(null);
  const turned = useRef<{ el: HTMLElement; at: DOMRect; picked: Element | null; on: boolean } | null>(null);
  // Which side this question came in from, for as long as it is up: taken off again, it would come in a second time.
  const from = useRef<'next' | 'back' | undefined>(undefined);
  useLayoutEffect(() => {
    const was = turned.current;
    turned.current = null;
    if (!was || !form.current) return;
    was.picked?.setAttribute('aria-pressed', 'true');
    leaveBehind(was.el, was.at, form.current, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: `${was.on ? -12 : 12}px 0` }], 140);
  }, [at]);

  const go = (to: number, drafts = state.drafts, picked: Element | null = null) => {
    if (to !== at && ask.current) turned.current = { el: ask.current, at: ask.current.getBoundingClientRect(), picked, on: to > at };
    if (to !== at) from.current = to > at ? 'next' : 'back';
    keep({ ...state, drafts, at: to });
  };
  const change = (next: Partial<Draft>, on?: PressEvent) => {
    // The second press of a double press was meant for the question that has just gone.
    if (on && isSecondPress(on)) return;
    const drafts = questions.map((_, i) => (i === at ? { ...d, ...next } : (state.drafts[i] ?? BLANK)));
    go(on && !last ? at + 1 : at, drafts, on?.target ?? null);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !answers[at]) return;
    if (!last) return go(at + 1);
    if (!canSend || tooLong) return;
    const missing = answers.findIndex((x) => x === null);
    if (missing >= 0) return go(missing);
    const all = answers as InterviewAnswer[];
    void send(
      () => (kind === 'ask' ? api!.answer!(a.id, all[0]!.kind === 'unknown' ? "I don't know." : all[0]!.text) : api!.interview!(a.id, all)),
      () => answering.delete(a.id),
    );
  };
  // Enter goes on, as it does in a chat; Shift and Enter is a new line.
  const onKeyDown = (e: KeyboardEvent) => {
    if (!matches('talkSend', e) || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.closest('form')?.requestSubmit();
  };

  const offered = [...(q.suggestion ? [q.suggestion] : []), ...q.choices.filter((c) => c !== q.suggestion)];
  const id = `talk-q-${a.id}`;
  return (
    <form className="talk-questions" ref={form} onSubmit={submit} aria-labelledby={id} data-agent-questions={kind} data-question={at} noValidate>
      <div className="talk-ask" key={at} ref={ask} data-from={from.current}>
        <h3 id={id} ref={heading} tabIndex={-1} className="talk-ask__question">
          <Cited text={q.question} chips />
        </h3>
        {q.why && (
          <InfoTip label={`why question ${at + 1} is asked`} tip={q.why} placement="bottom end" triggerProps={{ 'data-interview-why': String(at) }}>
            <p>{q.why}</p>
          </InfoTip>
        )}
        <div className="talk-choices" role="group" aria-label="Answers to pick from">
          {offered.map((c) => {
            const suggested = c === q.suggestion;
            const on = d.pick === 'choice' && d.choice === c;
            return (
              <div key={c} className="talk-choice-row">
                <Button className="btn talk-choice" aria-pressed={on} isDisabled={busy} onPress={(e) => change({ pick: 'choice', choice: c }, e)} data-talk-choice={suggested ? 'suggested' : ''}>
                  <span className="talk-choice__text">
                    <Cited text={c} />
                  </span>
                  {suggested && offered.length > 1 && <span className="talk-choice__note">Suggested</span>}
                </Button>
                {suggested && (
                  <Button className="btn btn--quiet talk-choice__edit" aria-label="Change the wording of the suggested answer" isDisabled={busy} onPress={() => (change({ pick: 'own', own: c }), requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>(`[data-talk-own="${CSS.escape(a.id)}"]`)?.focus()))} data-talk-edit="">
                    <EditIcon size={18} />
                  </Button>
                )}
              </div>
            );
          })}
          {q.suggestion && q.source && <SourceLine source={q.source} />}
          <Button className="btn talk-choice talk-choice--unknown" aria-pressed={d.pick === 'unknown'} isDisabled={busy} onPress={(e) => change({ pick: 'unknown' }, e)} data-talk-unknown="">
            I don't know
          </Button>
        </div>
        <TextField className="field-text field-text--area talk-field" value={d.own} onChange={(v) => change({ own: v, pick: v.trim() ? 'own' : d.pick === 'own' ? null : d.pick })} isDisabled={busy}>
          <Label>{offered.length ? 'Or in your own words' : 'Your answer'}</Label>
          <TextArea rows={1} onKeyDown={onKeyDown} data-talk-own={a.id} data-picked={d.pick === 'own' || undefined} />
        </TextField>
      </div>
      {tooLong && <p className="failure">An answer is at most {MAX_INTERVIEW_ANSWER.toLocaleString('en-US')} characters.</p>}
      {failed && (
        <p className="failure" role="alert" data-talk-failed="">
          {failed}
        </p>
      )}
      {!canSend && <p className="failure">This Toil UI can't send an answer.</p>}
      <div className="talk-foot">
        {at > 0 && (
          <Button className="btn btn--quiet" onPress={() => go(at - 1)} isDisabled={busy} data-talk-back="">
            <ArrowLeftIcon size={16} /> Back
          </Button>
        )}
        {questions.length > 1 && (
          <span className="talk-count" data-talk-count="">
            {at + 1} of {questions.length}
          </span>
        )}
        {kind === 'interview' && <RoundTip />}
        {last ? (
          <Tipped tip={`Sending ${questions.length > 1 ? 'your answers' : 'your answer'} starts ${who} again${agreed(a)}.`}>
            <Button type="submit" className="btn btn--accent talk-go" isDisabled={busy || !answers[at] || !canSend || tooLong} data-talk-send="">
              <AgentMark />
              {busy ? 'Sending…' : 'Send'}
            </Button>
          </Tipped>
        ) : (
          <Button type="submit" className="btn talk-go" isDisabled={busy || !answers[at]} data-talk-next="">
            Next
          </Button>
        )}
      </div>
    </form>
  );
}

/** What writing to the agent is for, by what it does (`sayTo`), and what to know before pressing Send. */
const SAY = {
  now: { label: (who: string) => `Tell ${who} something`, tip: (who: string, _: string) => `${who} gets it while it works.` },
  change: { label: () => 'Ask for a change', tip: (who: string, yes: string) => `Starts ${who} again to make the change${yes}. What it made stays until the new version is ready.` },
  retry: { label: () => 'Try again, and…', tip: (who: string, yes: string) => `Starts ${who} again, with what you write${yes}.` },
} as const;

/** The field to write to the agent, or nothing where the run takes no message now. */
export function SayField({ a, onSent }: { a: Assignment; onSent: () => unknown }) {
  const { assignments: api } = useData();
  const { list } = useAssignments(a.toilProject);
  const { busy, failed, send } = useSend(onSent);
  const [text, setDraft] = useState(() => typing.get(a.id) ?? '');
  const to = sayTo(a);
  if (!api?.say || 'refused' in to) return null;
  const who = whoIs(a);
  const { label, tip } = SAY[to.does];
  const setText = (v: string) => {
    if (v) typing.set(a.id, v);
    else typing.delete(a.id);
    setDraft(v);
  };
  const words = text.trim();
  const over = words.length - MAX_SAID;
  const off = busy || !words || over > 0;
  // Said before it is sent: an agent that only hears between turns will not answer at once.
  const later = to.does === 'now' && list?.adapters.find((x) => x.name === a.adapter)?.hears === 'turn';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Only what was sent goes: the next message may be half typed by the time this one has arrived.
    if (!off) void send(() => api.say!(a.id, words), () => (typing.get(a.id) ?? '').trim() === words && setText(''));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!matches('talkSend', e) || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.closest('form')?.requestSubmit();
  };
  return (
    <form className="talk-say" onSubmit={submit} data-agent-say={to.does} noValidate>
      {failed && (
        <p className="failure" role="alert" data-talk-failed="">
          {failed}
        </p>
      )}
      {over > 0 && <p className="failure">That is {over.toLocaleString('en-US')} characters too long.</p>}
      <div className="talk-say__row">
        <TextField className="field-text field-text--area talk-field" value={text} onChange={setText} aria-label={label(who)}>
          <TextArea rows={1} placeholder={`${label(who)}${to.does === 'retry' ? '' : '…'}`} onKeyDown={onKeyDown} data-talk-say="" />
        </TextField>
        <Tipped tip={tip(who, agreed(a))}>
          <Button type="submit" className="btn btn--accent talk-say__send" isDisabled={off} data-talk-send="">
            {to.does === 'now' ? <ArrowUpIcon size={18} /> : <AgentMark />}
            {busy ? 'Sending…' : 'Send'}
          </Button>
        </Tipped>
      </div>
      {later && <p className="note talk-say__note">{who} reads messages at its next pause.</p>}
    </form>
  );
}
