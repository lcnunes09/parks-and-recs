import { nameOf, towerRow } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Avatar } from "./Avatar.tsx";
import { BadgeIcon, OutsideToolChip } from "./HarnessIcons.tsx";
import { runBadge } from "../office-model/index.ts";

export interface ControlTowerTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
}

/**
 * Every agent's harness at a glance: where it runs, model, permission mode, tools, what needs your OK and when
 * the office last heard from it. Same table shape as the Board, in roster order so rows do not jump around.
 */
export function ControlTowerTab({ rows, now, onSelect }: ControlTowerTabProps) {
  const titleOf = (agentId: string) => rows.find((r) => r.agentId === agentId)?.title ?? agentId;
  return (
    <section className="page">
      <h2>Control tower</h2>
      <p className="lede">
        How each agent is set up to work, and when the office last heard from it. Click a name for its card.
      </p>
      <div className="table-wrap">
        <table className="board tower">
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col">Runs on</th>
              <th scope="col">Model</th>
              <th scope="col">Permission mode</th>
              <th scope="col">Can use</th>
              <th scope="col">Needs your OK</th>
              <th scope="col">Last heard</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const facts = towerRow(row, titleOf, now);
              return (
                <tr key={row.agentId} className={facts.quiet ? "quiet" : undefined}>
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
                      <JobTag row={row} />
                      <OutsideToolChip row={row} />
                    </span>
                  </th>
                  <td>
                    <span className="runs-on">
                      <BadgeIcon badge={runBadge(row, titleOf)} />
                      {facts.runsOn}
                    </span>
                  </td>
                  <td>{facts.model}</td>
                  <td>{facts.mode}</td>
                  <td>{facts.canUse}</td>
                  <td>{facts.needsOk}</td>
                  <td>{facts.lastHeard}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
