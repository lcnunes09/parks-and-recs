import { useState } from "react";
import {
  denyQuestion,
  gateWords,
  nameOrId,
  needsYou,
  projectColour,
  sinceWords,
  type Behavior,
  type Question,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { FoldHeader } from "./FoldHeader.tsx";

export interface NeedsYouTrayProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onShow: (agentId: string) => void;
  /** Whether the list starts unfolded. Phones start folded, as in the prototype. */
  readonly startOpen?: boolean;
  /** Open approvals you may answer here (answering from the office is on). */
  readonly questions?: readonly Question[];
  /** Sends your Approve or Deny to the office. */
  readonly onAnswer?: (id: string, behavior: Behavior) => void;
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
}: NeedsYouTrayProps) {
  const [open, setOpen] = useState(startOpen);
  const asks = needsYou(rows);
  const byId = new Map(rows.map((r) => [r.agentId, r]));
  const questionOf = (agentId: string) =>
    onAnswer === undefined ? undefined : questions.find((q) => q.agentId === agentId);
  const answerable = asks.some((ask) => questionOf(ask.agentId) !== undefined);
  return (
    <aside className={asks.length > 0 ? "needs-you waiting" : "needs-you calm"} aria-label="Needs you">
      <FoldHeader
        title="Needs you"
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
        {...(asks.length > 0 ? { count: asks.length, urgent: true } : {})}
      />
      {!open ? null : asks.length === 0 ? (
        <p>Nothing needs you right now</p>
      ) : (
        <>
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
          <p className="hint">
            {answerable
              ? "Approve or Deny here, or answer in Claude Code."
              : "Answer in Claude Code, where the agent asked."}
          </p>
        </>
      )}
    </aside>
  );
}
