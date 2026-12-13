import {
  projectColour,
  projectOf,
  releaseHistory,
  type ReleaseEntry,
  type ReleaseHistoryRow,
  type ReleasesView,
} from "../office-model/index.ts";
import { ProjectChip } from "./Avatar.tsx";

export interface ReleaseBoardProps {
  readonly view: ReleasesView;
  /** Opens the Release card for a release that waits for you. */
  readonly onReview: (id: string) => void;
  /** "Release this now" on held notes: Rosa runs every check again, then the card opens. */
  readonly onRelease: (id: string) => void;
  readonly onClose: () => void;
}

const when = (at: number): string =>
  new Date(at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const approvedBy = (row: ReleaseHistoryRow): string =>
  row.approval === "thread" ? "Your request in a thread" : row.approval === "card" ? "Card" : "";

function Project({ repo }: { readonly repo: string }) {
  return <ProjectChip name={projectOf(repo)} colour={projectColour(projectOf(repo))} />;
}

/**
 * Rosa's release board: what waits for you, what you said Not now to, and a history of every release she made.
 * It holds no notes and no tokens; the card is where you read and decide.
 */
export function ReleaseBoard({ view, onReview, onRelease, onClose }: ReleaseBoardProps) {
  const history = releaseHistory(view);
  const stopped = (e: ReleaseEntry) => e.state !== "ready";
  return (
    <section className="release-card release-board" role="dialog" aria-label="Release board">
      <header className="release-head">
        <div>
          <h2>Release board</h2>
          <p className="chips">
            <span className="chip">Rosa · Release keeper</span>
          </p>
        </div>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      <section aria-label="Now">
        <h3>Now</h3>
        {view.open.length === 0 ? (
          <p className="calm">Nothing waiting for you.</p>
        ) : (
          <ul className="board-list">
            {view.open.map((e) => (
              <li key={e.id}>
                <Project repo={e.repo} />
                <span className={stopped(e) ? "state-chip stopped" : "state-chip ready"}>
                  {stopped(e) ? "Stopped" : "Needs you"}
                </span>
                <span className="version">{e.version}</span>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    onReview(e.id);
                  }}
                >
                  {stopped(e) ? "Review" : "Review release"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Held">
        <h3>Held (you said not now)</h3>
        {view.held.length === 0 ? (
          <p className="calm">Nothing held.</p>
        ) : (
          <>
            <ul className="board-list">
              {view.held.map((e) => (
                <li key={e.id}>
                  <Project repo={e.repo} />
                  <span className="version">{e.version}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onRelease(e.id);
                    }}
                  >
                    Release this now
                  </button>
                </li>
              ))}
            </ul>
            <p className="calm">Release this now re-runs every check first.</p>
          </>
        )}
      </section>

      <section aria-label="History">
        <h3>History</h3>
        {history.length === 0 ? (
          <p className="calm">No releases yet.</p>
        ) : (
          <ul className="board-list history">
            {history.map((row) => (
              <li key={`${row.repo}${row.version}${String(row.at)}`}>
                <span className="when">
                  {when(row.at)}
                  <small>{approvedBy(row)}</small>
                </span>
                <Project repo={row.repo} />
                <span className="version">{row.version}</span>
                {row.link !== undefined && (
                  <a href={row.link} target="_blank" rel="noreferrer">
                    {`Open ↗`}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
