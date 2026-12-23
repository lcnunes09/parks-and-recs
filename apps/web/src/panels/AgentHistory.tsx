import type { LibraryHistoryEntry } from "@parks-and-recs/core";
import { useState } from "react";
import { diffLines, whenWords } from "../office-model/library-view.ts";

export interface AgentHistoryProps {
  /** Newest first, at most the 20 the office keeps. */
  readonly versions: readonly LibraryHistoryEntry[];
  /** The words threads read now: what Compare measures each version against. */
  readonly currentRules: string;
  readonly now: number;
  /** Said above the list after a restore. */
  readonly notice?: string;
  /** Said inside History when the office refused a restore, in its own words. */
  readonly refusal?: string;
  readonly onRestore: (entry: LibraryHistoryEntry) => void;
  readonly onBack: () => void;
  readonly onClose: () => void;
  /** Puts the shipped default back as a new version; left out when the agent has no default. */
  readonly onUseDefault?: () => void;
}

/**
 * The kept versions of one agent, newest first, as boxed rows. The list scrolls on its own and the foot (Use the
 * default, Back, Close) stays in view. Words are plain text only.
 */
export function AgentHistory({
  versions,
  currentRules,
  now,
  notice,
  refusal,
  onRestore,
  onBack,
  onClose,
  onUseDefault,
}: AgentHistoryProps) {
  const [comparing, setComparing] = useState<number | undefined>();
  const newest = versions[0]?.version;
  return (
    <div className="agent-history">
      <div className="agent-history-scroll">
        {notice !== undefined && (
          <p className="library-notice" role="status">
            {notice}
          </p>
        )}
        {refusal !== undefined && (
          <p className="library-refusal" role="alert">
            {refusal}
          </p>
        )}
        {versions.length === 0 ? (
          <p className="quiet">No versions kept yet.</p>
        ) : (
          <ul className="agent-history-list">
            {versions.map((one) => {
              const current = one.version === newest;
              const open = comparing === one.version;
              return (
                <li
                  key={one.version}
                  className={current ? "agent-history-item current" : "agent-history-item"}
                >
                  <div className="agent-history-row">
                    <b className="agent-history-version">{`v${String(one.version)}`}</b>
                    <div className="agent-history-words">
                      <span>{one.label}</span>
                      {one.changedAt !== undefined && (
                        <span className="agent-history-when">{whenWords(one.changedAt, now)}</span>
                      )}
                      <span className="agent-history-short">{one.short}</span>
                    </div>
                    {current ? (
                      <span className="library-chip">Current</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="agent-link"
                          aria-expanded={open}
                          onClick={() => {
                            setComparing(open ? undefined : one.version);
                          }}
                        >
                          {open ? "Hide" : "Compare"}
                        </button>
                        <button
                          type="button"
                          className="editor-small"
                          onClick={() => {
                            onRestore(one);
                          }}
                        >
                          Restore
                        </button>
                      </>
                    )}
                  </div>
                  {open && <Compare version={one.version} before={one.rules} after={currentRules} />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="agent-history-foot">
        {onUseDefault !== undefined && (
          <button type="button" className="agent-link" onClick={onUseDefault}>
            Use the default
          </button>
        )}
        <span className="agent-history-foot-end">
          <button type="button" className="editor-small" onClick={onBack}>
            Back
          </button>
          <button type="button" className="editor-small" onClick={onClose}>
            Close
          </button>
        </span>
      </div>
    </div>
  );
}

function Compare({
  version,
  before,
  after,
}: {
  readonly version: number;
  readonly before: string;
  readonly after: string;
}) {
  const lines = diffLines(before, after);
  if (lines === undefined)
    return (
      <div className="agent-diff">
        <p className="quiet">Too long to compare here.</p>
      </div>
    );
  const changed = lines.filter((line) => line.kind !== "same");
  return (
    <div className="agent-diff">
      <p className="agent-diff-title">{`Version ${String(version)} compared with the current version`}</p>
      {changed.length === 0 ? (
        <p className="quiet">The same words as now.</p>
      ) : (
        changed.map((line, index) => {
          const removed = line.kind === "removed";
          const kind = removed ? "removed" : "added";
          return (
            // The diff never reorders, so the position is a stable key.
            <p key={index} className={`agent-diff-line ${kind}`}>
              <span className="agent-diff-mark" aria-hidden="true">
                {removed ? "−" : "+"}
              </span>
              <span className="agent-diff-said">{removed ? "Removed: " : "Added: "}</span>
              {line.text}
            </p>
          );
        })
      )}
    </div>
  );
}
