import type { LibraryCard, LibraryDetail, LibraryDraft, LibraryResult } from "@parks-and-recs/core";
import { useEffect, useRef, useState } from "react";
import { AgentEditor } from "./AgentEditor.tsx";
import { headerWords, rulesInParts, sharingWords } from "../office-model/library-view.ts";

export interface DetailsViewProps {
  /** The agent library's cards (shared-agent-library). */
  readonly library: readonly LibraryCard[];
  readonly now: number;
  /** The agent whose pop-up is open: `agent` is its words once the office answered, null when it has none. */
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null } | undefined;
  readonly onOpen: (slug: string) => void;
  readonly onClose: () => void;
  /** The projects the office knows, for "Recommended for". */
  readonly projects: readonly string[];
  /** The office's last answer to a save, create or reset. */
  readonly result: LibraryResult | undefined;
  readonly onClearResult: () => void;
  readonly onSave: (slug: string, draft: LibraryDraft) => void;
  readonly onCreate: (draft: LibraryDraft) => void;
  readonly onReset: (slug: string) => void;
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
  onEdit,
  editing,
}: {
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null };
  readonly name: string;
  readonly now: number;
  readonly onClose: () => void;
  readonly onEdit: () => void;
  /** The editor, when the owner is editing: it takes the place of the reading body and foot. */
  readonly editing?: React.ReactNode;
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
          {editing}
          {editing === undefined && agent === undefined && <p className="quiet">Reading the agent...</p>}
          {editing === undefined && agent === null && (
            <p className="quiet">This agent is not in the library any more.</p>
          )}
          {editing === undefined && agent !== undefined && agent !== null && (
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
        {editing === undefined && (
          <footer className="agent-popup-foot">
            {agent !== undefined && agent !== null && (
              <button type="button" onClick={onEdit}>
                Edit
              </button>
            )}
            <button ref={closeRef} type="button" onClick={onClose}>
              Close
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}

/** The third Board view: the owner's agent library on one page (shared-agent-library). */
export function DetailsView(props: DetailsViewProps) {
  const { library, now, open, onOpen, onClose, projects, result, onClearResult, onSave, onCreate, onReset } =
    props;
  // "edit": the open agent's editor; "new": an empty editor with no agent behind it.
  const [mode, setMode] = useState<"read" | "edit" | "new">("read");
  const name = open === undefined ? "" : (library.find((card) => card.slug === open.slug)?.name ?? open.slug);

  // A saved answer ends the editing: read the agent again (a new one opens at its own address word).
  useEffect(() => {
    if (result?.ok !== true) return;
    setMode("read");
    onClearResult();
    if (result.slug !== "") onOpen(result.slug);
  }, [result, onClearResult, onOpen]);

  const finish = (): void => {
    setMode("read");
    onClearResult();
  };
  const closeAll = (): void => {
    finish();
    onClose();
  };
  const editorAgent =
    mode === "edit" && open?.agent !== undefined && open.agent !== null ? open.agent : undefined;
  const editor =
    mode === "new" || editorAgent !== undefined ? (
      <AgentEditor
        agent={mode === "new" ? undefined : editorAgent}
        projects={projects}
        result={result}
        onSave={onSave}
        onCreate={onCreate}
        onReset={onReset}
        onCancel={mode === "new" ? closeAll : finish}
      />
    ) : undefined;
  const popup = mode === "new" ? { slug: "" } : open;
  return (
    <section className="details-view" aria-label="Agent library">
      <div className="details-head">
        <button
          type="button"
          onClick={() => {
            onClearResult();
            setMode("new");
          }}
        >
          New agent
        </button>
      </div>
      {library.length === 0 ? (
        <p className="quiet">No agents in the library yet.</p>
      ) : (
        <ul className="agent-cards">
          {library.map((card) => (
            <AgentCard key={card.slug} card={card} onOpen={onOpen} />
          ))}
        </ul>
      )}
      {popup !== undefined && (
        <AgentPopup
          open={popup}
          name={mode === "new" ? "New agent" : name}
          now={now}
          onClose={closeAll}
          onEdit={() => {
            onClearResult();
            setMode("edit");
          }}
          editing={editor}
        />
      )}
    </section>
  );
}
