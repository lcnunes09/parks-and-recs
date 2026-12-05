import { nameOf, projectColour, projectsView } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";

/** Every project the office has heard of, as cards: who is in it right now, and how many asks wait there. */
export function ProjectsTab({ rows }: { readonly rows: readonly AgentRow[] }) {
  const projects = projectsView(rows);
  const byId = new Map(rows.map((r) => [r.agentId, r]));
  return (
    <section className="page">
      <h2>Projects</h2>
      <p className="lede">
        Everything the office works on, who is in each one right now, and what needs you there.
      </p>
      {projects.length === 0 ? (
        <p>No projects yet. They appear when an agent starts work in one.</p>
      ) : (
        <ul className="projects">
          {projects.map((project) => (
            <li key={project.name} style={{ borderTopColor: projectColour(project.name) }}>
              <h3>{project.name}</h3>
              {project.waiting > 0 && <p className="waiting">{project.waiting} waiting for your OK</p>}
              {project.agents.length === 0 ? (
                <p className="quiet">Nobody working here right now</p>
              ) : (
                <ul>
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
