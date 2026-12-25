/**
 * Connections (#253, item 4): what `toil connections` manages, from the browser. Each card leads with the tool, its tile and
 * its plain name, then the connection's own name and host, and one switch says whether Toil may make changes through it
 * (#697). The switch shows what is so and asks before it moves: pressing it opens the same confirmation the terminal gives.
 * Test is a button; the login, the default, where each setting comes from and Remove are in the card's menu. A connection
 * made by env vars alone is shown with its switch off limits, since no command can change a variable. Secrets are typed into
 * password fields that go straight to toil's login path, and are cleared once the call is made. A connection made here
 * starts with writes allowed (the maintainer's call, 2026-12-14, #697), so the form says so before Save, and what it just
 * saved is shown with Make read only beside it: one press, `connections writes <name> off`.
 * The light switch now comes with a form, which is how you can tell it is wired to something.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { testSentence, type ConnectionTestData } from '../../connection-test.ts';
import { freeName, groupAreas, secretKeysFor, toolName } from '../../setup.ts';
import { connectionEnvVar, envOnly, type AreaInfo, type ConfigApi, type ConnectionRow, type ConnectionsData } from '../../config.ts';
import type { Envelope } from '../../toil.ts';
import { Card, CardGrid } from '../../components/layout.tsx';
import { Help, InfoTip, useLandOn } from '../../components/help.tsx';
import { CardMenu } from '../../components/card-menu.tsx';
import { PictureChoice } from '../../components/picture-choice.tsx';
import { Drawing, ToolTile, type DrawingName } from '../../components/tool-tile.tsx';
import { ChangeForm, ChoiceRadios, CheckField, OutcomeLine, SecretField, TextField, failedOutcome, outcomeOf, secretRefusal, type Outcome } from './parts.tsx';
import { afterChoice, borrowChoices, chosen, emptyState, initialState, needOf, reportOf, selectedOption, shownOptions, submission, type BorrowChoice, type FormField, type FormState, type LenderRow, type Problem } from '../../../../src/core/connection-form.ts';
import { ScopesDisclosure, TokenKindRadios } from './Scopes.tsx';
import { checkSecret, type SecretRules } from '../../../../src/core/secret-input.ts';
import { Loader } from '../../moments/Moments.tsx';
import { SummaryChevron } from '../../components/disclosure.tsx';
import { Empty, EmptyButton, Failed } from '../../components/empty.tsx';
import './connections.css';

/** The keys of a connection's settings, grouped under where each one comes from. */
function groupBySource(values: Record<string, string>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, source] of Object.entries(values)) (out[SOURCE_WORD[source] ?? source] ??= []).push(key);
  return out;
}

const SOURCE_WORD: Record<string, string> = { env: "Set outside Toil UI, so it can't be changed here", ci: "Set outside Toil UI, so it can't be changed here", file: 'Saved on this computer', store: 'Saved on this computer', defaults: 'Built-in default' };

type Loaded = { ok: true; data: ConnectionsData; warnings: string[] } | { ok: false; message: string };

function loadedFrom(envelope: Envelope): Loaded {
  if (!envelope.ok) return { ok: false, message: `${envelope.error.message}${envelope.error.fix ? ` ${envelope.error.fix}` : ''}` };
  return { ok: true, data: envelope.data as ConnectionsData, warnings: (envelope.meta.warnings ?? []).map((w) => w.message) };
}

/** `at`: a connection's card to land on (#346); `toForm`: the add form, which the first-run checklist opens (#416). */
export function Connections({ config, at, toForm = false }: { config: ConfigApi; at?: string; toForm?: boolean }) {
  const [list, setList] = useState<Loaded | null>(null);
  const [areas, setAreas] = useState<AreaInfo[] | null>(null);
  const [asked, setAsked] = useState(0);
  // A removed connection has no card left to say so on, so the list does, and the keyboard goes to its heading.
  const [removed, setRemoved] = useState<Outcome | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reload = useCallback(async () => {
    try {
      setList(loadedFrom(await config.run('connections list', {})));
    } catch (e) {
      setList({ ok: false, message: e instanceof Error ? e.message : String(e) });
    }
  }, [config]);
  useEffect(() => {
    void reload();
    config.areas().then(setAreas, () => setAreas([]));
  }, [config, reload]);

  // An edit link names a connection (#346): its card takes focus once the list has loaded.
  useLandOn(toForm ? 'conn-add' : at ? `conn-${at}` : null, Boolean(list));
  if (!list) return <Loader size="panel" message="Reading your connections…" />;
  if (!list.ok) {
    return (
      <Failed message={<>Your connections didn't load: {list.message}</>} retry={() => (setList(null), void reload())} />
    );
  }
  const { data } = list;
  return (
    <>
      <Card as="section" className="panel" aria-labelledby="conn-list">
        <div className="conn-list-head">
          <h2 id="conn-list" ref={heading} tabIndex={-1}>
            Your connections
          </h2>
          <Help topic="connections" />
        </div>
        {at && !data.connections.some((c) => c.name === at) && (
          <p role="status" className="failure">
            There is no connection named {at}. It may have been removed or renamed; add it again below.
          </p>
        )}
        <OutcomeLine outcome={removed} />
        {data.connections.length === 0 ? (
          <Empty
            message="No connections yet. A connection lets Toil UI read a tool you use."
            action={
              <EmptyButton onPress={() => setAsked((n) => n + 1)}>Add your first connection</EmptyButton>
            }
          />
        ) : (
          <CardGrid min="lg" className="conn-cards">
            {data.connections.map((c) => (
              <li key={c.name}>
                <ConnectionCard connection={c} areas={areas ?? []} config={config} siblings={data.connections.filter((x) => x.area === c.area).length} rows={data.connections} onChanged={() => (setRemoved(null), reload())} onRemoved={async (outcome) => (await reload(), setRemoved(outcome), heading.current?.focus())} />
              </li>
            ))}
          </CardGrid>
        )}
      </Card>
      <AddConnection areas={areas} config={config} onChanged={() => (setRemoved(null), reload())} startOpen={toForm} asked={asked} existingNames={data.connections.map((c) => c.name)} lenders={data.connections} rows={data.connections} />
    </>
  );
}

type Action = 'default' | 'writes' | 'login' | 'sources' | 'remove';

function ConnectionCard({ connection: c, areas, config, siblings, rows, onChanged, onRemoved }: { connection: ConnectionRow; areas: AreaInfo[]; config: ConfigApi; /** How many connections this tool has: the Default badge only means something when there is a choice. */ siblings: number; /** Every connection, for a login that can reuse another's token. */ rows: ConnectionRow[]; onChanged: () => Promise<void>; /** It is gone, and this card with it. */ onRemoved: (outcome: Outcome) => Promise<void> }) {
  const [open, setOpen] = useState<Action | null>(null);
  const [tested, setTested] = useState<Outcome | null>(null);
  const [testing, setTesting] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLButtonElement>(null);
  const readOnly = envOnly(c);
  const titleId = `conn-${c.name}`;
  // Only the secrets this connection could use: a SQLite file takes none, so it offers no sign-in, as the setup wizard says "not needed".
  const area = areas.find((a) => a.name === c.area);
  const usable = new Set(secretKeysFor(area, c));
  const secretFields = (area?.connection ?? []).filter((f) => f.secret && usable.has(f.name));
  // A token this connection could reuse from another (Jira Cloud's, for Confluence Cloud on the same site).
  const borrow = area ? borrowChoices(area, { settings: c.deployment ? { deployment: c.deployment } : {}, host: c.host }, rows, c.name) : [];
  // What Test does: the Test button's hover, not a line repeated on every card.
  const testTitle = `Asks ${toolName(c.area)} one quick question to check the login works. It changes nothing.`;

  const test = async () => {
    setTesting(true);
    setTested(null);
    try {
      const envelope = await config.run('connections test', { name: c.name });
      const data = envelope.ok ? (envelope.data as ConnectionTestData) : null;
      const done = data
        ? data.live
          ? testSentence(data, c.name)
          : `There is no live check for ${toolName(c.area)} connections, so nothing was sent; the settings are complete and the login was read.`
        : '';
      setTested(outcomeOf(envelope, done));
    } catch (e) {
      setTested(failedOutcome(e));
    } finally {
      setTesting(false);
    }
  };

  // What the menu opened takes focus, since the menu it came from is gone; the switch keeps its own.
  useEffect(() => {
    if (open && open !== 'writes') panel.current?.focus();
  }, [open]);
  const toggle = (a: Action) => (setTested(null), setOpen((o) => (o === a ? null : a)));
  const close = () => {
    (open === 'writes' ? switchRef.current : document.getElementById(titleId))?.focus();
    setOpen(null);
  };
  /** A change that worked is said on the card and its form goes; one that didn't stays in the form, with what to do. */
  const after = async (envelope: Envelope, done: string) => {
    const outcome = outcomeOf(envelope, done);
    if (outcome.ok) {
      await onChanged();
      close();
      setTested(outcome);
    }
    return outcome;
  };

  return (
    <Card className="conn-card conn-link" aria-labelledby={titleId} data-connection={c.name}>
      <CardMenu
        name={c.name}
        items={[
          ...(!readOnly && secretFields.length > 0 ? [{ id: 'login', label: 'Update login' }] : []),
          ...(!readOnly && !c.isDefault ? [{ id: 'default', label: 'Make default' }] : []),
          ...(Object.keys(c.values).length > 0 ? [{ id: 'sources', label: 'Where its settings come from' }] : []),
          ...(!readOnly ? [{ id: 'remove', label: 'Remove', separated: true }] : []),
        ]}
        onAction={(id) => toggle(id as Action)}
      />
      <div className="conn-head conn-link__head">
        <ToolTile area={c.area} />
        <div className="conn-link__who">
          <div className="conn-link__named">
            <p className="conn-link__tool">{toolName(c.area)}</p>
            {c.isDefault && siblings > 1 && <span className="tag tag--accent">Default</span>}
          </div>
          <div className="conn-link__at">
            <h3 id={titleId} tabIndex={-1}>
              {c.name}
            </h3>
            <span>{c.host ?? 'No address'}</span>
          </div>
        </div>
      </div>
      <div className="conn-link__foot">
        <div className="conn-may" data-writes={c.writes ? 'on' : 'off'}>
          <button
            ref={switchRef}
            type="button"
            role="switch"
            className="conn-may__switch"
            aria-checked={c.writes}
            aria-label="Can make changes"
            aria-expanded={open === 'writes'}
            aria-describedby={readOnly ? `${titleId}-locked` : undefined}
            title={`${c.writes ? 'Turn changes off' : 'Turn changes on'}: it asks first`}
            disabled={readOnly}
            onClick={() => toggle('writes')}
          >
            <span className="conn-may__track" aria-hidden="true" />
          </button>
          <span className="conn-may__word" aria-hidden="true">
            {c.writes ? 'Can make changes' : 'Can only read'}
          </span>
        </div>
        <button type="button" className="btn" onClick={test} disabled={testing} title={testTitle}>
          {testing ? 'Testing…' : 'Test'}
        </button>
      </div>
      {readOnly && (
        <p id={`${titleId}-locked`} className="note">
          Set outside Toil UI, so it can't be changed here.
        </p>
      )}
      <OutcomeLine outcome={tested} />
      {open && (
        <div className="conn-open" ref={panel} tabIndex={-1} role="group" aria-label={`Change ${c.name}`}>
          {open === 'default' && (
            <ChangeForm
              title={`Make ${c.name} the ${toolName(c.area)} default`}
              explain={`${toolName(c.area)} uses it when nothing else names a connection, including a Toil project that names none. The previous default stays as it is, just no longer the default.`}
              submit="Make default"
              disabled={config.disabled}
              onSubmit={async () => after(await config.run('connections default', { name: c.name }), `${c.name} is now the ${toolName(c.area)} default.`)}
            />
          )}
          {open === 'writes' && <WritesForm connection={c} config={config} after={after} />}
          {open === 'login' && <LoginForm connection={c} fields={secretFields} config={config} after={after} borrow={borrow} />}
          {open === 'sources' && (
            <section className="conn-sources" aria-labelledby={`${titleId}-sources`}>
              <h4 id={`${titleId}-sources`}>Where its settings come from</h4>
              <dl className="conn-sources__list">
                {Object.entries(groupBySource(c.values)).map(([source, keys]) => (
                  <div key={source}>
                    <dt>{source}</dt>
                    <dd>{keys.join(', ')}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {open === 'remove' && (
            <ChangeForm
              title={`Remove ${c.name}`}
              explain={`Removes ${c.name} from this computer and deletes its saved login, unless another connection uses it. A Toil project that names it stops working until it names another. This can't be undone here: adding it again means typing the login again.`}
              submit={`Remove ${c.name}`}
              danger
              disabled={config.disabled}
              onSubmit={async () => {
                const outcome = outcomeOf(await config.run('connections remove', { name: c.name }), `${c.name} was removed.`);
                if (outcome.ok) await onRemoved(outcome);
                return outcome;
              }}
            />
          )}
          <button type="button" className="btn btn--small btn--quiet conn-open__close" onClick={close}>
            Close
          </button>
        </div>
      )}
    </Card>
  );
}

/** A connection the page has just saved: its name, its tool, and whether toil saved it with writes on (null when its answer didn't say). */
export interface AddedConnection {
  name: string;
  area: string;
  writes: boolean | null;
}

/**
 * What one connection may do, and the one press that makes it read only (#697):
 * shown right after a connection is saved, in Settings, in the setup wizard and
 * in Set up this repo, because a connection a person makes starts with changes
 * allowed unless they said no in the form. The press runs `connections writes <name> off`, which asks nothing;
 * allowing them again is the typed-name form on the connection's card.
 * `writes` is a reading: what `connections list` last said, else what the add
 * itself returned. With neither it is unknown, and the line says that rather
 * than guess. A permission slip that arrives pre-signed should at least come
 * with the pen for crossing it out.
 */
export function ReadOnlySwitch({ name, area, writes, said = false, locked = false, config, onChanged }: { name: string; area: string; /** The line above already says whether it can make changes, so this adds only what the press needs. */ said?: boolean; writes: boolean | null; /** Set outside Toil UI (env vars), so no press here can change it. */ locked?: boolean; config: ConfigApi; onChanged?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** This press turned them off: it stands until a newer reading arrives, since the list around it may never be read again. */
  const [turnedOff, setTurnedOff] = useState(false);
  // A newer reading wins over the press: someone may allow writes again on the card while this is still on screen.
  useEffect(() => setTurnedOff(false), [writes]);
  const tool = toolName(area);
  const state = turnedOff ? false : writes;
  const press = async () => {
    setBusy(true);
    setOutcome(null);
    try {
      const o = outcomeOf(await config.run('connections writes', { name, state: 'off' }), `${name} is read only.`);
      if (o.ok) {
        setTurnedOff(true);
        await onChanged?.();
      }
      setOutcome(o);
    } catch (e) {
      setOutcome(failedOutcome(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="writes-switch" data-writes-switch={name} data-writes={state === null ? 'unknown' : state ? 'on' : 'off'}>
      {state === null ? (
        <p className="note">
          <span aria-label="not read yet">–</span> Toil couldn't read whether changes are allowed through {name}. Its card in Settings says.
        </p>
      ) : state ? (
        <>
          <p>
            {!said && <strong>Changes are allowed through this link. </strong>}In Toil UI, every change still waits for your press.
          </p>
          <div className="change-actions">
            <button type="button" className="btn" onClick={press} disabled={busy || config.disabled !== null || locked} title={`Nothing can change ${tool} through ${name} after this. Reading carries on as before.`} data-make-read-only={name}>
              {busy ? 'Making it read only…' : 'Make read only'}
            </button>
            {locked && <span className="note">Set outside Toil UI, so it can't be changed here.</span>}
          </div>
        </>
      ) : said ? null : (
        <p>
          <strong>{name} can only read.</strong> Nothing can change {tool} through it.
        </p>
      )}
      <OutcomeLine outcome={outcome} />
    </div>
  );
}

function WritesForm({ connection: c, config, after }: { connection: ConnectionRow; config: ConfigApi; after: (e: Envelope, done: string) => Promise<Outcome> }) {
  const [typed, setTyped] = useState('');
  if (c.writes) {
    return (
      <ChangeForm
        title={`Make ${c.name} read only`}
        explain={`Nothing can change ${toolName(c.area)} through ${c.name} any more. Reading carries on as before.`}
        submit="Make read only"
        disabled={config.disabled}
        onSubmit={async () => after(await config.run('connections writes', { name: c.name, state: 'off' }), `${c.name} is read only.`)}
      />
    );
  }
  return (
    <ChangeForm
      title={`Allow changes for ${c.name}`}
      explain={`Allowing writes lets Toil update things in ${toolName(c.area)} through ${c.name}, but only when a change is asked for and approved. Toil UI changes ${toolName(c.area)} only when you press a button: what an AI agent suggests waits for you to approve it. To allow writes, type the connection's name below; it only works if it matches.`}
      submit="Allow changes"
      danger
      disabled={config.disabled}
      onSubmit={async () => {
        const answer = typed;
        setTyped('');
        return after(await config.run('connections writes', { name: c.name, state: 'on' }, { answers: { 'confirm-name': answer } }), `Writes are allowed for ${c.name}.`);
      }}
    >
      <TextField label={`Type ${c.name} to allow writes`} value={typed} onChange={setTyped} required />
    </ChangeForm>
  );
}

export function LoginForm({ connection: c, fields, config, after, confirm, borrow = [] }: { connection: ConnectionRow; fields: AreaInfo['connection']; config: ConfigApi; after: (e: Envelope, done: string) => Promise<Outcome>; /** Words for a tick the person must make before Save can run: for a replacement the wizard names. */ confirm?: string; /** Secrets this connection could reuse from another connection instead. */ borrow?: BorrowChoice[] }) {
  const [sure, setSure] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const secrets = useSecretChoices();
  // Reusing starts chosen when the connection already does, or has no token of its own to keep.
  const [reuse, setReuse] = useState<Record<string, boolean>>(() => Object.fromEntries(borrow.map((b) => [b.key, c.values[b.field] !== undefined || c.values[b.key] === undefined])));
  const typedFields = fields.filter((f) => !reuse[f.name]);
  // An empty field keeps the secret the config file points at, as the CLI's login does; one it has no secret for stays unset.
  const kept = (f: AreaInfo['connection'][number]) => c.values[f.name] === 'store' || c.values[f.name] === 'file';
  const rules = (f: AreaInfo['connection'][number]): SecretRules => ({ password: f.password, empty: kept(f) ? 'keep' : 'skip' });
  return (
    <ChangeForm
      title={`Update ${c.name}'s login`}
      explain={`Saves what you type in this computer's secure store, checks it can be read back, and only then switches ${c.name} to it and deletes the old one. A field left empty keeps what is there. Toil UI doesn't keep what you type: it goes straight to Toil, and the fields are cleared.`}
      submit="Save securely"
      disabled={config.disabled}
      blockedBy={confirm && !sure ? 'Tick the box to confirm the replacement first.' : null}
      onSubmit={async () => {
        const refused = secrets.refusal(typedFields.map((f) => [f.name, settingName(c.area, f.name), values[f.name] ?? '', rules(f)]));
        if (refused) return refused;
        // Every field shown is answered, an empty one with '': toil keeps that secret as it is, as on the CLI.
        const typed = Object.fromEntries(fields.map((f) => [f.name, reuse[f.name] ? '' : (values[f.name] ?? '')]));
        // Toil asks whether to reuse only where it can, which the page may judge differently (a base URL in
        // defaults, say): every secret's borrow question is answered, n unless reuse was chosen, so the call never stops on it.
        const answers = { ...secrets.answers(), ...Object.fromEntries(fields.map((f) => [`borrow:${f.name}`, reuse[f.name] ? 'y' : 'n'])) };
        setValues({});
        secrets.reset();
        return after(await config.run('connections login', { name: c.name }, { secrets: typed, answers }), `${c.name}'s login was updated.`);
      }}
    >
      {confirm && <CheckField label={confirm} checked={sure} onChange={setSure} />}
      {borrow.map((b) => (
        <BorrowRadios key={b.key} choice={b} reusing={reuse[b.key] === true} onChange={(on) => setReuse((r) => ({ ...r, [b.key]: on }))} />
      ))}
      {typedFields.map((f) => (
        <SecretField key={f.name} label={settingName(c.area, f.name)} info={settingInfo(f.name, f.description)} value={values[f.name] ?? ''} onChange={(v) => { setValues((s) => ({ ...s, [f.name]: v })); secrets.changed(f.name); }} rules={rules(f)} asking={secrets.asking} kept={secrets.kept(f.name)} onKeep={() => secrets.keep(f.name)} />
      ))}
    </ChangeForm>
  );
}

/**
 * A form's decisions about its secrets' wrappers (#358): which ones the person
 * chose to keep as typed (sent as `unwrap:<key>` = n), and whether a submit has
 * asked. Changing a field forgets its choice, since it's a different value now.
 */
function useSecretChoices() {
  const [kept, setKept] = useState<Record<string, boolean>>({});
  const [asking, setAsking] = useState(false);
  return {
    asking,
    kept: (name: string) => kept[name] === true,
    keep: (name: string) => setKept((k) => ({ ...k, [name]: true })),
    changed: (name: string) => setKept((k) => (k[name] ? { ...k, [name]: false } : k)),
    reset: () => {
      setKept({});
      setAsking(false);
    },
    /** The first secret the submit checks stop, or null to send. */
    refusal: (fields: Array<[name: string, label: string, value: string, rules: SecretRules]>): Outcome | null => {
      for (const [name, label, value, rules] of fields) {
        const refused = secretRefusal(label, checkSecret(value, rules), kept[name] === true);
        if (refused) {
          setAsking(true);
          return refused;
        }
      }
      return null;
    },
    answers: (): Record<string, string> => Object.fromEntries(Object.keys(kept).filter((k) => kept[k]).map((k) => [`unwrap:${k}`, 'n'])),
  };
}

/**
 * Its own token, or the one another connection already holds (Jira Cloud's
 * API token signs in to Confluence Cloud on the same site, with the same
 * email). Toil decides for certain when the call is made: it offers the reuse
 * only where the other connection's token reads.
 */
/** Where a tool runs, as a picture: a cloud, or a server of your own. Null for a choice of any other kind, which stays a list. */
const drawingFor = (label: string): DrawingName | null => (/\b(server|data center)\b/i.test(label) ? 'server' : /cloud|\.com\b/i.test(label) ? 'cloud' : null);
/** An option's name without the address in brackets, which the line under the choice gives. */
const plainOption = (label: string) => label.replace(/ \(https?:.*\)$/, '');
/** What the form's (i) holds: true of every connection, and nothing to act on while filling it in. */
const SAVED_WHERE = "The login is saved in this computer's secure store, never in a file. The first connection to a tool becomes its main one.";

/** What a setting is called on screen. Toil's own name for it is in its (i), for whoever types the command. */
const SETTING_NAME: Record<string, string> = {
  token: 'Access token',
  pat: 'Personal access token',
  baseUrl: 'Address',
  env: 'Environment',
  repo: 'Repository',
  targetBranch: 'Branch to merge into',
  fieldAliases: 'Your names for fields',
  discoveredFields: 'Fields found earlier',
  discoveredTypes: 'Item types found earlier',
  // The same setting is a cluster in one tool and a server in the other.
  'openshift.instance': 'Cluster',
  'jenkins.instance': 'Short name for this server',
  'ado.project': 'Team project',
};
/** Any other key reads as its own words: `issueType` is "Issue type", `apiToken` "API token". */
const settingName = (area: string, key: string): string => {
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return SETTING_NAME[`${area}.${key}`] ?? SETTING_NAME[key] ?? (words.charAt(0).toUpperCase() + words.slice(1)).replace(/^Api\b/, 'API');
};
/** The same name inside a sentence. */
const inSentence = (name: string) => (/^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));
const settingInfo = (key: string, description: string | null | undefined) => `${description ? `${description.replace(/\.$/, '')}. ` : ''}Toil calls it ${key}.`;
/** A sentence from the form's shared rules (src/core/connection-form.ts), which names a setting by its key. */
const inPlainWords = (area: string, keys: readonly string[], text: string) => keys.reduce((s, k) => s.replace(new RegExp(`^${k} was cleared`), `${settingName(area, k)} was cleared`).replace(new RegExp(`^(Fix the|Add the|Fill in) ${k}\\b`), (_, start: string) => `${start === 'Fill in' ? 'Fill in the' : start} ${inSentence(settingName(area, k))}`), text);

function BorrowRadios({ choice, reusing, onChange }: { choice: BorrowChoice; reusing: boolean; onChange: (reusing: boolean) => void }) {
  return (
    <ChoiceRadios
      label={`Which ${inSentence(settingName('', choice.key))}?`}
      field={`borrow:${choice.key}`}
      selected={reusing ? 'borrow' : 'own'}
      onChange={(k) => onChange(k === 'borrow')}
      options={[
        { key: 'own', label: 'A token of its own' },
        { key: 'borrow', label: `Reuse ${choice.from}'s token`, note: choice.match.length > 0 ? `Needs the same ${choice.match.join(' and ')} as ${choice.from}.` : undefined },
      ]}
    />
  );
}

function AddConnection({ areas, config, onChanged, existingNames, startOpen, asked, lenders, rows }: { /** Goes up each time the empty list's own button asks for the form. */ asked: number; areas: AreaInfo[] | null; config: ConfigApi; onChanged: () => Promise<void>; existingNames: string[]; startOpen: boolean; lenders: LenderRow[]; /** Every connection as last read, to say what the one just added may do. */ rows: ConnectionRow[] }) {
  const [open, setOpen] = useState(startOpen);
  /** The connection this form saved last: it stays on screen with its read-only switch until the page is left. */
  const [added, setAdded] = useState<AddedConnection | null>(null);
  // A link to the form while this page is already open (the address changes, the page doesn't remount) opens it too.
  useEffect(() => {
    if (startOpen || asked) setOpen(true);
  }, [startOpen, asked]);
  const withFields = (areas ?? []).filter((a) => a.connection.length > 0);
  if (areas === null) return null;
  if (withFields.length === 0) {
    return (
      <Card as="section" className="panel" aria-labelledby="conn-add">
        <h2 id="conn-add">Add a connection</h2>
        <p>This version of Toil can't add connections from this page.</p>
      </Card>
    );
  }
  if (!open) {
    return (
      <>
        {added && (
          <Card as="section" className="panel" aria-label={`${added.name} was added`} data-conn-added={added.name}>
            <p role="status">{added.name} was added.</p>
            <ReadOnlySwitch name={added.name} area={added.area} writes={rows.find((c) => c.name === added.name)?.writes ?? added.writes} config={config} onChanged={onChanged} />
          </Card>
        )}
        {/* With no connections the empty list has the button, so there is one of it. */}
        {rows.length > 0 && (
          <div className="panel-actions">
            <button type="button" id="conn-add" className="btn btn--accent" onClick={() => setOpen(true)} data-add-connection="">
              Add a connection
            </button>
          </div>
        )}
      </>
    );
  }
  return (
    <Card as="section" className="panel" aria-labelledby="conn-add">
      <h2 id="conn-add">Add a connection</h2>
      <NewConnectionForm
        areas={withFields}
        config={config}
        onAdded={async (made) => {
          await onChanged();
          setAdded(made);
          setOpen(false);
        }}
        existingNames={existingNames}
        lenders={lenders}
      />
    </Card>
  );
}

/**
 * The form `toil connections add` is from the page, in Settings and in the
 * setup wizard. What it asks, what it requires and when Save is allowed are
 * all `src/core/connection-form.ts`, derived from the area itself: leading
 * radio choices (Cloud or Data Center, GitHub.com or Enterprise Server), the
 * address made from them, fields that only apply to one choice appearing only
 * for it, and a live "required" or "optional" on each. With `area`, it adds a
 * connection to that area only, and `suggest` fills the name and settings in
 * (Set up this repo offers a base URL on the toil project's host); the person
 * can change any of them before saving. `existingNames` are the connections
 * that already exist: a name taken is refused here, and replacing one is a
 * different, explicit action.
 */
export function NewConnectionForm({
  areas,
  config,
  onAdded,
  area: fixed,
  suggest,
  title = 'A new connection',
  quietTitle = fixed === undefined,
  existingNames = [],
  onDraft,
  lenders = [],
}: {
  areas: AreaInfo[];
  config: ConfigApi;
  /** Told the connection that was saved: its name, its tool, and whether toil saved it with writes on. */
  onAdded: (made: AddedConnection) => Promise<void>;
  area?: string;
  suggest?: { name?: string; values?: Record<string, string> };
  title?: string;
  /** The page's own heading already says it, so the form's is for a screen reader only. */
  quietTitle?: boolean;
  existingNames?: string[];
  /** Told the settings the form would send as they change: the non-secret ones only (src/core/connection-form.ts `submission`), for the wizard's guide (#561). */
  onDraft?: (settings: Record<string, string>) => void;
  /** The connections there are, any of which may lend this one its token (Jira Cloud's, for Confluence Cloud on the same site). */
  lenders?: LenderRow[];
}) {
  const withFields = areas.filter((a) => a.connection.length > 0 && (fixed === undefined || a.name === fixed));
  const [area, setArea] = useState(fixed ?? '');
  // A connection to one tool is about that tool from the start; otherwise nothing is chosen until a tile is.
  const chosenArea = withFields.find((a) => a.name === area);
  const [everyTool, setEveryTool] = useState(false);
  const [form, setForm] = useState<FormState>(() => (chosenArea ? initialState(chosenArea, suggest) : emptyState(suggest?.name)));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [pressed, setPressed] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  /** Per secret, false once the person picks its own token over the one offered; reusing is the default, as on the CLI. */
  const [reuse, setReuse] = useState<Record<string, boolean>>({});
  /** Whether toil may make changes through the new connection: toil's own `writes` question, yes unless the person says no. */
  const [canWrite, setCanWrite] = useState(true);
  const secretChoices = useSecretChoices();
  if (!chosenArea && fixed !== undefined) return <p className="note">This version of Toil can't say what a {toolName(fixed)} connection holds, so it can't be added from this page.</p>;

  const pickTool = (next: string) => {
    // The name follows the tool until the person types one of their own.
    const suggested = form.name === '' || (area !== '' && form.name === freeName(area, existingNames));
    setArea(next);
    setForm(emptyState(suggested ? freeName(next, existingNames) : form.name));
    setTouched({});
    setNotes([]);
    setReuse({});
    setCanWrite(true);
    secretChoices.reset();
  };
  const tools = groupAreas(withFields);
  const tiles = everyTool || tools.common.length === 0 ? [...tools.common, ...tools.more] : tools.common;
  const toolPicker = fixed === undefined && (
    <div className="conn-tools">
      <PictureChoice small label="Which tool?" value={area || null} onChange={pickTool} options={tiles.map((a) => ({ id: a.name, label: toolName(a.name), picture: <ToolTile area={a.name} size={48} />, attrs: { 'data-conn-tool': a.name, title: a.description || undefined } }))} />
      {tiles.length < withFields.length && (
        <button type="button" className="btn btn--small btn--quiet" onClick={() => setEveryTool(true)} data-conn-more-tools="">
          More tools ({tools.more.length})
        </button>
      )}
    </div>
  );
  const explain = (
    <>
      You choose whether Toil can make changes to {chosenArea ? toolName(chosenArea.name) : 'the tool'}, and can switch it later on its card.{' '}
      <InfoTip label="saving a connection" tip={SAVED_WHERE}>
        <p>{SAVED_WHERE}</p>
      </InfoTip>
    </>
  );
  if (!chosenArea) {
    return (
      <>
        {null}
        <ChangeForm title={title} quietTitle={quietTitle} explain={explain} submit="Save connection" disabled={config.disabled} blockedBy="Choose a tool first." onBlocked={() => document.querySelector<HTMLElement>('.conn-tools input')?.focus()} onSubmit={async () => ({ ok: false, message: 'Choose a tool first.', fix: null })}>
          {toolPicker}
          {null}
        </ChangeForm>
      </>
    );
  }

  const fields = chosenArea.connection;
  const kinds = chosenArea.scopes?.kinds ?? [];
  const base: FormState = { ...form, tokenKind: form.tokenKind ?? kinds[0]?.id ?? null };
  const envVars = () => [`${connectionEnvVar(base.name || '<name>', 'area')}=${chosenArea.name}`, ...fields.map((g) => connectionEnvVar(base.name || '<name>', g.name))];
  const rulesFor = (f: FormField): SecretRules => ({ password: f.password, empty: needOf(chosenArea, f, base) === 'required' ? 'required' : 'skip', envVars: envVars() });
  // What could be reused depends on the settings so far (Cloud, the site), which don't depend on the choice itself.
  const offered = borrowChoices(chosenArea, { settings: submission(chosenArea, reportOf(chosenArea, base, existingNames, rulesFor)) }, lenders);
  const borrowing = offered.filter((b) => reuse[b.key] !== false);
  const state: FormState = { ...base, borrow: Object.fromEntries(borrowing.map((b) => [b.key, b.from])) };
  const report = reportOf(chosenArea, state, existingNames, rulesFor);
  const sent = submission(chosenArea, report);
  const touch = (name: string) => setTouched((t) => (t[name] ? t : { ...t, [name]: true }));
  const shown = (name: string): Problem[] => (touched[name] || pressed ? (report.problems[name] ?? []) : []);
  const setText = (name: string, v: string) => setForm((s) => ({ ...s, text: { ...s.text, [name]: v } }));
  const setSecret = (name: string, v: string) => {
    setForm((s) => ({ ...s, secrets: { ...s.secrets, [name]: v } }));
    secretChoices.changed(name);
  };

  const pick = (name: string, index: number) => {
    touch(name);
    const { state: next, notes: cleared } = afterChoice(chosenArea, state, name, index);
    // An address typed for one choice means nothing under another: start it over rather than carry it across.
    for (const f of fields) {
      if (f.name === name || !f.choices?.options.some((o) => o.when)) continue;
      const before = selectedOption(chosenArea, f, state)?.index;
      if (before !== undefined && before !== selectedOption(chosenArea, f, next)?.index) delete next.text[f.name];
    }
    setForm(next);
    setNotes(cleared);
  };
  const onSwitch = (p: Problem) => {
    if (p.switchTo) pick(p.switchTo.field, p.switchTo.index);
    if (p.switchToken) setForm((s) => ({ ...s, tokenKind: p.switchToken! }));
  };
  const focusFirstMissing = () => {
    setPressed(true);
    const target = report.blockers[0]?.field;
    queueMicrotask(() => {
      const el = target ? document.querySelector<HTMLElement>(`[data-field="${target}"]`) : null;
      (el?.matches('input,select,textarea') ? el : el?.querySelector<HTMLElement>('input,[role="radio"]'))?.focus();
    });
  };

  const secretFields = fields.filter((f) => f.secret && report.needs[f.name] !== 'hidden' && !state.borrow?.[f.name]);
  // A pairing (apiTokenFrom) is never a text box: where toil would offer it, it's the radio buttons above the token.
  const settings = fields.filter((f) => !f.secret && !f.borrows && report.needs[f.name] !== 'hidden');
  const lead = settings.filter((f) => f.choices?.required);
  const ready = chosen(chosenArea, state);
  const main = settings.filter((f) => !f.choices?.required && (report.needs[f.name] === 'required' || f.choices));
  const optional = settings.filter((f) => !f.choices?.required && !main.includes(f));
  const labelOf = (f: FormField) => settingName(chosenArea.name, f.name);
  const plain = (text: string) => inPlainWords(chosenArea.name, fields.map((f) => f.name), text);

  const choiceField = (f: FormField) => {
    const options = shownOptions(chosenArea, f, state);
    const sel = selectedOption(chosenArea, f, state);
    const need = report.needs[f.name]!;
    const compose = sel?.option.compose;
    const box = sel && sel.option.value === null && (
      <TextField
        field={f.name}
        label={compose?.label ?? labelOf(f)}
        value={form.text[f.name] ?? ''}
        onChange={(v) => setText(f.name, v)}
        onBlur={() => touch(f.name)}
        need={need}
        info={settingInfo(f.name, f.description)}
        placeholder={compose?.placeholder ?? sel.option.placeholder}
        problems={shown(f.name)}
        onSwitch={onSwitch}
        affix={compose ? { before: compose.prefix, after: compose.suffix ?? '' } : undefined}
        hint={compose && report.settings[f.name] ? <>Address: <code>{report.settings[f.name]}</code></> : undefined}
      />
    );
    const asked = options.length > 1 || f.choices?.required;
    const pictures = options.map(({ option }) => drawingFor(option.label));
    return (
      <div key={f.name} className="choice-field" data-choice={f.name}>
        {asked && pictures.every((p) => p !== null) ? (
          <PictureChoice
            small
            className="conn-where"
            label={f.choices?.question ?? labelOf(f)}
            value={sel ? String(sel.index) : null}
            onChange={(k) => pick(f.name, Number(k))}
            options={options.map(({ option, index }, i) => ({ id: String(index), label: plainOption(option.label), picture: <Drawing name={pictures[i]!} /> }))}
            attrs={{ 'data-field': f.name }}
          />
        ) : asked && (
          <ChoiceRadios
            label={f.choices?.question ?? labelOf(f)}
            field={f.name}
            need={f.choices?.required ? 'required' : undefined}
            selected={sel ? String(sel.index) : null}
            onChange={(k) => pick(f.name, Number(k))}
            options={options.map(({ option, index }) => ({ key: String(index), label: option.label }))}
          />
        )}
        {f.choices?.required ? null : box || (sel && <p className="note">Uses <code>{sel.option.value}</code>.</p>)}
      </div>
    );
  };

  const plainField = (f: FormField) => (
    <TextField key={f.name} field={f.name} label={labelOf(f)} value={form.text[f.name] ?? ''} onChange={(v) => setText(f.name, v)} onBlur={() => touch(f.name)} need={report.needs[f.name]} info={settingInfo(f.name, f.description)} placeholder={f.default ?? undefined} problems={shown(f.name)} onSwitch={onSwitch} />
  );

  return (
    <>
    {onDraft ? <DraftReporter settings={sent} onDraft={onDraft} /> : null}
    <ChangeForm
      title={title}
      quietTitle={quietTitle}
      explain={explain}
      submit="Save connection"
      disabled={config.disabled}
      blockedBy={report.blockers[0] ? plain(report.blockers[0].reason) : null}
      onBlocked={focusFirstMissing}
      onSubmit={async () => {
        const answers: Record<string, string> = { confirm: 'y', writes: canWrite ? 'y' : 'n' };
        // Only what applies is sent; every other setting is answered empty, which saves nothing for it.
        for (const f of fields.filter((g) => !g.secret)) answers[`setting:${f.name}`] = sent[f.name] ?? '';
        const refused = secretChoices.refusal(secretFields.map((f) => [f.name, settingName(chosenArea.name, f.name), form.secrets[f.name] ?? '', rulesFor(f)]));
        if (refused) return refused;
        Object.assign(answers, secretChoices.answers());
        // Answered for every secret toil might offer to reuse, so the call never stops on a question the page didn't show.
        for (const f of fields.filter((g) => g.borrows)) answers[`borrow:${f.borrows!.key}`] = state.borrow?.[f.borrows!.key] ? 'y' : 'n';
        const typed = Object.fromEntries(fields.filter((f) => f.secret).map((f) => [f.name, report.needs[f.name] === 'hidden' || state.borrow?.[f.name] ? '' : (form.secrets[f.name] ?? '')]));
        const name = state.name;
        setForm((s) => ({ ...s, secrets: {} }));
        secretChoices.reset();
        const envelope = await config.run('connections add', { name, area: chosenArea.name }, { answers, secrets: typed });
        const outcome = outcomeOf(envelope, `${name} was added.`);
        if (outcome.ok) {
          setArea(fixed ?? '');
          setForm(emptyState());
          setTouched({});
          setPressed(false);
          setNotes([]);
          setReuse({});
          setCanWrite(true);
          const saved = envelope.ok ? (envelope.data as { writes?: unknown } | null)?.writes : undefined;
          await onAdded({ name, area: chosenArea.name, writes: typeof saved === 'boolean' ? saved : null });
        }
        return outcome;
      }}
    >
      {toolPicker}
      <TextField field="name" label="Name" value={form.name} onChange={(v) => setForm((s) => ({ ...s, name: v }))} onBlur={() => touch('name')} need="required" hint="Lowercase letters, digits and single hyphens, e.g. corp-jira." problems={shown('name')} />
      {lead.map(choiceField)}
      {notes.length > 0 && (
        <ul className="plain" role="status" data-cleared="">
          {notes.map((n) => (
            <li key={n} className="note">
              {plain(n)}
            </li>
          ))}
        </ul>
      )}
      {ready && (
        <>
          {main.map((f) => (f.choices ? choiceField(f) : plainField(f)))}
          {offered.map((b) => (
            <BorrowRadios key={b.key} choice={b} reusing={reuse[b.key] !== false} onChange={(on) => setReuse((r) => ({ ...r, [b.key]: on }))} />
          ))}
          {kinds.length > 1 && chosenArea.scopes && <TokenKindRadios scopes={chosenArea.scopes} kindId={state.tokenKind ?? kinds[0]!.id} onKind={(id) => setForm((s) => ({ ...s, tokenKind: id }))} />}
          {secretFields.map((f) => (
            <SecretField
              key={f.name}
              field={f.name}
              label={labelOf(f)}
              info={settingInfo(f.name, f.description)}
              need={report.needs[f.name]}
              value={form.secrets[f.name] ?? ''}
              onChange={(v) => setSecret(f.name, v)}
              onBlur={() => touch(f.name)}
              rules={rulesFor(f)}
              asking={secretChoices.asking}
              kept={secretChoices.kept(f.name)}
              onKeep={() => secretChoices.keep(f.name)}
              problems={shown(f.name)}
              onSwitch={onSwitch}
              hint="Saved in this computer's secure store; never shown again."
            />
          ))}
          <ChoiceRadios
            compact
            label={`Let Toil make changes in ${toolName(chosenArea.name)}?`}
            field="writes"
            selected={canWrite ? 'yes' : 'no'}
            onChange={(k) => setCanWrite(k === 'yes')}
            options={[{ key: 'yes', label: 'Yes, allow changes' }, { key: 'no', label: 'No, read only' }]}
          />
          {chosenArea.scopes && <ScopesDisclosure scopes={chosenArea.scopes} kindId={state.tokenKind ?? kinds[0]!.id} />}
          {optional.length > 0 && (
            <details className="more">
              <summary><SummaryChevron />Optional settings ({optional.length})</summary>
              {optional.map(plainField)}
            </details>
          )}
        </>
      )}
    </ChangeForm>
    </>
  );
}

/** Says what the form would send, as it changes. Renders nothing: it only carries the non-secret settings out, which are everything it is given. */
function DraftReporter({ settings, onDraft }: { settings: Record<string, string>; onDraft: (settings: Record<string, string>) => void }) {
  const key = JSON.stringify(settings);
  useEffect(() => onDraft(JSON.parse(key) as Record<string, string>), [key, onDraft]);
  return null;
}
