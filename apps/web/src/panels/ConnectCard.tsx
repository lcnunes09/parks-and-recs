import { useEffect } from "react";
import {
  connectCard,
  type ConnectCardView,
  type ConnectRow,
  type RowState,
} from "../office-model/release-connect.ts";
import { nameOf, projectColour, projectOf } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";

export interface ConnectCardProps {
  readonly card: ConnectCardView;
  /** Rosa's row, for her portrait and role; the card still works without it. */
  readonly rosa?: AgentRow | undefined;
  /** Holds the card for a day. Left out (as in tests), Not now is shown but cannot send. */
  readonly onNotNow?: (repo: string) => void;
  readonly onClose: () => void;
  /** The time now, for "Checked just now". */
  readonly now: number;
}

/** "Checked just now", then "Checked 3 min ago": the card re-checks by itself, so there is no button for it. */
function checkedWords(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return "Checked just now.";
  return minutes < 60 ? `Checked ${String(minutes)} min ago.` : "Checked more than an hour ago.";
}

const ICON: Readonly<Record<RowState, string>> = { done: "✓", todo: "○", wait: "◷", look: "ⓘ" };

function Row({ row }: { readonly row: ConnectRow }) {
  return (
    <li className={`connect-row ${row.state}`} data-state={row.state}>
      <span className="piece-icon" aria-hidden="true">
        {ICON[row.state]}
      </span>
      <span className="piece-text">
        <strong>{row.label}</strong>
        <span className="piece-hint">{row.hint}</span>
      </span>
      <span className="piece-word">{row.word}</span>
    </li>
  );
}

/**
 * The connect card (rosa-connect-new-repos, the approved drawing, section 35): one card for a project that asked
 * for a release but is not connected yet. Three rows, ticked as they come in place, one link-button for the one step
 * only the owner can do, and a quiet Not now. It never counts as Needs you and has no Check again: it re-checks itself.
 */
export function ConnectCard({ card, rosa, onNotNow, onClose, now }: ConnectCardProps) {
  const project = projectOf(card.repo);
  const words = connectCard(card);
  return (
    <section className="release-card connect-card" role="dialog" aria-label={`Connect ${project}`}>
      <header className="release-head">
        {rosa !== undefined && <Avatar row={rosa} />}
        <div>
          <h2>{`Connect ${project}`}</h2>
          <p className="chips">
            <ProjectChip name={project} colour={projectColour(project)} />
            <span className="chip">
              {rosa !== undefined ? `${nameOf(rosa)} · ${rosa.member.title}` : "Rosa · Release keeper"}
            </span>
          </p>
        </div>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      <div className={`release-box connect-box ${words.tone}`} role="status">
        <span className="box-icon" aria-hidden="true">
          {words.tone === "good" ? "✓" : "ⓘ"}
        </span>
        <strong>{words.headline}</strong>
        <span>{words.text}</span>
      </div>

      <ul className="connect-rows" aria-label="What is in place">
        {words.rows.map((row) => (
          <Row key={row.label} row={row} />
        ))}
      </ul>

      {words.button !== undefined && (
        <a className="connect-button" href={words.button.href} target="_blank" rel="noreferrer">
          {words.button.text}
        </a>
      )}
      {(words.canNotNow || words.hint !== undefined) && (
        <p className="connect-under">
          {words.canNotNow && (
            <button
              type="button"
              className="connect-notnow"
              disabled={onNotNow === undefined}
              onClick={() => {
                onNotNow?.(card.repo);
                onClose();
              }}
            >
              Not now
            </button>
          )}
          {words.hint !== undefined && <span className="connect-hint">{words.hint}</span>}
        </p>
      )}
      {words.link !== undefined && (
        <p className="connect-link">
          <a href={words.link.href} target="_blank" rel="noreferrer">
            {words.link.text}
          </a>
        </p>
      )}
      <p className="connect-foot">
        {card.kind === "waiting" ? checkedWords(card.checkedAt, now) : ""}
        {words.note !== undefined && ` ${words.note}`}
        {card.kind === "waiting" && words.canNotNow && " Asked by a thread in this project."}
      </p>
    </section>
  );
}

export interface ConnectCardHostProps extends Omit<ConnectCardProps, "card"> {
  readonly cards: readonly ConnectCardView[];
  readonly repo: string;
}

/** Finds the card for a project in what the office sent, so it ticks as pieces come in, and closes when it is gone. */
export function ConnectCardHost({ cards, repo, ...rest }: ConnectCardHostProps) {
  const card = cards.find((one) => one.repo === repo);
  const { onClose } = rest;
  useEffect(() => {
    if (card === undefined) onClose();
  }, [card, onClose]);
  return card === undefined ? null : <ConnectCard card={card} {...rest} />;
}
