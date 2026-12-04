import { useEffect, useRef } from "react";
import { doingNow, projectColour, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { StatusDot } from "./StatusDot.tsx";

export interface AgentCardProps {
  readonly row: AgentRow;
  readonly now: number;
  readonly onClose: () => void;
}

/** One agent up close. Escape or the close button closes it; focus moves to the card so keyboards can too. */
export function AgentCard({ row, now, onClose }: AgentCardProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const { member } = row;
  return (
    <div className="agent-card" role="dialog" aria-modal="false" aria-labelledby="agent-card-title">
      <button ref={closeButton} type="button" className="close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2 id="agent-card-title">
        <Avatar row={row} />
        {row.title}
      </h2>
      {member.role !== undefined && <p className="role">{member.role}</p>}
      <dl>
        <dt>Status</dt>
        <dd>
          <StatusDot agent={row} /> {STATUS[row.state].word}
        </dd>
        <dt>Doing now</dt>
        <dd>{doingNow(row)}</dd>
        <dt>Project</dt>
        <dd>
          {row.project === undefined ? (
            "—"
          ) : (
            <ProjectChip name={row.project} colour={projectColour(row.project)} />
          )}
        </dd>
        <dt>How long</dt>
        <dd>{sinceWords(row.since, now) || "—"}</dd>
        <dt>On the desk</dt>
        <dd>{member.desk.length > 0 ? member.desk.join(", ") : "Nothing yet"}</dd>
      </dl>
    </div>
  );
}
