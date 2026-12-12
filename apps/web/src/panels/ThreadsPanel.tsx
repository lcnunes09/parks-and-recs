import { useEffect, useRef, useState } from "react";
import { MODEL_TOOL, ROLE_NAMES, ROLE_TAGS, type FeatureView, type ThreadBoard } from "@parks-and-recs/core";
import {
  type ReleaseEntry,
  buildThreadPanel,
  toolActionWords,
  inTheCloud,
  nameOf,
  NO_MODEL_RULES,
  projectColour,
  visibleGroups,
  type FullLook,
  type ModelRules,
  type OfficeCodeView,
  type PanelRow,
  type ProjectGroup,
  type Question,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, CeoAvatar } from "./Avatar.tsx";
import { Star } from "./Star.tsx";
import { askForRow, type AskTarget } from "../office-model/questions.ts";
import { projectFilterWords } from "./project-filter-words.ts";
import { OutsideToolChip } from "./HarnessIcons.tsx";
import { FoldHeader } from "./FoldHeader.tsx";
import { JoinRequests } from "./JoinRequests.tsx";
import { ReleaseRows } from "./ReleaseRows.tsx";
import { ModelChip, ModelNeeds, type AnswerWithAlways, type ModelAction } from "./ModelRule.tsx";

export interface ThreadsPanelProps {
  readonly rows: readonly AgentRow[];
  readonly features: readonly FeatureView[];
  readonly threads: ThreadBoard;
  /** Names you gave projects. */
  readonly names: Readonly<Record<string, string>>;
  readonly now: number;
  /** Everything waiting on you, from the same queue as the tab and the N key (so a filter never changes it). */
  readonly count: number;
  /** Picks a teammate: their card opens and their bubble shows in the room. */
  readonly onSelect: (agentId: string) => void;
  /** Opens your own card. */
  readonly onOpenYou: () => void;
  readonly ceoLook: FullLook;
  /** Open approvals you may answer here. Left out, rows only point to the thread. */
  readonly questions?: readonly Question[];
  readonly onAnswer?: AnswerWithAlways;
  readonly onApproveFeature?: (project: string, feature: string, stage: string) => void;
  readonly onChooseRole?: (sessionId: string, role: string) => void;
  /** Opens the Board's Teammates view. Left out, there is no link. */
  readonly onTeamDetails?: () => void;
  /** Other things that wait on you, kept in this panel until they have their own group. */
  readonly modelRules?: ModelRules;
  readonly onModelAction?: ModelAction;
  readonly joinRequests?: OfficeCodeView["waiting"];
  /** Rosa's releases that wait for you (rosa-releases-any-project), each with a button that opens its card. */
  readonly releases?: readonly ReleaseEntry[];
  readonly onReviewRelease?: (id: string) => void;
  readonly onJoinAnswer?: (id: string, answer: "approve" | "refuse") => void;
  readonly jumpKey?: boolean;
  /** Whether the whole panel is unfolded, when the window decides. Left out, it starts open. */
  readonly open?: boolean;
  readonly onToggle?: () => void;
  /** The projects the filter shows, kept by the page so Chat follows the same choice. Left out, the panel keeps its own. */
  readonly chosen?: readonly string[];
  readonly onChoose?: (next: string[]) => void;
  /** A phone-sized screen: threads that wait on you stay open, the rest fold under one line. */
  readonly narrow?: boolean;
  /** The line at the end about cloud work. Left out, no line. */
  readonly cloudWork?: string;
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
    <article className={`thread-row ${row.roleMissing === true ? "holding" : row.state}`}>
      <div className="thread-top">
        <button type="button" className="thread-title" aria-expanded={open} onClick={onToggle}>
          {row.title}
        </button>
        {row.links.pullRequest !== undefined && (
          <a
            className="link-pill"
            href={row.links.pullRequest.href}
            target="_blank"
            rel="noreferrer noopener"
          >
            {row.links.pullRequest.badge}
          </a>
        )}
        {row.links.thread !== undefined && (
          <a className="link-pill" href={row.links.thread} target="_blank" rel="noreferrer noopener">
            Thread
          </a>
        )}
      </div>
      <div className={boxed ? "ask-box" : undefined}>
        <p className={`thread-state ${row.state}`}>
          {row.approvalStep === undefined ? (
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
      {row.roleMissing === true && (
        <HoldingPlace
          holder={row.holder?.name ?? "Sam"}
          sessionId={row.sessionId}
          onChooseRole={props.onChooseRole}
        />
      )}
      <Steps row={row} />
      {row.roleMissing !== true && row.holder !== undefined && holderRow !== undefined && (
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
 * A thread that named no role holds a place on the generalist until you choose one (the drawing's dashed row).
 * The line is a button that opens the roles, and only where the window can send the choice.
 */
function HoldingPlace({
  holder,
  sessionId,
  onChooseRole,
}: {
  readonly holder: string;
  readonly sessionId: string | undefined;
  readonly onChooseRole: ((sessionId: string, role: string) => void) | undefined;
}) {
  const [choosing, setChoosing] = useState(false);
  if (onChooseRole === undefined || sessionId === undefined) {
    return <p className="holding-line">Holding place on {holder}</p>;
  }
  return (
    <>
      <button
        type="button"
        className="holding-line"
        aria-expanded={choosing}
        onClick={() => {
          setChoosing(!choosing);
        }}
      >
        Holding place on {holder} · tap to choose a role
      </button>
      {choosing && <RoleChoice sessionId={sessionId} onChooseRole={onChooseRole} />}
    </>
  );
}

function RoleChoice({
  sessionId,
  onChooseRole,
}: {
  readonly sessionId: string;
  readonly onChooseRole: ((sessionId: string, role: string) => void) | undefined;
}) {
  if (onChooseRole === undefined) return null;
  return (
    <select
      aria-label="Choose a role"
      value=""
      onChange={(event) => {
        if (event.target.value !== "") onChooseRole(sessionId, event.target.value);
      }}
    >
      <option value="">Choose a role…</option>
      {[...ROLE_TAGS.entries()].map(([key, role]) => (
        <option key={key} value={key}>
          {role.quick === true ? "Quick fix" : (ROLE_NAMES.get(role.skill) ?? key)}
        </option>
      ))}
    </select>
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
    onOpenYou,
    ceoLook,
    onTeamDetails,
    modelRules = NO_MODEL_RULES,
    joinRequests = [],
    releases = [],
    open: openFromWindow,
    onToggle,
  } = props;
  const [ownOpen, setOwnOpen] = useState(true);
  const open = openFromWindow ?? ownOpen;
  const [ownChosen, setOwnChosen] = useState<string[]>([]);
  const chosen = props.chosen ?? ownChosen;
  const setChosen = props.onChoose ?? setOwnChosen;
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const panel = buildThreadPanel({ rows, features, threads, names, now });
  const [showFolded, setShowFolded] = useState(false);
  const folding = props.narrow === true && !showFolded;
  const rowsOf = (group: ProjectGroup) =>
    folding ? group.rows.filter((r) => r.state === "needs") : group.rows;
  const visible = visibleGroups(panel.groups, chosen);
  const hidden = visible.reduce((n, g) => n + g.rows.length - rowsOf(g).length, 0);
  const shown = visible.filter((g) => rowsOf(g).length > 0);
  const flip = (set: ReadonlySet<string>, key: string): Set<string> => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };
  return (
    <aside className={count > 0 ? "threads-panel waiting" : "threads-panel calm"} aria-label="Threads">
      <div className="threads-head">
        <FoldHeader
          title="Threads"
          open={open}
          onToggle={
            onToggle ??
            (() => {
              setOwnOpen(!ownOpen);
            })
          }
          {...(count > 0 ? { count, urgent: true } : {})}
        />
        {open && (
          <div className="threads-tools">
            <Filter groups={panel.groups} chosen={chosen} onChoose={setChosen} />
            {onTeamDetails !== undefined && (
              <button type="button" className="link-pill" onClick={onTeamDetails}>
                Team details ↗
              </button>
            )}
          </div>
        )}
      </div>
      {open && (
        <div className="threads-body">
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
          <JoinRequests waiting={joinRequests} now={now} onAnswer={props.onJoinAnswer} />
          <ModelNeeds
            rows={rows}
            questions={
              props.onAnswer === undefined ? [] : (props.questions ?? []).filter((q) => q.tool === MODEL_TOOL)
            }
            alerts={modelRules.alerts}
            onAnswer={props.onAnswer}
            onModelAction={props.onModelAction}
          />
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
                <span className="since">
                  {group.waiting > 0 && <b className="orange">{group.waiting} need you</b>}
                  {group.waiting > 0 && group.working > 0 && " · "}
                  {group.working > 0 && `${String(group.working)} working`}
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
              onClick={() => {
                setShowFolded(true);
              }}
            >
              {`${String(hidden)} more, folded`}
            </button>
          )}
          <section className="free-box" aria-label="Free">
            <h3 className="grp">Free</h3>
            <ul className="free-list">
              <li>
                <button type="button" className="ceo-row" onClick={onOpenYou}>
                  <CeoAvatar look={ceoLook} />
                  <span className="name">You</span>
                  <span className="role">CEO</span>
                </button>
              </li>
              {panel.free.map((f) => {
                const row = rows.find((r) => r.agentId === f.agentId);
                return (
                  <li key={f.agentId}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(f.agentId);
                      }}
                    >
                      {row !== undefined && <Avatar row={row} />}
                      <span className="name">{row === undefined ? f.name : nameOf(row)}</span>
                      {row !== undefined && <Star row={row} />}
                      <span className="role">{f.role}</span>
                      {row !== undefined && (
                        <ModelChip row={row} rules={props.modelRules ?? NO_MODEL_RULES} />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          {count > 0 && (props.onAnswer === undefined || props.jumpKey === true) && (
            <p className="hint">
              {props.onAnswer === undefined && "Answer in Claude Code, where the agent asked."}
              {props.jumpKey === true && (
                <>
                  {props.onAnswer === undefined && " "}
                  <kbd>N</kbd> jumps to the next one.
                </>
              )}
            </p>
          )}
          {props.cloudWork !== undefined && <p className="cloud-work">{props.cloudWork}</p>}
        </div>
      )}
    </aside>
  );
}
