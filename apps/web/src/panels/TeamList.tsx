import { byUrgency, doingNow, type FullLook, nameOf, sinceWords, STATUS } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Star } from "./Star.tsx";
import { Avatar, CeoAvatar } from "./Avatar.tsx";
import { StatusDot } from "./StatusDot.tsx";

export interface TeamListProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your look, for your own avatar at the top. */
  readonly ceoLook: FullLook;
  /** Opens your own card ("Your look"). */
  readonly onOpenYou: () => void;
  /** Whether the office has a Cloud crew relay set up; left out, the Cloud crew group is not shown. */
  readonly cloudCrew?: { readonly on: boolean; readonly refused?: boolean };
  /** Moves the camera to the patio, where the Cloud crew sit. */
  readonly onPatio?: () => void;
}

/** One agent's row: avatar, dot, name and job, status, doing-now words and how long. */
function AgentRowButton({
  row,
  now,
  onSelect,
}: {
  readonly row: AgentRow;
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
}) {
  const word = STATUS[row.state].word;
  const doing = doingNow(row);
  return (
    <button
      type="button"
      onClick={() => {
        onSelect(row.agentId);
      }}
    >
      <Avatar row={row} />
      <StatusDot agent={row} />
      <span className="name">
        {nameOf(row)}
        <Star row={row} />
        <JobTag row={row} />
      </span>
      <span className="status">{word}</span>
      {/* "Free · Free" says nothing twice: doing-now only shows when it adds something. */}
      <span className="doing">{doing !== word ? doing : ""}</span>
      <span className="since">{sinceWords(row.since, now)}</span>
    </button>
  );
}

/**
 * You (the CEO) first, then every team member, most urgent first. Below them, the Cloud crew: cloud sessions at
 * their patio desks, kept apart so they are never mixed in with the team. Each row opens the agent's card.
 */
export function TeamList({ rows, now, onSelect, ceoLook, onOpenYou, cloudCrew, onPatio }: TeamListProps) {
  const team = rows.filter((row) => row.cloudDesk === undefined);
  const crew = rows.filter((row) => row.cloudDesk !== undefined);
  const showCrew = cloudCrew !== undefined || crew.length > 0;
  const refused = cloudCrew?.on === true && cloudCrew.refused === true;
  return (
    <>
      <nav aria-label="Team">
        <ul className="team-list">
          <li>
            <button type="button" className="ceo-row" onClick={onOpenYou}>
              <CeoAvatar look={ceoLook} />
              <span className="name">You</span>
              <span className="role">CEO</span>
            </button>
          </li>
          {byUrgency(team).map((row) => (
            <li key={row.agentId}>
              <AgentRowButton row={row} now={now} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      </nav>
      {showCrew && (
        <div className="cloud-crew" role="group" aria-label="Cloud crew">
          <button
            type="button"
            className="cloud-crew-heading"
            aria-label="Cloud crew: show the patio"
            onClick={onPatio}
          >
            <span className="name">Cloud crew</span>
            <span className="role">Show the patio ↘</span>
          </button>
          {refused && <p className="lede">Read key refused. See docs/cloud-crew.md</p>}
          {crew.length === 0 ? (
            !refused && (
              <p className="lede">
                {cloudCrew?.on === true
                  ? "No cloud sessions right now"
                  : "Not set up. See docs/cloud-crew.md"}
              </p>
            )
          ) : (
            <ul className="team-list">
              {byUrgency(crew).map((row) => (
                <li key={row.agentId}>
                  <AgentRowButton
                    row={row}
                    now={now}
                    onSelect={(agentId) => {
                      onPatio?.();
                      onSelect(agentId);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
