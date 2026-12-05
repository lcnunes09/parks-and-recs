import { useState } from "react";
import { nameOrId, projectColour } from "../office-model/index.ts";
import type { ChatLine } from "../office-model/chat/work-line.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { FoldHeader } from "./FoldHeader.tsx";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "work", label: "Work" },
  { id: "social", label: "Social" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

export interface ChatSectionProps {
  readonly rows: readonly AgentRow[];
  readonly chat: readonly ChatLine[];
  readonly open: boolean;
  readonly onToggle: () => void;
}

/** "10:42", in this computer's own time zone. */
function clock(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * The office chat (prototype v4): the latest lines, newest at the bottom, with who said them, to whom, when, and
 * the project when there is one. All / Work / Social filter the log; the choice lives only in this component.
 */
export function ChatSection({ rows, chat, open, onToggle }: ChatSectionProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = filter === "all" ? chat : chat.filter((line) => line.kind === filter);
  const rowOf = (agentId: string) => rows.find((row) => row.agentId === agentId);
  return (
    <section className="team-section chat" aria-label="Office chat">
      <FoldHeader title="Chat" open={open} onToggle={onToggle} />
      {open && (
        <>
          <div className="filters" role="group" aria-label="Show">
            {FILTERS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => {
                  setFilter(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="note">Nothing said yet.</p>
          ) : (
            <ol className="log" aria-live="polite">
              {shown.map((line, index) => {
                const from = rowOf(line.from);
                return (
                  // Lines never reorder; the time and position together are a stable key.
                  <li key={`${String(line.at)}-${String(index)}`} className="msg">
                    {from ? <Avatar row={from} /> : <span className="avatar" aria-hidden="true" />}
                    <div>
                      <small>
                        <b>{nameOrId(from, line.from)}</b>
                        {line.to !== undefined && ` → ${nameOrId(rowOf(line.to), line.to)}`} ·{" "}
                        {clock(line.at)}
                        {line.fun === true && <span className="fun-mark"> · fun tokens</span>}
                        {line.project !== undefined && (
                          <>
                            {" "}
                            <ProjectChip name={line.project} colour={projectColour(line.project)} />
                          </>
                        )}
                      </small>
                      <div>
                        <span className={line.kind === "work" ? "work" : undefined}>{line.text}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
