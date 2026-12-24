/**
 * One toil project's agent settings (#697), on that toil project's settings page: how its items are refined
 * (RefineTask.tsx), where its plans are kept, whether an agent may build and test it in a sandbox at all, and the
 * project instructions an agent follows (how to build, test, lint and try the project out).
 *
 * All but the sandbox are the toil project's step settings (`steps`), saved through toil's own `projects steps set`, a
 * person's command, on a press, so a coding agent following toil's pages reads the same values. The sandbox is Toil
 * UI's own, since it governs only Toil UI's runs. None of it holds a secret, a host or `writes`. Two rules shape the
 * page (principle 2):
 *
 * - **The sandbox is a person's standing yes, off until they give it.** Turning it on lets Implement and Verify be
 *   started here; each start still asks on its own screen, so the switch is permission to be asked, not permission.
 * - **Instructions are only ever a person's.** An agent may draft them from the code, and the draft lands in the text
 *   box unsaved. Nothing reaches an agent as its instructions until a person has read it and pressed Save.
 *
 * A setting a person saved here before toil kept them is shown and used, with one notice and one press that moves
 * them all to toil; nothing moves without it. Where nothing can be saved (the sample), the controls show what is set
 * and say they are read only. The standing orders, kept in the one drawer of the cabinet that needs a signature to open.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AgentMark } from '../../components/agent-mark.tsx';
import { Help, InfoTip } from '../../components/help.tsx';
import { PictureChoice, PictureToggle, ThemeArt } from '../../components/picture-choice.tsx';
import { SummaryChevron } from '../../components/disclosure.tsx';
import { NavButton } from '../../components/nav-button.tsx';
import { AGENT_SETTINGS_HREF, dateTime } from '../../format.ts';
import { usePlain } from '../../plain-words.ts';
import { BARE_CONSENT, consentText, MAX_PROJECT_INSTRUCTIONS, PLAN_STORAGES, PLAN_STORAGE_INFO, SANDBOX_CONSENT, goOnOf, modeInfo, type AssignAdapter, type AssignmentList, type AssignmentsApi, type PlanStorage, type GoOn, type TaskChange, type TaskSettings } from '../../assign/model.ts';
import { waitingWords } from '../../assign/steps.ts';
import { StepRoute } from '../../assign/step-route.tsx';
import { ReachArt, type Reach } from '../../assign/reach.tsx';
import { AgentCards, readyCards } from '../../components/agent-card.tsx';
import { CrewMember } from '../../components/crew.tsx';
import { listed } from '../../rules.ts';
import { AreaField, OutcomeLine, failedOutcome, type Outcome } from './parts.tsx';
import { RefineTask } from './RefineTask.tsx';
import type { ConfigApi } from '../../config.ts';
import '../../assign/pictures.css';

/** Working with no sandbox, in short: what the consent screen says in full before it starts (#730). */
const BARE_SHORT: ReadonlyArray<readonly [Reach, string]> = [['commands', 'It has no sandbox on this computer.'], ['everything', "Its file tools change files only in the task's own folder; its commands run as you and can read and change anything your account can, your sign-ins and Toil UI itself included."], ['asks', 'Each start asks first, and shows this again.']];

/** The sandbox, in short: what the consent screen says in full before it starts. */
const SANDBOX_SHORT: ReadonlyArray<readonly [Reach, string]> = [['commands', 'It runs commands on this computer.'], ['folder', "It can change files only in the task's own folder."], ['network', 'It can use the network.']];

/** What a switch lets an agent do, a line each with the consent screen's picture for it. `whole` is the consent screen's wording, on hover. */
function Reaches({ id, lines, whole }: { id: string; lines: ReadonlyArray<readonly [Reach, string]>; whole: string }) {
  return (
    <ul className="reaches" id={id} title={whole}>
      {lines.map(([kind, line]) => (
        <li key={line}>
          <ReachArt kind={kind} size={36} />
          {line}
        </li>
      ))}
    </ul>
  );
}

/** Each place a plan can be kept: a page in a folder, a page on a ticket, a page on this computer. */
const PLACE: Record<PlanStorage, ReactNode> = {
  repo: (
    <>
      <path className="place__back" d="M8 20h28l8 9h44v45H8z" />
      <path className="place__page" d="M32 8h32v44H32z" />
      <path className="place__line" d="M39 18h18M39 26h18" />
      <path className="place__front" d="M8 38h80v36H8z" />
    </>
  ),
  item: (
    <>
      <path className="place__front" d="M8 12h62v56H8z" />
      <path className="place__line" d="M18 26h28M18 36h20" />
      <path className="place__page" d="M46 32h34v42H46z" />
      <path className="place__line" d="M54 46h18M54 54h18M54 62h10" />
      <path className="place__clip" d="M63 40V28a5 5 0 0 1 10 0v12" />
    </>
  ),
  private: (
    <>
      <path className="place__front" d="M16 12h64v46H16z" />
      <path className="place__back" d="M6 62h84l-6 10H12z" />
      <path className="place__page" d="M34 19h28v32H34z" />
      <path className="place__line" d="M41 28h14M41 35h14M41 42h8" />
    </>
  ),
};

/** Where each keeps it, in a few words; the whole of it is the heading's (i). */
const PLACE_LINE: Record<PlanStorage, string> = {
  repo: 'Reviewed with the code',
  item: 'Attached to the ticket',
  private: 'Only on this computer',
};

type Read = { state: 'reading' } | { state: 'read'; list: AssignmentList } | { state: 'failed'; message: string };

/**
 * One of the settings below the first, folded to its name and what it is set to now. It starts open where a person has set it
 * to something other than the default, and is theirs to open or close from then on: saving never moves it.
 */
function Fold({ id, title, now, set, children }: { id: string; title: string; now: string; set: boolean; children: ReactNode }) {
  const [start] = useState(set);
  return (
    <section className="agent-task__part" aria-labelledby={id}>
      <details className="agent-fold" open={start} data-agent-fold={id}>
        <summary>
          <SummaryChevron />
          <h3 id={id}>{title}</h3>
          <span className="note" data-fold-now="">
            {now}
          </span>
        </summary>
        <div className="agent-fold__body">{children}</div>
      </details>
    </section>
  );
}

export function AgentTaskSettings({ assignments: api, toilProject, config = null }: { assignments: AssignmentsApi | null; toilProject: string; /** toil's config commands, for the ticket rules Refine's settings name. */ config?: ConfigApi | null }) {
  const [read, setRead] = useState<Read>({ state: 'reading' });
  const load = useCallback(() => {
    if (!api || api.disabled) return;
    api.list(toilProject).then(
      (list) => setRead({ state: 'read', list }),
      (e: unknown) => setRead({ state: 'failed', message: e instanceof Error ? e.message : String(e) }),
    );
  }, [api, toilProject]);
  useEffect(load, [load]);

  if (!api || api.disabled) {
    return (
      <div className="change agent-task">
        <p className="note">{api?.disabled ?? "This Toil UI sends nothing to an agent, so there is nothing to set here."}</p>
      </div>
    );
  }
  if (read.state === 'reading') {
    return (
      <div className="change agent-task">
        <p className="note">Reading what is set…</p>
      </div>
    );
  }
  if (read.state === 'failed') {
    return (
      <div className="change agent-task">
        <p className="failure" role="alert">
          Toil UI couldn't read {toilProject}'s agent settings: {read.message}
        </p>
      </div>
    );
  }
  const task = read.list.task;
  if (!task && read.list.taskProblem) {
    return (
      <div className="change agent-task">
        <p className="failure" role="alert" data-agent-task-problem="">
          Toil UI couldn't read {toilProject}'s agent settings: {read.list.taskProblem}
        </p>
      </div>
    );
  }
  if (!task) {
    return (
      <div className="change agent-task">
        <p className="note">
          <span aria-label="not read yet">–</span> This Toil UI doesn't report what it keeps for {toilProject}'s agent work, so nothing is shown rather than guessed.
        </p>
      </div>
    );
  }
  return <Loaded api={api} toilProject={toilProject} list={read.list} task={task} onSaved={load} config={config} />;
}

function Loaded({ api, toilProject, list, task, onSaved, config }: { api: AssignmentsApi; toilProject: string; list: AssignmentList; task: TaskSettings & { storage: PlanStorage }; onSaved: () => void; config: ConfigApi | null }) {
  const canSave = Boolean(api.saveTask);
  const [busy, setBusy] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ part: string; outcome: Outcome } | null>(null);
  const [storage, setStorage] = useState<PlanStorage>(task.planStorage ?? task.storage);
  const [sandbox, setSandbox] = useState(task.sandbox);
  const [goOn, setGoOn] = useState<GoOn>(() => goOnOf(task));
  const [moveStarts, setMoveStarts] = useState(task.moveStarts === true);
  const [bare, setBare] = useState(task.bare === true);
  // An agent whose CLI has no sandbox on this computer may work without one, on its own switch (#730): shown only where there is one.
  const noSandbox = list.adapters.find((a) => a.implement !== null && a.bare != null) ?? null;
  const [text, setText] = useState(task.instructions ?? '');
  const [saved, setSaved] = useState(task.instructions ?? '');
  const [savedAt, setSavedAt] = useState(task.instructionsAt);
  const [draft, setDraft] = useState<{ from: string[] } | null>(null);
  // A draft replaces the whole box, so with words in it nobody saved, the first press only asks and the second one drafts.
  const [replacing, setReplacing] = useState(false);
  const usable = list.adapters.filter((a) => !a.problem);
  const [adapter, setAdapter] = useState<AssignAdapter | null>(usable.find((a) => a.name === list.preferred)?.name ?? (usable.length === 1 ? usable[0]!.name : null));
  const plain = usePlain();
  const steps = `${modeInfo('implement', plain.on).label} and ${modeInfo('verify', plain.on).label}`;

  const save = async (part: string, change: TaskChange, done: string, undo?: () => void): Promise<TaskSettings | null> => {
    if (!api.saveTask) return null;
    setBusy(part);
    setOutcome(null);
    try {
      const after = await api.saveTask(toilProject, change);
      setOutcome({ part, outcome: { ok: true, message: done, warnings: [] } });
      onSaved();
      return after;
    } catch (e) {
      undo?.();
      setOutcome({ part, outcome: failedOutcome(e) });
      return null;
    } finally {
      setBusy(null);
    }
  };
  const said = (part: string) => <OutcomeLine outcome={outcome?.part === part ? outcome.outcome : null} />;
  // Settings saved in Toil UI before toil kept them: shown and used, and moved into the Toil project only on this press.
  const waiting = task.waiting ? waitingWords(task.waiting) : [];
  const move = async () => {
    if (!api.moveTask) return;
    setBusy('move');
    setOutcome(null);
    try {
      await api.moveTask(toilProject);
      setOutcome({ part: 'move', outcome: { ok: true, message: `Moved. ${toilProject} keeps these settings now, and toil's pages read them too.`, warnings: [] } });
      onSaved();
    } catch (e) {
      setOutcome({ part: 'move', outcome: failedOutcome(e) });
    } finally {
      setBusy(null);
    }
  };
  const over = text.length > MAX_PROJECT_INSTRUCTIONS;
  const changed = text !== saved;

  // What a draft would overwrite: text a person typed and hasn't saved. An unedited draft is the agent's own, and saved text is still saved.
  const unsaved = changed && text.trim() !== '' && !draft;
  const writeDraft = async () => {
    if (!api.draftInstructions || !adapter) return;
    if (unsaved && !replacing) return setReplacing(true);
    setReplacing(false);
    setBusy('draft');
    setOutcome(null);
    try {
      const d = await api.draftInstructions(toilProject, adapter);
      setText(d.text);
      setDraft({ from: d.from });
    } catch (e) {
      setOutcome({ part: 'instructions', outcome: failedOutcome(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="change agent-task" data-agent-task="">
      {!canSave && (
        <p className="config-off" data-agent-task-off="">
          <strong>Read only here.</strong> This Toil UI can't save a Toil project's agent settings (sample data never can), so these show what is set.
        </p>
      )}

      {canSave && api.moveTask && waiting.length > 0 && (
        <div className="assign-warn" role="status" data-steps-waiting="">
          <p>
            <strong>Toil UI still keeps {listed(waiting)} for {toilProject}.</strong> Agents here use them. Move them to toil so the Toil project keeps them, and a coding agent following toil's pages reads them too.
          </p>
          <div className="change-actions">
            <button type="button" className="btn" disabled={busy !== null} onClick={() => void move()} data-steps-move="">
              {busy === 'move' ? 'Moving…' : 'Move these settings to toil'}
            </button>
          </div>
        </div>
      )}
      {said('move')}

      <RefineTask
        toilProject={toilProject}
        task={task}
        config={config}
        canSave={canSave}
        busy={busy === 'refine'}
        outcome={outcome?.part === 'refine' ? outcome.outcome : null}
        onSave={(next) => save('refine', { refine: next }, `Saved. Refine on ${toilProject} works this way from its next run.`)}
      />

      <section className="agent-task__part" aria-label="When it stops for you" data-agent-route="">
        <StepRoute
          heading
          note={canSave ? null : 'Sample data, so nothing is saved here.'}
          from="refine"
          goOn={goOn}
          toilProject={toilProject}
          remembers={canSave}
          disabled={!canSave || busy !== null}
          onChange={(next) => {
            const before = goOn;
            setGoOn(next);
            void save('route', { ...(next.refine !== before.refine ? { refine: { approveUnseen: next.refine } } : {}), ...(next.plan !== before.plan || next.implement !== before.implement ? { goOn: { ...(next.plan !== before.plan ? { plan: next.plan } : {}), ...(next.implement !== before.implement ? { implement: next.implement } : {}) } } : {}) }, `Saved. The next run on ${toilProject} starts with this, and you can change it there.`, () => setGoOn(before));
          }}
        />
        {said('route')}
        <div className="pic-cards">
          <PictureToggle
            label="Moved cards open the next step"
            line="Opens the start form; never starts an agent."
            picture={<ThemeArt art="floorQueue" />}
            on={moveStarts}
            disabled={!canSave || busy !== null}
            attrs={{ 'data-move-starts': '' }}
            onChange={(on) => {
              setMoveStarts(on);
              void save('route', { moveStarts: on }, on ? `Moving a card on ${toilProject} now opens its Plan or Implement, ready for you to press Start.` : `Moving a card on ${toilProject} only moves it.`, () => setMoveStarts(!on));
            }}
          />
        </div>
      </section>

      <Fold id="agent-task-plans" title="Where plans are kept" now={PLAN_STORAGE_INFO[storage].label} set={task.planStorage !== null}>
        <p className="note">
          {task.planStorage === null
            ? `The default for ${list.repos.length === 1 ? 'one repository' : list.repos.length === 0 ? 'no repository Toil UI can copy' : `${list.repos.length} repositories`}; nobody has picked yet. `
            : 'A pick is saved as you press it. '}
          <InfoTip label="where plans are kept" tip={PLAN_STORAGES.map((s) => `${PLAN_STORAGE_INFO[s].label}: ${PLAN_STORAGE_INFO[s].does}`).join(' ')} triggerProps={{ 'data-plans-tip': '' }}>
            {PLAN_STORAGES.map((s) => (
              <p key={s}>
                <strong>{PLAN_STORAGE_INFO[s].label}.</strong> {PLAN_STORAGE_INFO[s].does}
              </p>
            ))}
          </InfoTip>
        </p>
        <PictureChoice
          hideLabel
          className="places"
          label="Where plans are kept"
          value={storage}
          attrs={{ 'data-field': 'plan-storage' }}
          options={PLAN_STORAGES.map((s) => ({
            id: s,
            label: PLAN_STORAGE_INFO[s].label,
            picture: (
              <svg className="place" viewBox="0 0 96 80" width={96} height={80}>
                {PLACE[s]}
              </svg>
            ),
            line: PLACE_LINE[s],
          }))}
          onChange={(key) => {
            if (!canSave || busy) return;
            const before = storage;
            setStorage(key as PlanStorage);
            void save('storage', { planStorage: key as PlanStorage }, `Plans for ${toilProject} are now kept ${PLAN_STORAGE_INFO[key as PlanStorage].label.toLowerCase()}.`, () => setStorage(before));
          }}
        />
        {said('storage')}
      </Fold>

      <Fold id="agent-task-sandbox" title="Building and testing" now={sandbox && bare ? 'On, with and without a sandbox' : bare ? 'On, without a sandbox' : sandbox ? 'On, in a sandbox' : 'Off'} set={task.sandbox || task.bare === true}>
        <p className="note">
          Nothing runs until a person starts it. <Help topic="sandbox" />
        </p>
        <div className="allow">
          <PictureToggle
            label="Let an agent build and test in a sandbox"
            picture={<ThemeArt art="floorBuilding" />}
            on={sandbox}
            disabled={!canSave || busy !== null}
            describedBy="agent-task-sandbox-reach"
            attrs={{ 'data-sandbox-switch': '' }}
            onChange={(on) => {
              setSandbox(on);
              void save('sandbox', { sandbox: on }, on ? `An agent may now be started on ${steps} in ${toilProject}. Each start still asks first.` : `${steps} are off for ${toilProject}.`, () => setSandbox(!on));
            }}
          />
          <Reaches id="agent-task-sandbox-reach" lines={SANDBOX_SHORT} whole={consentText(SANDBOX_CONSENT)} />
        </div>
        {said('sandbox')}
        {noSandbox && (
          <>
            <div className="allow">
              <PictureToggle
                label={`Let ${noSandbox.label} build and test without a sandbox`}
                picture={<CrewMember adapter={noSandbox.name} size={96} />}
                on={bare}
                disabled={!canSave || busy !== null}
                describedBy="agent-task-bare-reach"
                attrs={{ 'data-bare-switch': '' }}
                onChange={(on) => {
                  setBare(on);
                  void save('bare', { bare: on }, on ? `${noSandbox.label} may now be started on ${steps} in ${toilProject} with no sandbox. Each start still asks first.` : `${noSandbox.label} no longer works without a sandbox in ${toilProject}.`, () => setBare(!on));
                }}
              />
              <Reaches id="agent-task-bare-reach" lines={BARE_SHORT} whole={consentText(BARE_CONSENT)} />
            </div>
            {said('bare')}
          </>
        )}
      </Fold>

      <Fold id="agent-task-instructions" title="Project instructions" now={changed ? 'Not saved yet' : saved ? 'Written' : 'None yet'} set={Boolean(task.instructions)}>
        <p className="note">
          How to install, build and test this project, for every agent. <Help topic="project-instructions" />
        </p>
        <AreaField
          label="Instructions"
          value={text}
          onChange={(v) => canSave && (setText(v), setDraft(null), setReplacing(false))}
          rows={10}
          // The box is the draft's to fill while it is being written: a word typed meanwhile would be overwritten when it lands.
          disabled={busy === 'draft'}
          hint={`${text.length.toLocaleString('en')} of ${MAX_PROJECT_INSTRUCTIONS.toLocaleString('en')} characters.${savedAt && !changed ? ` Saved ${dateTime(savedAt)}.` : saved || changed ? '' : ' None saved yet.'}`}
        />
        {draft && (
          <div className="assign-warn" data-draft-note="" role="status">
            <p>
              <strong>This draft isn't saved.</strong> An AI agent wrote it from the code; read it, fix what is wrong, then save it.
            </p>
            {draft.from.length > 0 && (
              <p className="note any-break">
                Written from: {draft.from.join(', ')}
              </p>
            )}
          </div>
        )}
        {over && (
          <p className="failure" role="alert">
            That is {(text.length - MAX_PROJECT_INSTRUCTIONS).toLocaleString('en')} characters over the {MAX_PROJECT_INSTRUCTIONS.toLocaleString('en')} a Toil project keeps. Shorten it to save.
          </p>
        )}
        {api.draftInstructions && usable.length > 1 && (
          <AgentCards compact label="Which AI agent drafts" cards={readyCards(usable)} value={adapter} onChange={(v) => setAdapter(v as AssignAdapter)} />
        )}
        <div className="change-actions">
          <button
            type="button"
            className="btn btn--accent"
            disabled={!canSave || busy !== null || over || !changed}
            onClick={async () => {
              const after = await save('instructions', { instructions: text.trim() ? text : null }, text.trim() ? `Saved. Agents working on ${toilProject} follow these from their next run.` : `Cleared. ${toilProject} has no project instructions.`);
              if (!after) return;
              setSaved(after.instructions ?? '');
              setText(after.instructions ?? '');
              setSavedAt(after.instructionsAt);
              setDraft(null);
            }}
            data-save-instructions=""
          >
            {busy === 'instructions' ? 'Saving…' : 'Save instructions'}
          </button>
          {api.draftInstructions && (
            <button type="button" className="btn" disabled={busy !== null || !adapter} onClick={() => void writeDraft()} title="An AI agent reads the Toil project's code (its README, package files and scripts) and writes a first draft into the box. Nothing is saved until you press Save." data-draft-instructions="">
              <AgentMark />
              {busy === 'draft' ? 'Drafting…' : replacing ? 'Replace what you typed' : 'Draft with AI agent'}
            </button>
          )}
          {replacing && (
            <span className="note" role="status" data-draft-replace="">
              A draft replaces what you typed and haven't saved. Press again to replace it, or save first.
            </span>
          )}
          {api.draftInstructions && usable.length === 0 && (
            <span className="note">
              No AI agent is set up on this computer yet.{' '}
              <NavButton href={AGENT_SETTINGS_HREF} size="sm">
                Set up an AI agent
              </NavButton>
            </span>
          )}
        </div>
        {said('instructions')}
      </Fold>
    </div>
  );
}
