import { useState } from "react";
import { needsYou, projectColour, sinceWords } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";

export interface NeedsYouTrayProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onShow: (agentId: string) => void;
  /** Whether the list starts unfolded. Phones start folded, as in the prototype. */
  readonly startOpen?: boolean;
}

/**
 * Always visible. Lists who waits for your OK, longest first. It only shows and points: approving or
 * denying stays in Claude Code, so the office can never approve anything by mistake (fail closed).
 */
export function NeedsYouTray({ rows, now, onShow, startOpen = true }: NeedsYouTrayProps) {
  const [open, setOpen] = useState(startOpen);
  const asks = needsYou(rows);
  const byId = new Map(rows.map((r) => [r.agentId, r]));
  return (
    <aside className={asks.length > 0 ? "needs-you waiting" : "needs-you calm"} aria-label="Needs you">
      <h2>
        Needs you
        {asks.length > 0 && <span className="count">{asks.length}</span>}
        {asks.length > 0 && (
          <button
            type="button"
            className="fold"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
            }}
          >
            {open ? "Hide" : "Show"}
          </button>
        )}
      </h2>
      {asks.length === 0 ? (
        <p>Nothing needs you right now</p>
      ) : (
        open && (
          <>
            <ul>
              {asks.map((ask) => (
                <li key={ask.agentId}>
                  {byId.has(ask.agentId) && <Avatar row={byId.get(ask.agentId) as AgentRow} />}
                  <span className="name">{byId.get(ask.agentId)?.title ?? ask.agentId}</span>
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
                </li>
              ))}
            </ul>
            <p className="hint">Answer in Claude Code, where the agent asked.</p>
          </>
        )
      )}
    </aside>
  );
}
