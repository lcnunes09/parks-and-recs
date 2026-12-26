import { projectColour, projectOf } from "../office-model/index.ts";
import type { ReleaseLine } from "../office-model/release-connect.ts";
import { ProjectChip } from "./Avatar.tsx";

export interface ReleaseLinesProps {
  readonly lines: readonly ReleaseLine[];
  /** Opens the project's connect card. Left out (as in tests), the lines still show but open nothing. */
  readonly onOpen?: (repo: string) => void;
}

const MARK: Readonly<Record<ReleaseLine["look"], string>> = { done: "✓", wait: "◷", look: "ⓘ" };

/**
 * The release group of the Connections card (rosa-connect-new-repos): one line per project, in the same words as
 * the refusal the asking thread read. It never counts as Needs you and never makes a sound.
 */
export function ReleaseLines({ lines, onOpen }: ReleaseLinesProps) {
  if (lines.length === 0) return null;
  const open = lines.filter((line) => line.look !== "done").length;
  return (
    <div className="conn-group release-lines">
      <h4>
        {"Projects: release"}
        {open > 0 && <span className="conn-count">{open}</span>}
      </h4>
      <ul className="conn-list">
        {lines.map((line) => (
          <li key={line.repo} className="conn-row release-line" data-look={line.look}>
            <span className="conn-mark" aria-hidden="true">
              {MARK[line.look]}
            </span>
            <div>
              {line.opens && onOpen !== undefined ? (
                <button
                  type="button"
                  className="release-line-open"
                  aria-label={`${projectOf(line.repo)}: ${line.text}`}
                  onClick={() => {
                    onOpen(line.repo);
                  }}
                >
                  <ProjectChip name={projectOf(line.repo)} colour={projectColour(projectOf(line.repo))} />
                  <span className="conn-l2">{line.text}</span>
                  <span aria-hidden="true">›</span>
                </button>
              ) : (
                <div className="release-line-plain">
                  <ProjectChip name={projectOf(line.repo)} colour={projectColour(projectOf(line.repo))} />
                  <span className="conn-l2">{line.text}</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="conn-gnote">Release lines never count as Needs you.</p>
    </div>
  );
}
