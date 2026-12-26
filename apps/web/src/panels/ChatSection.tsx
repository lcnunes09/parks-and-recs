import { useEffect, useRef, useState } from "react";
import { projectColour } from "../office-model/index.ts";
import { chatSpeaker } from "../office-model/chat/speaker.ts";
import { groupChat } from "../office-model/chat/conversations.ts";
import { showMeTarget, type ChatLine } from "@parks-and-recs/core";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
import { FoldedRow } from "./FoldedRow.tsx";
import { FoldHeader } from "./FoldHeader.tsx";
import { useFollowNewest } from "./use-follow-newest.ts";
import { useStripHeight } from "./use-strip-height.ts";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "work", label: "Work" },
  { id: "social", label: "Social" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

export interface ChatSectionProps {
  readonly rows: readonly AgentRow[];
  readonly chat: readonly ChatLine[];
  /** Whether the log is open. Only one of Free and Chat is open; the page decides which. */
  readonly open: boolean;
  /** Folds Chat (when open) or opens it (when folded); the page folds or opens Free the other way. */
  readonly onToggle: () => void;
  /** The projects the Threads panel shows; empty (or left out) means every project (slim-chat-lines). */
  readonly projects?: readonly string[];
  /** What the panel's project filter says ("All projects", a name, "N projects"); Chat's note says the same. */
  readonly projectWords?: string;
  /** The hour's agent-to-agent lines are used up (local-free-time-choices): one quiet line closes the list. */
  readonly paused?: boolean;
}

const PAUSED_WORDS = "Agents are chatting less this hour. Chat is paused until the next hour.";

/** "10:42", in this computer's own time zone. */
function clock(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** The project in the small print: a colour dot and the name in quiet text, so it never outweighs who spoke. */
function ChatProject({ name }: { readonly name: string }) {
  // One unbroken tag: the stylesheet keeps it whole and cuts it with an ellipsis only if it is wider than the
  // line, so its full name stays on hover and for screen readers.
  return (
    <span className="chat-project" title={name} aria-label={name}>
      <span
        className="chat-project-dot"
        style={{ backgroundColor: projectColour(name) }}
        aria-hidden="true"
      />
      {name}
    </span>
  );
}

/** A small cloud, right after the name, for a teammate working in the cloud; its name shows on hover. */
function CloudIcon() {
  return (
    <span className="chat-cloud" title="In the cloud">
      <svg viewBox="0 0 16 16" width="13" height="13" role="img" aria-label="In the cloud">
        <path fill="currentColor" d="M4.5 12.5a3 3 0 0 1-.3-6 4.2 4.2 0 0 1 8 .9 2.6 2.6 0 0 1-.2 5.1z" />
      </svg>
    </span>
  );
}

/** The thread's title as it ends a work line: a quiet link when the office has an address, else plain text. */
function ThreadTag({ line }: { readonly line: ChatLine }) {
  const thread = line.thread;
  if (thread === undefined) return null;
  const target = showMeTarget({
    ...(line.cloud === true ? { runsIn: "cloud" as const } : {}),
    ...(thread.address === undefined ? {} : { threadId: thread.address }),
  });
  const hover = line.project === undefined ? thread.title : `${thread.title} · ${line.project}`;
  const inner = (
    <>
      {line.project !== undefined && (
        <span
          className="chat-project-dot"
          style={{ backgroundColor: projectColour(line.project) }}
          aria-hidden="true"
        />
      )}
      {thread.title}
    </>
  );
  return target.kind === "thread" ? (
    <a className="thread-tag" href={target.href} target="_blank" rel="noreferrer noopener" title={hover}>
      {inner}
      <span className="thread-arrow" aria-hidden="true">
        ↗
      </span>
    </a>
  ) : (
    <span className="thread-tag plain" title={hover}>
      {inner}
    </span>
  );
}

/** The words of a work line, ending in its thread's title; a stop line adds "in <title>" itself. */
function Words({ line }: { readonly line: ChatLine }) {
  const title = line.thread?.title;
  if (title === undefined) return <>{line.text}</>;
  if (line.text.endsWith(title)) {
    return (
      <>
        {line.text.slice(0, -title.length)}
        <ThreadTag line={line} />
      </>
    );
  }
  return (
    <>
      {line.text} in <ThreadTag line={line} />
    </>
  );
}

/**
 * One line of the log, in one flow (compact-chat-entries): the face, then name (to whom), a cloud icon for cloud
 * work, the words, the project tag and the time. The tag and time follow the words on the same line and move to a
 * second line only when the first is full. A work line ends with its thread's title; a line about a thread that
 * still waits on you has an orange bar. A café line is a soft bubble with no project tag.
 */
function Message({
  line,
  rows,
  needs,
}: {
  readonly line: ChatLine;
  readonly rows: readonly AgentRow[];
  readonly needs: boolean;
}) {
  if (line.kind === "life") {
    // A log of what happened ("Priya went to the café"): the words already say who, so no face and no name.
    return (
      <li className="msg life">
        <span className="life">{line.text}</span>
        <small>{clock(line.at)}</small>
      </li>
    );
  }
  const who = chatSpeaker(line, rows);
  return (
    <li className={`msg ${line.kind}${needs ? " needs" : ""}`}>
      {who.member ? <Avatar row={{ member: who.member }} /> : <span className="avatar" aria-hidden="true" />}
      <div className="entry">
        <b>{who.name}</b>
        {who.role !== undefined && <span className="chat-role">{who.role}</span>}
        {who.toName !== undefined && <span className="to">{` → ${who.toName}`}</span>}
        {line.cloud === true && <CloudIcon />}
        {line.fun === true && <span className="fun-mark">fun tokens</span>}
        {line.local === true && <span className="local-mark">local</span>}{" "}
        <span className={line.kind === "social" ? "bubble" : line.kind}>
          <Words line={line} />
        </span>
        {line.project !== undefined && line.kind !== "social" && (
          <>
            {" "}
            <ChatProject name={line.project} />
          </>
        )}{" "}
        <time dateTime={new Date(line.at).toISOString()}>{clock(line.at)}</time>
      </div>
    </li>
  );
}

/**
 * The office chat (prototype v4): the latest lines, newest at the bottom, with who said them, to whom, when, and
 * the project when there is one. It follows the newest line unless you scrolled up to read (then "↓ N new"). A conversation's lines show together under its place ("at the café"), even
 * while another spot talks. All / Work / Social filter the log; the choice lives only in this component.
 */
export function ChatSection({
  rows,
  chat: allChat,
  open,
  onToggle,
  projects = [],
  projectWords = "All projects",
  paused = false,
}: ChatSectionProps) {
  const [filter, setFilter] = useState<Filter>("all");
  // A project the panel hides stops talking; a line with no project (café talk, clock in) always shows.
  const chat = allChat.filter(
    (line) => line.project === undefined || projects.length === 0 || projects.includes(line.project),
  );
  // The newest stop of each thread is the only one that can still wait on you.
  const newestStop = new Map<string, ChatLine>();
  for (const line of chat) {
    if (line.stop === true && line.thread !== undefined) newestStop.set(line.thread.key, line);
  }
  // Folded, the header counts what arrived since Chat was last open.
  const lastSeen = useRef(chat.reduce((latest, line) => Math.max(latest, line.at), 0));
  const newest = chat.reduce((latest, line) => Math.max(latest, line.at), 0);
  useEffect(() => {
    if (open) lastSeen.current = newest;
  }, [open, newest]);
  const folded = open ? 0 : chat.filter((line) => line.at > lastSeen.current).length;
  // Social is free time: what really happened (life lines) and what the model wrote, together.
  const shown =
    filter === "all"
      ? chat
      : chat.filter((line) => (filter === "work" ? line.kind === "work" : line.kind !== "work"));
  const rowOf = (agentId: string) => rows.find((row) => row.agentId === agentId);
  const waits = (line: ChatLine) =>
    line.thread !== undefined &&
    newestStop.get(line.thread.key) === line &&
    rowOf(line.from)?.state === "blocked";
  // The section is what scrolls (its header stays on top), so it is what follows the newest line.
  const scroller = useRef<HTMLElement>(null);
  const { unread, jump } = useFollowNewest(scroller, shown, `${filter}-${String(open)}`);
  useStripHeight(scroller, shown);
  const newestLine = chat.at(-1);
  if (!open) {
    // Folded: one row with the newest line and what arrived since (the same on every screen size).
    return (
      <section
        ref={scroller}
        className="turn-part team-section chat folded"
        aria-label="Office chat"
        data-part="chat"
      >
        <FoldedRow label={`Chat${folded > 0 ? `, ${String(folded)} new` : ""}. Open it`} onOpen={onToggle}>
          <b>Chat</b>
          <span className="preview">
            {newestLine === undefined
              ? "Nothing said yet"
              : newestLine.kind === "life"
                ? newestLine.text
                : `${chatSpeaker(newestLine, rows).name}: ${newestLine.text}`}
          </span>
          {folded > 0 && (
            <span className="count" aria-label={`${String(folded)} new`}>
              {`${String(folded)} new`}
            </span>
          )}
        </FoldedRow>
      </section>
    );
  }
  return (
    <section
      ref={scroller}
      className="turn-part team-section chat open"
      aria-label="Office chat"
      data-part="chat"
    >
      <div className="chat-head">
        <FoldHeader title="Chat" open onToggle={onToggle} turnHead />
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
        <span className="chat-note">{projectWords}</span>
      </div>
      <>
        {shown.length === 0 ? (
          <p className="note">Nothing said yet.</p>
        ) : (
          <ol className="log" aria-live="polite">
            {/* Rows never reorder; a conversation's id, or the line's time and position, is a stable key. */}
            {groupChat(shown).map((item, index) =>
              "line" in item ? (
                <Message
                  key={`${String(item.line.at)}-${String(index)}`}
                  line={item.line}
                  rows={rows}
                  needs={waits(item.line)}
                />
              ) : (
                <li key={item.conversation} className="conversation">
                  <div role="group" aria-label={`at ${item.place}`}>
                    <small className="at">at {item.place}</small>
                    <ol>
                      {item.lines.map((line, i) => (
                        <Message
                          key={`${String(line.at)}-${String(i)}`}
                          line={line}
                          rows={rows}
                          needs={waits(line)}
                        />
                      ))}
                    </ol>
                  </div>
                </li>
              ),
            )}
          </ol>
        )}
        {/* Always there, so a screen reader hears the line appear; it is about agents chatting, not work. */}
        <div className="chat-paused" role="status" aria-live="polite" data-testid="chat-paused">
          {paused && filter !== "work" ? PAUSED_WORDS : ""}
        </div>
        {unread > 0 && (
          <button type="button" className="jump" onClick={jump}>
            ↓ {unread} new
          </button>
        )}
      </>
    </section>
  );
}
