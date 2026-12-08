import { showMeTarget } from "@parks-and-recs/core";
import type { AgentRow } from "../store/office-store.ts";

export interface ShowMeProps {
  readonly row: AgentRow;
  /** Brings up the teammate in the office: used only when there is no pull request or thread to open. */
  readonly onShow: (agentId: string) => void;
}

/**
 * "Show me": goes where the work is (spec: show-me-opens-pr-or-thread). A real link to the pull request when there
 * is one, else to the Claude thread, opened in a new tab. When both are known a small "Thread" link keeps the
 * thread reachable. With neither, it stays a button that brings up the teammate, and says so plainly: the office
 * never guesses an address. One rule (`showMeTarget`) serves For you, and the Threads panel badge will use it too.
 */
export function ShowMe({ row, onShow }: ShowMeProps) {
  const target = showMeTarget(row);
  if (target.kind === "office") {
    return (
      <>
        <span className="no-link">{target.note}</span>
        <button
          type="button"
          onClick={() => {
            onShow(row.agentId);
          }}
        >
          Show me
        </button>
      </>
    );
  }
  return (
    <>
      <a
        className="show-me"
        href={target.href}
        title={target.kind === "pull-request" ? "Opens the pull request" : "Opens the thread"}
        target="_blank"
        rel="noopener noreferrer"
      >
        Show me
      </a>
      {target.kind === "pull-request" && target.threadHref !== undefined && (
        <a className="thread-link" href={target.threadHref} target="_blank" rel="noopener noreferrer">
          Thread
        </a>
      )}
    </>
  );
}
