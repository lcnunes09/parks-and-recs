import { useEffect, useState } from "react";
import {
  OTHER_WORK,
  shownUnder,
  UNKNOWN_PROJECT,
  type FeatureView,
  type HeardProject,
  type ProjectAliases,
  type ProjectNames,
} from "@parks-and-recs/core";
import {
  lastWorkWords,
  nameOf,
  nameOrId,
  projectColour,
  projectsView,
  readyWords,
  type ProjectView,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
import { FeatureTrail } from "./FeatureTrail.tsx";
import { Steps } from "./FeatureSteps.tsx";

const WHY: Readonly<Record<string, string>> = {
  taken: "Another project already has that name.",
  invalid: "Use up to 40 letters, numbers, spaces and . _ : - only.",
  "unknown-project": "The office does not know that project any more.",
};

const SHOW_UNDER_WHY: Readonly<Record<string, string>> = {
  invalid: "A project cannot be shown under itself, or under a project that is shown under another.",
  "unknown-project": "The office does not know that project any more.",
};

const TOAST_MS = 6_000;

/** The name on the card when you have not renamed anything: the office's own ("Other work" for unnamed work). */
const officeName = (key: string) => (key === UNKNOWN_PROJECT ? OTHER_WORK : key);

/** Giving a project your own name: a small form on its card, so a project the office can't name can be named by you. */
function RenameForm({
  project,
  given,
  onRename,
  refusedWhy,
  onHide,
}: {
  readonly project: ProjectView;
  readonly given: boolean;
  readonly onRename: (key: string, name: string) => void;
  readonly refusedWhy: string | undefined;
  readonly onHide?: (() => void) | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(project.name);
  if (!editing) {
    return (
      <>
        <div className="project-card-actions">
          <button
            type="button"
            className="rename"
            aria-label={`Rename ${project.name}`}
            onClick={() => {
              setEditing(true);
            }}
          >
            Rename
          </button>
          {onHide !== undefined && (
            <button
              type="button"
              className="project-hide"
              aria-label={`Hide ${project.name} from Projects`}
              onClick={onHide}
            >
              Hide
            </button>
          )}
        </div>
        {refusedWhy !== undefined && <p role="alert">{refusedWhy}</p>}
      </>
    );
  }
  const save = () => {
    onRename(project.key, text);
    setEditing(false);
  };
  return (
    <form
      className="rename-form"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <input
        aria-label={`Name for ${project.name}`}
        value={text}
        maxLength={40}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <button type="submit">Save name</button>
      <button
        type="button"
        onClick={() => {
          setEditing(false);
        }}
      >
        Cancel
      </button>
      {given && (
        <button
          type="button"
          onClick={() => {
            onRename(project.key, "");
            setEditing(false);
          }}
        >
          {"Use the office's name"}
        </button>
      )}
      <span className="quiet">{`The office calls it ${officeName(project.key)}.`}</span>
    </form>
  );
}

/**
 * "Show under": joins this project to another one's card (same project, two names), and, on the card that holds
 * others, renders each linked repo as its own pill with an inline Unlink button. No chains allowed.
 */
function ShowUnder({
  project,
  others,
  onShowUnder,
  refusedWhy,
  takenBy,
}: {
  readonly project: ProjectView;
  readonly others: readonly ProjectView[];
  readonly onShowUnder: (key: string, target: string) => void;
  readonly refusedWhy: string | undefined;
  readonly takenBy: ProjectView | undefined;
}) {
  const linked = project.alsoShown ?? [];
  const holdsOthers = linked.length > 0;
  return (
    <div className="show-under">
      {!holdsOthers && others.length > 0 && (
        <select
          aria-label={`Show ${project.name} under`}
          value=""
          onChange={(event) => {
            if (event.target.value !== "") onShowUnder(project.key, event.target.value);
          }}
        >
          <option value="">Show under…</option>
          {others.map((other) => (
            <option key={other.key} value={other.key}>
              {other.name}
            </option>
          ))}
        </select>
      )}
      {takenBy !== undefined && (
        <button
          type="button"
          onClick={() => {
            onShowUnder(project.key, takenBy.key);
          }}
        >
          {`Show ${project.name} under ${takenBy.name}`}
        </button>
      )}
      {holdsOthers && (
        <section className="linked-repos" aria-label="Linked repositories">
          <p className="linked-repos-label">
            {linked.length > 1 ? `Linked repos (${String(linked.length)})` : "Linked repos"}
          </p>
          <ul className="linked-repo-list">
            {linked.map((key) => (
              <li key={key} className="linked-repo-pill">
                <span>{key}</span>
                <button
                  type="button"
                  className="linked-repo-unlink"
                  aria-label={`Unlink ${key} from ${project.name}`}
                  onClick={() => {
                    onShowUnder(key, "");
                  }}
                >
                  Unlink ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {refusedWhy !== undefined && <p role="alert">{refusedWhy}</p>}
    </div>
  );
}

/**
 * Every project the office has heard of in the last 30 days, as cards: who is in it right now, how many asks wait
 * there, and, when nobody is in it, when work last happened. A project can be renamed, grouped under another,
 * or hidden (reversibly, never deleting history).
 */
export function ProjectsTab({
  rows,
  heard,
  names = {},
  onRename,
  refused,
  aliases = {},
  onShowUnder,
  showUnderRefused,
  hidden = [],
  onSetHidden,
  now = Date.now(),
  features = [],
}: {
  readonly rows: readonly AgentRow[];
  readonly heard?: readonly HeardProject[];
  /** The names you gave projects, by the office's own name for each. */
  readonly names?: ProjectNames;
  /** Sends your new name for a project (empty to clear). Left out, the cards have no Rename button. */
  readonly onRename?: (key: string, name: string) => void;
  /** The office's last "no" to a rename, shown on that project's card. */
  readonly refused?: { readonly project: string; readonly reason: string };
  /** Which project each project is shown under ("Show under"), by the office's own names. */
  readonly aliases?: ProjectAliases;
  /** Sends a "Show under" choice (empty target undoes it). Left out, the cards have no such choice. */
  readonly onShowUnder?: (key: string, target: string) => void;
  /** The office's last "no" to a Show under choice, shown on that project's card. */
  readonly showUnderRefused?: { readonly project: string; readonly reason: string };
  /** Project keys hidden from the main grid (reversible; deletes no events). */
  readonly hidden?: readonly string[];
  /** Hides or restores a project. Left out, cards have no Hide button. */
  readonly onSetHidden?: (key: string, hidden: boolean) => void;
  readonly now?: number;
  /** Every feature the office has seen (work-pipeline), listed under its project. */
  readonly features?: readonly FeatureView[];
}) {
  const allProjects = projectsView(rows, heard, names, aliases);
  const hiddenSet = new Set(hidden);
  const visibleProjects = allProjects.filter((project) => !hiddenSet.has(project.key));
  const hiddenProjects = allProjects.filter((project) => hiddenSet.has(project.key));
  // What was last typed for a rename, so a "taken" answer can offer to show the project under the one with that name.
  const [tried, setTried] = useState<{ readonly key: string; readonly text: string } | undefined>();
  const [toast, setToast] = useState<{ readonly key: string; readonly name: string } | undefined>();
  const [toastPaused, setToastPaused] = useState(false);
  const byId = new Map(rows.map((r) => [r.agentId, r]));

  useEffect(() => {
    if (toast === undefined || toastPaused) return;
    const timer = window.setTimeout(() => {
      setToast(undefined);
    }, TOAST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [toast, toastPaused]);

  const hideProject = (project: ProjectView) => {
    onSetHidden?.(project.key, true);
    setToast({ key: project.key, name: project.name });
  };

  return (
    <section className="page">
      <h2>Projects</h2>
      <p className="lede">
        Every project the office has heard of in the last 30 days, newest work first: who is in each one now,
        and what needs you there.
      </p>
      {allProjects.length === 0 ? (
        <p>No projects yet. They appear when an agent starts work in one.</p>
      ) : visibleProjects.length === 0 ? (
        <p className="quiet">All projects are hidden. Open Hidden projects below to bring one back.</p>
      ) : (
        <ul className="projects">
          {visibleProjects.map((project) => (
            <li key={project.key} style={{ borderTopColor: projectColour(project.name) }}>
              <div className="project-card-head">
                <h3>{project.name}</h3>
                {onRename !== undefined ? (
                  <RenameForm
                    key={project.name}
                    project={project}
                    given={Object.hasOwn(names, project.key)}
                    onRename={(key, name) => {
                      setTried({ key, text: name });
                      onRename(key, name);
                    }}
                    refusedWhy={refused?.project === project.key ? WHY[refused.reason] : undefined}
                    onHide={
                      onSetHidden !== undefined
                        ? () => {
                            hideProject(project);
                          }
                        : undefined
                    }
                  />
                ) : onSetHidden !== undefined ? (
                  <div className="project-card-actions">
                    <button
                      type="button"
                      className="project-hide"
                      aria-label={`Hide ${project.name} from Projects`}
                      onClick={() => {
                        hideProject(project);
                      }}
                    >
                      Hide
                    </button>
                  </div>
                ) : null}
              </div>
              {onShowUnder !== undefined && (
                <ShowUnder
                  project={project}
                  others={visibleProjects.filter((other) => other.key !== project.key)}
                  onShowUnder={onShowUnder}
                  refusedWhy={
                    showUnderRefused?.project === project.key
                      ? SHOW_UNDER_WHY[showUnderRefused.reason]
                      : undefined
                  }
                  takenBy={
                    refused?.project === project.key &&
                    refused.reason === "taken" &&
                    tried?.key === project.key
                      ? visibleProjects.find(
                          (other) =>
                            other.key !== project.key &&
                            other.name.toLowerCase() === tried.text.trim().toLowerCase(),
                        )
                      : undefined
                  }
                />
              )}
              {project.waiting > 0 && (
                <p className="waiting">{waitingWords(rows, project.name, project.waiting)}</p>
              )}
              {project.agents.length === 0 ? (
                <>
                  <p className="quiet">Nobody working here right now</p>
                  {project.lastNoteAt !== undefined && (
                    <p className="quiet">{lastWorkWords(project.lastNoteAt, now)}</p>
                  )}
                </>
              ) : (
                <ul>
                  {project.lastNoteAt !== undefined && (
                    <li className="quiet">{lastWorkWords(project.lastNoteAt, now)}</li>
                  )}
                  {project.agents.map((agent) => {
                    const row = byId.get(agent.agentId);
                    return (
                      <li key={agent.agentId}>
                        {row && <Avatar row={row} />}
                        <span className="name">{nameOrId(row, agent.agentId)}</span>
                        <span className="doing">{agent.doing}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <FeatureList
                features={features.filter((f) => shownUnder(f.project, aliases) === project.key)}
                parentKey={project.key}
                rows={rows}
              />
            </li>
          ))}
        </ul>
      )}
      {hiddenProjects.length > 0 && (
        <details className="hidden-projects">
          <summary>{`Hidden projects (${String(hiddenProjects.length)})`}</summary>
          <ul className="hidden-projects-list">
            {hiddenProjects.map((project) => (
              <li key={project.key}>
                <div className="hidden-projects-info">
                  <span className="hidden-projects-name">{project.name}</span>
                  {project.lastNoteAt !== undefined && (
                    <span className="quiet">{lastWorkWords(project.lastNoteAt, now)}</span>
                  )}
                </div>
                {onSetHidden !== undefined && (
                  <button
                    type="button"
                    className="hidden-projects-restore"
                    aria-label={`Show ${project.name} in Projects`}
                    onClick={() => {
                      onSetHidden(project.key, false);
                    }}
                  >
                    Show again
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {toast !== undefined && onSetHidden !== undefined && (
        <div
          className="hide-toast"
          role="status"
          aria-live="polite"
          onMouseEnter={() => {
            setToastPaused(true);
          }}
          onMouseLeave={() => {
            setToastPaused(false);
          }}
          onFocus={() => {
            setToastPaused(true);
          }}
          onBlur={() => {
            setToastPaused(false);
          }}
        >
          <span>{`Hid "${toast.name}"`}</span>
          <button
            type="button"
            onClick={() => {
              onSetHidden(toast.key, false);
              setToast(undefined);
            }}
          >
            Undo
          </button>
        </div>
      )}
    </section>
  );
}

/** "Priya is waiting for your OK", "Priya and Leo are waiting for your OK"; the count when there are more than three. */
function waitingWords(rows: readonly AgentRow[], project: string, count: number): string {
  const names = rows.filter((r) => r.project === project && r.state === "blocked").map(nameOf);
  if (names.length === 0 || names.length > 3) return `${String(count)} waiting for your OK`;
  const who =
    names.length === 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
  return `${who} ${names.length === 1 ? "is" : "are"} waiting for your OK`;
}

/** A project's features, each with its four steps, source repo if grouped, and what it waits for. */
function FeatureList({
  features,
  parentKey,
  rows,
}: {
  readonly features: readonly FeatureView[];
  readonly parentKey: string;
  readonly rows: readonly AgentRow[];
}) {
  if (features.length === 0) return null;
  return (
    <ul className="feats" aria-label="Features">
      {features.map((feature) => (
        <li key={`${feature.project}:${feature.name}`}>
          <b>{feature.name}</b>{" "}
          {feature.project !== parentKey && <span className="feat-source">{`from ${feature.project}`}</span>}{" "}
          {feature.waiting !== undefined && <span className="waitfor">Waiting for your OK</span>}
          {feature.readyFor !== undefined && (
            <span className="readyfor">{readyWords(feature.readyFor, rows)}</span>
          )}
          <Steps feature={feature} rows={rows} />
          <details className="trail-more">
            <summary>Trail</summary>
            <FeatureTrail feature={feature} rows={rows} />
          </details>
        </li>
      ))}
    </ul>
  );
}
