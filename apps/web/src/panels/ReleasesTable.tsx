import type { InstallView } from "../office-model/release-install.ts";
import {
  projectColour,
  projectOf,
  releaseProjects,
  type ProjectRelease,
  type ReleasesView,
} from "../office-model/index.ts";
import { ProjectChip } from "./Avatar.tsx";
import { InstallStatus } from "./InstallStatus.tsx";

export interface ReleasesTableProps {
  readonly view: ReleasesView;
  readonly onOpenBoard: () => void;
  /** Check again on a project's install status. Left out, the button is disabled. */
  readonly onCheckInstall?: (repo: string) => void;
}

const shortDate = (at: number): string =>
  new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function Connected({ row }: { readonly row: ProjectRelease }) {
  if (row.connected === "yes")
    return (
      <>
        <span className="pill ok">✓ Rosa&apos;s access</span>{" "}
        <span className="pill ok">✓ Main-line rule</span>
      </>
    );
  if (row.connected === "no") return <span className="pill bad">✕ Not connected</span>;
  return <span className="pill">? Not looked at yet</span>;
}

/**
 * Each project Rosa may release, as standing facts like the rest of the tower: whether she is connected, the main
 * line, her last release and anything held. It shows only what she last saw; nothing here is guessed.
 */
export function ReleasesTable({ view, onOpenBoard, onCheckInstall }: ReleasesTableProps) {
  const rows = releaseProjects(view);
  if (rows.length === 0) return null;
  const broken = rows.filter((r) => r.connected === "no");
  // One quiet line: requests the office did not recognise are only counted here and on Rosa's board.
  const requests = [
    view.asked.length > 0 ? `${String(view.asked.length)} held` : "",
    view.refusedToday > 0 ? `${String(view.refusedToday)} refused today` : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
  return (
    <section className="releases-table" aria-label="Releases">
      <header>
        <h3>Releases</h3>
        <p className="calm">Projects Rosa may release · she tags and publishes, never merges</p>
        <button type="button" onClick={onOpenBoard}>
          Open the release board
        </button>
        {requests !== "" && <p className="requests-line">{`Requests · ${requests}`}</p>}
      </header>
      <div className="table-wrap">
        <table className="board tower">
          <thead>
            <tr>
              <th scope="col">Project</th>
              <th scope="col">Connected</th>
              <th scope="col">Main line</th>
              <th scope="col">Last release</th>
              <th scope="col">Held</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.repo}>
                <th scope="row">
                  <ProjectChip name={projectOf(row.repo)} colour={projectColour(projectOf(row.repo))} />
                </th>
                <td data-label="Connected">
                  <Connected row={row} />
                </td>
                <td data-label="Main line">
                  {row.mainLine === "green" ? (
                    <span className="pill ok">✓ Green</span>
                  ) : row.mainLine === "failing" ? (
                    <span className="pill bad">✕ Failing</span>
                  ) : (
                    <span className="pill">? Unknown</span>
                  )}
                </td>
                <td data-label="Last release">
                  {row.last === undefined ? (
                    "None yet"
                  ) : (
                    <>
                      <strong>{row.last.version}</strong>
                      <small>
                        {` ${shortDate(row.last.at)}${row.last.approval === "thread" ? ", asked in a thread" : row.last.approval === "card" ? ", with the card" : ""}`}
                      </small>
                      {view.installs?.[row.repo]?.tag === row.last.version && (
                        <div className="install-cell">
                          <InstallStatus
                            compact
                            install={view.installs[row.repo] as InstallView}
                            target={row.repo}
                            canPress={onCheckInstall !== undefined}
                            {...(onCheckInstall === undefined ? {} : { onCheck: onCheckInstall })}
                            {...(view.computerName === undefined ? {} : { computerName: view.computerName })}
                          />
                        </div>
                      )}
                    </>
                  )}
                </td>
                <td data-label="Held">{row.held.length === 0 ? "None" : `${row.held.join(", ")} held`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {broken.map((row) => (
        <p key={row.repo} className="release-box bad">
          <strong>{`${projectOf(row.repo)} is not connected.`}</strong> Rosa will draft notes there but will
          not publish.
          {row.missing !== undefined && <span className="missing">{row.missing}</span>}
          <span className="missing">
            The steps are in docs/release-setup.md: install her App on the project and keep her off the
            rule&apos;s bypass list.
          </span>
        </p>
      ))}
    </section>
  );
}
