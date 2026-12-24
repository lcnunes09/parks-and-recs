import type {
  AgentLook,
  Harness,
  LibraryCard,
  LibraryDetail,
  LibraryDraft,
  LibraryHistoryEntry,
  LibraryAddressView,
  LibraryResult,
} from "@parks-and-recs/core";
import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HISTORY_SHOWN } from "@parks-and-recs/core";
import { headerWords, rulesInParts, sharingWords } from "../office-model/library-view.ts";
import type { Face } from "../office-model/chat/speaker.ts";
import { AgentEditor } from "./AgentEditor.tsx";
import { AgentHistory } from "./AgentHistory.tsx";
import { LibraryAddressStrip } from "./LibraryAddressStrip.tsx";
import { Avatar } from "./Avatar.tsx";

/** What the page needs of a teammate to show an agent as a person: the name, the job and the portrait. */
export interface LibraryPerson {
  readonly agentId: string;
  readonly name?: string;
  readonly title: string;
  readonly look?: AgentLook;
  /** How the teammate runs, as its definition declares; only when the office could read it. */
  readonly harness?: Harness;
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
  /** The projects the office knows, for "Recommended for". */
  readonly projects: readonly string[];
  /** The office's last answer to a save, create or reset. */
  readonly result: LibraryResult | undefined;
  readonly onClearResult: () => void;
  readonly onSave: (slug: string, draft: LibraryDraft) => void;
  readonly onCreate: (draft: LibraryDraft) => void;
  readonly onReset: (slug: string) => void;
  /** The kept versions of the open agent, once the office sent them. */
  readonly history?: { readonly slug: string; readonly versions: readonly LibraryHistoryEntry[] } | undefined;
  /** Asks the office for the kept versions of one agent. Left out, History stays off. */
  readonly onHistory?: (slug: string) => void;
  readonly onRestore?: (slug: string, version: number, shipped?: boolean) => void;
  /** The shared library address the office told this window. Left out with `onAddress`, no strip is shown. */
  readonly address?: LibraryAddressView | undefined;
  /** Asks for the address, or (true) for a new one that stops the old one. */
  readonly onAddress?: (replace: boolean) => void;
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

/**
 * Readable lines from rules text: a blank line starts a new paragraph, a numbered or dashed line stays on its own
 * line, and a line that only continues a hard-wrapped sentence is joined to the one before it.
 */
const paragraphsOf = (text: string): string[] => {
  const out: string[] = [];
  let joinable = false;
  for (const raw of plainWords(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      joinable = false;
      continue;
    }
    const item = /^(\d+[.)]|[-*])\s/.test(line);
    const before = out.pop();
    if (before === undefined) out.push(line);
    else if (joinable && !item) out.push(`${before} ${line}`);
    else out.push(before, line);
    joinable = true;
  }
  return out;
};

const listWords = (items: readonly string[] | undefined): string =>
  items === undefined || items.length === 0 ? NOT_SET : items.join(", ");
const NOT_SET = "not set";

/** The drawn Facts table: only what the definition says, "not set" where it says nothing. */
function factsOf(
  agent: LibraryDetail,
  person: LibraryPerson | undefined,
): readonly (readonly [string, string])[] {
  const harness = person?.harness;
  const runs =
    harness === undefined
      ? NOT_SET
      : (harness.outsideTool ?? (harness.runsOn === "schedule" ? "On a schedule" : "On your computer"));
  const tools =
    agent.tools.length > 0 ? agent.tools : harness?.tools === "all" ? ["every tool"] : harness?.tools;
  return [
    ["Runs", runs],
    ["Model", agent.model ?? harness?.model ?? NOT_SET],
    ["Can do", listWords(tools)],
    ["Cannot do", NOT_SET],
    ["Needs your OK for", listWords(harness?.signOff)],
    ["Definition", harness?.definition ?? NOT_SET],
  ];
}

/** The pop-up of one agent, read in a fixed order. Plain text only; the rules are never drawn as markup. */
function AgentPopup({
  open,
  name,
  who,
  person,
  now,
  onClose,
  onEdit,
  editing,
  editingNote,
  notice,
  onHistory,
}: {
  readonly open: { readonly slug: string; readonly agent?: LibraryDetail | null };
  readonly name: string;
  readonly who: Who;
  readonly person: LibraryPerson | undefined;
  readonly now: number;
  readonly onClose: () => void;
  readonly onEdit: () => void;
  /** The editor, when the owner is editing: it takes the place of the reading body and foot. */
  readonly editing?: React.ReactNode;
  /** The line under the name while editing; it replaces the version line and the job chip. */
  readonly editingNote?: string;
  /** Said under the header after a restore. */
  readonly notice?: string;
  /** Opens the kept versions; left out, the History button is shown but off. */
  readonly onHistory?: () => void;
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
              {editingNote === undefined || editingNote.startsWith("History") ? (
                <span className="library-chip role">{who.job}</span>
              ) : (
                agent !== undefined &&
                agent !== null && <span className="library-chip">{`v${String(agent.version)}`}</span>
              )}
            </h2>
            {editingNote !== undefined && <p className="agent-popup-sub">{editingNote}</p>}
            {editingNote === undefined && agent !== undefined && agent !== null && (
              <p className="agent-popup-sub">{headerWords(agent, now)}</p>
            )}
          </div>
          <button type="button" className="agent-popup-x" aria-label="Close the pop-up" onClick={onClose}>
            ×
          </button>
        </header>
        <div className={editing === undefined ? "agent-popup-body" : "agent-popup-body editing"}>
          {notice !== undefined && editing === undefined && (
            <p className="library-notice" role="status">
              {notice}
            </p>
          )}
          {editing}
          {editing === undefined && agent === undefined && <p className="quiet">Reading the agent...</p>}
          {editing === undefined && agent === null && (
            <p className="quiet">This agent is not in the library any more.</p>
          )}
          {editing === undefined && agent !== undefined && agent !== null && (
            <>
              <div className="library-chips">
                <span className="library-chip">
                  {agent.shared ? "Shared with all projects" : "Only here: threads cannot read it"}
                </span>
                {agent.projects.map((project) => (
                  <span key={project} className="library-chip">{`Recommended for ${project}`}</span>
                ))}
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
                {factsOf(agent, person).map(([label, value]) => (
                  <Fragment key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </Fragment>
                ))}
              </dl>
              <p className="quiet">Read from its definition. Not editable here.</p>
            </>
          )}
        </div>
        {editing === undefined && (
          <footer className="agent-popup-foot">
            {agent !== undefined && agent !== null && (
              <>
                <button type="button" onClick={onEdit}>
                  Edit
                </button>
                <button type="button" disabled={onHistory === undefined} onClick={onHistory}>
                  History
                </button>
              </>
            )}
            <button ref={closeRef} type="button" onClick={onClose}>
              Close
            </button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** The third Board view: the owner's agent library on one page (shared-agent-library). */
export function DetailsView(props: DetailsViewProps) {
  const { library, team = [], now, open, onOpen, onClose } = props;
  const { projects, result, onClearResult, onSave, onCreate, onReset } = props;
  // "edit": the open agent's editor; "new": an empty editor with no agent behind it.
  const [mode, setMode] = useState<"read" | "edit" | "new" | "history">("read");
  const { history, onHistory, onRestore, address, onAddress } = props;
  useEffect(() => {
    onAddress?.(false);
  }, [onAddress]);
  // After a restore: which version's words were put back, so the answer can be told in plain words.
  const [restoring, setRestoring] = useState<number | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const openCard = open === undefined ? undefined : library.find((card) => card.slug === open.slug);
  const name = openCard?.name ?? open?.slug ?? "";

  // A saved answer ends the editing: read the agent again (a new one opens at its own address word).
  useEffect(() => {
    if (result?.ok !== true) return;
    // A restore or a return to the default is answered on History itself, with the new version at the top.
    const staysOnHistory = (result.action === "restore" || result.action === "default") && mode === "history";
    if (staysOnHistory) {
      setNotice(
        `Saved as version ${String(result.version)} with ${
          result.action === "restore" && restoring !== undefined
            ? `version ${String(restoring)}'s words`
            : "the default words"
        }. Threads that start from now on will read it.`,
      );
      onHistory?.(result.slug);
    } else {
      setMode("read");
      setNotice(undefined);
    }
    setRestoring(undefined);
    onClearResult();
    if (result.slug !== "") onOpen(result.slug);
  }, [result, onClearResult, onOpen]);

  const finish = (): void => {
    setMode("read");
    onClearResult();
  };
  const closeAll = (): void => {
    finish();
    setNotice(undefined);
    onClose();
  };
  const showHistory =
    onHistory === undefined || open === undefined
      ? undefined
      : () => {
          onClearResult();
          setNotice(undefined);
          setMode("history");
          onHistory(open.slug);
        };
  const editorAgent =
    mode === "edit" && open?.agent !== undefined && open.agent !== null ? open.agent : undefined;
  const editor =
    mode === "new" || editorAgent !== undefined ? (
      <AgentEditor
        agent={mode === "new" ? undefined : editorAgent}
        displayName={open === undefined ? name : whoIs({ slug: open.slug, name }, team).personal}
        projects={projects}
        result={result}
        onSave={onSave}
        onCreate={onCreate}
        onReset={onReset}
        onCancel={mode === "new" ? closeAll : finish}
        {...(showHistory === undefined ? {} : { onHistory: showHistory })}
      />
    ) : undefined;
  const kept = open === undefined || history?.slug !== open.slug ? undefined : history.versions;
  // A refused restore is told inside History, in the office's own words.
  const refusal =
    mode === "history" && result?.ok === false && (result.action === "restore" || result.action === "default")
      ? result.errors.map((one) => one.reason).join(" ")
      : undefined;
  const historyPanel =
    mode === "history" && open?.agent !== undefined && open.agent !== null ? (
      kept === undefined ? (
        <p className="quiet">Reading the versions...</p>
      ) : (
        <AgentHistory
          versions={kept}
          currentRules={open.agent.rules}
          now={now}
          {...(notice === undefined ? {} : { notice })}
          {...(refusal === undefined ? {} : { refusal })}
          onRestore={(entry) => {
            setNotice(undefined);
            onClearResult();
            setRestoring(entry.version);
            onRestore?.(open.slug, entry.version, entry.shipped === true);
          }}
          onBack={() => {
            setNotice(undefined);
            finish();
          }}
          onClose={closeAll}
          {...(open.agent.hasDefault
            ? {
                onUseDefault: () => {
                  setNotice(undefined);
                  onClearResult();
                  onReset(open.slug);
                },
              }
            : {})}
        />
      )
    ) : undefined;
  const popup = mode === "new" ? { slug: "" } : open;
  const people = library.map((card) => ({ card, who: whoIs(card, team) }));
  const groups = [
    { heading: "Work roles", items: people.filter((item) => item.who.teammate) },
    { heading: "Your agents", items: people.filter((item) => !item.who.teammate) },
  ].filter((group) => group.items.length > 0);
  return (
    <section className="details-view" aria-label="Agent library">
      <div className="details-head">
        <h2 className="details-title">Who is who</h2>
        <button
          type="button"
          className="primary"
          onClick={() => {
            onClearResult();
            setMode("new");
          }}
        >
          New agent
        </button>
      </div>
      {onAddress !== undefined && (
        <LibraryAddressStrip
          view={address}
          shared={library.filter((card) => card.shared).length}
          onReplace={() => {
            onAddress(true);
          }}
        />
      )}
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
      {popup !== undefined && (
        <AgentPopup
          open={popup}
          name={mode === "new" ? "New agent" : name}
          who={whoIs({ slug: popup.slug, name }, team)}
          person={team.find((member) => member.agentId === popup.slug)}
          now={now}
          onClose={closeAll}
          onEdit={() => {
            onClearResult();
            setMode("edit");
          }}
          editing={editor ?? historyPanel}
          {...(notice === undefined ? {} : { notice })}
          {...(showHistory === undefined ? {} : { onHistory: showHistory })}
          {...(editor === undefined && historyPanel === undefined
            ? {}
            : {
                editingNote:
                  mode === "new"
                    ? "Nothing is sent to a model. No approval is needed."
                    : mode === "history"
                      ? `History · the latest ${String(HISTORY_SHOWN)} versions are kept`
                      : `Editing · saves as version ${String((editorAgent?.version ?? 0) + 1)}`,
              })}
        />
      )}
    </section>
  );
}
