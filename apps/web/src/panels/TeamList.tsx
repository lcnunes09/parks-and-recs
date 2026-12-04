import { byUrgency, doingNow, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { StatusDot } from "./StatusDot.tsx";

export interface TeamListProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
}

/** Every agent with dot, status and doing-now words, most urgent first. Each row opens the agent's card. */
export function TeamList({ rows, now, onSelect }: TeamListProps) {
  return (
    <nav aria-label="Team">
      <ul className="team-list">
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
                <StatusDot agent={row} />
                <span className="name">{row.title}</span>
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
