import { useState } from "react";
import { MODEL_TOOL, type FeatureView } from "@parks-and-recs/core";
import {
  featureAsks,
  denyQuestion,
  gateWords,
  nameOrId,
  needsYou,
  needsYouQueue,
  projectColour,
  sinceWords,
  NO_MODEL_RULES,
  type Behavior,
  type ModelRules,
  type OfficeCodeView,
  type Question,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { FoldHeader } from "./FoldHeader.tsx";
import { JoinRequests } from "./JoinRequests.tsx";
import { ModelNeeds, type AnswerWithAlways, type ModelAction } from "./ModelRule.tsx";

export interface NeedsYouTrayProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onShow: (agentId: string) => void;
  /** Whether the list starts unfolded. Phones start folded, as in the prototype. */
  readonly startOpen?: boolean;
  /**
   * Whether the list is unfolded, when the window decides (the tabs' "Needs you" button unfolds it). Left out, the
   * tray keeps its own fold, starting from `startOpen`.
   */
  readonly open?: boolean;
  readonly onToggle?: () => void;
  /** Open approvals you may answer here (answering from the office is on). */
  readonly questions?: readonly Question[];
  /** Sends your Approve or Deny to the office (with "Always" for a model question). */
  readonly onAnswer?: AnswerWithAlways;
  /** Open model alerts (spec: model-rules). */
  readonly modelRules?: ModelRules;
  /** Approve on a model alert. */
  readonly onModelAction?: ModelAction;
  /** Every feature the office has seen: the ones whose stage waits for your tap are listed here (work-pipeline). */
  readonly features?: readonly FeatureView[];
  /** Sends your tap on "Approve the proposal" (and the build, and the review). Left out, the ask has no button. */
  readonly onApproveFeature?: (project: string, feature: string, stage: string) => void;
  /** "N jumps to the next" is on: the hint says so while anyone waits (needs-you-alert). */
  readonly jumpKey?: boolean;
  /** Computers asking to join with the office code (join-with-office-code). */
  readonly joinRequests?: OfficeCodeView["waiting"];
  /** Sends your Approve or Refuse for one of them. Left out, the rows have no buttons. */
  readonly onJoinAnswer?: (id: string, answer: "approve" | "refuse") => void;
}

/** What the agent asks to do, Approve, and Deny with one check first. */
function Answer({
  question,
  name,
  onAnswer,
}: {
  readonly question: Question;
  readonly name: string;
  readonly onAnswer: (id: string, behavior: Behavior) => void;
}) {
  const [checking, setChecking] = useState(false);
  return (
    <div className="answer">
      <code className="preview">{question.preview}</code>
      {checking ? (
        <div className="answer-buttons" role="group" aria-label={denyQuestion(name, question.tool)}>
          <span>{denyQuestion(name, question.tool)}</span>
          <button
            type="button"
            className="deny"
            onClick={() => {
              onAnswer(question.id, "deny");
            }}
          >
            Yes, deny
          </button>
          <button
            type="button"
            onClick={() => {
              setChecking(false);
            }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="answer-buttons">
          <button
            type="button"
            className="approve"
            onClick={() => {
              onAnswer(question.id, "allow");
            }}
          >
            Approve
          </button>
          <button
            type="button"
            className="deny"
            onClick={() => {
              setChecking(true);
            }}
          >
            Deny
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Always visible. Lists who waits for your OK, longest first. When answering from the office is on and the agent's
 * question is open here, it shows what the agent asks to do with Approve and Deny; otherwise it only points to
 * Claude Code. Nothing is ever approved without your press of Approve (fail closed).
 */
export function NeedsYouTray({
  rows,
  now,
  onShow,
  startOpen = true,
  questions = [],
  onAnswer,
  modelRules = NO_MODEL_RULES,
  onModelAction,
  jumpKey = false,
  features = [],
  onApproveFeature,
  joinRequests = [],
  onJoinAnswer,
  open: openFromWindow,
  onToggle,
}: NeedsYouTrayProps) {
  const [ownOpen, setOwnOpen] = useState(startOpen);
  const open = openFromWindow ?? ownOpen;
  const toggle =
    onToggle ??
    (() => {
      setOwnOpen(!ownOpen);
    });
  const asks = needsYou(rows);
  const byId = new Map(rows.map((r) => [r.agentId, r]));
  // A model question has its own words and buttons (Approve once, Always, Deny), below the waiting agents.
  const modelQuestions = onAnswer === undefined ? [] : questions.filter((q) => q.tool === MODEL_TOOL);
  const questionOf = (agentId: string) =>
    onAnswer === undefined
      ? undefined
      : questions.find((q) => q.agentId === agentId && q.tool !== MODEL_TOOL);
  const answerable = asks.some((ask) => questionOf(ask.agentId) !== undefined);
  // The same count the tab shows (needsYouQueue), so the two never disagree.
  const stageAsks = featureAsks(features, rows);
  const { count: queued } = needsYouQueue(rows, modelQuestions, modelRules.alerts, stageAsks);
  const count = queued + joinRequests.length;
  return (
    <aside className={count > 0 ? "needs-you waiting" : "needs-you calm"} aria-label="Needs you">
      <FoldHeader
        title="Needs you"
        open={open}
        onToggle={toggle}
        {...(count > 0 ? { count, urgent: true } : {})}
      />
      {!open ? null : count === 0 ? (
        <p>Nothing needs you right now</p>
      ) : (
        <>
          {asks.length > 0 && (
            <ul>
              {asks.map((ask) => (
                <li key={ask.agentId}>
                  {byId.has(ask.agentId) && <Avatar row={byId.get(ask.agentId) as AgentRow} />}
                  <span className="name">{nameOrId(byId.get(ask.agentId), ask.agentId)}</span>
                  {byId.get(ask.agentId)?.tool !== undefined && (
                    <span className="gate">{gateWords(byId.get(ask.agentId)?.tool)}</span>
                  )}
                  {ask.project !== undefined && (
                    <ProjectChip name={ask.project} colour={projectColour(ask.project)} />
                  )}
                  <span className="since">{sinceWords(ask.since, now)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onShow(ask.agentId);
                    }}
                  >
                    Show me
                  </button>
                  {questionOf(ask.agentId) !== undefined && onAnswer !== undefined && (
                    <Answer
                      question={questionOf(ask.agentId) as Question}
                      name={nameOrId(byId.get(ask.agentId), ask.agentId)}
                      onAnswer={onAnswer}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          {stageAsks.length > 0 && (
            <ul className="feature-asks" aria-label="Stages waiting for your approval">
              {stageAsks.map((ask) => (
                <li key={`${ask.project}/${ask.feature}/${ask.stage}`}>
                  {ask.agentId !== undefined && byId.has(ask.agentId) && (
                    <Avatar row={byId.get(ask.agentId) as AgentRow} />
                  )}
                  <span className="ask-words">{ask.words}</span>
                  <ProjectChip name={ask.project} colour={projectColour(ask.project)} />
                  {onApproveFeature !== undefined && (
                    <button
                      type="button"
                      className="approve"
                      onClick={() => {
                        onApproveFeature(ask.project, ask.feature, ask.stage);
                      }}
                    >
                      {ask.button}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <JoinRequests waiting={joinRequests} now={now} onAnswer={onJoinAnswer} />
          <ModelNeeds
            rows={rows}
            questions={modelQuestions}
            alerts={modelRules.alerts}
            onAnswer={onAnswer}
            onModelAction={onModelAction}
          />
          <p className="hint">
            {answerable
              ? "Approve or Deny here, or answer in Claude Code."
              : "Answer in Claude Code, where the agent asked."}
            {jumpKey && (
              <>
                {" "}
                <kbd>N</kbd> jumps to the next one.
              </>
            )}
          </p>
        </>
      )}
    </aside>
  );
}
