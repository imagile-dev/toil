/**
 * One agent's work on one item, in a drawer over the board or whichever of the toil project's pages asked for it
 * (#697). It took the assignment page's place: an agent's work is read beside the board it came from, and the address
 * says so (`?agent=<assignment id>`), so a notice, a bookmark or a colleague's link opens the same drawer.
 *
 * What it shows first depends on where the run is (principle 11, one focus):
 *
 * - **working**: what it is doing now, then what it did as it does it (talk-steps.tsx), arriving line by line from the
 *   server's event stream and following the newest unless the person scrolled up;
 * - **questions** the run stopped on, one at a time, as the board's speech bubble asks them (talk.tsx): the last Send
 *   starts the agent again;
 * - **changes to review**: each with its one Apply, then how the agent says it went;
 * - **finished**: how it went, and the one step that follows;
 * - **failed**: what went wrong and what to do about it, which never leaves the screen (principle 4).
 *
 * The field to write to the agent stays at the panel's foot wherever the run takes a message.
 *
 * Then, one layer down: what Toil UI found before the start, the plan and where it is kept, the branch with its diff
 * and the presses that commit and push it, and the one button for the step that follows. The session word for word, what
 * the run started on, its run details (the task's folder among them), a stale run's renewal and the earlier questions
 * each open on request. What a button does is in its tooltip, never in a sentence beside it (principle 11).
 *
 * Nothing here writes on its own. Apply, Commit, Push, keeping a plan and sending an answer each ask the server to do
 * one thing it already holds, on this press, and what came of it is said beside the control that was pressed
 * (principle 4): the drawer scrolls, so a failure reported at its top would be a failure nobody saw. The case file, moved from the archive to the desk, with the signature
 * line still at the bottom of every page.
 */

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
  useState,
  type ReactNode,
} from "react";
import { Button } from "react-aria-components";
import { currentQuery } from "../address.ts";
import { noteApplied } from "../applied.ts";
import { AgentMark } from "../components/agent-mark.tsx";
import { SummaryChevron } from "../components/disclosure.tsx";
import { CrewMember } from "../components/crew.tsx";
import { EditLink, Help } from "../components/help.tsx";
import { ExternalLink } from "../components/external-link.tsx";
import {
  AnswerText,
  Cited,
  ItemHrefContext,
  ItemLink,
} from "../components/items.tsx";
import { Path, Scroller, Url } from "../components/layout.tsx";
import { NavButton } from "../components/nav-button.tsx";
import { UsageFooter } from "../components/usage.tsx";
import { useData } from "../data.ts";
import {
  AGENT_SETTINGS_HREF,
  dateTime,
  day,
  peekHref,
  shortKey,
  sourceLabel,
  unagentHref,
} from "../format.ts";
import { usePlain } from "../plain-words.ts";
import { matches, typingIn } from "../shortcuts.ts";
import { motionWelcome } from "../motion.ts";
import { useKeptFocus } from "../pressing.ts";
import type { DrawerPress } from "../format.ts";
import { WORDS, heldLine, nextStep, stepLabel } from "./card.ts";
import { DrawerJourney } from "./journey-strip.tsx";
import {
  clock,
  journey,
  plannedByRefine,
  remoteHost,
  reviewUrl,
  stepStateText,
} from "./journey.ts";
import { useAssignmentRecord, useAssignments, useReadsReady } from "./live.ts";
import {
  ADAPTER_NAME,
  commitMessage,
  OUTCOME_LABEL,
  PLAN_STORAGE_INFO,
  answerWords,
  applyResultText,
  liveLine,
  modeInfo,
  noteRepeatsQuestion,
  pending,
  renewRefusal,
  changesItem,
  rewriteOf,
  runMs,
  runText,
  sayTo,
  stepsNamed,
  worksInCode,
  writesPlan,
  byHand,
  awaitsApproval,
  isStory,
  storyWaits,
  type Assignment,
  type AssignmentRecord,
  type AssignMode,
  type Branch,
  type Plan,
} from "./model.ts";
import { Rearrange } from "../rearrange.tsx";
import { AssignedCard, CheckAgain } from "./proposals.tsx";
import { RulesCheckLine, checkFor, missedRuleLines } from "./rules-check.tsx";
import { markSeen } from "./seen.ts";
import { Questions, SayField, Tipped, roundOf, whoIs } from "./talk.tsx";
import { SessionView, Steps, YourMessage } from "./talk-steps.tsx";
import {
  AssignModal,
  Findings,
  StateChip,
  assignmentHref,
  usageText,
} from "./views.tsx";
import { homeText } from "../home-path.ts";
import "./assign.css";
import "./step-route.css";

const when = (iso: string | null) => (iso ? dateTime(iso) : "not yet");
/** What came of a press, and which control it belongs beside: `head` for the drawer's own actions, else the part's name. */
interface Said {
  at: string;
  ok: boolean;
  text: string;
}

/** The outcome of a press, where that press was made: a failure as an alert, a success as a status. Nothing while there is none for this control. */
function Outcome({ said, at }: { said: Said | null; at: string }) {
  if (!said || said.at !== at) return null;
  return (
    <p
      className={`agent-said ${said.ok ? "note" : "failure"}`}
      role={said.ok ? "status" : "alert"}
      data-agent-outcome={at}
    >
      {said.text}
    </p>
  );
}

/** Item links inside the drawer open that item's drawer over the same page; closing it comes back to this one. */
function PeekFromHere({ children }: { children: ReactNode }) {
  const here = typeof window === "undefined" ? "#/" : window.location.hash;
  return (
    <ItemHrefContext.Provider value={(_d, id) => peekHref(here, id)}>
      {children}
    </ItemHrefContext.Provider>
  );
}

/** What on the page leads to a run, best first: where focus goes back to when the control that opened its panel is gone. */
const LEADS_TO = (id: string) => ["data-agent-open", "data-pixel-worker", "data-pixel-next"].map((at) => `[${at}="${CSS.escape(id)}"]`);

/** The drawer's frame: the item's key, Close, the title that takes focus when it opens, and, at its foot, the field to write to the agent. */
function Frame({
  id,
  label,
  title,
  foot,
  opener,
  children,
}: {
  id: string;
  /** What had the focus as the drawer opened: the button, card or worker that was pressed, wherever it is. */
  opener: RefObject<Element | null>;
  label: ReactNode;
  title: ReactNode;
  foot?: ReactNode;
  children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const here = typeof window === "undefined" ? "#/" : window.location.hash;
  const close = unagentHref(here);
  useEffect(() => {
    const had = document.activeElement;
    if (!opener.current && had && had !== document.body && !had.closest("aside.item-drawer, .talk-bubble")) opener.current = had;
    // The panel is in view already, beside the page or over it, so the page has no reason to move.
    heading.current?.focus({ preventScroll: true });
    // An item's drawer that was open over this one hands focus back to the page as it closes; this one then takes it again.
    const again = setTimeout(() => {
      if (
        heading.current &&
        !heading.current.closest("aside")?.contains(document.activeElement)
      )
        heading.current.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (!typingIn(e.target) && matches("drawerClose", e))
        window.location.hash = close;
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(again);
      window.removeEventListener("keydown", onKey);
      // Focus goes back to what opened the drawer, once the page behind has drawn; where that is gone (a finished run's
      // worker, read and off the floor), to another way into the run, else to the page's own heading.
      setTimeout(() => {
        const q = currentQuery();
        if (q.has("agent") || q.has("item")) return;
        const back = [
          opener.current?.isConnected ? opener.current : null,
          ...LEADS_TO(id).map((at) => document.querySelector(at)),
          document.querySelector("[data-pixel-next], [data-tab-panel], main h1"),
        ].find((el) => el instanceof HTMLElement);
        (back as HTMLElement | undefined)?.focus();
      });
    };
  }, [id, close, opener]);
  // Beside the page the panel starts wherever the tabs end, so it is as tall as what is left of the screen: its foot, with
  // the field to write in, is never below the fold.
  const panel = useRef<HTMLElement>(null);
  // Send and Apply go with their press; the keyboard stays in the panel, at its title.
  useKeptFocus(panel, () => heading.current);
  useLayoutEffect(() => {
    const fit = () => {
      const el = panel.current;
      if (!el) return;
      const beside = getComputedStyle(el).position === "sticky";
      el.style.maxHeight = beside
        ? `${Math.max(320, Math.round(window.innerHeight - Math.max(8, el.getBoundingClientRect().top) - 8))}px`
        : "";
    };
    fit();
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  });
  return (
    <aside
      ref={panel}
      className="item-drawer agent-drawer"
      aria-labelledby="agent-drawer-title"
      data-agent-drawer={id}
    >
      <div className="drawer__top">
        <span className="drawer__key">{label}</span>
        <span className="drawer__actions">
          <a
            className="btn btn--small"
            href={close}
            aria-label="Close the drawer"
            data-drawer-close=""
          >
            Close
          </a>
        </span>
      </div>
      <h2
        id="agent-drawer-title"
        ref={heading}
        tabIndex={-1}
        className="drawer__title"
      >
        {title}
      </h2>
      {children}
      {foot}
    </aside>
  );
}

/** The drawer for one assignment, beside the view; Escape or Close goes back to the view alone. */
export function AgentDrawer({ id }: { id: string }) {
  const { toilProject, assignments: api } = useData();
  const { record, problem, reload, reread } = useAssignmentRecord(id);
  // Kept here, over the frame that says it is reading and the one that shows the run: only the first sees what was pressed.
  const opener = useRef<Element | null>(null);
  if (!api || (problem && !record)) {
    return (
      <Frame id={id} opener={opener} label="AI agent" title="No such agent run">
        <p className="error" role="alert">
          {problem ?? "This view has no agent runs."}
        </p>
        <p className="note">
          It may belong to another Toil project, or have been removed. The AI
          agents panel lists the ones {toilProject.name} has.
        </p>
      </Frame>
    );
  }
  if (!record) {
    return (
      <Frame id={id} opener={opener} label="AI agent" title="Reading its work…">
        <p className="note">One moment.</p>
      </Frame>
    );
  }
  return (
    <Loaded a={record} opener={opener} reload={reload} reread={reread} problem={problem} />
  );
}

/** A step that ran, as the line that points to it says it. */
const PAST: Record<AssignMode, string> = {
  refine: "Refined",
  plan: "Planned",
  implement: "Implemented",
  verify: "Verified",
  investigate: "Investigated",
};
/** What the next-step button starts, for its tooltip. */
const NEXT_TIP: Record<AssignMode, string> = {
  refine: "An agent reads the item and asks what it leaves open.",
  plan: "An agent writes the build plan from the item, its links and the code.",
  implement:
    "An agent builds it from this plan, in a copy of the code of its own.",
  verify: "An agent builds, tests and tries out what the branch holds.",
  investigate: "An agent reads around the item and reports.",
};

/** Where in the drawer each press a next action can name is, so the drawer opens scrolled to it with focus on it. */
const PRESS_AT: Record<DrawerPress, string> = {
  commit: "[data-commit]",
  push: "[data-push]",
  apply: "[data-apply]",
  answer: "[data-agent-questions] [data-talk-choice], [data-agent-questions] textarea",
  keep: "[data-keep-plan]",
  start: "[data-agent-start]",
};
const isPress = (v: string | null): v is DrawerPress =>
  v !== null && Object.hasOwn(PRESS_AT, v);

/** Brings one press of an open drawer into view and focus; false while it isn't drawn yet. */
function bringPress(id: string, press: DrawerPress): boolean {
  const el = document.querySelector<HTMLElement>(
    `[data-agent-drawer="${CSS.escape(id)}"] :is(${PRESS_AT[press]})`,
  );
  if (!el) return false;
  // A press already in view is left where it is: the page moves only for what can't be seen.
  const { top, bottom } = el.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight)
    el.scrollIntoView?.({
      block: "center",
      behavior: motionWelcome() ? "smooth" : "auto",
    });
  el.focus({ preventScroll: true });
  return true;
}

function Loaded({
  a,
  opener,
  reload: reloadRecord,
  reread,
  problem,
}: {
  a: AssignmentRecord;
  opener: RefObject<Element | null>;
  reload: () => void;
  reread: () => Promise<void>;
  problem: string | null;
}) {
  const { assignments, now, byId, preview } = useData();
  const api = assignments!;
  const plain = usePlain();
  const { reload: reloadList, list } = useAssignments(a.toilProject);
  const readsReady = useReadsReady(a.item);
  const [said, setSaid] = useState<Said | null>(null);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [next, setNext] = useState<AssignMode | null>(null);
  const reload = () => (reloadRecord(), reloadList());
  /** After an answer or a message: the list for the page behind, and this record before the field comes back. */
  const settled = () => (reloadList(), reread());

  // A finished run that somebody has opened is no longer news on its card.
  useEffect(() => {
    if (a.state === "done" || a.state === "failed") markSeen(a.id);
  }, [a.id, a.state]);

  // Opened from a next action that names a press ("Commit the change", `?press=commit`): once that press is drawn, the
  // drawer scrolls to it and puts focus on it, after the title took focus on opening (#709). Once only, per run and press.
  const brought = useRef<string | null>(null);
  const led = useRef<string | null>(null);
  useEffect(() => {
    const press = currentQuery().get("press");
    if (!isPress(press) || brought.current === `${a.id}:${press}`) return;
    const t = setTimeout(() => {
      if (bringPress(a.id, press)) brought.current = `${a.id}:${press}`;
    }, 50);
    return () => clearTimeout(t);
  });

  // `at` is the control the press was made on, where its outcome is said. `what` is the line to show once the call
  // returns: a fixed sentence, or one read from the assignment it returned, which may say the press came to nothing
  // (an Apply toil refused comes back as an assignment, not as an error).
  const act = async (
    at: string,
    what:
      string | ((after: Assignment) => string | { ok: boolean; text: string }),
    run: () => Promise<Assignment>,
  ) => {
    setBusy(true);
    setSaid(null);
    try {
      const after = await run();
      const came = typeof what === "string" ? what : what(after);
      setSaid(
        typeof came === "string"
          ? { at, ok: true, text: came }
          : { at, ...came },
      );
    } catch (e) {
      setSaid({
        at,
        ok: false,
        text: e instanceof Error ? e.message : String(e),
      });
    } finally {
      reloadList();
      // The buttons stay off until the record has been read again, so a second press can't act on what the first one just changed.
      await reread();
      setBusy(false);
    }
  };

  const item = byId.get(a.item);
  const waitingStart = a.state === "queued" && a.waiting === "start";
  const inRun = a.state === "working" || a.state === "queued";
  // The questions it stopped on, a build's one or a Refine's few.
  const asks = roundOf(a);
  const open = a.proposals.filter((p) => p.status === "pending");
  const appliedOnes = a.proposals.filter((p) => p.status === "applied");
  // A proposal still to apply or dismiss: Apply and Dismiss settle the run, so Mark reviewed waits until none is left.
  const unsettled = a.proposals.some(pending);
  // Changes met at the top stay there once they are applied: nothing moves out from under the press that settled it.
  if (unsettled) led.current = a.id;
  const lead = led.current === a.id;
  // A Refine (not a fix held to rules): what nobody could answer is "still unknown", and refining again can settle it.
  const refining = a.mode === "refine" && !a.rules?.length;
  // Every proposal applied: the change is made, and the drawer says so rather than how to make it.
  const everyApplied =
    a.proposals.length > 0 && appliedOnes.length === a.proposals.length;
  // A plan or a rule fix ends in the change to review, so its proposals lead, above the questions and what the agent said; elsewhere the report leads.
  const proposalsFirst =
    a.mode === "plan" || a.mode === "refine" || Boolean(a.rules?.length);
  const area = item?.source.area;
  const tracker = area ? sourceLabel(area) : "the tracker";
  const who = whoIs(a);
  const code = worksInCode(a.mode);
  const nameOf = (id: string) => {
    const it = byId.get(id);
    return it ? `${sourceLabel(it.source.area)} ${shortKey(it)}` : id;
  };
  const sample = preview
    ? " This is sample data, so nothing was written anywhere."
    : "";
  const following = nextStep(a);
  // Where the item stands: the step after this one may have run already, and then the drawer says so rather than offer it again.
  const j = journey(list?.assignments ?? [], a.item, { ready: readsReady });
  const after = following
    ? (j.steps.find((s) => s.step === following.mode) ?? null)
    : null;
  // A later run that failed doesn't count: the step is offered again.
  const takenUp =
    after?.run &&
    after.run.id !== a.id &&
    after.run.createdAt > a.createdAt &&
    after.state !== "failed"
      ? after
      : null;
  // A Plan still queued for an item that has a plan already (a Refine wrote it): taking it off is the likely press.
  const planned =
    a.mode === "plan" && a.state === "queued"
      ? (list?.assignments.find(
          (x) =>
            x.item === a.item &&
            x.id !== a.id &&
            (plannedByRefine(x) ||
              (x.mode === "plan" && Boolean(x.plan) && x.state !== "failed")),
        ) ?? null)
      : null;
  const verified =
    a.mode === "implement" &&
    j.steps[3]!.state === "done" &&
    Boolean(j.steps[3]!.run && j.steps[3]!.run.createdAt > a.createdAt);
  const refused = renewRefusal(a);
  const canRenew = Boolean(a.stale && !refused);
  // The rewrite of the item, and how it stands against the ticket rules: each rule it misses is also still unknown.
  const rewrite = rewriteOf(a);
  const check = rewrite ? checkFor(a, rewrite.id) : null;
  const missedRules = missedRuleLines(check);
  // While the rewrite waits, its card says which rules it misses, above the buttons.
  const unknowns = [...a.questions, ...(rewrite?.status === "pending" || rewrite?.status === "failed" ? [] : missedRules)];
  // Where the task's copy of the code is: one step in, under Run details, since the branch is what a person acts on.
  const folder = a.branch?.folder ?? a.worktree?.folder ?? null;

  const markReviewed = (at: string) => (
    <Button
      className="btn"
      onPress={() => act(at, "Marked reviewed.", () => api.finish(a.id))}
      isDisabled={busy}
    >
      Mark reviewed
    </Button>
  );
  // One name for changes that wait, a rewrite's or any other's, on every screen (#709, #697).
  const story = isStory(a) && rewrite !== null && !inRun;
  const proposalsHeading = open.length > 0
      ? story && storyWaits(a) ? WORDS.toApprove : WORDS.toReview
      : a.approved ? "Story approved"
      : a.proposals.some((p) => p.status === "applied" && changesItem(a, p))
        ? "Rewrite applied"
        : everyApplied
          ? "Applied"
          : "What it proposed";
  // What the approval sets going, said before it is pressed.
  const [firstNext, ...laterNext] = (a.then ?? []).map((m) => modeInfo(m, plain.on).label);
  // Approving a story that misses a rule writes it, but the step after it is held until the rules are met: said before the press.
  const short = story && storyWaits(a) && missedRules.length > 0;
  const approving = short && firstNext ? `Approving writes it to ${tracker}. ${firstNext} waits until it meets every ticket rule.` : `Approving writes it to ${tracker}${firstNext ? ` and starts ${firstNext}` : ""}.${laterNext.length ? ` ${laterNext.join(" and ")} ${laterNext.length === 1 ? "follows" : "follow"} without asking again.` : firstNext ? "" : " Nothing else starts until you start it."}`;
  const proposals = a.proposals.length > 0 && (
    <section className="proposals" aria-labelledby="assign-proposals">
      <h3 id="assign-proposals">{proposalsHeading}</h3>
      <p className="note" data-proposals-lede="">
        {everyApplied
          ? preview
            ? appliedOnes.length === 1
              ? "The change is applied in this sample."
              : "The changes are applied in this sample."
            : appliedOnes.length === 1
              ? `The applied change is in ${tracker}.`
              : `The applied changes are in ${tracker}.`
          : open.length > 0 && story && storyWaits(a)
            ? `Read it through. ${approving}`
          : open.length > 0
            ? `Nothing changes in ${tracker} until you press ${WORDS.apply}.`
            : "Each change the agent proposed."}{" "}
        <Help
          topic="proposal"
          note="Apply runs its toil command through the write gate: the connection needs writes on, and this press is the call's allow-write."
        />
      </p>
      {a.proposals.map((p) => (
        <Fragment key={p.id}>
          {/* Above its card, so "the card below says why" is true of a refusal, and beside the Apply that was pressed. */}
          <Outcome said={said} at={`proposal:${p.id}`} />
          <AssignedCard
            // A note that only asks a QUESTION: line again is said once, on the Questions card below (#657, round 5).
            p={
              noteRepeatsQuestion(p.note, a.questions)
                ? { ...p, note: null }
                : p
            }
            tracker={tracker}
            quiet={Boolean(a.rules?.length)}
            approves={p.id === rewrite?.id && isStory(a)}
            busy={busy}
            onApply={() =>
              act(
                `proposal:${p.id}`,
                (after) => {
                  const done = after.proposals.find((x) => x.id === p.id);
                  if (done?.status === "applied" && done.outcome?.ok)
                    noteApplied(`assignment:${a.id}/${p.id}`, done.outcome.at);
                  return {
                    ok: done?.status === "applied",
                    text: applyResultText(after, p.id, p.title),
                  };
                },
                () => api.apply(a.id, p.id),
              )
            }
            onDismiss={() =>
              act(`proposal:${p.id}`, `Dismissed: ${p.title}.`, () =>
                api.dismiss(a.id, p.id),
              )
            }
            recheck={
              a.rules?.length && p.id === appliedOnes[0]?.id ? (
                <CheckAgain a={a} />
              ) : null
            }
            before={
              p.id === rewrite?.id && (
                  <>
                    <Outcome said={said} at="rules-check" />
                    <RulesCheckLine
                      a={a}
                      check={check}
                      toilProject={a.toilProject}
                      busy={busy}
                      onRefine={short ? () => setNext("refine") : undefined}
                      onCheck={
                        api.checkRules
                          ? () =>
                              act(
                                "rules-check",
                                "Checking the rewrite against the ticket rules.",
                                () => api.checkRules!(a.id),
                              )
                          : undefined
                      }
                    />
                  </>
              )
            }
            after={
              <>
                {p.id === a.proposals[0]!.id && writesPlan(a) && !inRun ? (
                  <PlanLine a={a} />
                ) : null}
              </>
            }
          />
        </Fragment>
      ))}
    </section>
  );

  // While a change waits for its yes, the panel is that one decision (principle 11): the change, what is still unknown and
  // what nobody checked stay open, and the rest is folded under them by name. How it went stays open where it went short.
  const wentShort =
    Boolean(a.summary) &&
    a.summary!.outcome !== "done" &&
    !(refining && rewrite && a.summary!.outcome === "partial");
  const reviewFolds = lead && !asks && !wentShort;
  // The same while its questions wait: the form is the one focus.
  const quiet = lead || Boolean(asks);
  // A plan that isn't kept yet asks for a press of its own, so it stays open.
  const planFolds = lead && Boolean(a.plan) && !a.plan!.waiting;
  const stillUnknown =
    unknowns.length > 0 && everyApplied ? (
      // Once every change is in, the questions are no longer the reader's next step, only what the team still owes an answer on.
      <ul className="rows assign-confirm" data-still-to-confirm="">
        {unknowns.map((q, i) => (
          <li key={i} className="note">
            Still to confirm with the team: <Cited text={q} chips />
          </li>
        ))}
      </ul>
    ) : (
      unknowns.length > 0 && (
        <section className="agent-part" aria-labelledby="assign-questions">
          <h3 id="assign-questions">
            {refining ||
            (missedRules.length > 0 && a.questions.length === 0)
              ? "Still unknown"
              : "Questions for you"}
          </h3>
          <ul className="rows">
            {unknowns.map((q, i) => (
              <li key={i}>
                <Cited text={q} chips />
              </li>
            ))}
          </ul>
          <p className="note">
            {refining
              ? `Refine the item again to answer them, or answer them in ${tracker}.`
              : proposalsFirst
                ? `Answer these in ${tracker}, then ask for a new ${a.rules?.length ? "rewrite" : "plan"}.`
                : `Answer these in ${tracker}, then send it to an agent again.`}
          </p>
        </section>
      )
    );
  // A Refine's checks are what to read before applying; once the rewrite is applied, they have been.
  const checks =
    a.summary &&
    !inRun &&
    a.summary.toCheck.length > 0 &&
    !(refining && rewrite?.status === "applied") ? (
      <>
        <h4 className="agent-check">Check by hand</h4>
        <ul className="agent-check-list" data-agent-to-check="">
          {a.summary.toCheck.map((c, i) => (
            <li key={i}>
              <Cited text={c} chips />
            </li>
          ))}
        </ul>
      </>
    ) : null;
  const howItWent = a.summary && (
    <>
      <p>
        {/* A Refine that came back with its rewrite did its job: what it couldn't settle is listed as still unknown, not a partial failure. */}
        {/* Once applied, the item itself changed, so the outcome says so rather than that a rewrite is ready (#709). */}
        {refining && rewrite?.status === "applied" ? (
          <strong className="agent-outcome agent-outcome--ready" data-rewrite-applied="">
            {a.approved ? "Story approved." : "Rewrite applied."}
          </strong>
        ) : refining && rewrite && a.summary.outcome === "partial" ? (
          <strong className="agent-outcome agent-outcome--ready">
            Rewrite ready.
          </strong>
        ) : (
          <strong
            className={`agent-outcome agent-outcome--${a.summary.outcome}`}
          >
            {OUTCOME_LABEL[a.summary.outcome]}.
          </strong>
        )}
      </p>
      <AnswerText text={a.summary.text} chips />
    </>
  );
  const plan = (a.plan !== undefined || a.planUnread) && !inRun && (
    <PlanPart
      a={a}
      busy={busy}
      said={said}
      folded={planFolds}
      {...(api.keepPlan
        ? {
            onKeep: () =>
              act(
                "plan",
                (after) =>
                  `Kept privately, as ${after.plan?.name ?? "a file in Toil UI's data folder"}.${sample}`,
                () => api.keepPlan!(a.id),
              ),
          }
        : {})}
    />
  );

  return (
    <Frame
      id={a.id}
      opener={opener}
      // The item's key is the way to the item itself: its own drawer opens over this one, and closing it comes back.
      label={
        <PeekFromHere>
          <ItemLink id={a.item} />
        </PeekFromHere>
      }
      title={a.itemTitle}
      foot={<Foot a={a} onSent={settled} />}
    >
      <PeekFromHere>
        {/* A part arriving or going as the run moves on slides the others along; it scrolls inside itself, so what goes is simply gone. */}
        <Rearrange
          on={[
            a.state,
            asks?.kind,
            a.summary?.outcome,
            Boolean(a.report),
            Boolean(a.stop),
            takenUp?.state,
            ...a.proposals.map((p) => p.status),
          ].join()}
          within="aside.agent-drawer"
          items=":scope > *"
          leaves={false}
        />
        {/* Each part ends with its own separator and stays whole, so a narrow drawer never starts a line with an orphan dot. */}
        <p className="item-meta" data-agent-meta="">
          <StateChip a={a} />{" "}
          <span className="agent-meta__part">
            <strong data-agent-step="">
              {a.rules?.length ? "Fix with AI agent" : stepLabel(a, plain.on)}
            </strong>{" "}
            ·
          </span>{" "}
          <span className="agent-meta__part">
            {a.adapter ? ADAPTER_NAME[a.adapter] : "no AI agent chosen yet"}{" "}
            <EditLink
              href={AGENT_SETTINGS_HREF}
              label="Edit the agent settings"
            />
          </span>
        </p>
        <DrawerJourney item={a.item} current={a.id} />
        {a.rules?.length ? (
          <p data-assignment-rule="">
            To meet{" "}
            {a.rules.length === 1 ? "the ticket rule" : "the ticket rules"}{" "}
            {a.rules.map((r, i) => (
              <Fragment key={r.rule}>
                {i > 0 && (i === a.rules!.length - 1 ? " and " : ", ")}
                <strong>{r.name}</strong>
              </Fragment>
            ))}
            .
          </p>
        ) : null}
        {problem && (
          <p className="failure" role="alert">
            Toil UI couldn't read this again: {problem}
          </p>
        )}

        {/* A failure and its fix never leave the screen (principle 4). */}
        {a.stop && (
          <p
            role="note"
            className={
              a.stop.reason === "injection" ? "assign-warn" : "failure"
            }
            data-agent-stop=""
          >
            {homeText(a.stop.message)} {a.stop.fix && homeText(a.stop.fix)}
          </p>
        )}

        {/* How far it goes without the person, and the way to change their mind while it is still going. */}
        {a.then?.length && a.state !== "failed" ? (
          <div className="agent-onward" data-agent-then={a.then.join(" ")}>
            <span>
              {!awaitsApproval(a) ? "Then straight on to " : a.consent?.covers?.includes("story") ? "Then straight on, with its story approved for you, to " : "Once you approve the story, on to "}
              <strong>
                {stepsNamed(a.then, (m) => modeInfo(m, plain.on).label)}
              </strong>
              .
            </span>
            {api.hold && (
              <Button
                className="btn btn--sm"
                onPress={() =>
                  act("head", "It stops for you after this step.", () =>
                    api.hold!(a.id),
                  )
                }
                isDisabled={busy}
                data-agent-hold=""
              >
                Stop after this step
              </Button>
            )}
          </div>
        ) : null}
        {a.held && (
          <p role="note" className="assign-warn" data-agent-held={a.held.step}>
            {homeText(heldLine(a.held))}
          </p>
        )}

        {planned && (
          <p className="assign-lead" data-already-planned={planned.id}>
            {planned.mode === "refine"
              ? "A plan was already written by Refine"
              : "A plan was already written"}{" "}
            {clock(planned.endedAt ?? planned.createdAt, now)}. Take this one
            off the queue, unless you want the plan written again.
          </p>
        )}
        <div className="assign-actions">
          {inRun && planned && (
            <Button
              className="btn btn--accent"
              onPress={() =>
                act("head", "Taken off the queue.", () => api.cancel(a.id))
              }
              isDisabled={busy}
              data-agent-stop-run=""
            >
              Take off the queue
            </Button>
          )}
          {waitingStart && (
            <Button
              className={planned ? "btn" : "btn btn--accent"}
              onPress={() => setStarting(true)}
              isDisabled={busy}
              data-agent-start=""
            >
              <AgentMark />
              Start…
            </Button>
          )}
          {a.state === "queued" && !planned && (
            <Button
              className="btn"
              onPress={() =>
                act("head", "Taken off the queue.", () => api.cancel(a.id))
              }
              isDisabled={busy}
              data-agent-stop-run=""
            >
              Take off the queue
            </Button>
          )}
          {a.state === "needs-you" &&
            !proposalsFirst &&
            !asks &&
            !unsettled &&
            markReviewed("head")}
          {/* The head's own presses are said here; a press further down the drawer is said beside its control. */}
          <span
            className={said?.at === "head" && !said.ok ? "failure" : "note"}
            role="status"
            data-agent-said=""
          >
            {said?.at === "head" ? said.text : ""}
          </span>
        </div>
        {waitingStart && (
          <AssignModal
            item={{ id: a.item, title: a.itemTitle }}
            start={a}
            isOpen={starting}
            onOpenChange={setStarting}
            onDone={reload}
          />
        )}

        {a.state === "working" && (
          <LiveSession
            a={a}
            line={
              a.live?.trim() ||
              liveLine(a, nameOf, (id) => byId.get(id)?.parent ?? null)
            }
            stop={
              <Button
                className="btn btn--sm"
                onPress={() =>
                  act("head", "Stopping it.", () => api.cancel(a.id))
                }
                isDisabled={busy}
                data-agent-stop-run=""
              >
                Stop
              </Button>
            }
          />
        )}
        {a.state === "queued" && (
          <p className="assign-live" role="status" data-assignment-live="">
            {waitingStart
              ? "Renewed, and waiting for you. Nothing runs until you press Start."
              : a.answered?.length || a.interviewed?.length
                ? "Your answers are in. It starts again as soon as a slot is free."
                : "Waiting for a free slot."}
          </p>
        )}

        {asks && (
          <section className="agent-ask" aria-label={`${who} asks`}>
            <p className="drawer__label">
              {who} asks{asks.kind === "ask" && <> <Help topic="agent-questions" /></>}
            </p>
            <Questions key={asks.questions[0]!.question} a={a} onSent={settled} />
          </section>
        )}

        {/* What waits on you comes straight under the status, each change with its one Apply; how the agent says it went follows. */}
        {lead && proposals}

        {/* What it couldn't settle, and what nobody checked, are what the decision rests on, so they follow it at once. */}
        {lead && stillUnknown}
        {lead && checks && (
          <section className="agent-part" data-agent-checks="">
            {checks}
          </section>
        )}
        {quiet && a.report && <ReportWarnings report={a.report} />}

        {a.summary && !inRun && !reviewFolds && (
          <section
            className="agent-summary"
            aria-labelledby="agent-summary"
            data-agent-summary={a.summary.outcome}
          >
            <h3 id="agent-summary" className="drawer__label">
              How {who} says it went
            </h3>
            {howItWent}
            {!lead && checks}
          </section>
        )}

        {/* Nothing was rewritten, or the rewrite was dismissed: the story it has is what the person approves. */}
        {awaitsApproval(a) && a.state === "needs-you" && !asks && open.every(byHand) && api.approve && (
          <section className="agent-part" aria-labelledby="agent-approve" data-agent-approve="">
            <h3 id="agent-approve">{WORDS.toApprove}</h3>
            <p className="note">
              {open.length > 0
                ? `The agent gave no toil command for this change, so put it in ${tracker} yourself if you want it. Approving takes the story as ${tracker} has it, and`
                : `${rewrite ? "You dismissed the rewrite" : "The agent changed nothing"}, so the story stays as it is in ${tracker}. Approving it`}{" "}
              starts {stepsNamed(a.then!.slice(0, 1), (m) => modeInfo(m, plain.on).label)}.
            </p>
            <div className="assign-actions">
              <Button className="btn btn--accent" onPress={() => act("approve", "Story approved.", () => api.approve!(a.id))} isDisabled={busy} data-approve="">
                {WORDS.approve}
              </Button>
            </div>
          </section>
        )}
        <Outcome said={said} at="approve" />

        {/* The step that follows waits until every change is applied or dismissed: Apply is the next press until then (#709). */}
        {following &&
          !unsettled &&
          (takenUp ? (
            // The next step ran already: the drawer goes to it, rather than offer to run it twice.
            <p className="agent-next" data-agent-next-taken={takenUp.run!.id}>
              {takenUp.state === "done"
                ? `${PAST[following.mode]} ${clock(takenUp.at ?? takenUp.run!.createdAt, now)}.`
                : `${modeInfo(following.mode, plain.on).label}: ${stepStateText(takenUp, now).toLowerCase()}.`}{" "}
              <NavButton
                href={assignmentHref(a.toilProject, takenUp.run!.id)}
                size="sm"
                data-agent-open={takenUp.run!.id}
              >
                {takenUp.state === "done" ? "Open the result" : "Open it"}
              </NavButton>
            </p>
          ) : (
            <div
              className="assign-actions agent-next"
              data-agent-next={following.mode}
            >
              <Tipped tip={NEXT_TIP[following.mode]}>
                <Button
                  className="btn btn--accent"
                  onPress={() => setNext(following.mode)}
                  isDisabled={busy}
                >
                  <AgentMark />
                  {following.label}…
                  <span className="sr-only">
                    {" "}
                    {modeInfo(following.mode, plain.on).label} {a.itemTitle}
                  </span>
                </Button>
              </Tipped>
            </div>
          ))}
        {/* The step that follows works in the repository this one did, and opens on its yes where the rest is settled. */}
        {next && (
          <AssignModal
            item={{ id: a.item, title: a.itemTitle }}
            mode={next}
            repo={a.repo}
            direct
            isOpen
            onOpenChange={(o) => !o && setNext(null)}
          />
        )}

        {!lead && proposalsFirst && proposals}
        {proposalsFirst &&
          a.state === "needs-you" &&
          !asks &&
          !awaitsApproval(a) &&
          !unsettled && (
            <div className="assign-actions assign-actions--after">
              {markReviewed("reviewed")}
            </div>
          )}
        <Outcome said={said} at="reviewed" />

        {!lead && stillUnknown}

        {a.report && !quiet && (
          <section className="agent-part" aria-labelledby="assign-report">
            <h3 id="assign-report">
              {a.mode === "investigate" ? "Report" : `What ${who} said`}
            </h3>
            <ReportBody a={a} report={a.report} />
          </section>
        )}

        {!lead && !proposalsFirst && proposals}

        {/* Before and during the run, what was found before the start is worth reading; once it has ended, it is a detail of the run. */}
        {a.findings && a.findings.length > 0 && inRun && (
          <section
            className="agent-part assign-found"
            aria-labelledby="agent-found"
          >
            <h3 id="agent-found">What Toil UI found before the start</h3>
            <Findings findings={a.findings} />
          </section>
        )}

        {!planFolds && plan}

        {a.branch && !(a.mode === "verify" && inRun) && (
          <BranchPart
            branch={a.branch}
            step={a.mode}
            verified={verified}
            message={item ? commitMessage(item, a.evidence) : null}
            busy={busy}
            said={said}
            {...(api.commit
              ? {
                  onCommit: () =>
                    act(
                      "commit",
                      (after) =>
                        `Committed on ${after.branch?.name ?? a.branch!.name}.${sample}`,
                      () => api.commit!(a.id, item ? commitMessage(item, a.evidence) : undefined),
                    ),
                }
              : {})}
            {...(api.push
              ? {
                  onPush: () =>
                    act(
                      "push",
                      (after) =>
                        `Pushed ${after.branch?.name ?? a.branch!.name}.${sample}`,
                      () => api.push!(a.id),
                    ),
                }
              : {})}
          />
        )}
        {!a.branch && a.worktree && !inRun && code && (
          <p className="note" data-agent-worktree="">
            Its work is on <code>{a.worktree.branch}</code>, in a copy of{" "}
            {a.worktree.repo} of its own.
          </p>
        )}

        {(a.renews || a.renewedBy) && (
          <p className="note">
            {a.renews && (
              <>
                This picks up where an earlier run left off.{" "}
                <NavButton
                  href={assignmentHref(a.toilProject, a.renews)}
                  kind="quiet"
                  size="sm"
                >
                  Open the earlier one
                </NavButton>{" "}
              </>
            )}
            {a.renewedBy && (
              <>
                It was run again since.{" "}
                <NavButton
                  href={assignmentHref(a.toilProject, a.renewedBy)}
                  kind="quiet"
                  size="sm"
                >
                  Open the newer one
                </NavButton>
              </>
            )}
          </p>
        )}

        {canRenew && (
          <div className="assign-actions">
            <Tipped
              tip={
                code
                  ? "Starts a fresh run with what this one left. It runs commands, so it waits for your Start and your yes."
                  : "Starts a fresh run with what this one left. This one stays as it is."
              }
            >
              <Button
                className="btn"
                onPress={() =>
                  act("renew", "Started again.", async () => {
                    const fresh = await api.renew(a.id);
                    window.location.hash = assignmentHref(
                      fresh.toilProject,
                      fresh.id,
                    );
                    return fresh;
                  })
                }
                isDisabled={busy}
                data-renew=""
              >
                <AgentMark />
                {WORDS.again}
              </Button>
            </Tipped>
            <Outcome said={said} at="renew" />
          </div>
        )}

        {/* While it works, all of this is the live session above. */}
        {a.transcript.length > 0 && a.state !== "working" && !quiet && (
          <section className="agent-part agent-did" aria-labelledby="agent-did" data-agent-did="">
            <div className="agent-live__head">
              <h3 id="agent-did">What it did</h3>
              <SessionView who={who} title={a.itemTitle} transcript={a.transcript} live={false} />
            </div>
            <details className="assign-run">
              <summary>
                <SummaryChevron />
                Step by step
              </summary>
              <Steps a={a} transcript={a.transcript} who={who} />
            </details>
          </section>
        )}

        {/* Everything else about the run, each a press away under its own name. */}
        <div className="agent-folds" data-agent-folds="">
          {quiet && (a.report || (a.summary && reviewFolds)) && (
            <details className="assign-run agent-said-fold" data-agent-report-fold="">
              <summary>
                <SummaryChevron />
                What {who} said
              </summary>
              <div className="agent-fold__body">
                {a.summary && reviewFolds && (
                  <div className="agent-fold__part" data-agent-summary={a.summary.outcome}>
                    {howItWent}
                  </div>
                )}
                {a.report && <ReportBody a={a} report={a.report} warned />}
              </div>
            </details>
          )}
          {planFolds && plan}
          {(a.interviewed?.some((r) => r.answers) ?? false) && (
            <details className="assign-run" data-agent-interviewed="">
              <summary>
                <SummaryChevron />
                Your earlier answers (
                {a
                  .interviewed!.filter((r) => r.answers)
                  .reduce((n, r) => n + r.questions.length, 0)}
                )
              </summary>
              <ol className="assign-lines">
                {a
                  .interviewed!.filter((r) => r.answers)
                  .flatMap((r, n) =>
                    r.questions.map((q, i) => (
                      <li key={`${n}-${i}`} className="assign-line">
                        <p>
                          <Cited text={q.question} />
                        </p>
                        <p>
                          <strong>You answered:</strong>{" "}
                          {answerWords(
                            q,
                            r.answers!.items[i] ?? { kind: "unknown", text: "" },
                          )}{" "}
                          <span className="note">
                            ({dateTime(r.answers!.at)})
                          </span>
                        </p>
                      </li>
                    )),
                  )}
              </ol>
            </details>
          )}

          {(a.answered?.length ?? 0) > 0 && (
            <details className="assign-run" data-agent-answered="">
              <summary>
                <SummaryChevron />
                Earlier questions and answers ({a.answered!.length})
              </summary>
              <ol className="assign-lines">
                {a.answered!.map((q, i) => (
                  <li key={i} className="assign-line">
                    <p>
                      <span className="note">{dateTime(q.at)}</span>{" "}
                      <Cited text={q.question} />
                    </p>
                    <p>
                      <strong>You answered:</strong>{" "}
                      {q.answer?.text ?? "nothing yet"}{" "}
                      {q.answer && (
                        <span className="note">({dateTime(q.answer.at)})</span>
                      )}
                    </p>
                  </li>
                ))}
              </ol>
            </details>
          )}

          {quiet && a.transcript.length > 0 && a.state !== "working" && (
            <details className="assign-run agent-did" data-agent-did="">
              <summary>
                <SummaryChevron />
                What it did
              </summary>
              <div className="agent-fold__body">
                <div>
                  <SessionView who={who} title={a.itemTitle} transcript={a.transcript} live={false} />
                </div>
                <Steps a={a} transcript={a.transcript} who={who} />
              </div>
            </details>
          )}

          {/* While it runs, the live session is the one focus; the evidence opens once the run has ended. */}
          {a.startedOn && !inRun && <StartedOn a={a} />}

          <details className="assign-run" data-assignment-run="">
            <summary>
              <SummaryChevron />
              Run details
            </summary>
            <p className="note">
              Created {when(a.createdAt)}; started {when(a.startedAt)};{" "}
              {a.endedAt ? `ended ${when(a.endedAt)}` : "still going"}; ran{" "}
              {runText(a.ranMs ?? runMs(a, now))}
              {(a.runs ?? 1) > 1 ? ` over ${a.runs} runs` : ""}; {usageText(a)}.{" "}
              {modeInfo(a.mode, plain.on).changes}
            </p>
            {folder && (
              <div className="agent-where" data-agent-folder="">
                <p className="note">The task's own folder on this computer:</p>
                <Path value={folder} what="folder" />
              </div>
            )}
            {a.consent && (
              <p className="note">
                You agreed to {a.follows ? "this run and the ones before it" : "this run"} {dateTime(a.consent.at)}, on the screen that said what its commands could reach.
              </p>
            )}
            {a.findings && a.findings.length > 0 && !inRun && (
              <section
                className="assign-found"
                aria-labelledby="agent-found"
                data-run-findings=""
              >
                <h4 id="agent-found">What Toil UI found before the start</h4>
                <Findings findings={a.findings} />
              </section>
            )}
            {a.stale && (
              <p className="note" data-stale-why="">
                Out of date: {a.stale.text}.{refused && !a.renewedBy ? ` ${refused}` : ""}
              </p>
            )}
          </details>
        </div>
      </PeekFromHere>
    </Frame>
  );
}

/** What Toil UI couldn't check of what the agent said: never behind a fold (principle 11). */
function ReportWarnings({
  report,
}: {
  report: NonNullable<AssignmentRecord["report"]>;
}) {
  if (report.warnings.length === 0 && report.unverified.length === 0)
    return null;
  return (
    <div className="answer-checks" role="note">
      {report.warnings.map((w, i) => (
        <p key={i}>{w}</p>
      ))}
    </div>
  );
}

/** What the agent said: its warnings, its words, and what the run used. */
function ReportBody({
  a,
  report,
  warned = false,
}: {
  a: AssignmentRecord;
  report: NonNullable<AssignmentRecord["report"]>;
  /** Its warnings are already on screen, outside the fold this sits in. */
  warned?: boolean;
}) {
  return (
    <>
      {!warned && <ReportWarnings report={report} />}
      {report.parts.map((p, i) => (
        <AnswerText key={i} text={p.text} chips />
      ))}
      {a.usage && <UsageFooter usage={a.usage} />}
    </>
  );
}

/**
 * One line under a planning run's Apply: what became of its build plan, whichever is true, and the press that brings
 * the plan into view. A run that doesn't plan gets no line.
 */
function PlanLine({ a }: { a: AssignmentRecord }) {
  const plan = a.plan ?? null;
  if (!plan)
    return (
      <p className="note" data-plan-line="none">
        Build plan: not written by this run, so there is nothing to implement
        from yet.
      </p>
    );
  const where = PLAN_STORAGE_INFO[plan.storage].label.toLowerCase();
  const show = () => {
    const heading = document.getElementById("agent-plan");
    const fold = heading?.closest("details");
    if (fold) fold.open = true;
    heading?.scrollIntoView?.({ block: "start" });
    heading?.focus();
  };
  return (
    <p className="note" data-plan-line={plan.waiting ? "waiting" : "kept"}>
      Build plan: written,{" "}
      {plan.waiting ? `not kept ${where} yet` : `kept ${where}`}.{" "}
      <Button className="btn btn--sm" onPress={show} data-open-plan="">
        Open the plan
      </Button>
    </p>
  );
}

/** The session as it happens: what it is doing now in one line, then what it did, following the newest. */
function LiveSession({ a, line, stop }: { a: AssignmentRecord; line: string; stop: ReactNode }) {
  const who = whoIs(a);
  return (
    <section className="agent-live" aria-labelledby="agent-live" data-agent-live="">
      <div className="agent-live__head">
        <h3 id="agent-live" className="drawer__label">
          Doing now
        </h3>
        <SessionView who={who} title={a.itemTitle} transcript={a.transcript} live />
        {stop}
      </div>
      <div className="agent-live__now">
        <CrewMember adapter={a.adapter} state="working" size={56} />
        <p className="assign-live" role="status" aria-live="polite" data-assignment-live="">
          {line}
        </p>
      </div>
      <Steps a={a} transcript={a.transcript} who={who} />
    </section>
  );
}

/**
 * The panel's foot, always in view: the field to write to the agent wherever its run takes a message, and, above it,
 * your last message while it waits or if it was never read. While the agent works, your messages are in its steps.
 */
function Foot({ a, onSent }: { a: AssignmentRecord; onSent: () => unknown }) {
  const field = <SayField a={a} onSent={onSent} />;
  const { assignments: api } = useData();
  const last = a.state === "working" ? null : (a.said?.at(-1) ?? null);
  const shown = last && last.state !== "read" ? last : null;
  if (!shown && (!api?.say || "refused" in sayTo(a))) return null;
  return (
    <div className="agent-foot" data-agent-foot="">
      {shown && <YourMessage text={shown.text} said={shown} who={whoIs(a)} />}
      {field}
    </div>
  );
}

/** The plan: where it is kept, its text, and, while it isn't where the toil project keeps plans, why, with the press that keeps it privately instead. */
function PlanPart({
  a,
  busy,
  said,
  folded = false,
  onKeep,
}: {
  a: AssignmentRecord;
  busy: boolean;
  said: Said | null;
  /** One closed fold among the others, while a change above it waits for its yes. */
  folded?: boolean;
  onKeep?: () => void;
}) {
  const plan: Plan | null = a.plan ?? null;
  // A Plan wrote it, and so did a Refine that planned in the same run: either way the plan is this run's own.
  const wrote = writesPlan(a);
  if (!plan) {
    if (wrote) return null;
    // A plan nobody could read is not "no plan" (principle 12): the run went on without one, and the drawer says which of the two it was.
    if (a.planUnread) {
      return (
        <p className="assign-warn" data-agent-plan="unread">
          The plan couldn't be read, so nobody knows whether there is one:{" "}
          {a.planUnread} It worked from the item alone.
        </p>
      );
    }
    return (
      <p className="note" data-agent-plan="none">
        No plan was found for this item, so it worked from the item alone.
      </p>
    );
  }
  const where = PLAN_STORAGE_INFO[plan.storage].label.toLowerCase();
  const kept = (
    <p className="note" data-plan-where="">
      Kept {where}: <code className="any-break">{plan.name}</code>
      {plan.storage === "repo" && a.worktree?.branch ? (
        <>
          {" "}
          on <code>{a.worktree.branch}</code>
        </>
      ) : null}
      , written{" "}
      {Number.isNaN(Date.parse(plan.date)) ? plan.date : day(plan.date)}.
    </p>
  );
  const text = (
    <pre
      className="assign-detail agent-plan__text"
      tabIndex={0}
      aria-label="The plan's text"
    >
      {plan.text}
    </pre>
  );
  if (folded)
    return (
      <div data-agent-plan={plan.storage}>
        <Outcome said={said} at="plan" />
        <details className="assign-run">
          <summary id="agent-plan">
            <SummaryChevron />
            {wrote ? "The build plan" : "The plan it was given"}
          </summary>
          <div className="agent-fold__body">
            {kept}
            {text}
          </div>
        </details>
      </div>
    );
  return (
    <section
      className="agent-part"
      aria-labelledby="agent-plan"
      data-agent-plan={plan.storage}
    >
      <h3 id="agent-plan" tabIndex={-1}>
        {wrote ? "The build plan" : "The plan it was given"}
      </h3>
      {plan.waiting ? (
        <div className="assign-warn" data-plan-waiting="">
          <p>
            The plan isn't kept {where} yet. {plan.waiting}
          </p>
          {onKeep && (
            <p>
              <Button
                className="btn"
                onPress={onKeep}
                isDisabled={busy}
                data-keep-plan=""
              >
                Keep it privately
              </Button>{" "}
              <span className="note">{PLAN_STORAGE_INFO.private.does}</span>
            </p>
          )}
        </div>
      ) : (
        kept
      )}
      <Outcome said={said} at="plan" />
      <details open={wrote || undefined} className="assign-run">
        <summary>
          <SummaryChevron />
          {wrote ? "Its text" : "Read it"}
        </summary>
        {text}
      </details>
    </section>
  );
}

/**
 * The branch a code step left: what changed, the diff one press in, and the presses that commit it and push it, in
 * order. On Implement it leads with that order (verify, then commit, then push), the current step marked. On Verify it is
 * "What's next": the last step of the four hands the branch back to the person, with the commit message shown before the
 * press that records it and, once pushed, the way to open a code review on the host. Its folder is in Run details.
 */
function BranchPart({
  branch: b,
  step,
  verified,
  message,
  busy,
  said,
  onCommit,
  onPush,
}: {
  branch: Branch;
  step: AssignMode;
  verified: boolean;
  message: string | null;
  busy: boolean;
  said: Said | null;
  onCommit?: () => void;
  onPush?: () => void;
}) {
  const commits = b.commits ?? [];
  const last = commits.at(-1);
  // Commit is offered only for a change the diff shows whole: anything cut or left out would be committed unread.
  const unread = b.cut
    ? "The changes are too long to show whole here"
    : b.hidden.length
      ? `Part of the change isn't shown here (${b.hidden.join(", ")})`
      : b.diff === null && b.files.length
        ? "The changes couldn't be read"
        : null;
  const verify = step === "verify";
  const changed = b.files.length > 0 || commits.length > 0;
  // Which of verify, commit and push is next: the one press marked in the accent colour.
  const now = !changed
    ? null
    : step === "implement" && !verified
      ? "verify"
      : b.files.length > 0
        ? "commit"
        : !b.pushed && b.remote
          ? "push"
          : null;
  const review = b.pushed ? reviewUrl(b.pushed.remote, b.name) : null;
  return (
    <section
      className="agent-part"
      aria-labelledby="assign-branch"
      data-agent-branch=""
      data-branch-step={step}
    >
      {verify ? (
        <>
          <h3 id="assign-branch">What's next</h3>
          <p className="note">
            Branch <code>{b.name}</code>, in Implement's copy of {b.repo}.
          </p>
        </>
      ) : (
        <h3 id="assign-branch">
          Branch <code>{b.name}</code>
        </h3>
      )}
      {step === "implement" && changed && (
        <p className="agent-order" data-agent-order={now ?? "done"}>
          {(["verify", "commit", "push"] as const).map((w, i) => (
            <Fragment key={w}>
              {i > 0 && ", then "}
              <span
                className={w === now ? "agent-order__now" : undefined}
                aria-current={w === now ? "step" : undefined}
              >
                {i === 0 ? "Verify" : w}
              </span>
            </Fragment>
          ))}
        </p>
      )}
      <p>
        {b.files.length === 0
          ? "No uncommitted change"
          : b.files.length === 1
            ? "One changed file, not committed"
            : `${b.files.length} changed files, not committed`}
        {verify ? "" : `, in a copy of ${b.repo} of its own`}
        {b.onBranch ? "" : `, which is not on ${b.name} now`}.
      </p>
      {b.files.length > 0 && (
        <ul className="agent-check-list agent-files">
          {b.files.map((f) => (
            <li key={`${f.status}:${f.path}`}>
              <code>{f.path}</code> <span className="note">{f.status}</span>
              {b.hidden.includes(f.path) && (
                <span className="assign-stop">
                  {" "}
                  not shown in the change below
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* The files are the summary; the diff is the evidence, one press further in (principle 11, the maintainer's call, 2026-12-14). */}
      {b.diff && (
        <details className="assign-run" data-agent-diff="">
          <summary>
            <SummaryChevron />
            Read the change
          </summary>
          <Scroller label="The changes">
            <pre className="assign-diff">
              <code>{b.diff}</code>
            </pre>
          </Scroller>
        </details>
      )}
      {b.files.length > 0 &&
        (unread ? (
          <p className="note" data-commit-off="">
            {unread}, so Toil UI won't commit what you couldn't read. The task's
            folder is under Run details: look there, and commit with your own
            git.
          </p>
        ) : (
          onCommit && (
            <>
              {message && (
                // What the press records, word for word, before the press.
                <div className="agent-where" data-commit-message="">
                  <p className="note">
                    Commit records it on this computer, with this message:
                  </p>
                  <pre className="assign-message">
                    <code>{message.trimEnd()}</code>
                  </pre>
                </div>
              )}
              <div className="assign-actions">
                <Tipped tip="Commit: records this change on the task's branch, on this computer only. Nothing leaves it.">
                  <Button
                    className={now === "commit" ? "btn btn--accent" : "btn"}
                    onPress={onCommit}
                    isDisabled={busy}
                    data-commit=""
                  >
                    Commit
                  </Button>
                </Tipped>
              </div>
            </>
          )
        ))}
      {/* Said here whether or not Commit is still on screen: after a commit the button is gone, and its outcome stays where it was. */}
      <Outcome said={said} at="commit" />
      {b.files.length === 0 && commits.length === 0 && (
        <p className="note" data-commit-off="">
          It changed no file, so there is nothing to commit.
        </p>
      )}
      {last && (
        <p className="note" data-committed="">
          Committed {dateTime(last.at)}
          {last.commit ? (
            <>
              {" "}
              as <code>{last.commit.slice(0, 10)}</code>
            </>
          ) : null}
          {commits.length > 1
            ? `, the latest of ${commits.length} commits`
            : ""}
          .
        </p>
      )}
      {b.pushed ? (
        <div className="agent-where" data-pushed="">
          <p className="note">Pushed {dateTime(b.pushed.at)} to:</p>
          <Url value={b.pushed.remote} what="the remote" />
          {review ? (
            <p>
              <ExternalLink href={review} data-review-link="">
                Open a code review
              </ExternalLink>
            </p>
          ) : (
            <p className="note" data-review-how="">
              Open a code review for <code>{b.name}</code> on{" "}
              {remoteHost(b.pushed.remote)}, from the repository's page there.
            </p>
          )}
        </div>
      ) : (
        commits.length > 0 &&
        b.files.length === 0 &&
        (b.remote ? (
          <div className="agent-push" data-push-to="">
            {/* The address on a line of its own, so a narrow drawer keeps its Copy on screen. */}
            <p>
              Push sends <code>{b.name}</code> to this address, with your own
              git and its sign-in:
            </p>
            {/* Whole, wrapped as it needs, since the press sends the branch there: truncating comes only after the push. */}
            <Url value={b.remote} what="the remote" whole />
            {onPush && (
              <div className="assign-actions">
                <Tipped tip="Push: sends the branch to the address shown, so others can see it and a code review can be opened.">
                  <Button
                    className={now === "push" ? "btn btn--accent" : "btn"}
                    onPress={onPush}
                    isDisabled={busy}
                    data-push=""
                  >
                    Push
                  </Button>
                </Tipped>
              </div>
            )}
          </div>
        ) : b.remote === null ? (
          <p className="note" data-push-off="">
            There is nowhere to push to: this Toil project names no remote for{" "}
            {b.repo}. The work stays on this computer, in the task's folder
            under Run details.
          </p>
        ) : null)
      )}
      <Outcome said={said} at="push" />
    </section>
  );
}

function StartedOn({ a }: { a: AssignmentRecord }) {
  const on = a.startedOn!;
  return (
    <details className="assign-record">
      {/* The summary is a flex row, which drops the browser's own triangle: without the chevron it read as a heading over nothing. */}
      <summary>
        <SummaryChevron />
        What this run started on
      </summary>
      <dl className="fields">
        <dt>toil</dt>
        <dd>{on.toil}</dd>
        <dt>Toil UI</dt>
        <dd>{on.toilUi}</dd>
        <dt>AI agent</dt>
        <dd>
          {ADAPTER_NAME[on.adapter]}, {on.model ?? "model not named"}
        </dd>
        <dt>Skills</dt>
        <dd>
          {on.skills.length
            ? on.skills.join(", ")
            : "none: Toil UI gives the agent its tools and prompt only"}
        </dd>
        <dt>Tools</dt>
        <dd className="any-break">{on.tools.join(", ")}</dd>
        <dt>Toil project</dt>
        <dd className="any-break">
          {on.toilProject.name},{" "}
          <code>{on.toilProject.fingerprint ?? "unread"}</code>
        </dd>
        <dt>Item</dt>
        <dd className="any-break">
          {on.item.id}, updated{" "}
          {on.item.updated ? dateTime(on.item.updated) : "at an unknown time"},{" "}
          <code>{on.item.fingerprint}</code>
        </dd>
        <dt>Prompt</dt>
        <dd className="any-break">
          <code>{on.prompt}</code>
        </dd>
        <dt>Install fingerprint</dt>
        <dd className="any-break">
          {on.fingerprint ? (
            <>
              toil {on.fingerprint.toil.version} at{" "}
              {on.fingerprint.toil.commit?.slice(0, 7) ??
                "an unrecorded commit"}
              , Toil UI {on.fingerprint.toilUi.version} at{" "}
              {on.fingerprint.toilUi.commit?.slice(0, 7) ??
                "an unrecorded commit"}
              ; skills{" "}
              {Object.entries(on.fingerprint.skills)
                .map(([area, hash]) => `${area} ${hash.slice(0, 12)}`)
                .join(", ") || "none"}
              ; Toil project{" "}
              <code>
                {on.fingerprint.toilProject?.slice(0, 12) ?? "unread"}
              </code>
              ; prompts <code>{on.fingerprint.prompts.slice(0, 12)}</code>
            </>
          ) : (
            "not recorded: this run started before Toil UI recorded one, so it is never called stale"
          )}
        </dd>
      </dl>
      <p className="note">
        Fingerprints are SHA-256 of what the run read, so a later look can tell
        whether the item, the Toil project or the prompt has changed since.
      </p>
    </details>
  );
}
