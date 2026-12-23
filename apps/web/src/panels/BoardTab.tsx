import { useState } from "react";
import {
  pullRequestLines,
  STAGES,
  stageWord,
  waitingForWords,
  type FeatureView,
  type PullRequestFacts,
  type PullRequestHealthStatus,
  type UnreadLookup,
  minutesBehind,
  type ThreadBoard,
} from "@parks-and-recs/core";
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
  type FullLook,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { StepChip } from "./FeatureSteps.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { ModelChip } from "./ModelRule.tsx";
import { PullRequestLinesView } from "./PullRequestLines.tsx";
import { DetailsView, type DetailsViewProps } from "./DetailsView.tsx";
import { TeammatesCount, TeammatesView } from "./TeammatesView.tsx";

export interface BoardTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your model approvals, for each agent's model chip. */
  readonly modelRules?: ModelRules;
  /** Every feature the office has seen (work-pipeline), as a table under the agents. */
  readonly features?: readonly FeatureView[];
  /** Threads in line and with no role, for the Teammates view (seat-threads-by-role). */
  readonly threads?: ThreadBoard;
  /** Sends the role you chose for a thread with no role yet (seat-threads-by-role). */
  readonly onChooseRole?: (sessionId: string, role: string) => void;
  /** Opens your own card from the Teammates view's You row. */
  readonly onOpenYou?: () => void;
  readonly ceoLook?: FullLook;
  /** Which view opens first: the Threads panel's "Team details" link opens the Teammates view. */
  readonly startView?: "threads" | "teammates";
  /** The agent library for the Details view (shared-agent-library). Left out, the view switch has no Details. */
  readonly details?: Omit<DetailsViewProps, "now">;
  /** The status of each open pull request by "owner/repo#12", from a reading that can be trusted. */
  readonly pullRequestHealth?: ReadonlyMap<string, PullRequestHealthStatus>;
  /** Why an open pull request has no status, so its card says "Checks not read". */
  readonly pullRequestUnread?: UnreadLookup;
  /** What GitHub says about each pull request, so ended ones fold into one quiet line. */
  readonly pullRequestFacts?: PullRequestFacts;
  /** When each "Checks running" pull request was last looked at, so the chip can say how old it is. */
  readonly pullRequestReadAt?: ReadonlyMap<string, number>;
}

const NO_HEALTH: ReadonlyMap<string, PullRequestHealthStatus> = new Map();
const NO_UNREAD: UnreadLookup = () => undefined;
const NO_READ_AT: ReadonlyMap<string, number> = new Map();

const NO_FACTS: PullRequestFacts = new Map();

/** The pull request lines under "Doing now": one per pull request, the same lines and statuses a thread row shows. */
function BoardPullRequest({
  row,
  facts,
  health,
  unread,
  readAt,
  now,
}: {
  readonly row: AgentRow;
  readonly facts: PullRequestFacts;
  readonly health: ReadonlyMap<string, PullRequestHealthStatus>;
  readonly unread: UnreadLookup;
  readonly readAt: ReadonlyMap<string, number>;
  readonly now: number;
}) {
  const refs = row.pullRequests ?? (row.pullRequest === undefined ? [] : [row.pullRequest]);
  if (refs.length === 0) return null;
  return (
    <PullRequestLinesView
      lines={pullRequestLines(
        refs,
        facts,
        health,
        (key) => (health.get(key) === "running" ? minutesBehind(readAt.get(key), now) : undefined),
        unread,
      )}
    />
  );
}

const NO_THREADS: ThreadBoard = { lone: [], waiting: [] };

/** What it is doing, or a dash when that would only repeat its status ("Free" and "Free"). */
function doingWords(row: AgentRow): string {
  const words = doingNow(row);
  return words === STATUS[row.state].word ? "—" : words;
}

/** One row per agent: status, doing now, project and how long, in the same order as the team list. */
export function BoardTab({
  rows,
  now,
  onSelect,
  modelRules = NO_MODEL_RULES,
  features = [],
  threads = NO_THREADS,
  onChooseRole,
  onOpenYou,
  ceoLook,
  startView = "threads",
  pullRequestHealth = NO_HEALTH,
  pullRequestUnread = NO_UNREAD,
  pullRequestFacts = NO_FACTS,
  pullRequestReadAt = NO_READ_AT,
  details,
}: BoardTabProps) {
  const [view, setView] = useState<"threads" | "teammates" | "details">(startView);
  // When nobody has reported a number, say so once and show dashes (spec: polish-office-ux, Quiet pages say so once).
  const nobodyReported = rows.every((row) => row.work === undefined);
  return (
    <section className="page board-page">
      <h2>Board</h2>
      <div className="board-head">
        <div className="seg" role="group" aria-label="View">
          {(details === undefined
            ? (["threads", "teammates"] as const)
            : (["threads", "teammates", "details"] as const)
          ).map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={view === choice}
              onClick={() => {
                setView(choice);
              }}
            >
              {choice === "threads" ? "Threads" : choice === "teammates" ? "Teammates" : "Details"}
            </button>
          ))}
        </div>
        {view === "teammates" && <TeammatesCount rows={rows} threads={threads} />}
      </div>
      {view === "details" && details !== undefined ? (
        <DetailsView {...details} now={now} />
      ) : view === "teammates" ? (
        <TeammatesView
          rows={rows}
          now={now}
          onSelect={onSelect}
          threads={threads}
          modelRules={modelRules}
          {...(onChooseRole ? { onChooseRole } : {})}
          {...(onOpenYou ? { onOpenYou } : {})}
          {...(ceoLook ? { ceoLook } : {})}
        />
      ) : (
        <>
          <p className="lede">
            Every agent, what it is doing now, for how long, and its work tokens today. Click a name for its
            card.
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
                    <td data-label="Doing now">
                      {doingWords(row)}
                      <BoardPullRequest
                        row={row}
                        facts={pullRequestFacts}
                        health={pullRequestHealth}
                        unread={pullRequestUnread}
                        readAt={pullRequestReadAt}
                        now={now}
                      />
                    </td>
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
            Review, QA and Ship as work is seen; only your taps approve a stage. The office never starts work
            for you.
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
        </>
      )}
    </section>
  );
}
