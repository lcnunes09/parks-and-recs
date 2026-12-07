import type { FeatureView } from "@parks-and-recs/core";
import { nameOf, projectColour, projectsView, readyWords } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";
import { Steps } from "./FeatureSteps.tsx";

/** Every project the office has heard of, as cards: who is in it right now, and how many asks wait there. */
export function ProjectsTab({
  rows,
  features = [],
}: {
  readonly rows: readonly AgentRow[];
  /** Every feature the office has seen (work-pipeline), listed under its project. */
  readonly features?: readonly FeatureView[];
}) {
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
              <FeatureList features={features.filter((f) => f.project === project.name)} rows={rows} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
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
        </li>
      ))}
    </ul>
  );
}
