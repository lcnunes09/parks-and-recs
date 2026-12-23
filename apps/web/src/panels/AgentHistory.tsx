import type { LibraryHistoryEntry } from "@parks-and-recs/core";
import { useState } from "react";
import { diffLines, whenWords } from "../office-model/library-view.ts";

export interface AgentHistoryProps {
  /** Newest first, at most the 20 the office keeps. */
  readonly versions: readonly LibraryHistoryEntry[];
  /** The words threads read now: what Compare measures each version against. */
  readonly currentRules: string;
  readonly now: number;
  readonly onRestore: (version: number) => void;
  readonly onBack: () => void;
}

const MARK = { removed: "Removed: ", added: "Added: ", same: "" } as const;

/** The kept versions of one agent, newest first, each with Compare and Restore. Words are plain text only. */
export function AgentHistory({ versions, currentRules, now, onRestore, onBack }: AgentHistoryProps) {
  const [comparing, setComparing] = useState<number | undefined>();
  const newest = versions[0]?.version;
  return (
    <div className="agent-history">
      <div className="agent-history-head">
        <button type="button" className="editor-small" onClick={onBack}>
          Back
        </button>
        <h3>Versions kept</h3>
      </div>
      {versions.length === 0 ? (
        <p className="quiet">No versions kept yet.</p>
      ) : (
        <ul className="agent-history-list">
          {versions.map((one) => {
            const current = one.version === newest;
            const open = comparing === one.version;
            const when = one.changedAt === undefined ? "" : ` · ${whenWords(one.changedAt, now)}`;
            return (
              <li key={one.version}>
                <div className="agent-history-row">
                  <div>
                    <b>{`v${String(one.version)} · ${one.label}${when}`}</b>
                    <p className="agent-history-short">{one.short}</p>
                  </div>
                  {current && <span className="library-chip">Current</span>}
                  <button
                    type="button"
                    className="editor-small"
                    aria-expanded={open}
                    onClick={() => {
                      setComparing(open ? undefined : one.version);
                    }}
                  >
                    {open ? "Hide" : "Compare"}
                  </button>
                  {!current && (
                    <button
                      type="button"
                      className="editor-small"
                      onClick={() => {
                        onRestore(one.version);
                      }}
                    >
                      Restore
                    </button>
                  )}
                </div>
                {open && <Compare before={one.rules} after={currentRules} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Compare({ before, after }: { readonly before: string; readonly after: string }) {
  const lines = diffLines(before, after);
  if (lines.every((line) => line.kind === "same")) return <p className="quiet">The same words as now.</p>;
  return (
    <div className="agent-diff">
      {lines.map((line, index) => (
        // The diff never reorders, so the position is a stable key.
        <p key={index} className={`agent-diff-line ${line.kind}`}>
          {MARK[line.kind] !== "" && <span className="agent-diff-mark">{MARK[line.kind]}</span>}
          {line.text}
        </p>
      ))}
    </div>
  );
}
