import { useEffect, useRef } from "react";
import {
  type AgentLife,
  cardRoleOf,
  agoWords,
  doingNow,
  quietNews,
  modelWords,
  moodOf,
  moodWord,
  nameOf,
  placesWords,
  placeWords,
  projectColour,
  runsInWords,
  sinceWords,
  STATUS,
  where,
  modelLine,
  shiftLines,
  NO_MODEL_RULES,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { HowItRuns, OutsideToolChip } from "./HarnessIcons.tsx";
import { Star } from "./Star.tsx";
import { NeedBars } from "./NeedBars.tsx";
import { TokensSection } from "./TokensSection.tsx";
import { StatusDot } from "./StatusDot.tsx";

export interface AgentCardProps {
  readonly row: AgentRow;
  /** Your model approvals, for the Model line (spec: model-rules). */
  readonly modelRules?: ModelRules;
  readonly now: number;
  readonly onClose: () => void;
  /** Where office life has the agent and how its needs are; left out when life is not running. */
  readonly life?: AgentLife | undefined;
  /** Names another agent (for "Started by"); left out, the id is shown. */
  readonly titleOf?: (agentId: string) => string;
}

const asIs = (agentId: string) => agentId;

/** One agent up close. Escape or the close button closes it; focus moves to the card so keyboards can too. */
export function AgentCard({
  row,
  now,
  onClose,
  life,
  titleOf = asIs,
  modelRules = NO_MODEL_RULES,
}: AgentCardProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const { member } = row;
  const place = life && where(life);
  return (
    <div className="agent-card" role="dialog" aria-modal="false" aria-labelledby="agent-card-title">
      <button ref={closeButton} type="button" className="close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2 id="agent-card-title">
        <Avatar row={row} />
        {nameOf(row)}
        <Star row={row} />
        <OutsideToolChip row={row} />
      </h2>
      {cardRoleOf(row) !== undefined && <p className="role">{cardRoleOf(row)}</p>}
      <dl>
        <dt>Status</dt>
        <dd>
          <StatusDot agent={row} quiet={quietNews(row, now) !== undefined} /> {STATUS[row.state].word}
        </dd>
        <dt>Feeling</dt>
        <dd>{moodWord(moodOf(row.state, life))}</dd>
        <dt>Doing now</dt>
        <dd>{doingNow(row)}</dd>
        <dt>Project</dt>
        <dd>
          {row.project === undefined ? (
            "—"
          ) : (
            <ProjectChip name={row.project} colour={projectColour(row.project)} />
          )}
        </dd>
        <dt>How long</dt>
        <dd>{sinceWords(row.since, now) || "—"}</dd>
        {quietNews(row, now) !== undefined && (
          <>
            <dt>Last news</dt>
            <dd>{agoWords(row.lastHeardAt, now)}</dd>
          </>
        )}
        {row.sessionName !== undefined && (
          <>
            <dt>Session</dt>
            <dd>{row.sessionName}</dd>
          </>
        )}
        {row.places !== undefined && (
          <>
            <dt>Sessions</dt>
            <dd>
              {placesWords(row.places).map((words, i) => (
                <div key={i}>{words}</div>
              ))}
            </dd>
          </>
        )}
        {row.runsIn !== undefined && (
          <>
            <dt>Runs in</dt>
            <dd>{runsInWords(row.runsIn)}</dd>
          </>
        )}
        {row.sessionSince !== undefined &&
          sinceWords(row.sessionSince, now) !== sinceWords(row.since, now) && (
            <>
              <dt>Session going</dt>
              <dd>{sinceWords(row.sessionSince, now)}</dd>
            </>
          )}
        {/* One story: when only the team's default is known, How it runs says so (labelled) and this row steps aside. */}
        {(row.model !== undefined || row.member.model === undefined) && (
          <>
            <dt>Model</dt>
            <dd>{row.model === undefined ? "Not reported" : `Started on ${modelWords(row.model)}`}</dd>
          </>
        )}
        {row.topic !== undefined && (
          <>
            <dt>Topic</dt>
            <dd>{row.topic}</dd>
          </>
        )}
        {row.thought !== undefined && (
          <>
            <dt>Today's thought</dt>
            <dd className="thought">{row.thought}</dd>
          </>
        )}
        <dt>On the desk</dt>
        <dd>{member.desk.length > 0 ? member.desk.join(", ") : "Nothing yet"}</dd>
        {place && (
          <>
            <dt>Where</dt>
            <dd>{placeWords(place.place, place.walking)}</dd>
          </>
        )}
      </dl>
      {life && life.plan.kind !== "away" && <NeedBars needs={life.needs} />}
      <TokensSection row={row} rules={modelRules} />
      <HowItRuns
        row={row}
        titleOf={titleOf}
        now={now}
        {...((row.model ?? row.member.model) === undefined
          ? {}
          : { model: { line: modelLine(row, modelRules), shifts: shiftLines(row, modelRules) } })}
      />
    </div>
  );
}
