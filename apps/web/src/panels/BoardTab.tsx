import { STAGES, stageWord, waitingForWords, type FeatureView } from "@parks-and-recs/core";
import {
  byUrgency,
  doingNow,
  k,
  nameOf,
  NO_MODEL_RULES,
  projectColour,
  readyWords,
  sinceWords,
  STATUS,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { StepChip } from "./FeatureSteps.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { ModelChip } from "./ModelRule.tsx";

export interface BoardTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your model approvals, for each agent's model chip. */
  readonly modelRules?: ModelRules;
  /** Every feature the office has seen (work-pipeline), as a table under the agents. */
  readonly features?: readonly FeatureView[];
}

/** What it is doing, or a dash when that would only repeat its status ("Free" and "Free"). */
function doingWords(row: AgentRow): string {
  const words = doingNow(row);
  return words === STATUS[row.state].word ? "—" : words;
}

/** One row per agent: status, doing now, project and how long, in the same order as the team list. */
export function BoardTab({ rows, now, onSelect, modelRules = NO_MODEL_RULES, features = [] }: BoardTabProps) {
  // When nobody has reported a number, say so once and show dashes (spec: polish-office-ux, Quiet pages say so once).
  const nobodyReported = rows.every((row) => row.work === undefined);
  return (
    <section className="page board-page">
      <h2>Who is working on what</h2>
      <p className="lede">
        Every agent, what it is doing now, for how long, and its work tokens today. Click a name for its card.
      </p>
      {nobodyReported && rows.length > 0 && <p className="nonote">Nothing has reported tokens yet.</p>}
      <div className="table-wrap">
        <table className="board">
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col">Status</th>
              <th scope="col">Doing now</th>
              <th scope="col">Project</th>
              <th scope="col">How long</th>
              <th scope="col" className="num">
                Work tokens today
              </th>
            </tr>
          </thead>
          <tbody>
            {byUrgency(rows).map((row) => (
              <tr key={row.agentId}>
                <th scope="row">
                  <span className="who">
                    <Avatar row={row} />
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(row.agentId);
                      }}
                    >
                      {nameOf(row)}
                    </button>
                    <Star row={row} />
                    <JobTag row={row} />
                    <ModelChip row={row} rules={modelRules} />
                  </span>
                </th>
                <td data-label="Status">
                  <StatusDot agent={row} /> {STATUS[row.state].word}
                </td>
                <td data-label="Doing now">{doingWords(row)}</td>
                <td data-label="Project">
                  {row.project === undefined ? (
                    "—"
                  ) : (
                    <ProjectChip name={row.project} colour={projectColour(row.project)} />
                  )}
                </td>
                <td data-label="How long">{sinceWords(row.since, now)}</td>
                <td className="num" data-label="Work tokens today">
                  {row.work === undefined ? (nobodyReported ? "—" : "Not reported") : k(row.work.today)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Features</h3>
      <p className="lede">
        Each feature is the topic of a branch. It moves through Design (when it has screens), Spec, Build,
        Review, QA and Ship as work is seen; only your taps approve a stage. The office never starts work for
        you.
      </p>
      {features.length === 0 ? (
        <p className="quiet">
          No features yet. One appears when a thread works on a branch named like spec/your-topic.
        </p>
      ) : (
        <div className="table-wrap">
          <table className="board features">
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col">Project</th>
                {STAGES.map((stage) => (
                  <th key={stage} scope="col">
                    {stageWord(stage)}
                  </th>
                ))}
                <th scope="col">Waiting on</th>
              </tr>
            </thead>
            <tbody>
              {features.map((feature) => (
                <tr key={`${feature.project}/${feature.name}`}>
                  <th scope="row">{feature.name}</th>
                  <td>
                    <ProjectChip name={feature.project} colour={projectColour(feature.project)} />
                  </td>
                  {STAGES.map((stage) => (
                    <td key={stage}>
                      {feature.steps.some((step) => step.stage === stage) && (
                        <StepChip feature={feature} stage={stage} rows={rows} />
                      )}
                    </td>
                  ))}
                  <td>
                    {feature.waiting !== undefined ? (
                      <span className="waitfor">Waiting for your OK</span>
                    ) : feature.readyFor !== undefined ? (
                      <span className="readyfor">{readyWords(feature.readyFor, rows)}</span>
                    ) : feature.waitingFor !== undefined ? (
                      <span className="readyfor">{waitingForWords(feature.waitingFor)}</span>
                    ) : (
                      <span className="quiet">Nothing</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
