import { needsYou, sinceWords } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

export interface NeedsYouTrayProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onShow: (agentId: string) => void;
}

/**
 * Always visible. Lists who waits for your OK, longest first. It only shows and points: approving or
 * denying stays in Claude Code, so the office can never approve anything by mistake (fail closed).
 */
export function NeedsYouTray({ rows, now, onShow }: NeedsYouTrayProps) {
  const asks = needsYou(rows);
  const titles = new Map(rows.map((r) => [r.agentId, r.title]));
  return (
    <aside className={asks.length > 0 ? "needs-you waiting" : "needs-you calm"} aria-label="Needs you">
      <h2>Needs you{asks.length > 0 ? ` (${String(asks.length)})` : ""}</h2>
      {asks.length === 0 ? (
        <p>Nothing needs you right now</p>
      ) : (
        <>
          <ul>
            {asks.map((ask) => (
              <li key={ask.agentId}>
                <span className="name">{titles.get(ask.agentId) ?? ask.agentId}</span>
                {ask.project !== undefined && <span className="project">{ask.project}</span>}
                <span className="since">{sinceWords(ask.since, now)}</span>
                <button
                  type="button"
                  onClick={() => {
                    onShow(ask.agentId);
                  }}
                >
                  Show me
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">Answer in Claude Code, where the agent asked.</p>
        </>
      )}
    </aside>
  );
}
