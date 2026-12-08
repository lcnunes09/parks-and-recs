import { useState } from "react";
import {
  OTHER_WORK,
  UNKNOWN_PROJECT,
  type FeatureView,
  type HeardProject,
  type ProjectNames,
} from "@parks-and-recs/core";
import {
  lastWorkWords,
  nameOf,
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

/** The name on the card when you have not renamed anything: the office's own ("Other work" for unnamed work). */
const officeName = (key: string) => (key === UNKNOWN_PROJECT ? OTHER_WORK : key);

/** Giving a project your own name: a small form on its card, so a project the office can't name can be named by you. */
function RenameForm({
  project,
  given,
  onRename,
  refusedWhy,
}: {
  readonly project: ProjectView;
  readonly given: boolean;
  readonly onRename: (key: string, name: string) => void;
  readonly refusedWhy: string | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(project.name);
  if (!editing) {
    return (
      <>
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
 * Every project the office has heard of in the last 30 days, as cards: who is in it right now, how many asks wait
 * there, and, when nobody is in it, when work last happened. A project can be a repository, an area of work that is
 * not code (Email), or "Other work"; you can name any of them yourself.
 */
export function ProjectsTab({
  rows,
  heard,
  names = {},
  onRename,
  refused,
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
  readonly now?: number;
  /** Every feature the office has seen (work-pipeline), listed under its project. */
  readonly features?: readonly FeatureView[];
}) {
  const projects = projectsView(rows, heard, names);
  const byId = new Map(rows.map((r) => [r.agentId, r]));
  return (
    <section className="page">
      <h2>Projects</h2>
      <p className="lede">
        Every project the office has heard of in the last 30 days, newest work first: who is in each one now,
        and what needs you there.
      </p>
      {projects.length === 0 ? (
        <p>No projects yet. They appear when an agent starts work in one.</p>
      ) : (
        <ul className="projects">
          {projects.map((project) => (
            <li key={project.key} style={{ borderTopColor: projectColour(project.name) }}>
              <h3>{project.name}</h3>
              {onRename !== undefined && (
                <RenameForm
                  key={project.name}
                  project={project}
                  given={Object.hasOwn(names, project.key)}
                  onRename={onRename}
                  refusedWhy={refused?.project === project.key ? WHY[refused.reason] : undefined}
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
                        <span className="name">{row === undefined ? agent.agentId : nameOf(row)}</span>
                        <span className="doing">{agent.doing}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <FeatureList features={features.filter((f) => f.project === project.key)} rows={rows} />
            </li>
          ))}
        </ul>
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

/** A project's features, each with its four steps and what it waits for. */
function FeatureList({
  features,
  rows,
}: {
  readonly features: readonly FeatureView[];
  readonly rows: readonly AgentRow[];
}) {
  if (features.length === 0) return null;
  return (
    <ul className="feats" aria-label="Features">
      {features.map((feature) => (
        <li key={feature.name}>
          <b>{feature.name}</b>{" "}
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
