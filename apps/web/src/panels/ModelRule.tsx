import { useState } from "react";
import { modelWords } from "@parks-and-recs/core";
import {
  approvalWords,
  modelChip,
  nameOrId,
  projectColour,
  whereToChange,
  type Behavior,
  type ModelAlertView,
  type ModelRow,
  type ModelRules,
  type Question,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";

/**
 * The model rule on screen (spec: model-rules), shared by Team, the Board, the Control tower, Tokens and Needs you,
 * so every place says it the same way. Words always go with colour: a red chip also says "Not approved".
 */

/** Approve or Remove on the rule, sent to the office (which checks it again). */
export type ModelAction = (action: "approve" | "remove", agentId: string, model: string) => void;

/** Sends your answer to a question; `always` only with Approve ("Always for Leo"). */
export type AnswerWithAlways = (id: string, behavior: Behavior, always?: boolean) => void;

/** The small model chip: plain for the rule, blue-ish for one you approved, red for one you did not. */
export function ModelChip({
  row,
  rules,
  fallback = null,
}: {
  readonly row: ModelRow;
  readonly rules: ModelRules;
  /** Shown when nobody said which model ("Unknown" in the Control tower); nothing by default. */
  readonly fallback?: string | null;
}) {
  const chip = modelChip(row, rules);
  if (chip === undefined) return fallback;
  return <span className={`mchip mchip-${chip.state}`}>{chip.words}</span>;
}

/** Each alert's key, so "Keep the rule" can fold one away in this window. */
export const alertKey = (alert: ModelAlertView): string =>
  `${alert.agentId}|${alert.model}|${alert.where}|${alert.shift ?? ""}`;

/** The words of an alert in Needs you. */
function alertWords(alert: ModelAlertView, name: string): string {
  const model = modelWords(alert.model);
  if (alert.where === "session") return `${name} is running on ${model}, which you have not approved`;
  if (alert.where === "shift")
    return `${name}'s ${alert.shift ?? "shift"} is set to ${model}, which you have not approved`;
  return `The roster sets ${model} for ${name}, which you have not approved`;
}

/**
 * One open alert: Approve (a standing approval) or Keep the rule. Keeping the rule never stops the agent's work;
 * it says where to change the model, and the alert stays open until the model changes.
 */
function AlertEntry({
  alert,
  name,
  row,
  onModelAction,
}: {
  readonly alert: ModelAlertView;
  readonly name: string;
  /** The agent's row, for its face and project, so an alert looks like every other item in Needs you. */
  readonly row: AgentRow | undefined;
  readonly onModelAction: ModelAction | undefined;
}) {
  const [kept, setKept] = useState(false);
  return (
    <li className="malert">
      <span className="who">
        {row !== undefined && <Avatar row={row} />}
        <span className="name">{name}</span>
        {row?.project !== undefined && <ProjectChip name={row.project} colour={projectColour(row.project)} />}
      </span>
      <span className="what">{alertWords(alert, name)}</span>
      {kept ? (
        <span className="where">{whereToChange(alert, name)}</span>
      ) : (
        <span className="answer-buttons">
          {onModelAction !== undefined && (
            <button
              type="button"
              className="approve"
              onClick={() => {
                onModelAction("approve", alert.agentId, alert.model);
              }}
            >
              Approve
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setKept(true);
            }}
          >
            Keep the rule
          </button>
        </span>
      )}
    </li>
  );
}

/** A helper on a bigger model waits for your OK: Approve once, Always for the agent, or Deny. */
function ModelQuestionEntry({
  question,
  name,
  onAnswer,
}: {
  readonly question: Question;
  readonly name: string;
  readonly onAnswer: AnswerWithAlways;
}) {
  return (
    <li className="mquestion">
      <span className="what">
        {name} wants to use {modelWords(question.preview)} for a helper
      </span>
      <span className="answer-buttons">
        <button
          type="button"
          className="approve"
          onClick={() => {
            onAnswer(question.id, "allow");
          }}
        >
          Approve once
        </button>
        <button
          type="button"
          onClick={() => {
            onAnswer(question.id, "allow", true);
          }}
        >
          Always for {name}
        </button>
        <button
          type="button"
          className="deny"
          onClick={() => {
            onAnswer(question.id, "deny");
          }}
        >
          Deny
        </button>
      </span>
    </li>
  );
}

/** The model part of Needs you: helpers waiting to start on a bigger model, then alerts. */
export function ModelNeeds({
  rows,
  questions,
  alerts,
  onAnswer,
  onModelAction,
}: {
  readonly rows: readonly AgentRow[];
  readonly questions: readonly Question[];
  readonly alerts: readonly ModelAlertView[];
  readonly onAnswer: AnswerWithAlways | undefined;
  readonly onModelAction: ModelAction | undefined;
}) {
  const nameFor = (agentId: string) =>
    nameOrId(
      rows.find((r) => r.agentId === agentId),
      agentId,
    );
  const asked = onAnswer === undefined ? [] : questions;
  if (asked.length === 0 && alerts.length === 0) return null;
  return (
    <ul className="model-needs" aria-label="Models" data-waiting>
      {onAnswer !== undefined &&
        asked.map((question) => (
          <ModelQuestionEntry
            key={question.id}
            question={question}
            name={nameFor(question.agentId)}
            onAnswer={onAnswer}
          />
        ))}
      {alerts.map((alert) => (
        <AlertEntry
          key={alertKey(alert)}
          alert={alert}
          name={nameFor(alert.agentId)}
          row={rows.find((r) => r.agentId === alert.agentId)}
          onModelAction={onModelAction}
        />
      ))}
    </ul>
  );
}

/** The Control tower's banner and "Your model approvals" list, each approval with Remove. */
export function ModelRulesPanel({
  rows,
  rules,
  onModelAction,
}: {
  readonly rows: readonly AgentRow[];
  readonly rules: ModelRules;
  readonly onModelAction?: ModelAction | undefined;
}) {
  const nameFor = (agentId: string) =>
    nameOrId(
      rows.find((r) => r.agentId === agentId),
      agentId,
    );
  const count = rules.alerts.length;
  return (
    <>
      {count > 0 && (
        <p className="model-banner" role="alert">
          {count === 1
            ? "1 agent is on a model you have not approved. See Needs you."
            : `${count} things run on a model you have not approved. See Needs you.`}
        </p>
      )}
      <section className="apprs" aria-label="Your model approvals">
        <h3>Your model approvals</h3>
        {rules.approvals.length === 0 ? (
          <p>None. Everyone follows the house rule.</p>
        ) : (
          <ul>
            {rules.approvals.map((approval) => (
              <li key={`${approval.agentId}|${approval.model}`}>
                <span>{approvalWords(approval, nameFor(approval.agentId))}</span>
                {onModelAction !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      onModelAction("remove", approval.agentId, approval.model);
                    }}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
