import type { AgentLook, LibraryCard, LibraryDetail } from "@parks-and-recs/core";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { headerWords, rulesInParts, sharingWords } from "../office-model/library-view.ts";
import type { Face } from "../office-model/chat/speaker.ts";
import { Avatar } from "./Avatar.tsx";

/** What the page needs of a teammate to show an agent as a person: the name, the job and the portrait. */
export interface LibraryPerson {
  readonly agentId: string;
  readonly name?: string;
  readonly title: string;
  readonly look?: AgentLook;
}

export interface DetailsViewProps {
  /** The agent library's cards (shared-agent-library). */
  readonly library: readonly LibraryCard[];
  /** The team, so an agent that is a teammate shows its personal name and portrait. */
  readonly team?: readonly LibraryPerson[];
  readonly now: number;
  /** The agent whose pop-up is open: `agent` is its words once the office answered, null when it has none. */
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null } | undefined;
  readonly onOpen: (slug: string) => void;
  readonly onClose: () => void;
}

const projectsWords = (count: number): string =>
  `Recommended for ${String(count)} ${count === 1 ? "project" : "projects"}`;

/** Who an agent is on screen: a teammate by its personal name and job, otherwise just its own name. */
interface Who {
  readonly personal: string;
  readonly job: string;
  readonly member: Face;
  readonly teammate: boolean;
}

function whoIs(card: { readonly slug: string; readonly name: string }, team: readonly LibraryPerson[]): Who {
  const person = team.find((member) => member.agentId === card.slug);
  if (person === undefined)
    return { personal: card.name, job: "Agent", member: { agentId: card.slug }, teammate: false };
  return {
    personal: person.name ?? person.title,
    job: person.title,
    member:
      person.look === undefined
        ? { agentId: person.agentId }
        : { agentId: person.agentId, look: person.look },
    teammate: true,
  };
}

/** One agent as a wide card: portrait, personal name, job chip, what it does in a line, and a Details button. */
function LibraryAgentCard({
  card,
  who,
  onOpen,
}: {
  readonly card: LibraryCard;
  readonly who: Who;
  readonly onOpen: (slug: string) => void;
}) {
  return (
    <li className="library-card">
      <Avatar row={{ member: who.member }} />
      <div className="library-card-main">
        <span className="library-card-top">
          <b className="library-card-name">{who.personal}</b>
          <span className="library-chip role">{who.job}</span>
          <span className="library-chip">{`v${String(card.version)}`}</span>
          {card.suggestions > 0 && <span className="library-chip suggestion">1 suggestion</span>}
        </span>
        <span className="library-card-short">{card.short}</span>
        <span className="library-card-facts">
          <span>{card.mark}</span>
          <span>{sharingWords(card.shared)}</span>
          {card.recommended > 0 && <span>{projectsWords(card.recommended)}</span>}
          {card.newerDefault && <span className="library-card-newer">A newer default exists</span>}
        </span>
      </div>
      <button
        type="button"
        className="library-card-open"
        aria-label={`Details for ${card.name}`}
        onClick={() => {
          onOpen(card.slug);
        }}
      >
        Details
      </button>
    </li>
  );
}

/** Shipped rules may carry code marks; read them as plain words. Nothing here is ever drawn as markup. */
const plainWords = (text: string): string => text.replaceAll(/`([^`]*)`/g, "$1");

/** Blank-line separated paragraphs; a line break inside one is kept, so lists stay lists. */
const paragraphsOf = (text: string): string[] =>
  plainWords(text)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");

/** The pop-up of one agent, read in a fixed order. Plain text only; the rules are never drawn as markup. */
function AgentPopup({
  open,
  name,
  who,
  now,
  onClose,
}: {
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null };
  readonly name: string;
  readonly who: Who;
  readonly now: number;
  readonly onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  const agent = open.agent;
  // On the page's own body, so no panel around the library can move it or cut it off.
  return createPortal(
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
          <Avatar row={{ member: who.member }} />
          <div>
            <h2>
              <span id="agent-popup-title">{who.teammate ? who.personal : (agent?.name ?? name)}</span>
              <span className="library-chip role">{who.job}</span>
            </h2>
            {agent !== undefined && agent !== null && (
              <p className="agent-popup-sub">{headerWords(agent, now)}</p>
            )}
          </div>
        </header>
        <div className="agent-popup-body">
          {agent === undefined && <p className="quiet">Reading the agent...</p>}
          {agent === null && <p className="quiet">This agent is not in the library any more.</p>}
          {agent !== undefined && agent !== null && (
            <>
              <div className="library-chips">
                <span className="library-chip">
                  {agent.shared ? "Shared with all projects" : "Only here: threads cannot read it"}
                </span>
                {agent.projects.length > 0 && (
                  <span className="library-chip">{`Recommended for: ${agent.projects.join(", ")}`}</span>
                )}
              </div>
              <h3>In one line</h3>
              <p>{agent.short}</p>
              <h3>Description</h3>
              <p>{agent.description}</p>
              <h3>Rules</h3>
              {rulesInParts(agent.rules).map((part, index) => (
                <section key={`${part.heading}:${String(index)}`} className="agent-rules-part">
                  {part.heading !== "" && <h4>{part.heading}</h4>}
                  {paragraphsOf(part.text).map((paragraph, at) => (
                    <p key={at} className="agent-rules-text">
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
              <p className="quiet">
                Threads that start from now on will read this version. A thread follows an agent only if it
                reads the library address.
              </p>
              <h3>Facts</h3>
              <dl className="library-facts">
                <dt>Model</dt>
                <dd>{agent.model ?? "the team default"}</dd>
                <dt>Tools</dt>
                <dd>{agent.tools.length > 0 ? agent.tools.join(", ") : "the usual ones"}</dd>
                <dt>Version</dt>
                <dd>{`v${String(agent.version)}`}</dd>
              </dl>
            </>
          )}
        </div>
        <footer className="agent-popup-foot">
          <button ref={closeRef} type="button" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** The third Board view: the owner's agent library on one page (shared-agent-library). */
export function DetailsView({ library, team = [], now, open, onOpen, onClose }: DetailsViewProps) {
  const openCard = open === undefined ? undefined : library.find((card) => card.slug === open.slug);
  const name = openCard?.name ?? open?.slug ?? "";
  const people = library.map((card) => ({ card, who: whoIs(card, team) }));
  const groups = [
    { heading: "Work roles", items: people.filter((item) => item.who.teammate) },
    { heading: "Your agents", items: people.filter((item) => !item.who.teammate) },
  ].filter((group) => group.items.length > 0);
  return (
    <section className="details-view" aria-label="Agent library">
      {library.length === 0 && <p className="quiet">No agents in the library yet.</p>}
      {groups.map((group) => (
        <div key={group.heading} className="library-group">
          <h3 className="library-group-heading">{group.heading}</h3>
          <ul className="library-cards">
            {group.items.map(({ card, who }) => (
              <LibraryAgentCard key={card.slug} card={card} who={who} onOpen={onOpen} />
            ))}
          </ul>
        </div>
      ))}
      {open !== undefined && (
        <AgentPopup
          open={open}
          name={name}
          who={whoIs({ slug: open.slug, name }, team)}
          now={now}
          onClose={onClose}
        />
      )}
    </section>
  );
}
