import {
  byUrgency,
  doingNow,
  quietNews,
  type FullLook,
  inTheCloud,
  nameOf,
  NO_MODEL_RULES,
  type ModelRules,
  sinceWords,
  STATUS,
  todayWords,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { OutsideToolChip } from "./HarnessIcons.tsx";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, CeoAvatar } from "./Avatar.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { ModelChip, RuleLine } from "./ModelRule.tsx";

export interface TeamListProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your look, for your own avatar at the top. */
  readonly ceoLook: FullLook;
  /** Opens your own card ("Your look"). */
  readonly onOpenYou: () => void;
  /** Whether the office hears cloud work (a relay is set up) and whether the relay refused its key. Left out, no line. */
  readonly cloudCrew?: CloudWork;
  /** Your model approvals, for each row's model chip. */
  readonly modelRules?: ModelRules;
}

type CloudWork = { readonly on: boolean; readonly refused?: boolean };

/** The words of the "Cloud work" line at the end of Team. Only yes or no about the relay ever reaches the page. */
function cloudWorkWords(cloudCrew: CloudWork): string {
  if (!cloudCrew.on) return "Cloud work: not set up · see docs/cloud-crew.md";
  if (cloudCrew.refused === true) return "Cloud work: Read key refused. See docs/cloud-crew.md";
  return "Cloud work: on";
}

/** One agent's row: avatar, dot, name and job, status, doing-now words and how long. */
function AgentRowButton({
  row,
  now,
  onSelect,
  modelRules,
}: {
  readonly row: AgentRow;
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  readonly modelRules: ModelRules;
}) {
  const word = STATUS[row.state].word;
  const doing = doingNow(row);
  const tokens = todayWords(row.work);
  const quiet = quietNews(row, now);
  return (
    <button
      type="button"
      onClick={() => {
        onSelect(row.agentId);
      }}
    >
      <Avatar row={row} />
      <StatusDot agent={row} quiet={quiet !== undefined} />
      <span className="name">
        {nameOf(row)}
        <Star row={row} />
        <JobTag row={row} />
        {inTheCloud(row) && <span className="chip chip-cloud">In the cloud</span>}
        <OutsideToolChip row={row} />
        <ModelChip row={row} rules={modelRules} />
      </span>
      <span className="status">{word}</span>
      {/* "Free · Free" says nothing twice: doing-now only shows when it adds something. */}
      <span className="doing">
        {doing !== word ? doing : ""}
        {quiet !== undefined && (
          <span className="quiet-news">
            {doing !== word ? " · " : ""}
            {quiet.words}
          </span>
        )}
      </span>
      <span className="since">
        {sinceWords(row.since, now)}
        {tokens !== undefined && <span className="tk"> · {tokens} today</span>}
      </span>
    </button>
  );
}

/**
 * You (the CEO) first, then every team member, most urgent first. Work from the cloud shows on the teammate's
 * own row with a small cloud chip, so nobody new appears. One line at the end says whether cloud work can reach
 * the office. Each row opens the agent's card.
 */
export function TeamList({
  rows,
  now,
  onSelect,
  ceoLook,
  onOpenYou,
  cloudCrew,
  modelRules = NO_MODEL_RULES,
}: TeamListProps) {
  return (
    <>
      <RuleLine />
      <nav aria-label="Team">
        <ul className="team-list">
          <li>
            <button type="button" className="ceo-row" onClick={onOpenYou}>
              <CeoAvatar look={ceoLook} />
              <span className="name">You</span>
              <span className="role">CEO</span>
            </button>
          </li>
          {byUrgency(rows).map((row) => (
            <li key={row.agentId}>
              <AgentRowButton row={row} now={now} onSelect={onSelect} modelRules={modelRules} />
            </li>
          ))}
        </ul>
      </nav>
      {cloudCrew !== undefined && <p className="cloud-work">{cloudWorkWords(cloudCrew)}</p>}
    </>
  );
}
