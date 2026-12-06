import { useState } from "react";
import { nameOrId, projectColour } from "../office-model/index.ts";
import { groupChat } from "../office-model/chat/conversations.ts";
import type { ChatLine } from "../office-model/chat/work-line.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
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

/** The project in the small print: a colour dot and the name in quiet text, so it never outweighs who spoke. */
function ChatProject({ name }: { readonly name: string }) {
  return (
    <span className="chat-project">
      <span
        className="chat-project-dot"
        style={{ backgroundColor: projectColour(name) }}
        aria-hidden="true"
      />
      {name}
    </span>
  );
}

/** One line of the log: avatar, who to whom, when, fun mark and project, then the words. */
function Message({
  line,
  rowOf,
}: {
  readonly line: ChatLine;
  readonly rowOf: (id: string) => AgentRow | undefined;
}) {
  const from = rowOf(line.from);
  return (
    <li className="msg">
      {from ? <Avatar row={from} /> : <span className="avatar" aria-hidden="true" />}
      <div>
        <small>
          <b>{nameOrId(from, line.from)}</b>
          {line.to !== undefined && ` → ${nameOrId(rowOf(line.to), line.to)}`} · {clock(line.at)}
          {line.fun === true && <span className="fun-mark"> · fun tokens</span>}
          {line.cloud === true && " · in the cloud"}
          {line.project !== undefined && (
            <>
              {" · "}
              <ChatProject name={line.project} />
            </>
          )}
        </small>
        <div>
          <span className={line.kind === "social" ? undefined : line.kind}>{line.text}</span>
        </div>
      </div>
    </li>
  );
}

/**
 * The office chat (prototype v4): the latest lines, newest at the bottom, with who said them, to whom, when, and
 * the project when there is one. A conversation's lines show together under its place ("at the café"), even
 * while another spot talks. All / Work / Social filter the log; the choice lives only in this component.
 */
export function ChatSection({ rows, chat, open, onToggle }: ChatSectionProps) {
  const [filter, setFilter] = useState<Filter>("all");
  // Social is free time: what really happened (life lines) and what the model wrote, together.
  const shown =
    filter === "all"
      ? chat
      : chat.filter((line) => (filter === "work" ? line.kind === "work" : line.kind !== "work"));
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
              {/* Rows never reorder; a conversation's id, or the line's time and position, is a stable key. */}
              {groupChat(shown).map((item, index) =>
                "line" in item ? (
                  <Message key={`${String(item.line.at)}-${String(index)}`} line={item.line} rowOf={rowOf} />
                ) : (
                  <li key={item.conversation} className="conversation">
                    <div role="group" aria-label={`at ${item.place}`}>
                      <small className="at">at {item.place}</small>
                      <ol>
                        {item.lines.map((line, i) => (
                          <Message key={`${String(line.at)}-${String(i)}`} line={line} rowOf={rowOf} />
                        ))}
                      </ol>
                    </div>
                  </li>
                ),
              )}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
