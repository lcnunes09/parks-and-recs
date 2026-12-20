import { useEffect, useState } from "react";
import { modelWords, showMeTarget } from "@parks-and-recs/core";
import {
  allowChoices,
  allowedLine,
  approvalWords,
  modelChip,
  nameOrId,
  projectColour,
  switchBackHelp,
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

/** Two notes show whole; from the third the rest wait behind "Show N more". */
const NOTES_SHOWN = 2;

/** "Copy" puts fixed words on the clipboard and reads "Copied" for two seconds. Nothing is sent anywhere. */
function CopyButton({
  text,
  copyText,
}: {
  readonly text: string;
  readonly copyText: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [copied]);
  return (
    <button
      type="button"
      className="copy"
      onClick={() => {
        copyText(text);
        setCopied(true);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** The help lines for one note: plain words, with a Copy only where there is something to type or paste. */
function Help({
  alert,
  name,
  copyText,
}: {
  readonly alert: ModelAlertView;
  readonly name: string;
  readonly copyText: (text: string) => void;
}) {
  return (
    <div className="model-help">
      {switchBackHelp(alert, name).map((step) => (
        <div key={step.text} className="help-step">
          <span>{step.text}</span>
          {step.quote !== undefined && <q className="help-quote">{step.quote}</q>}
          {step.copy !== undefined && <CopyButton text={step.copy} copyText={copyText} />}
        </div>
      ))}
    </div>
  );
}

/** What a note says the model is: "Using" for a running session, "Set to" for a shift or the roster. */
const usingWord = (alert: ModelAlertView): string => (alert.where === "session" ? "Using" : "Set to");

function Note({
  alert,
  alerts,
  rows,
  first,
  foldHelp,
  onModelAction,
  copyText,
  onAllowed,
}: {
  readonly alert: ModelAlertView;
  readonly alerts: readonly ModelAlertView[];
  readonly rows: readonly AgentRow[];
  /** The first note shows its help whole; the rest fold it under "How to switch it back". */
  readonly first: boolean;
  readonly foldHelp: boolean;
  readonly onModelAction: ModelAction | undefined;
  readonly copyText: (text: string) => void;
  readonly onAllowed: (line: string) => void;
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
  const choices = allowChoices(alert, alerts, name, project);
  const help = <Help alert={alert} name={name} copyText={copyText} />;
  return (
    <li className="mnote">
      <span className="who">
        {row !== undefined && <Avatar row={row} />}
        <span className="name">{name}</span>
        {role !== undefined && <span className="role">{role}</span>}
      </span>
      <span className="thread-line">
        <span className="thread-title">{title}</span>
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
      <span className="facts">
        {usingWord(alert)}: {modelWords(alert.model)}
      </span>
      <span className="facts">Your rule: Sonnet 5.5</span>
      <span className="calm-line">Bigger models use your plan limit faster. Nothing has stopped.</span>
      {onModelAction !== undefined && (
        <span className="answer-buttons">
          {choices.map((choice) => (
            <button
              key={choice.scope}
              type="button"
              onClick={() => {
                onModelAction({
                  action: "approve",
                  agentId: alert.agentId,
                  model: alert.model,
                  scope: choice.scope,
                });
                onAllowed(
                  allowedLine(
                    choice.scope,
                    alert.model,
                    choice.scope === "project" ? (project ?? "") : name,
                    name,
                  ),
                );
              }}
            >
              {choice.label}
              {choice.covers !== undefined && <small> · {choice.covers}</small>}
            </button>
          ))}
          <span className="saved-line">Saved in the Control tower.</span>
        </span>
      )}
      {first || !foldHelp ? (
        help
      ) : (
        <details className="how-back">
          <summary>How to switch it back</summary>
          {help}
        </details>
      )}
    </li>
  );
}

/** Where the clipboard is written: only your own press of Copy, only the fixed words. */
const writeToClipboard = (text: string): void => {
  void navigator.clipboard.writeText(text).catch(() => undefined);
};

/**
 * The calm "Models" group above the projects: one note for each place a model you did not approve is set or
 * running. A note is information: it is not in Needs you and not in its count, nothing in it is red, and nothing
 * is stopped. Every button records a real approval; help is plain words, with Copy only for fixed text.
 */
export function ModelNotes({
  rows,
  alerts,
  onModelAction,
  copyText = writeToClipboard,
}: {
  readonly rows: readonly AgentRow[];
  readonly alerts: readonly ModelAlertView[];
  readonly onModelAction: ModelAction | undefined;
  readonly copyText?: (text: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  // The line left after an allow stays until a note it did not know about shows up.
  const [allowed, setAllowed] = useState<{ readonly line: string; readonly known: ReadonlySet<string> }>();
  const showLine = allowed !== undefined && alerts.every((a) => allowed.known.has(alertKey(a)));
  if (alerts.length === 0 && !showLine) return null;
  const shown = showAll ? alerts : alerts.slice(0, NOTES_SHOWN);
  const more = alerts.length - shown.length;
  return (
    <section className="model-notes" aria-label="Models">
      <header className="model-notes-head">
        <h3>Models</h3>
        {alerts.length > 0 && (
          <span className="count">{alerts.length === 1 ? "1 note" : `${String(alerts.length)} notes`}</span>
        )}
      </header>
      {alerts.length > 0 && <p className="calm-line">Nothing is stopped.</p>}
      <ul>
        {shown.map((alert, index) => (
          <Note
            key={alertKey(alert)}
            alert={alert}
            alerts={alerts}
            rows={rows}
            first={index === 0}
            foldHelp
            onModelAction={onModelAction}
            copyText={copyText}
            onAllowed={(line) => {
              setAllowed({ line, known: new Set(alerts.map(alertKey)) });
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
      {showLine && <p className="allowed-line">{allowed.line}</p>}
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
