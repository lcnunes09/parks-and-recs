import { projectsView } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

/** Every project the office has heard of, who is in it right now, and how many asks wait there. */
export function ProjectsTab({ rows }: { readonly rows: readonly AgentRow[] }) {
  const projects = projectsView(rows);
  const titles = new Map(rows.map((r) => [r.agentId, r.title]));
  if (projects.length === 0) return <p>No projects yet. They appear when an agent starts work in one.</p>;
  return (
    <ul className="projects">
      {projects.map((project) => (
        <li key={project.name}>
          <h3>{project.name}</h3>
          {project.waiting > 0 && <p className="waiting">{project.waiting} waiting for your OK</p>}
          {project.agents.length === 0 ? (
            <p className="quiet">Nobody working here right now</p>
          ) : (
            <ul>
              {project.agents.map((agent) => (
                <li key={agent.agentId}>
                  <span className="name">{titles.get(agent.agentId) ?? agent.agentId}</span>
                  <span className="doing">{agent.doing}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
