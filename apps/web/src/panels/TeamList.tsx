import { byUrgency, doingNow, type FullLook, nameOf, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, CeoAvatar } from "./Avatar.tsx";
import { StatusDot } from "./StatusDot.tsx";

export interface TeamListProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your look, for your own avatar at the top. */
  readonly ceoLook: FullLook;
  /** Opens your own card ("Your look"). */
  readonly onOpenYou: () => void;
}

/** You (the CEO) first, then every agent with avatar, dot, status and doing-now words, most urgent first. Each row opens the agent's card. */
export function TeamList({ rows, now, onSelect, ceoLook, onOpenYou }: TeamListProps) {
  return (
    <nav aria-label="Team">
      <ul className="team-list">
        <li>
          <button type="button" className="ceo-row" onClick={onOpenYou}>
            <CeoAvatar look={ceoLook} />
            <span className="name">You</span>
            <span className="role">CEO</span>
          </button>
        </li>
        {byUrgency(rows).map((row) => {
          const word = STATUS[row.state].word;
          const doing = doingNow(row);
          return (
            <li key={row.agentId}>
              <button
                type="button"
                onClick={() => {
                  onSelect(row.agentId);
                }}
              >
                <Avatar row={row} />
                <StatusDot agent={row} />
                <span className="name">
                  {nameOf(row)}
                  <Star row={row} />
                  <JobTag row={row} />
                </span>
                <span className="status">{word}</span>
                {/* "Free · Free" says nothing twice: doing-now only shows when it adds something. */}
                <span className="doing">{doing !== word ? doing : ""}</span>
                <span className="since">{sinceWords(row.since, now)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
