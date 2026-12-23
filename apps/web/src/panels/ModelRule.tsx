import { useEffect, useState } from "react";
import { modelWords, showMeTarget } from "@parks-and-recs/core";
import {
  approvalWords,
  modelChip,
  nameOrId,
  NO_MODEL_RULES,
  RULE_MODEL,
  whereToChange,
  projectColour,
  type Behavior,
  type ModelActionRequest,
  type ModelAlertView,
  type ModelApprovalView,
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

/** An "Allow ..." button's press, or Remove on the rule, sent to the office (which checks it again). */
export type ModelAction = (request: ModelActionRequest) => void;

/** Sends your answer to a question; `allowFor` only with a yes ("Allow Opus 5.5 for this thread"). */
export type AnswerQuestion = (id: string, behavior: Behavior, allowFor?: "thread") => void;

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

/** A note's identity, so the quiet line after an allow can tell when a new note has come. */
export const alertKey = (alert: ModelAlertView): string =>
  `${alert.agentId}|${alert.model}|${alert.where}|${alert.shift ?? ""}|${alert.sessionId ?? ""}`;

/** A helper on a bigger model waits for your OK: allow it once, allow the model for this thread, or don't start it. */
function ModelQuestionEntry({
  question,
  name,
  thread,
  onAnswer,
}: {
  readonly question: Question;
  readonly name: string;
  /** The thread's title, when the office has it. */
  readonly thread: string | undefined;
  readonly onAnswer: AnswerQuestion;
}) {
  const model = modelWords(question.preview);
  return (
    <li className="mquestion">
      <span className="what">
        {name} wants to start a helper on {model}
      </span>
      {thread !== undefined && <span className="where">{thread}</span>}
      <span className="where">If you do nothing, it does not start.</span>
      <span className="answer-buttons">
        <button
          type="button"
          className="approve"
          onClick={() => {
            onAnswer(question.id, "allow");
          }}
        >
          Allow this helper once
        </button>
        <button
          type="button"
          onClick={() => {
            onAnswer(question.id, "allow", "thread");
          }}
        >
          Allow {model} for this thread
        </button>
        <button
          type="button"
          className="deny"
          onClick={() => {
            onAnswer(question.id, "deny");
          }}
        >
          Don&apos;t start it
        </button>
      </span>
    </li>
  );
}

/** The model part of Needs you: helpers waiting to start on a bigger model. Notes live in the Models group. */
export function ModelNeeds({
  rows,
  questions,
  onAnswer,
}: {
  readonly rows: readonly AgentRow[];
  readonly questions: readonly Question[];
  readonly onAnswer: AnswerQuestion | undefined;
}) {
  const asked = onAnswer === undefined ? [] : questions;
  if (asked.length === 0 || onAnswer === undefined) return null;
  return (
    <ul className="model-needs" aria-label="Model questions" data-waiting>
      {asked.map((question) => {
        const row = rows.find((r) => r.agentId === question.agentId);
        return (
          <ModelQuestionEntry
            key={question.id}
            question={question}
            name={nameOrId(row, question.agentId)}
            thread={row?.sessionName}
            onAnswer={onAnswer}
          />
        );
      })}
    </ul>
  );
}

/** Two warnings show whole; from the third the rest wait behind "Show N more". */
const NOTES_SHOWN = 2;

/** Where dismissed warnings are remembered: on this computer only, never sent to the office or the Control tower. */
const DISMISSED_KEY = "parks-and-recs.dismissed-model-warnings";

function readDismissed(): ReadonlySet<string> {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((k): k is string => typeof k === "string") : []);
  } catch {
    // Storage unavailable or damaged: nothing is dismissed, so the warning simply shows again.
    return new Set();
  }
}

function writeDismissed(keys: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify([...keys]));
  } catch {
    // The warning is still hidden for this visit.
  }
}

/** What a warning says the model is: "Using" for a running session, "Set to" for a shift or the roster. */
const usingWord = (alert: ModelAlertView): string => (alert.where === "session" ? "Using" : "Set to");

function Warning({
  alert,
  rows,
  onDismiss,
}: {
  readonly alert: ModelAlertView;
  readonly rows: readonly AgentRow[];
  readonly onDismiss: () => void;
}) {
  const row = rows.find((r) => r.agentId === alert.agentId);
  const name = nameOrId(row, alert.agentId);
  const role = row?.member.role ?? row?.title;
  const project = row?.project;
  const title =
    alert.where === "session"
      ? (row?.sessionName ?? "Untitled session")
      : alert.where === "shift"
        ? (alert.shift ?? "Scheduled shift")
        : "Team roster";
  const target =
    row === undefined || alert.where !== "session"
      ? undefined
      : showMeTarget({ runsIn: row.runsIn, threadId: row.threadId, pullRequest: row.pullRequest });
  return (
    <li className="mnote">
      <span className="thread-title">{title}</span>
      <span className="who">
        {row !== undefined && <Avatar row={row} />}
        <span className="name">{name}</span>
        {role !== undefined && <span className="role">{role}</span>}
      </span>
      <span className="thread-links">
        {alert.where === "session" && project !== undefined && (
          <ProjectChip name={project} colour={projectColour(project)} />
        )}
        {target?.kind === "pull-request" && (
          <a className="pr-badge" href={target.href} target="_blank" rel="noreferrer">
            {target.badge}
          </a>
        )}
        {target !== undefined && target.kind !== "office" && (
          <a
            href={target.kind === "thread" ? target.href : (target.threadHref ?? target.href)}
            target="_blank"
            rel="noreferrer"
          >
            {target.kind === "pull-request" && target.threadHref === undefined
              ? "Open the pull request"
              : "Open the thread"}
          </a>
        )}
      </span>
      <span className="warn-line">
        <span className="facts">
          {usingWord(alert)} {modelWords(alert.model)}, not your default {RULE_MODEL}
        </span>
        <button type="button" className="dismiss" onClick={onDismiss}>
          Dismiss
        </button>
      </span>
      <span className="where-line">{whereToChange(alert.runs)}</span>
    </li>
  );
}

/**
 * The small "Models" group above the projects: one warning for each place a model that is not your default is set
 * or running. A warning is information only: it is not in Needs you or its count, nothing in it is red, and
 * nothing is stopped. Its one button, Dismiss, means "I know, and I want this": it hides that warning for that
 * thread on that model, remembers it on this computer, and records and changes nothing else.
 */
export function ModelNotes({
  rows,
  alerts,
}: {
  readonly rows: readonly AgentRow[];
  readonly alerts: readonly ModelAlertView[];
}) {
  const [showAll, setShowAll] = useState(false);
  const [dismissed, setDismissed] = useState(readDismissed);
  // A list that has not arrived yet is not "nothing to warn about": forget a dismissal only once the office has
  // sent its list and that warning is no longer on it, so the same warning coming back later shows again.
  const loaded = alerts !== NO_MODEL_RULES.alerts;
  useEffect(() => {
    if (!loaded) return;
    const live = new Set(alerts.map(alertKey));
    const kept = new Set([...dismissed].filter((key) => live.has(key)));
    if (kept.size === dismissed.size) return;
    setDismissed(kept);
    writeDismissed(kept);
  }, [alerts, loaded, dismissed]);
  const open = alerts.filter((a) => !dismissed.has(alertKey(a)));
  if (open.length === 0) return null;
  const shown = showAll ? open : open.slice(0, NOTES_SHOWN);
  const more = open.length - shown.length;
  const dismiss = (alert: ModelAlertView): void => {
    const next = new Set(dismissed).add(alertKey(alert));
    setDismissed(next);
    writeDismissed(next);
  };
  return (
    <section className="model-notes" aria-label="Models">
      <header className="model-notes-head">
        <h3>Models</h3>
        <span className="count">{open.length === 1 ? "1 warning" : `${String(open.length)} warnings`}</span>
      </header>
      <ul>
        {shown.map((alert) => (
          <Warning
            key={alertKey(alert)}
            alert={alert}
            rows={rows}
            onDismiss={() => {
              dismiss(alert);
            }}
          />
        ))}
      </ul>
      {more > 0 && (
        <button
          type="button"
          className="show-more"
          onClick={() => {
            setShowAll(true);
          }}
        >
          Show {more} more
        </button>
      )}
    </section>
  );
}

/** The Control tower's calm line and "Your model approvals" list, each approval with its reach and Remove. */
export function ModelRulesPanel({
  rows,
  rules,
  onModelAction,
}: {
  readonly rows: readonly AgentRow[];
  readonly rules: ModelRules;
  readonly onModelAction?: ModelAction | undefined;
}) {
  const targetOf = (approval: ModelApprovalView): string => {
    if (approval.scope === "agent")
      return nameOrId(
        rows.find((r) => r.agentId === approval.key),
        approval.key,
      );
    if (approval.scope === "project")
      return rows.find((r) => (r.projectKey ?? r.project) === approval.key)?.project ?? approval.key;
    const owner = rows.find((r) => rules.sessions[r.agentId] === approval.key);
    return owner?.sessionName ?? "This thread";
  };
  const count = rules.alerts.length;
  return (
    <>
      {count > 0 && (
        <p className="model-banner" role="status">
          {count === 1
            ? "1 note about a model you have not approved. Nothing is stopped."
            : `${String(count)} notes about models you have not approved. Nothing is stopped.`}
        </p>
      )}
      <section className="apprs" aria-label="Your model approvals">
        <h3>Your model approvals</h3>
        {rules.approvals.length === 0 ? (
          <p>None. Everyone follows the house rule.</p>
        ) : (
          <ul>
            {rules.approvals.map((approval) => (
              <li key={`${approval.scope}|${approval.key}|${approval.model}`}>
                <span>{approvalWords(approval, targetOf(approval))}</span>
                {onModelAction !== undefined && (
                  <button
                    type="button"
                    onClick={() => {
                      onModelAction({
                        action: "remove",
                        scope: approval.scope,
                        key: approval.key,
                        model: approval.model,
                      });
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
