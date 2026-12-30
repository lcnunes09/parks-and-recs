import { useEffect, useRef, useState } from "react";
import { HIRED_KIND } from "@parks-and-recs/core";
import {
  type AgentLife,
  cardRoleOf,
  extraRoleLine,
  agoWords,
  doingNow,
  quietNews,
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
  sessionModelLine,
  shiftLines,
  NO_MODEL_RULES,
  diaryOf,
  wantsOf,
  type FreeTimeView,
  type HireActionResult,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { CardFrame } from "./CardFrame.tsx";
import { AnswerPlace } from "./AnswerPlace.tsx";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { HowItRuns, OutsideToolChip } from "./HarnessIcons.tsx";
import { Star } from "./Star.tsx";
import { NeedBars } from "./NeedBars.tsx";
import { TokensSection } from "./TokensSection.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { DiaryPanel, WantsRows } from "./AgentFreeTime.tsx";

export interface AgentCardProps {
  readonly row: AgentRow;
  /** Your model approvals, for the Model line (spec: model-rules). */
  readonly modelRules?: ModelRules;
  readonly now: number;
  /** The whole team, so an extra's role is named as the team names it. */
  readonly team?: readonly AgentRow[];
  readonly onClose: () => void;
  /** Where office life has the agent and how its needs are; left out when life is not running. */
  readonly life?: AgentLife | undefined;
  /** Names another agent (for "Started by"); left out, the id is shown. */
  readonly titleOf?: (agentId: string) => string;
  /** Names the feature of the thread this card is about, when its branch gave none (work-pipeline). */
  readonly onNameFeature?: (agentId: string, name: string) => void;
  /** What free agents want and did (local-free-time-choices). Left out by an older office: no Wants or Diary rows. */
  readonly freeTime?: FreeTimeView;
  /** Free-time choices are on. Off, the rows stay readable and say "not in use". */
  readonly freeTimeOn?: boolean;
  /** Sends a confirmed "Clear diary". Left out, the diary can only be read. */
  readonly onClearDiary?: (agentId: string) => void;
  /** Sends a confirmed "Let go" for a hired teammate (`kind === HIRED_KIND`). */
  readonly onLetGo?: (agentId: string) => boolean;
  /** The office's reply to the most recent hire/let-go action, so the card closes only once confirmed. */
  readonly letGoResult?: HireActionResult | undefined;
}

const asIs = (agentId: string) => agentId;

/** A feature names itself from the branch; a thread with none can be named here: letters, numbers and dashes. */
function NameFeature({ onName }: { readonly onName: (name: string) => void }) {
  const [text, setText] = useState("");
  const name = text.trim().toLowerCase().replaceAll(/\s+/g, "-");
  const ok = /^[a-z0-9-]{1,60}$/.test(name);
  return (
    <form
      className="name-feature"
      onSubmit={(event) => {
        event.preventDefault();
        if (ok) onName(name);
      }}
    >
      <label>
        <span className="quiet">None yet</span>
        <input
          value={text}
          maxLength={60}
          placeholder="Name its feature"
          aria-label="Name its feature"
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      <button type="submit" disabled={!ok}>
        Save name
      </button>
    </form>
  );
}

/** One agent up close. Escape or the close button closes it; focus moves to the card so keyboards can too. */
export function AgentCard({
  row,
  now,
  team = [],
  onClose,
  life,
  titleOf = asIs,
  modelRules = NO_MODEL_RULES,
  onNameFeature,
  freeTime,
  freeTimeOn = true,
  onClearDiary,
  onLetGo,
  letGoResult,
}: AgentCardProps) {
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [letGoOpen, setLetGoOpen] = useState(false);
  const [lettingGo, setLettingGo] = useState(false);
  const [letGoError, setLetGoError] = useState<string | undefined>(undefined);
  const closeButton = useRef<HTMLButtonElement>(null);
  const letGoButton = useRef<HTMLButtonElement>(null);
  const cancelLetGoButton = useRef<HTMLButtonElement>(null);
  const letGoOpenRef = useRef(false);
  letGoOpenRef.current = letGoOpen;

  useEffect(() => {
    setLetGoOpen(false);
    setLettingGo(false);
    setLetGoError(undefined);
  }, [row.agentId]);

  useEffect(() => {
    if (!lettingGo || letGoResult === undefined || letGoResult.agentId !== row.agentId) return;
    setLettingGo(false);
    if (letGoResult.outcome === "ok" || letGoResult.outcome === "not-found") {
      onClose();
      return;
    }
    setLetGoError("Could not let this teammate go. Nothing was changed. Try again.");
  }, [lettingGo, letGoResult, row.agentId, onClose]);

  useEffect(() => {
    if (letGoOpen) cancelLetGoButton.current?.focus();
  }, [letGoOpen]);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (letGoOpenRef.current) {
        event.stopPropagation();
        setLetGoOpen(false);
        letGoButton.current?.focus();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const { member } = row;
  const isNewHire = row.newHire === true;
  const isHired = member.kind === HIRED_KIND;
  const place = life && where(life);
  const role = extraRoleLine(row, team) ?? cardRoleOf(row);
  return (
    <CardFrame
      className="agent-card"
      titleId="agent-card-title"
      portrait={<Avatar row={row} />}
      title={
        <>
          {nameOf(row)}
          <Star row={row} />
          {isNewHire && <span className="pill-new">New</span>}
          <OutsideToolChip row={row} />
        </>
      }
      role={role}
      status={
        isNewHire ? (
          <span className="new-hire-status">
            <span className="dot dot-new" aria-hidden="true" /> New, has not reported yet
          </span>
        ) : (
          <>
            <StatusDot agent={row} quiet={quietNews(row, now) !== undefined} /> {STATUS[row.state].word}
          </>
        )
      }
      closeLabel="Close teammate card"
      closeRef={closeButton}
      resetKey={row.agentId}
      onClose={onClose}
    >
      <dl>
        <dt>Feeling</dt>
        <dd>{moodWord(moodOf(row.state, life))}</dd>
        <dt>Doing now</dt>
        <dd>{isNewHire ? "New, has not reported yet" : doingNow(row)}</dd>
        {freeTime !== undefined && (
          <WantsRows
            name={nameOf(row)}
            wants={wantsOf(freeTime, row.agentId)}
            freeTime={freeTime}
            now={now}
            off={!freeTimeOn}
            diaryOpen={diaryOpen}
            onToggleDiary={() => {
              setDiaryOpen(!diaryOpen);
            }}
          />
        )}
        <dt>Project</dt>
        <dd>
          {row.project === undefined ? (
            "—"
          ) : (
            <ProjectChip name={row.project} colour={projectColour(row.project)} solid />
          )}
        </dd>
        {row.feature !== undefined && (
          <>
            <dt>Feature</dt>
            <dd>{row.feature}</dd>
          </>
        )}
        {row.feature === undefined && onNameFeature !== undefined && row.project !== undefined && (
          <>
            <dt>Feature</dt>
            <dd>
              <NameFeature
                onName={(name) => {
                  onNameFeature(row.agentId, name);
                }}
              />
            </dd>
          </>
        )}
        <dt>How long</dt>
        <dd>{isNewHire ? "Waiting for first report" : sinceWords(row.since, now) || "—"}</dd>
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
        {STATUS[row.state].group === "for-you" && (
          <>
            <dt>Answer</dt>
            <dd>
              <AnswerPlace row={row} />
            </dd>
          </>
        )}
        <dt>Model</dt>
        <dd>{sessionModelLine(row)}</dd>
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
      {freeTime !== undefined && diaryOpen && (
        <DiaryPanel
          name={nameOf(row)}
          rows={diaryOf(freeTime, row.agentId)}
          now={now}
          off={!freeTimeOn}
          onClear={
            onClearDiary === undefined
              ? undefined
              : () => {
                  onClearDiary(row.agentId);
                }
          }
        />
      )}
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
      {isHired && onLetGo !== undefined && (
        <div className="agent-card-manage">
          <button
            ref={letGoButton}
            type="button"
            className="let-go-btn warn"
            disabled={lettingGo}
            onClick={() => {
              setLetGoError(undefined);
              setLetGoOpen(true);
            }}
          >
            Let go
          </button>
          {letGoOpen && (
            <div
              className="let-go-confirm calm"
              role="alertdialog"
              aria-labelledby="let-go-confirm-title"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  setLetGoOpen(false);
                  letGoButton.current?.focus();
                }
              }}
            >
              <h3 id="let-go-confirm-title">{`Let go of ${nameOf(row)}?`}</h3>
              <p>
                {`This removes ${nameOf(row)} from the office and frees their desk. Their past notes stay in history. The real task keeps running until you pause or delete it where it was created.`}
              </p>
              {letGoError !== undefined && (
                <p className="let-go-error" role="alert">
                  {letGoError}
                </p>
              )}
              <div className="let-go-actions">
                <button
                  ref={cancelLetGoButton}
                  type="button"
                  disabled={lettingGo}
                  onClick={() => {
                    setLetGoOpen(false);
                    letGoButton.current?.focus();
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="warn"
                  disabled={lettingGo}
                  onClick={() => {
                    setLettingGo(true);
                    setLetGoError(undefined);
                    const sent = onLetGo(row.agentId);
                    if (!sent) {
                      setLettingGo(false);
                      setLetGoError("Could not reach the office. Nothing was changed. Try again.");
                    }
                  }}
                >
                  {lettingGo ? "Letting go…" : "Yes, let go"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </CardFrame>
  );
}
