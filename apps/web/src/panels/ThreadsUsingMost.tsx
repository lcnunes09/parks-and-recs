import { useState } from "react";
import { nameOf, threadList, type ThreadPeriod, type WorkView } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";

/** The list shows this many threads; "Show all" opens the rest. */
const SHOWN = 6;

const PERIODS: readonly { readonly id: ThreadPeriod; readonly label: string }[] = [
  { id: "week", label: "This week" },
  { id: "today", label: "Today" },
];

/**
 * "Threads using the most" (spec thread-usage): which threads (Claude Code sessions) used the most work tokens, with
 * each one's share, like the Claude app's usage panel but rebuilt from what the office already receives. A thread
 * shows the agent it showed as, and clicking it opens that agent's card. Titles are drawn as text only.
 */
export function ThreadsUsingMost({
  work,
  rows,
  onSelect,
}: {
  readonly work: WorkView;
  readonly rows: readonly AgentRow[];
  readonly onSelect: (agentId: string) => void;
}) {
  const [period, setPeriod] = useState<ThreadPeriod>("week");
  const [all, setAll] = useState(false);
  const { rows: threads } = threadList(work, period);
  const shown = all ? threads : threads.slice(0, SHOWN);
  const agents = new Map(rows.map((row) => [row.agentId, row]));
  return (
    <section className="threads" aria-label="Threads using the most">
      <div className="threads-head">
        <h3>Threads using the most</h3>
        <span className="seg">
          {PERIODS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={period === id}
              onClick={() => {
                setPeriod(id);
              }}
            >
              {label}
            </button>
          ))}
        </span>
      </div>
      {threads.length === 0 ? (
        <p className="lede">No threads have used work tokens yet.</p>
      ) : (
        <ul aria-label="Threads using the most">
          {shown.map((thread) => {
            const agent = agents.get(thread.agentId);
            const body = (
              <>
                {agent !== undefined && <Avatar row={agent} />}
                <span className="what">
                  <span className="title">{thread.title}</span>
                  {agent !== undefined && <small>{nameOf(agent)}</small>}
                </span>
                <span className="num">
                  {thread.words} · {String(thread.percent)}%
                </span>
              </>
            );
            return (
              <li key={thread.sessionId}>
                {agent === undefined ? (
                  <div className="row">{body}</div>
                ) : (
                  <button
                    type="button"
                    className="row"
                    onClick={() => {
                      onSelect(thread.agentId);
                    }}
                  >
                    {body}
                  </button>
                )}
                <span className="share" aria-hidden="true">
                  <i style={{ width: `${String(thread.percent)}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {threads.length > SHOWN && (
        <button
          type="button"
          className="link"
          onClick={() => {
            setAll(!all);
          }}
        >
          {all ? "Show fewer" : `Show all ${String(threads.length)}`}
        </button>
      )}
      <p className="lede">
        From the sessions that report to the office, since work tokens started counting. The Claude app counts
        the whole project, so its numbers are larger.
      </p>
    </section>
  );
}
