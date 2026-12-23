import type { LibraryCard, LibraryDetail } from "@parks-and-recs/core";
import { useEffect, useRef } from "react";
import { headerWords, rulesInParts, sharingWords } from "../office-model/library-view.ts";

export interface DetailsViewProps {
  /** The agent library's cards (shared-agent-library). */
  readonly library: readonly LibraryCard[];
  readonly now: number;
  /** The agent whose pop-up is open: `agent` is its words once the office answered, null when it has none. */
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null } | undefined;
  readonly onOpen: (slug: string) => void;
  readonly onClose: () => void;
}

const projectsWords = (count: number): string =>
  `Recommended for ${String(count)} ${count === 1 ? "project" : "projects"}`;

/** One agent as a small card: what it does in one line, its version, where its words came from, who can read it. */
function AgentCard({
  card,
  onOpen,
}: {
  readonly card: LibraryCard;
  readonly onOpen: (slug: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="agent-card"
        onClick={() => {
          onOpen(card.slug);
        }}
      >
        <span className="agent-card-top">
          <b className="agent-card-name">{card.name}</b>
          <span className="agent-card-chip">{`v${String(card.version)}`}</span>
          {card.suggestions > 0 && <span className="agent-card-suggestion">1 suggestion</span>}
        </span>
        <span className="agent-card-short">{card.short}</span>
        <span className="agent-card-facts">
          <span>{card.mark}</span>
          <span>{sharingWords(card.shared)}</span>
          {card.recommended > 0 && <span>{projectsWords(card.recommended)}</span>}
        </span>
        {card.newerDefault && <span className="agent-card-newer">A newer default exists</span>}
      </button>
    </li>
  );
}

/** The pop-up of one agent, read in a fixed order. Plain text only; the rules are never drawn as markup. */
function AgentPopup({
  open,
  name,
  now,
  onClose,
}: {
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null };
  readonly name: string;
  readonly now: number;
  readonly onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  const agent = open.agent;
  return (
    <div className="agent-popup-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-popup-title"
        className="agent-popup"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <header className="agent-popup-head">
          <h2 id="agent-popup-title">{agent?.name ?? name}</h2>
          {agent !== undefined && agent !== null && (
            <p className="agent-popup-sub">{headerWords(agent, now)}</p>
          )}
        </header>
        <div className="agent-popup-body">
          {agent === undefined && <p className="quiet">Reading the agent...</p>}
          {agent === null && <p className="quiet">This agent is not in the library any more.</p>}
          {agent !== undefined && agent !== null && (
            <>
              <h3>In one line</h3>
              <p>{agent.short}</p>
              <h3>Description</h3>
              <p>{agent.description}</p>
              <h3>Rules</h3>
              {rulesInParts(agent.rules).map((part, index) => (
                <section key={`${part.heading}:${String(index)}`} className="agent-rules-part">
                  {part.heading !== "" && <h4>{part.heading}</h4>}
                  <pre>{part.text}</pre>
                </section>
              ))}
              <p className="quiet">
                Threads that start from now on will read this version. A thread follows an agent only if it
                reads the library address.
              </p>
              <h3>Library</h3>
              <p>{agent.shared ? "Shared with all projects" : "Only here: threads cannot read it"}</p>
              {agent.projects.length > 0 && <p>{`Recommended for: ${agent.projects.join(", ")}`}</p>}
              <h3>Suggestions</h3>
              <p className="quiet">{agent.suggestions > 0 ? "1 suggestion is waiting." : "None waiting."}</p>
              <h3>Facts</h3>
              <p>{`Model: ${agent.model ?? "the team default"}`}</p>
              <p>{`Tools: ${agent.tools.length > 0 ? agent.tools.join(", ") : "the usual ones"}`}</p>
            </>
          )}
        </div>
        <footer className="agent-popup-foot">
          <button ref={closeRef} type="button" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}

/** The third Board view: the owner's agent library on one page (shared-agent-library). */
export function DetailsView({ library, now, open, onOpen, onClose }: DetailsViewProps) {
  const name = open === undefined ? "" : (library.find((card) => card.slug === open.slug)?.name ?? open.slug);
  return (
    <section className="details-view" aria-label="Agent library">
      {library.length === 0 ? (
        <p className="quiet">No agents in the library yet.</p>
      ) : (
        <ul className="agent-cards">
          {library.map((card) => (
            <AgentCard key={card.slug} card={card} onOpen={onOpen} />
          ))}
        </ul>
      )}
      {open !== undefined && <AgentPopup open={open} name={name} now={now} onClose={onClose} />}
    </section>
  );
}
