import { titleWithoutRole, type ThreadBoard } from "@parks-and-recs/core";
import {
  byUrgency,
  countLine,
  doingNow,
  k,
  nameOf,
  NO_MODEL_RULES,
  projectColour,
  STATUS,
  teammateRole,
  type FullLook,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, CeoAvatar, ProjectChip } from "./Avatar.tsx";
import { ModelChip } from "./ModelRule.tsx";
import { NoRoleRow, WaitingRow } from "./QueueRows.tsx";
import { Star } from "./Star.tsx";

export interface TeammatesViewProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  /** Opens a teammate's card, as in the office. */
  readonly onSelect: (agentId: string) => void;
  /** Threads in line, and the one with no role yet (seat-threads-by-role). */
  readonly threads: ThreadBoard;
  readonly modelRules?: ModelRules;
  /** Sends the role you chose for a thread with no role yet. Left out, the row only says it has none. */
  readonly onChooseRole?: (sessionId: string, role: string) => void;
  /** Opens your own card (look, Walk to, alert switches). With your look it adds a You row; left out, no row. */
  readonly onOpenYou?: () => void;
  readonly ceoLook?: FullLook;
}

/** The row with its thread title minus the role tag, which the role beside the name already says. */
function withPlainTitle(row: AgentRow): AgentRow {
  const title = titleWithoutRole(row.sessionName);
  return title === undefined || title === row.sessionName ? row : { ...row, sessionName: title };
}

/** The view lists everyone, but a teammate on a thread comes before one who is free. */
const isFree = (row: AgentRow, holding: ReadonlySet<string>): boolean =>
  STATUS[row.state].group === "free" && !holding.has(row.agentId);

/** The line beside the Board switch: how many teammates, hired extras and threads in line. */
export function TeammatesCount({
  rows,
  threads,
}: {
  readonly rows: readonly AgentRow[];
  readonly threads: ThreadBoard;
}) {
  const extras = rows.filter((row) => row.extra !== undefined).length;
  return <p className="teammate-count">{countLine(rows.length, extras, threads.waiting.length)}</p>;
}

/**
 * The Teammates view of the Board: every teammate with a portrait, their role, what they are on now, their model
 * and their work tokens today. Free teammates are last. It lists no earlier steps (a thread's own row does).
 */
export function TeammatesView({
  rows,
  now,
  onSelect,
  threads,
  modelRules = NO_MODEL_RULES,
  onChooseRole,
  onOpenYou,
  ceoLook,
}: TeammatesViewProps) {
  // A thread with no role holds Sam, so Sam is not free while one waits for a role.
  const noRole = new Map(threads.lone.filter((t) => t.roleMissing === true).map((t) => [t.teammate, t]));
  const holding = new Set(noRole.keys());
  const urgent = byUrgency(rows);
  const ordered = [
    ...urgent.filter((row) => !isFree(row, holding)),
    ...urgent.filter((row) => isFree(row, holding)),
  ];
  const inLine = threads.waiting;
  return (
    <>
      <div className="table-wrap">
        <table className="board teammates">
          <thead>
            <tr>
              <th scope="col">Teammate</th>
              <th scope="col">On now</th>
              <th scope="col">Model</th>
              <th scope="col" className="num">
                Work tokens
              </th>
            </tr>
          </thead>
          <tbody>
            {onOpenYou !== undefined && ceoLook !== undefined && (
              <tr className="you-row">
                <th scope="row">
                  <span className="who">
                    <CeoAvatar look={ceoLook} />
                    <button type="button" onClick={onOpenYou} title="Your card: look, walk, alerts">
                      You
                    </button>
                    <span className="job">
                      <span className="role">CEO</span>
                    </span>
                  </span>
                </th>
                <td colSpan={3}>
                  <span className="quiet">Your card: look, walk and alerts</span>
                </td>
              </tr>
            )}
            {ordered.map((row) => (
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
                    {row.newHire === true && <span className="pill-new">New</span>}
                    <span className="job">
                      <span className="role">{teammateRole(row, rows)}</span>
                    </span>
                  </span>
                </th>
                <td data-label="On now">
                  {row.newHire === true ? (
                    <span className="new-hire-status">New, has not reported yet</span>
                  ) : noRole.has(row.agentId) ? (
                    <span className="needs-role">No role yet · held here</span>
                  ) : isFree(row, holding) ? (
                    <span className="quiet">Free</span>
                  ) : (
                    <>
                      {row.project !== undefined && (
                        <ProjectChip name={row.project} colour={projectColour(row.project)} />
                      )}{" "}
                      {doingNow(withPlainTitle(row))}
                    </>
                  )}
                </td>
                <td data-label="Model">
                  <ModelChip row={row} rules={modelRules} fallback="—" />
                </td>
                <td className="num" data-label="Work tokens">
                  {row.work === undefined ? "—" : k(row.work.today)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(inLine.length > 0 || noRole.size > 0) && (
        <ul className="queue" aria-label="Threads waiting in line">
          {[...noRole.values()].map((thread) => (
            <NoRoleRow
              key={thread.sessionId}
              thread={thread}
              {...(onChooseRole !== undefined ? { onChooseRole } : {})}
            />
          ))}
          {inLine.map((thread, index) => (
            <WaitingRow key={thread.sessionId} thread={thread} position={index + 1} now={now} rows={rows} />
          ))}
        </ul>
      )}
    </>
  );
}
