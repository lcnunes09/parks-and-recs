import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import {
  MODEL_TOOL,
  type FeatureView,
  type HireRecord,
  type PullRequestFacts,
  type PullRequestHealthStatus,
  type UnreadLookup,
  type ThreadBoard,
} from "@parks-and-recs/core";
import {
  type ReleaseEntry,
  type ReleasesView,
  buildThreadPanel,
  phaseWords,
  toolActionWords,
  inTheCloud,
  NO_MODEL_RULES,
  projectColour,
  visibleGroups,
  type ModelRules,
  type OfficeCodeView,
  type PanelRow,
  type ProjectGroup,
  type Question,
  type RequestRow,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
import { Star } from "./Star.tsx";
import { SplitHandle } from "./SplitHandle.tsx";
import { useColumnSplit } from "./use-column-split.ts";
import type { Turn } from "./left-column-sizes.ts";
import { askForRow, type AskTarget } from "../office-model/questions.ts";
import { projectFilterWords } from "./project-filter-words.ts";
import { OutsideToolChip } from "./HarnessIcons.tsx";
import { HealthIcon, PullRequestLine } from "./PullRequestLine.tsx";
import { PullRequestLinesView } from "./PullRequestLines.tsx";
import { FoldHeader } from "./FoldHeader.tsx";
import { JoinRequests } from "./JoinRequests.tsx";
import { RequestsGroup, type RequestChoice, type SeeRequest } from "./RequestsGroup.tsx";
import { HireRows } from "./HireRows.tsx";
import { ReleaseRows } from "./ReleaseRows.tsx";
import { ArchiveLink } from "./ArchiveLink.tsx";
import { ModelChip, ModelNeeds, ModelNotes, type AnswerQuestion } from "./ModelRule.tsx";

export interface ThreadsPanelProps {
  readonly rows: readonly AgentRow[];
  readonly features: readonly FeatureView[];
  readonly threads: ThreadBoard;
  /** Names you gave projects. */
  readonly names: Readonly<Record<string, string>>;
  /** Projects shown under another ("Show under"): they group and filter as one. */
  readonly aliases?: Readonly<Record<string, string>>;
  readonly now: number;
  /** Everything waiting on you, from the same queue as the tab and the N key (so a filter never changes it). */
  readonly count: number;
  /** Picks a teammate: their card opens and their bubble shows in the room. */
  readonly onSelect: (agentId: string) => void;
  /** Open approvals you may answer here. Left out, rows only point to the thread. */
  readonly questions?: readonly Question[];
  readonly onAnswer?: AnswerQuestion;
  readonly onApproveFeature?: (project: string, feature: string, stage: string) => void;
  readonly onChooseRole?: (sessionId: string, role: string) => void;
  /** Opens the Archive page. Left out, the column draws no Archive link. */
  readonly onOpenArchive?: () => void;
  /** Opens the Board's Teammates view. Left out, there is no link. */
  readonly onTeamDetails?: () => void;
  /** Other things that wait on you, kept in this panel until they have their own group. */
  readonly modelRules?: ModelRules;
  readonly joinRequests?: OfficeCodeView["waiting"];
  /** Rosa's releases that wait for you (rosa-releases-any-project), each with a button that opens its card. */
  readonly releases?: readonly ReleaseEntry[];
  readonly onReviewRelease?: (id: string) => void;
  /** Waiting agent introductions (hire-cards-and-local-introduction). */
  readonly hires?: readonly HireRecord[];
  readonly onReviewHire?: (agentId: string) => void;
  readonly onJoinAnswer?: (id: string, answer: "approve" | "refuse") => void;
  /** Wishes free agents filed for you (local-free-time-choices), shown quietly under Join requests. */
  readonly requests?: readonly RequestRow[];
  /** The owner chose to count open requests in Needs you. */
  readonly requestsCounted?: boolean;
  readonly onRequestAnswer?: (id: string, choice: RequestChoice) => void;
  /** Move to one request and ring it ("See request" in the Free-time log). */
  readonly seeRequest?: SeeRequest | undefined;
  /** The projects the filter shows, kept by the page so Chat follows the same choice. Left out, the panel keeps its own. */
  readonly chosen?: readonly string[];
  readonly onChoose?: (next: string[]) => void;
  /** A phone-sized screen: threads that wait on you stay open, the rest fold under one line. */
  readonly narrow?: boolean;
  /** Which of Free and Chat is open below, so the panel leaves that part its smallest size. Left out, Chat. */
  readonly turn?: Turn;
  /** What GitHub says about pull requests, so work whose pull request ended moves to the Archive. */
  readonly pullRequestFacts?: PullRequestFacts;
  /** The status of each open pull request by "owner/repo#12", from a reading that can be trusted. */
  readonly pullRequestHealth?: ReadonlyMap<string, PullRequestHealthStatus>;
  readonly pullRequestUnread?: UnreadLookup;
  /** When each "Checks running" pull request was last looked at, so the chip can say how old it is. */
  readonly pullRequestReadAt?: ReadonlyMap<string, number>;
  /** The release cards on the desk, so a Ship row says where its release stands. */
  readonly releaseCards?: Pick<ReleasesView, "open" | "held" | "done">;
  /** Each library agent's current version by name, so a row can say a newer one exists (shared-agent-library). */
  readonly agentVersions?: Readonly<Record<string, number>>;
}

const MARK = { done: "✓", now: "●", todo: "–" } as const;

function Steps({ row }: { readonly row: PanelRow }) {
  if (row.steps.length === 0) return null;
  return (
    <ol className="steps-track" aria-label={`Steps of ${row.title}`}>
      {row.steps.map((step) => (
        <li key={step.stage} className={`step-${step.tone}${step.tone === "now" ? ` at-${row.state}` : ""}`}>
          <i aria-hidden="true" />
          <span>
            {step.tone === "done" && <span aria-hidden="true">{MARK.done} </span>}
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

const targetOf = (row: PanelRow): AskTarget => ({ holderId: row.holder?.agentId, sessionId: row.sessionId });

function Row({
  row,
  rows,
  allRows,
  open,
  onToggle,
  props,
}: {
  readonly row: PanelRow;
  readonly rows: readonly AgentRow[];
  /** Every row in the panel, so a row can tell whether its teammate holds other threads. */
  readonly allRows: readonly PanelRow[];
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly props: ThreadsPanelProps;
}) {
  const holderRow = rows.find((r) => r.agentId === row.holder?.agentId);
  // The ask this thread made, never another thread's on the same teammate (an Allow must reach only its own).
  const question =
    props.onAnswer === undefined || row.ask?.canAnswer !== true
      ? undefined
      : askForRow(targetOf(row), allRows.map(targetOf), props.questions ?? []);
  const done = row.steps.filter((s) => s.by !== undefined);
  // Only a permission request or an Approve button sits in the drawing's tinted box; a question or a plain "Needs
  // you" is orange text under the title.
  const boxed = row.ask?.kind === "allow" || row.approve !== undefined;
  return (
    <article
      className={`thread-row ${row.roleMissing === true ? "holding" : row.state}${row.titleMissing === true || row.roleMissing === true || row.projectMissing === true ? " fix" : ""}`}
      data-row-key={row.key}
      {...(row.state === "needs" ? { "data-waiting": true } : {})}
    >
      <div className="thread-top">
        <button
          type="button"
          className={`thread-title${row.titleMissing === true ? " needs-fixing" : ""}`}
          aria-expanded={open}
          onClick={onToggle}
        >
          {row.titleMissing === true && <FixMark />}
          {row.title}
        </button>
        {row.links.thread !== undefined && (
          <a className="link-pill" href={row.links.thread} target="_blank" rel="noreferrer noopener">
            Thread
          </a>
        )}
      </div>
      {row.pullRequestLines !== undefined ? (
        <PullRequestLinesView lines={row.pullRequestLines} hideReady={row.readyToMerge === true} />
      ) : (
        row.links.pullRequest !== undefined && (
          <PullRequestLine
            pullRequest={row.links.pullRequest}
            status={row.health}
            hideReady={row.readyToMerge === true}
          />
        )
      )}
      <div className={boxed ? "ask-box" : undefined}>
        <p className={`thread-state ${row.state}`}>
          {row.readyToMerge === true ? (
            <span className="ready-words">
              <HealthIcon status="ready" />
              Ready to merge
            </span>
          ) : row.lookAt !== undefined ? (
            boxed ? (
              <b>{`Look at these ${String(row.lookAt)} pull requests`}</b>
            ) : (
              `Look at these ${String(row.lookAt)} pull requests`
            )
          ) : row.approvalStep === undefined ? (
            boxed ? (
              <b>{row.stateWords}</b>
            ) : (
              row.stateWords
            )
          ) : (
            <>
              {boxed ? <b>{`${row.approvalStep} step`}</b> : `${row.approvalStep} step`} · waiting for your
              approval
            </>
          )}
          {row.doing !== undefined && <span className="doing"> · {row.doing}</span>}
          {row.fixWords !== undefined && (row.titleMissing !== true || row.standIn === true) && (
            <span className="role-mark needs-fixing">
              <FixMark />
              {row.fixWords}
            </span>
          )}
          {row.ask?.tool !== undefined && <span className="gate"> · {toolActionWords(row.ask.tool)}</span>}
        </p>
        {question !== undefined && props.onAnswer !== undefined && (
          <div className="ask-buttons">
            <code className="preview">{question.preview}</code>
            <button
              type="button"
              className="approve"
              onClick={() => {
                props.onAnswer?.(question.id, "allow");
              }}
            >
              Allow
            </button>
            <button
              type="button"
              onClick={() => {
                props.onAnswer?.(question.id, "deny");
              }}
            >
              Not now
            </button>
          </div>
        )}
        {row.approve !== undefined && props.onApproveFeature !== undefined && (
          <div className="ask-buttons">
            <button
              type="button"
              className="approve"
              aria-label={row.approve.button}
              onClick={() => {
                if (row.approve !== undefined)
                  props.onApproveFeature?.(row.approve.project, row.approve.feature, row.approve.stage);
              }}
            >
              Approve
            </button>
          </div>
        )}
      </div>
      {row.agentLine !== undefined && (
        <p className="agent-line" aria-label={row.agentLine.words}>
          Agent: <b className="agent-name">{row.agentLine.name}</b> ·{" "}
          <span
            className="agent-reported"
            title="What the thread said it followed. The office cannot check it."
          >
            reported
          </span>{" "}
          v{row.agentLine.version}
          {row.agentLine.newer !== undefined && <span className="agent-newer"> · {row.agentLine.newer}</span>}
        </p>
      )}
      {row.roleMissing === true && props.onChooseRole !== undefined && row.sessionId !== undefined && (
        <RolePicker title={row.title} sessionId={row.sessionId} onChooseRole={props.onChooseRole} />
      )}
      <Steps row={row} />
      {row.holder !== undefined && holderRow !== undefined && (
        <p className="holder">
          <button
            type="button"
            className="holder-btn"
            onClick={() => {
              props.onSelect(holderRow.agentId);
            }}
          >
            <Avatar row={holderRow} />
            <span className="name">{row.holder.name}</span>
          </button>
          <Star row={holderRow} />
          <span className="chip">{row.holder.role}</span>
          {inTheCloud(holderRow) && <span className="chip chip-cloud">In the cloud</span>}
          <OutsideToolChip row={holderRow} />
          <ModelChip row={holderRow} rules={props.modelRules ?? NO_MODEL_RULES} />
        </p>
      )}
      {row.holder === undefined && row.noDesk !== undefined && <NoDesk facts={row.noDesk} />}
      {open && done.length > 0 && (
        <ul className="trail-list" aria-label={`Who did each step of ${row.title}`}>
          {done.map((step) => (
            <li key={step.stage}>
              <span className="lbl">{step.label}</span>{" "}
              {[step.by?.name, step.by?.role, step.by?.model].filter((p) => p !== undefined).join(" | ")}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * Where a seated row shows its teammate, a thread with no desk shows a dashed portrait with a small desk, its role, the
 * cloud mark and the model where the office knows them, and one quiet note (show-working-threads-without-desk).
 * Nothing is guessed: no name, no expected desk. The state is in words, never in the outline alone.
 */
function NoDesk({ facts }: { readonly facts: NonNullable<PanelRow["noDesk"]> }) {
  return (
    <>
      <p className="holder no-desk">
        <span className="avatar ghost" role="img" aria-label="No teammate seated yet">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M3 9h18v3H3zM5 12v7M19 12v7" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </span>
        {facts.role !== undefined && <span className="chip">{facts.role}</span>}
        {facts.cloud === true && <span className="chip chip-cloud">In the cloud</span>}
        {facts.model !== undefined && <span className="mchip">{facts.model}</span>}
      </p>
      <p className="seat-note">It takes a seat when one frees up. Its work is not paused.</p>
    </>
  );
}

/** The six roles you can choose for a thread that named none, as the closed list keys them (never guessed). */
const ROLE_CHOICES: readonly (readonly [key: string, name: string])[] = [
  ["spec writer", "Spec writer"],
  ["builder", "Builder"],
  ["reviewer", "Reviewer"],
  ["qa tester", "QA tester"],
  ["release keeper", "Release keeper"],
  ["ux designer", "UX designer"],
];

/** The warning triangle of a "Needs fixing" line: words carry the meaning, the mark only helps the eye. */
function FixMark(): ReactElement {
  return (
    <svg className="fix-mark" viewBox="0 0 16 16" aria-hidden="true" width="14" height="14">
      <path d="M8 1.8 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8 6v4M8 11.6v.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * One tap per role, always visible on a "Role not chosen" row however many there are (section 13 of the Team Area
 * Threads design). A tap sends the choice and the row says so at once; the office then seats the thread on that
 * teammate and keeps the choice on every computer.
 */
function RolePicker({
  title,
  sessionId,
  onChooseRole,
}: {
  readonly title: string;
  readonly sessionId: string;
  readonly onChooseRole: (sessionId: string, role: string) => void;
}) {
  const [chose, setChose] = useState<string | undefined>(undefined);
  if (chose !== undefined) {
    return <p className="role-chose">You chose {chose}. The same on your other computers.</p>;
  }
  return (
    <div className="role-pick" role="group" aria-label={`Choose a role for ${title}`}>
      <span className="role-pick-label">Choose a role</span>
      <div className="role-buttons">
        {ROLE_CHOICES.map(([key, name]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setChose(name);
              onChooseRole(sessionId, key);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Filter({
  groups,
  chosen,
  onChoose,
}: {
  readonly groups: readonly ProjectGroup[];
  readonly chosen: readonly string[];
  readonly onChoose: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // While open, Escape closes it (and hands focus back to its button), and so does a press anywhere outside it: on
  // the room, the tabs or another panel. A press inside it, choosing a project, leaves it open.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && wrap.current?.contains(event.target) === true) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress, true);
    };
  }, [open]);
  const label = projectFilterWords(chosen, groups);
  const shown = (project: string) => chosen.length === 0 || chosen.includes(project);
  return (
    <span className="filter-wrap" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="filter-button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {label} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="filter-pop" role="group" aria-label="Show projects">
          {groups.map((g) => (
            <label key={g.project} className="filter-opt">
              <input
                type="checkbox"
                checked={shown(g.project)}
                onChange={(event) => {
                  const base = chosen.length === 0 ? groups.map((x) => x.project) : [...chosen];
                  const next = event.target.checked
                    ? [...base, g.project]
                    : base.filter((p) => p !== g.project);
                  // Nothing chosen means everything shows, so unchecking the last one keeps the list full.
                  onChoose(next.length === 0 || next.length === groups.length ? [] : next);
                }}
              />
              <span className="project" style={{ backgroundColor: projectColour(g.project) }}>
                {g.name}
              </span>
              <span className="since">{g.rows.length}</span>
            </label>
          ))}
          <button
            type="button"
            className="show-all"
            onClick={() => {
              onChoose([]);
            }}
          >
            Show all
          </button>
        </div>
      )}
    </span>
  );
}

/**
 * The Threads panel (spec: name-the-ask-in-needs-you): projects listed once as folding headers, each with its
 * threads, the ones waiting on you first. It shows only what the office knows, and nothing is answered or approved
 * without your press. Replaces the Needs you and Team lists of the left column.
 */
export function ThreadsPanel(props: ThreadsPanelProps) {
  const {
    rows,
    features,
    threads,
    names,
    now,
    count,
    onSelect,
    onTeamDetails,
    pullRequestFacts,
    modelRules = NO_MODEL_RULES,
    joinRequests = [],
    releases = [],
  } = props;
  const [ownChosen, setOwnChosen] = useState<string[]>([]);
  const chosen = props.chosen ?? ownChosen;
  const setChosen = props.onChoose ?? setOwnChosen;
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const panel = buildThreadPanel({
    rows,
    features,
    threads,
    names,
    ...(props.aliases !== undefined ? { aliases: props.aliases } : {}),
    now,
    ...(pullRequestFacts !== undefined ? { pullRequestFacts } : {}),
    ...(props.pullRequestHealth !== undefined ? { pullRequestHealth: props.pullRequestHealth } : {}),
    ...(props.pullRequestUnread !== undefined ? { pullRequestUnread: props.pullRequestUnread } : {}),
    ...(props.pullRequestReadAt !== undefined ? { pullRequestReadAt: props.pullRequestReadAt } : {}),
    ...(props.releaseCards !== undefined ? { releases: props.releaseCards } : {}),
    ...(props.agentVersions !== undefined ? { agentVersions: props.agentVersions } : {}),
  });
  const [showFolded, setShowFolded] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const turn = props.turn ?? "chat";
  const split = useColumnSplit(panelRef, turn);
  const sizes = split.sizes;
  const folding = props.narrow === true && !showFolded;
  const rowsOf = (group: ProjectGroup) =>
    folding ? group.rows.filter((r) => r.state === "needs" || r.roleMissing === true) : group.rows;
  const visible = visibleGroups(panel.groups, chosen, props.aliases);
  const hidden = visible.reduce((n, g) => n + g.rows.length - rowsOf(g).length, 0);
  const shown = visible.filter((g) => rowsOf(g).length > 0);
  const needRole = panel.groups.reduce((n, g) => n + g.rows.filter((r) => r.roleMissing === true).length, 0);
  const flip = (set: ReadonlySet<string>, key: string): Set<string> => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };
  return (
    <>
      <aside
        ref={panelRef}
        className={count > 0 ? "threads-panel waiting" : "threads-panel calm"}
        aria-label="Threads"
        data-part="threads"
        {...(sizes === undefined
          ? {}
          : { style: { "--threads-height": `${String(sizes.threads)}px` } as CSSProperties })}
      >
        <div className="threads-head">
          <FoldHeader title="Threads" />
          <div className="threads-tools">
            <Filter groups={panel.groups} chosen={chosen} onChoose={setChosen} />
            {onTeamDetails !== undefined && (
              <button type="button" className="link-pill" onClick={onTeamDetails}>
                Team details ↗
              </button>
            )}
          </div>
        </div>
        <div className="threads-body">
          {needRole > 0 && (
            <p className="role-line">{`${String(needRole)} thread${needRole === 1 ? " needs" : "s need"} a role`}</p>
          )}
          <p className="legend" aria-label="What the steps mean">
            <span>
              <i className="bar done" aria-hidden="true" />
              done
            </span>
            <span>
              <i className="bar now" aria-hidden="true" />
              now
            </span>
            <span className="orange">
              <i className="bar needs" aria-hidden="true" />
              waiting on you
            </span>
            <span>
              <i className="bar todo" aria-hidden="true" />
              not started
            </span>
          </p>
          <ReleaseRows
            rosa={rows.find((r) => r.agentId === "release-keeper")}
            entries={releases}
            onReview={props.onReviewRelease ?? (() => undefined)}
          />
          <HireRows waiting={props.hires ?? []} onReview={props.onReviewHire ?? (() => undefined)} />
          <JoinRequests waiting={joinRequests} now={now} onAnswer={props.onJoinAnswer} />
          <RequestsGroup
            requests={props.requests ?? []}
            rows={rows}
            now={now}
            counted={props.requestsCounted ?? false}
            onAnswer={props.onRequestAnswer}
            see={props.seeRequest}
          />
          <ModelNeeds
            rows={rows}
            questions={
              props.onAnswer === undefined ? [] : (props.questions ?? []).filter((q) => q.tool === MODEL_TOOL)
            }
            onAnswer={props.onAnswer}
          />
          <ModelNotes rows={rows} alerts={modelRules.alerts} />
          {shown.map((group) => (
            <section key={group.project} className="thread-group" aria-label={group.name}>
              <button
                type="button"
                className="proj-h"
                aria-expanded={!folded.has(group.project)}
                onClick={() => {
                  setFolded(flip(folded, group.project));
                }}
              >
                <span className="chevron" aria-hidden="true">
                  {folded.has(group.project) ? "▸" : "▾"}
                </span>
                <span className="project" style={{ backgroundColor: projectColour(group.project) }}>
                  {group.name}
                </span>
                <span
                  className="since"
                  title={[
                    ...(group.waiting > 0 ? [`${group.waiting} need you`] : []),
                    ...phaseWords(group.counts),
                  ].join(" · ")}
                >
                  {group.waiting > 0 && <b className="orange">{group.waiting} need you</b>}
                  {group.waiting > 0 && phaseWords(group.counts).length > 0 && " · "}
                  {phaseWords(group.counts).join(" · ")}
                </span>
              </button>
              {!folded.has(group.project) &&
                rowsOf(group).map((row) => (
                  <Row
                    key={row.key}
                    row={row}
                    rows={rows}
                    allRows={panel.groups.flatMap(rowsOf)}
                    open={unfolded.has(row.key)}
                    onToggle={() => {
                      setUnfolded(flip(unfolded, row.key));
                      if (row.holder !== undefined) onSelect(row.holder.agentId);
                    }}
                    props={props}
                  />
                ))}
            </section>
          ))}
          {folding && hidden > 0 && (
            <button
              type="button"
              className="folded-line"
              // The cap counts it with the waiting rows, so the phone's one summary line is never cut off under them.
              data-waiting
              onClick={() => {
                setShowFolded(true);
              }}
            >
              {`${String(hidden)} more, folded`}
            </button>
          )}
          {props.onOpenArchive !== undefined && (
            <ArchiveLink count={panel.archived.length} onOpen={props.onOpenArchive} />
          )}
        </div>
      </aside>
      {sizes?.handleVisible === true && (
        <SplitHandle
          threads={sizes.threads}
          min={sizes.min}
          max={sizes.max}
          share={sizes.share}
          shareMin={sizes.shareMin}
          shareMax={sizes.shareMax}
          lower={turn === "free" ? "Free" : "Chat"}
          limit={sizes.limit}
          onMove={split.move}
          onReset={split.reset}
        />
      )}
    </>
  );
}
