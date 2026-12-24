/**
 * What an agent did, as a person reads it (#697): each line of its transcript becomes one short plain line with a small
 * picture of its kind (it read, ran, changed or said something, or you did), a command in code type with what it
 * printed one press away. The speech bubble on the board shows the last few, the agent's panel all of them, and
 * `SessionView` the transcript itself, word for word, for anybody who would rather read that.
 *
 * Nothing is left out quietly: a line that only tells Toil UI how the run goes (the agent's own `progress` call, which
 * its "Now: …" says as well) is not a step, and everything else is, down to the lines nobody would have minuted.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { ArrowDownIcon, CheckIcon, CloseIcon, EditIcon, ErrorIcon, Icon, InfoIcon, type IconProps } from '../components/icons.tsx';
import { SummaryChevron } from '../components/disclosure.tsx';
import { Cited } from '../components/items.tsx';
import { useData } from '../data.ts';
import { dateTime, shortKey, sourceLabel, timeOnDay } from '../format.ts';
import { homeText } from '../home-path.ts';
import { commandActivity, unwrapped } from '../pixel/where.ts';
import { toolWords } from '../tool-words.ts';
import type { Assignment, Said, TranscriptEntry } from './model.ts';
import './talk.css';

export type StepKind = 'read' | 'ran' | 'changed' | 'said' | 'reply' | 'you' | 'made' | 'note' | 'failed';
export interface Step {
  kind: StepKind;
  text: string;
  /** The command or the file, in code type. */
  code?: string;
  /** What it printed or was handed, one press away. */
  detail?: string;
  /** A command that ended with an error: said in the line, and drawn as one. */
  bad?: boolean;
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PAST: Record<string, string> = { reading: 'Read', looking: 'Looked', searching: 'Searched', checking: 'Checked', drawing: 'Drew', counting: 'Counted' };
/** "reading the ticket", which is what it is doing, as what it did: "Read the ticket". */
const did = (doing: string) => upper(doing.replace(/^\w+/, (w) => PAST[w] ?? w));
/** The agent's calls that tell Toil UI how the run goes; what they said has a line of its own. */
const OWN_CALL = /^(?:progress|ask|interview|finish)$/;

function inputOf(detail: string | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse((detail ?? '').split('\n')[0] ?? '');
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    // A detail that isn't JSON names nothing to read.
    return {};
  }
}

/** One transcript line as a step, or null for one that says nothing another line doesn't. */
export function stepOf(t: Pick<TranscriptEntry, 'kind' | 'title' | 'detail'>, name: (id: string) => string = (id) => id): Step | null {
  const detail = t.detail ? { detail: t.detail } : {};
  if (t.kind === 'you') return { kind: 'you', text: t.title };
  if (t.kind === 'error') return { kind: 'failed', text: homeText(t.title), ...(t.detail ? { detail: homeText(t.detail) } : {}) };
  if (t.kind === 'note') return { kind: 'note', text: homeText(t.title), ...(t.detail ? { detail: homeText(t.detail) } : {}) };
  if (t.kind === 'proposal') return { kind: 'made', text: t.title, ...detail };
  if (t.kind === 'prompt') return { kind: 'note', text: t.title, ...detail };
  // An answer to you is what it said, in full; what it wrote up at the end is long, so that is a press away.
  if (t.kind === 'text') return t.title === 'The agent replied' && t.detail ? { kind: 'reply', text: t.detail } : { kind: 'said', text: t.title, ...detail };
  if (t.kind === 'tool') {
    const [, how, tool = ''] = /^(Called|Tool failed): (.+)$/.exec(t.title) ?? [];
    if (!how) return { kind: 'read', text: t.title, ...detail };
    if (OWN_CALL.test(tool) && how === 'Called') return null;
    const input = inputOf(t.detail);
    const id = typeof input.id === 'string' ? input.id : typeof input.item === 'string' ? input.item : null;
    const path = typeof input.path === 'string' ? input.path : null;
    const doing = /^code_/.test(tool) ? (tool === 'code_search' ? 'searching the code' : 'reading the code') : id && /^(?:owi|readiness)_get$/.test(tool) ? `reading ${name(id)}` : id && tool === 'pr_query' ? `reading the code reviews linked to ${name(id)}` : id && tool === 'owi_similar' ? `looking for items like ${name(id)}` : toolWords(tool).doing;
    if (how === 'Tool failed') return { kind: 'failed', text: `${upper(doing)} didn't work`, ...detail };
    // What it handed the tool is Toil UI's plumbing, and the full session has it.
    return { kind: 'read', text: did(doing), ...(path ? { code: path } : {}) };
  }
  const now = /^Now: ([\s\S]+)$/.exec(t.title)?.[1];
  if (now) return { kind: 'said', text: now, ...detail };
  const ran = /^Ran ([\s\S]+?)(?: \(exit (-?\d+)\))?$/.exec(t.title);
  if (ran) {
    const what = commandActivity(ran[1]!);
    const bad = ran[2] !== undefined && ran[2] !== '0';
    const text = what === 'checking' ? (bad ? 'Ran a check, which failed' : ran[2] === undefined ? 'Ran a check' : 'Ran a check, which passed') : bad ? 'Ran a command, which failed' : what === 'reading' ? 'Looked through the code' : 'Ran a command';
    return { kind: what === 'reading' && !bad ? 'read' : 'ran', text, code: unwrapped(ran[1]!), ...detail, ...(bad ? { bad } : {}) };
  }
  const file = /^(Changed|Wrote|Read|Glob|Grep) ([\s\S]+)$/.exec(t.title);
  if (file) {
    const [, verb, what = ''] = file;
    const words = { Changed: 'Changed', Wrote: 'Wrote', Read: 'Read', Glob: 'Looked for files', Grep: 'Searched the code for' }[verb as 'Read'];
    return { kind: verb === 'Changed' || verb === 'Wrote' ? 'changed' : 'read', text: words, code: what, ...detail };
  }
  return { kind: 'said', text: t.title, ...detail };
}

/** An item as a person names it: "Jira PAY-104". */
export function useItemName(): (id: string) => string {
  const { byId } = useData();
  return (id) => {
    const it = byId.get(id);
    return it ? `${sourceLabel(it.source.area)} ${shortKey(it)}` : id;
  };
}

/** Three drawings the icon set has no use for elsewhere, on its grid and in its stroke. */
const DRAWN = {
  read: 'M4 5.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-1.8H4ZM20 5.5h-6a2 2 0 0 0-2 2V20a2 2 0 0 1 2-1.8h6Z',
  ran: 'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5ZM7.5 9.5l3 2.5-3 2.5M12.5 15h4',
  said: 'M5.5 5h13A1.5 1.5 0 0 1 20 6.500v8a1.5 1.5 0 0 1-1.500 1.500H11l-4.500 3.500V16h-1A1.5 1.5 0 0 1 4 14.500v-8A1.5 1.5 0 0 1 5.500 5Z',
} as const;
const Drawn = ({ d, size = 16 }: { d: string } & Pick<IconProps, 'size'>) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={36 / size} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="icon">
    <path d={d} />
  </svg>
);

/** The picture of a step's kind; its word is in the line beside it. */
function StepIcon({ kind }: { kind: StepKind }) {
  if (kind === 'read' || kind === 'ran' || kind === 'said') return <Drawn d={DRAWN[kind]} />;
  if (kind === 'reply') return <Drawn d={DRAWN.said} />;
  if (kind === 'changed') return <EditIcon />;
  if (kind === 'made') return <CheckIcon />;
  if (kind === 'failed') return <ErrorIcon />;
  if (kind === 'you') return <Icon name="person" />;
  return <InfoIcon />;
}

const SAID_STATE: Record<Said['state'], (who: string) => string> = {
  waiting: (who) => `Waiting for ${who} to read it`,
  read: () => 'Read',
  missed: (who) => `${who} finished before reading this`,
};

/** Something you wrote to the agent, on your side of the conversation, with what became of it. */
export function YourMessage({ text, said, who }: { text: string; said: Said | null; who: string }) {
  return (
    <div className="talk-you" data-talk-said={said?.state ?? ''}>
      <p className="talk-you__text">
        <span className="sr-only">You: </span>
        {text}
      </p>
      {said && <p className={`talk-you__state${said.state === 'missed' ? ' talk-you__state--missed' : ''}`}>{SAID_STATE[said.state](who)}</p>}
    </div>
  );
}

function StepBody({ s }: { s: Step }) {
  const words = (
    <>
      {s.kind === 'said' || s.kind === 'reply' || s.kind === 'made' ? <Cited text={s.text} chips /> : s.text}
      {s.code && (
        <>
          {' '}
          <code className="talk-step__code">{s.code}</code>
        </>
      )}
    </>
  );
  if (!s.detail) return <div className="talk-step__body">{words}</div>;
  return (
    <details className="talk-step__body">
      <summary>
        <span className="talk-step__words">{words}</span>
        <SummaryChevron />
      </summary>
      <pre className="talk-step__detail" tabIndex={0} aria-label={s.kind === 'ran' ? 'What it printed' : 'Its detail'}>
        {s.detail}
      </pre>
    </details>
  );
}

/** How near the bottom the list has to be scrolled for a new line to keep it there. */
const FOLLOW_PX = 32;

/**
 * Keeps a scrolling list at its newest line unless the person scrolled up to read, and says when it isn't there, for
 * "Jump to latest". `newest` is the last line itself, since a full transcript drops one for each it gains. The jump is instant: nothing moves under reduced motion that wouldn't otherwise.
 */
export function useFollow(newest: unknown) {
  const box = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [behind, setBehind] = useState(false);
  const jump = () => {
    const el = box.current;
    follow.current = true;
    setBehind(false);
    if (el) el.scrollTop = el.scrollHeight;
  };
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (follow.current) el.scrollTop = el.scrollHeight;
    else setBehind(el.scrollHeight - el.scrollTop - el.clientHeight >= FOLLOW_PX);
  }, [newest]);
  const onScroll = () => {
    const el = box.current!;
    follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX;
    setBehind(!follow.current);
  };
  return { box, onScroll, behind, jump };
}

function JumpToLatest({ onPress }: { onPress: () => void }) {
  return (
    <Button className="btn btn--sm talk-jump" onPress={onPress} data-talk-jump="">
      <ArrowDownIcon size={14} /> Jump to latest
    </Button>
  );
}

interface Line {
  n: number;
  at: string;
  step: Step;
  said: Said | null;
}

/** A transcript's steps, each of your messages with its state. */
export function linesOf(a: Pick<Assignment, 'said'>, transcript: readonly TranscriptEntry[], name: (id: string) => string): Line[] {
  const left = [...(a.said ?? [])];
  return transcript.flatMap((t, n) => {
    const step = stepOf(t, name);
    if (!step) return [];
    // The queue writes a message and its line together, so the oldest one with the same words is the line's.
    const i = step.kind === 'you' ? left.findIndex((s) => s.text === step.text) : -1;
    return [{ n, at: t.at, step, said: i < 0 ? null : left.splice(i, 1)[0]! }];
  });
}

/** The run's steps. `last` keeps only so many of the newest, for the bubble, and leaves out the one its `headline` says already; without it the list scrolls and follows. */
export function Steps({ a, transcript, who, last, headline }: { a: Pick<Assignment, 'said' | 'state'>; transcript: readonly TranscriptEntry[]; who: string; last?: number; headline?: string }) {
  const name = useItemName();
  const { now } = useData();
  const all = linesOf(a, transcript, name);
  const said = headline ? all.findLast((l) => l.step.kind === 'said' && l.step.text.trim() === headline.trim()) : undefined;
  const shown = last ? all.filter((l) => l.step.kind !== 'note' && l !== said).slice(-last) : all;
  const { box, onScroll, behind, jump } = useFollow(transcript.at(-1));
  if (shown.length === 0) return null;
  const list = (
    <ol className="talk-steps" data-talk-steps="">
      {shown.map(({ n, at, step, said }) => (
        <li key={n} className={`talk-step talk-step--${step.kind}${step.bad ? ' talk-step--failed' : ''}`} data-talk-step={step.kind}>
          {step.kind === 'you' ? (
            <YourMessage text={step.text} said={said} who={who} />
          ) : (
            <>
              <span className="talk-step__icon">
                <StepIcon kind={step.bad ? 'failed' : step.kind} />
              </span>
              <StepBody s={step} />
              {!last && <time className="talk-step__at" dateTime={at}>{timeOnDay(at, now).replace(/ UTC$/, '')}</time>}
            </>
          )}
        </li>
      ))}
    </ol>
  );
  if (last) return list;
  return (
    <div className="talk-feed">
      <div className="talk-feed__box" ref={box} onScroll={onScroll} tabIndex={0} role="group" aria-label="What it did, newest last" data-agent-stream="">
        {list}
      </div>
      {behind && <JumpToLatest onPress={jump} />}
    </div>
  );
}

/** The session itself: every line of the transcript as it was written, in a window of its own, following the newest. */
export function SessionView({ who, title, transcript, live }: { who: string; title: string; transcript: readonly TranscriptEntry[]; live: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="btn btn--sm" onPress={() => setOpen(true)} data-agent-session="">
        <Drawn d={DRAWN.ran} /> Full session
      </Button>
      <ModalOverlay className="feedback-overlay" data-backdrop="" isDismissable isOpen={open} onOpenChange={setOpen}>
        <Modal className="feedback-modal session-modal">
          <Dialog className="feedback-dialog session" aria-labelledby="session-title" data-session="">
            <div className="session__head">
              <Heading slot="title" level={2} id="session-title">
                {who}'s session
              </Heading>
              <Button className="btn btn--quiet session__close" aria-label="Close the session" onPress={() => setOpen(false)}>
                <CloseIcon size={20} />
              </Button>
              <p className="note">
                {title}. {transcript.length === 1 ? '1 line' : `${transcript.length} lines`}
                {live ? ', and more as they come' : ''}. Times are UTC.
              </p>
            </div>
            <SessionLines transcript={transcript} />
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

function SessionLines({ transcript }: { transcript: readonly TranscriptEntry[] }) {
  const { box, onScroll, behind, jump } = useFollow(transcript.at(-1));
  return (
    <div className="talk-feed session__feed">
      <div className="session__lines" ref={box} onScroll={onScroll} tabIndex={0} role="group" aria-label="Every line of the session, newest last">
        <ol>
          {transcript.map((t, i) => {
            // Toil UI's own lines are worded for a screen, home folder and all; the agent's stay as it wrote them.
            const own = t.kind === 'note' || t.kind === 'error';
            const ran = /^Ran ([\s\S]+)$/.exec(t.title);
            return (
              <li key={i} className={`session__line session__line--${t.kind}`} data-session-line={t.kind}>
                <time dateTime={t.at} title={dateTime(t.at)}>
                  {Number.isNaN(Date.parse(t.at)) ? '–' : new Date(t.at).toISOString().slice(11, 19)}
                </time>
                <div className="session__text">
                  {ran && t.kind === 'activity' ? (
                    <span>
                      <span className="session__prompt" aria-hidden="true">$ </span>
                      <span className="sr-only">Ran </span>
                      {ran[1]}
                    </span>
                  ) : (
                    <span>
                      {t.kind === 'you' && <strong>You: </strong>}
                      {own ? homeText(t.title) : t.title}
                    </span>
                  )}
                  {t.detail && <pre>{own ? homeText(t.detail) : t.detail}</pre>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      {behind && <JumpToLatest onPress={jump} />}
    </div>
  );
}
