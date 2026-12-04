import { byUrgency, doingNow, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { StatusDot } from "./StatusDot.tsx";

export interface BoardTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
}

/** One row per agent: status, doing now, project and how long, in the same order as the team list. */
export function BoardTab({ rows, now, onSelect }: BoardTabProps) {
  return (
    <table className="board">
      <thead>
        <tr>
          <th scope="col">Agent</th>
          <th scope="col">Status</th>
          <th scope="col">Doing now</th>
          <th scope="col">Project</th>
          <th scope="col">How long</th>
        </tr>
      </thead>
      <tbody>
        {byUrgency(rows).map((row) => (
          <tr key={row.agentId}>
            <th scope="row">
              <button
                type="button"
                onClick={() => {
                  onSelect(row.agentId);
                }}
              >
                {row.title}
              </button>
            </th>
            <td>
              <StatusDot agent={row} /> {STATUS[row.state].word}
            </td>
            <td>{doingNow(row)}</td>
            <td>{row.project ?? "—"}</td>
            <td>{sinceWords(row.since, now)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
