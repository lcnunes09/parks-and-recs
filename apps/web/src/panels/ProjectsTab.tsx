import type { HeardProject } from "@parks-and-recs/core";
import { lastWorkWords, nameOf, projectColour, projectsView } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";

/**
 * Every project the office has heard of in the last 30 days, as cards: who is in it right now, how many asks wait
 * there, and, when nobody is in it, when work last happened.
 */
export function ProjectsTab({
  rows,
  heard,
  now = Date.now(),
}: {
  readonly rows: readonly AgentRow[];
  readonly heard?: readonly HeardProject[];
  readonly now?: number;
}) {
  const projects = projectsView(rows, heard);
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
            <li key={project.name} style={{ borderTopColor: projectColour(project.name) }}>
              <h3>{project.name}</h3>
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
