import { useEffect, useRef, useState } from "react";
import { MAX_HIRED, tierOf, type HireAction, type HireRecord } from "@parks-and-recs/core";
import {
  projectColour,
  renameError,
  runsOnLabel,
  signOffWords,
  type HireActionResult,
} from "../office-model/index.ts";
import { ProjectChip } from "./Avatar.tsx";
import { CardFrame } from "./CardFrame.tsx";

export interface HireCardProps {
  readonly record: HireRecord;
  readonly hiredCount: number;
  readonly lastResult?: HireActionResult | undefined;
  readonly onAction: (agentId: string, action: HireAction) => boolean;
  readonly onClose: () => void;
}

/**
 * The Hire card dialog opened from "Review and hire" in Needs you. Shows every creator-supplied field clearly
 * labelled as untrusted creator's words, lets the owner rename the agent inline, and offers Hire and Decline.
 */
export function HireCard({ record, hiredCount, lastResult, onAction, onClose }: HireCardProps) {
  const [name, setName] = useState(record.name);
  const [error, setError] = useState<string | undefined>(undefined);
  const [statusMessage, setStatusMessage] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState<"hiring" | "declining" | undefined>(undefined);
  const [pendingHireAfterRename, setPendingHireAfterRename] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { introduction } = record;
  const trimmed = name.trim();
  const displayName = trimmed.length > 0 ? trimmed : record.name;
  const atCap = hiredCount >= MAX_HIRED;
  const needsModelOk = introduction.model !== undefined && tierOf(introduction.model) === "needs-ok";
  const signOff = introduction.signOff.map((step) => signOffWords(step));

  useEffect(() => {
    setName(record.name);
    setError(undefined);
    setStatusMessage(undefined);
    setBusy(undefined);
    setPendingHireAfterRename(false);
    inputRef.current?.focus();
  }, [record.agentId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (lastResult === undefined || lastResult.agentId !== record.agentId) return;
    if (lastResult.outcome === "name-taken") {
      setBusy(undefined);
      setPendingHireAfterRename(false);
      setError("That name is already taken. Pick another name.");
      inputRef.current?.focus();
      return;
    }
    if (lastResult.outcome === "limit-reached") {
      setBusy(undefined);
      setPendingHireAfterRename(false);
      setError(`${String(MAX_HIRED)} of ${String(MAX_HIRED)} hired. Let one go first.`);
      return;
    }
    if (lastResult.outcome === "not-found") {
      setBusy(undefined);
      setPendingHireAfterRename(false);
      setStatusMessage("That request was already handled in another window.");
      return;
    }
    if (pendingHireAfterRename) {
      setPendingHireAfterRename(false);
      const sent = onAction(record.agentId, { action: "hire" });
      if (!sent) {
        setBusy(undefined);
        setError("Could not reach the office. Nothing was changed. Try again.");
      }
      return;
    }
    setBusy(undefined);
    onClose();
  }, [lastResult, record.agentId, pendingHireAfterRename, onAction, onClose]);

  function handleHire() {
    if (atCap || busy !== undefined) return;
    const validation = renameError(name);
    if (validation !== undefined) {
      setError(validation);
      inputRef.current?.focus();
      return;
    }
    setError(undefined);
    setBusy("hiring");
    if (trimmed !== record.name) {
      setPendingHireAfterRename(true);
      const sent = onAction(record.agentId, { action: "rename", name: trimmed });
      if (!sent) {
        setBusy(undefined);
        setPendingHireAfterRename(false);
        setError("Could not reach the office. Nothing was changed. Try again.");
      }
      return;
    }
    const sent = onAction(record.agentId, { action: "hire" });
    if (!sent) {
      setBusy(undefined);
      setError("Could not reach the office. Nothing was changed. Try again.");
    }
  }

  function handleDecline() {
    if (busy !== undefined) return;
    setError(undefined);
    setBusy("declining");
    const sent = onAction(record.agentId, { action: "decline" });
    if (!sent) {
      setBusy(undefined);
      setError("Could not reach the office. Nothing was changed. Try again.");
    }
  }

  const hireButtonLabel =
    busy === "hiring"
      ? "Hiring…"
      : atCap
        ? `Hire (${String(hiredCount)}/${String(MAX_HIRED)} hired)`
        : needsModelOk
          ? `Hire and approve ${introduction.model}`
          : `Hire ${displayName}`;

  const hireHelper = atCap
    ? `${String(MAX_HIRED)} of ${String(MAX_HIRED)} hired. Let one go first.`
    : needsModelOk
      ? `Hiring also approves this teammate to use ${introduction.model}.`
      : undefined;

  return (
    <div className="hire-card-backdrop" onClick={onClose}>
      <div
        className="hire-card-wrap"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <CardFrame
          className="hire-card"
          titleId="hire-card-title"
          title={introduction.name ?? record.name}
          role={introduction.title ?? "Proposed teammate"}
          status={<span className="hire-status-chip">Needs you</span>}
          closeLabel="Close hire card"
          resetKey={record.agentId}
          onClose={onClose}
          footer={
            <div className="hire-card-foot">
              {statusMessage !== undefined && (
                <p className="hire-card-helper" role="status">
                  {statusMessage}
                </p>
              )}
              {hireHelper !== undefined && <p className="hire-card-helper">{hireHelper}</p>}
              <div className="hire-card-actions">
                <button
                  type="button"
                  className="hire-decline"
                  disabled={busy !== undefined}
                  onClick={handleDecline}
                >
                  {busy === "declining" ? "Declining…" : "Decline"}
                </button>
                <button
                  type="button"
                  className="hire-approve"
                  disabled={atCap || busy !== undefined}
                  onClick={handleHire}
                >
                  {hireButtonLabel}
                </button>
              </div>
            </div>
          }
        >
          <div className="hire-rename">
            <label htmlFor="hire-rename-input">Name in your office</label>
            <input
              ref={inputRef}
              id="hire-rename-input"
              type="text"
              maxLength={40}
              value={name}
              aria-invalid={error !== undefined}
              aria-describedby={error !== undefined ? "hire-rename-error" : "hire-rename-help"}
              onChange={(event) => {
                setName(event.target.value);
                if (error !== undefined) setError(undefined);
              }}
            />
            {error !== undefined ? (
              <p id="hire-rename-error" className="hire-rename-error" role="alert">
                {error}
              </p>
            ) : (
              <p id="hire-rename-help" className="hire-rename-help">
                You can change this now or later on their card.
              </p>
            )}
          </div>

          <p className="hire-source">
            Details below were sent by the creator. The office has not checked them.
          </p>

          <dl className="hire-details">
            <dt>Proposed name</dt>
            <dd>{introduction.name ?? record.agentId}</dd>
            <dt>Role / job</dt>
            <dd>
              {introduction.title !== undefined && <div>{introduction.title}</div>}
              {introduction.role !== undefined && <div>{introduction.role}</div>}
              {introduction.title === undefined && introduction.role === undefined && "Not provided"}
            </dd>
            <dt>Project</dt>
            <dd>
              {introduction.project !== undefined ? (
                <ProjectChip name={introduction.project} colour={projectColour(introduction.project)} solid />
              ) : (
                "Not provided"
              )}
            </dd>
            <dt>Where it runs</dt>
            <dd>
              <span className={introduction.runsOn === "cloud" ? "chip chip-cloud" : undefined}>
                {runsOnLabel(introduction.runsOn)}
              </span>
              {introduction.scheduleWords !== undefined && (
                <div className="quiet">{introduction.scheduleWords}</div>
              )}
            </dd>
            <dt>Model</dt>
            <dd>
              {introduction.model ?? "Not specified"}
              {needsModelOk && <span className="chip hire-model-ok">Needs your OK</span>}
            </dd>
            {introduction.area !== undefined && (
              <>
                <dt>Area</dt>
                <dd>{introduction.area}</dd>
              </>
            )}
            <dt>Permissions claimed</dt>
            <dd>
              {signOff.length === 0 ? (
                "None listed"
              ) : (
                <ul className="hire-signoff-list">
                  {signOff.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </dd>
            <dt>Identifier</dt>
            <dd className="hire-id">{record.agentId}</dd>
          </dl>
        </CardFrame>
      </div>
    </div>
  );
}
