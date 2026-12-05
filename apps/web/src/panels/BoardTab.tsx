import { byUrgency, doingNow, nameOf, projectColour, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { StatusDot } from "./StatusDot.tsx";

export interface BoardTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
}

/** One row per agent: status, doing now, project and how long, in the same order as the team list. */
export function BoardTab({ rows, now, onSelect }: BoardTabProps) {
  return (
    <section className="page">
      <h2>Who is working on what</h2>
      <p className="lede">Every agent, what it is doing now, and for how long. Click a name for its card.</p>
      <div className="table-wrap">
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
                  <span className="who">
                    <Avatar row={row} />
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(row.agentId);
                      }}
                    >
                      {nameOf(row)}
                    </button>
                    <Star row={row} />
                    <JobTag row={row} />
                  </span>
                </th>
                <td>
                  <StatusDot agent={row} /> {STATUS[row.state].word}
                </td>
                <td>{doingNow(row)}</td>
                <td>
                  {row.project === undefined ? (
                    "—"
                  ) : (
                    <ProjectChip name={row.project} colour={projectColour(row.project)} />
                  )}
                </td>
                <td>{sinceWords(row.since, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
