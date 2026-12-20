import type { FreeTeammate } from "../office-model/index.ts";
import { nameOf } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
import { FoldedRow } from "./FoldedRow.tsx";
import { Star } from "./Star.tsx";

/** How many portraits the folded row shows; the rest are a "+N", so it fits the narrowest column. */
export const MAX_FACES = 5;

export interface FreeSectionProps {
  readonly rows: readonly AgentRow[];
  readonly free: readonly FreeTeammate[];
  /** Whether the list is open. Only one of Free and Chat is open; the page decides which. */
  readonly open: boolean;
  /** Folds this part (when open) or opens it (when folded); the page folds the other. */
  readonly onToggle: () => void;
  /** Picks a teammate: their card opens and their bubble shows in the room. */
  readonly onSelect: (agentId: string) => void;
}

/**
 * Free teammates, in the left column under the Threads panel. Folded (how it starts) it is one row: the count, up to
 * five portraits and "+N". Open, one row per teammate. You are not listed: you are not waiting for work.
 */
export function FreeSection({ rows, free, open, onToggle, onSelect }: FreeSectionProps) {
  const rowOf = (agentId: string) => rows.find((r) => r.agentId === agentId);
  const count = `${String(free.length)} free`;
  if (!open) {
    const faces = free.slice(0, MAX_FACES);
    const more = free.length - faces.length;
    return (
      <section className="turn-part free-part folded" aria-label="Free" data-part="free">
        <FoldedRow
          label={`${count}${free.length > 0 ? `: ${free.map((f) => f.name).join(", ")}` : ""}. Show the list`}
          onOpen={onToggle}
        >
          <b>{count}</b>
          <span className="faces">
            {faces.map((f) => {
              const row = rowOf(f.agentId);
              return (
                <span key={f.agentId} title={f.name}>
                  {row !== undefined && <Avatar row={row} />}
                </span>
              );
            })}
            {more > 0 && <span className="more">{`+${String(more)}`}</span>}
          </span>
        </FoldedRow>
      </section>
    );
  }
  return (
    <section className="turn-part free-part open" aria-label="Free" data-part="free">
      <h2 className="fold-header turn-head">
        <button
          type="button"
          aria-expanded={true}
          aria-label={`${count}. Fold the list`}
          data-turn-head
          onClick={onToggle}
        >
          <span className="chevron" aria-hidden="true">
            ▾
          </span>
          {count}
        </button>
      </h2>
      {free.length === 0 ? (
        <p className="note">Nobody is free right now.</p>
      ) : (
        <ul className="free-list">
          {free.map((f) => {
            const row = rowOf(f.agentId);
            return (
              <li key={f.agentId}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(f.agentId);
                  }}
                >
                  {row !== undefined && <Avatar row={row} />}
                  <span className="name">{row === undefined ? f.name : nameOf(row)}</span>
                  {row !== undefined && <Star row={row} />}
                  <span className="role">{f.role}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
