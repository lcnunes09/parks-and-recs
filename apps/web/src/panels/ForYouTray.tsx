import { agoWords, forYou, nameOf, projectColour, runsInWords, seenKey } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { answerPlace, showMeTarget } from "@parks-and-recs/core";
import { ShowMe } from "./ShowMe.tsx";
import { Avatar, ProjectChip } from "./Avatar.tsx";

export interface ForYouTrayProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  /** The replies you already pressed "Got it" on. */
  readonly seen: ReadonlySet<string>;
  readonly onShow: (agentId: string) => void;
  readonly onSeen: (key: string) => void;
}

/**
 * Answers waiting for you to read: an agent finished its turn and handed you something, without asking for
 * anything. Kept apart from Needs you, which stays only for agents that are blocked on you. It is only there
 * while something new is waiting, so the column stays calm the rest of the time.
 */
export function ForYouTray({ rows, now, seen, onShow, onSeen }: ForYouTrayProps) {
  const replies = forYou(rows, seen);
  if (replies.length === 0) return null;
  return (
    <aside className="for-you" aria-label="For you">
      <h2>
        For you <span className="count">{replies.length}</span>
      </h2>
      <ul>
        {replies.map((reply) => (
          <li key={reply.agentId}>
            <Avatar row={reply} />
            <span className="name">{nameOf(reply)}</span>
            {reply.sessionName !== undefined && <span className="session">{reply.sessionName}</span>}
            {reply.project !== undefined && (
              <ProjectChip name={reply.project} colour={projectColour(reply.project)} />
            )}
            {reply.runsIn !== undefined && <span className="runs-in">{runsInWords(reply.runsIn)}</span>}
            <span className="since">{agoWords(reply.since, now)}</span>
            {showMeTarget(reply).kind === "office" && (
              <span className="answer-place">{answerPlace(reply).words}</span>
            )}
            <ShowMe row={reply} onShow={onShow} />
            <button
              type="button"
              onClick={() => {
                onSeen(seenKey(reply));
              }}
            >
              Got it
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
