import { ROLE_NAMES, ROLE_TAGS, type LoneRow, type WaitingThread } from "@parks-and-recs/core";
import { inLineWords, projectColour, type Named } from "../office-model/index.ts";
import { ProjectChip } from "./Avatar.tsx";

/** A thread in line for a teammate: its project and how long it has waited (seat-threads-by-role). */
export function WaitingRow({
  thread,
  position,
  now,
  rows,
}: {
  readonly thread: WaitingThread;
  /** Its place in line, counting from 1. */
  readonly position: number;
  readonly now: number;
  readonly rows: readonly (Named & { readonly agentId: string })[];
}) {
  return (
    <li className="queued">
      <ProjectChip name={thread.project} colour={projectColour(thread.project)} />
      <span className="waits">{inLineWords(thread, position, now, rows)}</span>
    </li>
  );
}

/**
 * The thread that named no role: it holds a place on Sam until one is chosen. The choice shows only where the
 * window can send it (`onChooseRole`), because the office stores it; nothing here guesses a role.
 */
export function NoRoleRow({
  thread,
  onChooseRole,
}: {
  readonly thread: LoneRow;
  readonly onChooseRole?: (sessionId: string, role: string) => void;
}) {
  return (
    <li className="noroleyet">
      <ProjectChip name={thread.project} colour={projectColour(thread.project)} />
      <span className="needs-role">No role yet</span>
      <span className="quiet">Holding place on Sam</span>
      {onChooseRole !== undefined && (
        <select
          aria-label="Choose a role"
          value=""
          onChange={(event) => {
            if (event.target.value !== "") onChooseRole(thread.sessionId, event.target.value);
          }}
        >
          <option value="">Choose a role…</option>
          {[...ROLE_TAGS.entries()]
            .filter(([key, role], index, all) =>
              all.findIndex(([, other]) => other.skill === role.skill && other.quick === role.quick) === index
                ? key !== ""
                : false,
            )
            .map(([key, role]) => (
              <option key={key} value={key}>
                {role.quick === true ? "Quick fix" : (ROLE_NAMES.get(role.skill) ?? key)}
              </option>
            ))}
        </select>
      )}
    </li>
  );
}
