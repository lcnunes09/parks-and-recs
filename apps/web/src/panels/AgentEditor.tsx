import { LIBRARY_MODELS, modelWords } from "@parks-and-recs/core";
import type { LibraryDetail, LibraryDraft, LibraryResult } from "@parks-and-recs/core";
import { useEffect, useState } from "react";

const LIMITS = { short: 90, description: 240, rulesBytes: 8 * 1024 };
/** What the model box shows when the agent names none: the first offered (the team default). */
const FIRST_MODEL = LIBRARY_MODELS[0] ?? "";
const FOUR_HEADINGS = "## Role\n\n## Mission\n\n## Core directives\n\n## Workflow\n";

export interface AgentEditorProps {
  /** The agent being edited; left out for a new one. */
  readonly agent: LibraryDetail | undefined;
  /** What to show in the Name box of an existing agent: its personal name when it has one. */
  readonly displayName?: string;
  /** The projects the office knows, for "Recommended for". */
  readonly projects: readonly string[];
  /** The office's last answer to a save, create or reset; a refusal shows under its field. */
  readonly result: LibraryResult | undefined;
  readonly onSave: (slug: string, draft: LibraryDraft) => void;
  readonly onCreate: (draft: LibraryDraft) => void;
  readonly onReset: (slug: string) => void;
  readonly onCancel: () => void;
  /** Opens the kept versions of the agent; left out, the History link is shown but off. */
  readonly onHistory?: () => void;
}

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** What is wrong with the draft that the page can tell at once, in the same fixed words the office uses. */
function localErrors(draft: { short: string; description: string; rules: string }): Map<string, string> {
  const errors = new Map<string, string>();
  if (draft.short.length > LIMITS.short)
    errors.set("short", `Too long. ${String(LIMITS.short)} characters at most.`);
  if (draft.description.length > LIMITS.description)
    errors.set("description", `Too long. ${String(LIMITS.description)} characters at most.`);
  if (byteLength(draft.rules) > LIMITS.rulesBytes) errors.set("rules", "Too long. 8 KB at most.");
  return errors;
}

function Field({
  name,
  count,
  hint,
  error,
  edited,
  children,
}: {
  readonly name: string;
  readonly count?: string;
  readonly hint?: string;
  readonly error?: string | undefined;
  /** The field holds words other than the saved ones: drawn with a green edge. */
  readonly edited?: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <div
      className={["editor-field", error === undefined ? "" : "invalid", edited === true ? "edited" : ""]
        .filter((word) => word !== "")
        .join(" ")}
      data-testid="field"
      data-name={name}
    >
      {children}
      {(count !== undefined || hint !== undefined) && (
        <span className="editor-meta">
          <span className="editor-hint">{hint}</span>
          {count !== undefined && <span className="editor-count">{count}</span>}
        </span>
      )}
      {error !== undefined && (
        <p className="editor-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * One editor for a new agent and for editing one (shared-agent-library). Save stays off until something changed and
 * says which version it will make. Words that are too long are refused in fixed words and stay in the field.
 */
export function AgentEditor({
  agent,
  displayName,
  projects,
  result,
  onSave,
  onCreate,
  onReset,
  onCancel,
  onHistory,
}: AgentEditorProps) {
  const initial = {
    name: agent?.name ?? "",
    short: agent?.short ?? "",
    description: agent?.description ?? "",
    rules: agent?.rules ?? "",
    model: agent?.model ?? FIRST_MODEL,
    projects: agent?.projects ?? [],
    shared: agent?.shared ?? true,
  };
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState<ReadonlyMap<string, string>>(new Map());
  // A refusal belongs to the words that were sent: once the owner edits that field, its refusal goes away.
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    setEdited(new Set());
  }, [result]);
  const set = <K extends keyof typeof initial>(key: K, value: (typeof initial)[K]): void => {
    setDraft((now) => ({ ...now, [key]: value }));
    setTried((now) => {
      const next = new Map(now);
      next.delete(key);
      return next;
    });
    setEdited((now) => new Set(now).add(key));
  };

  const wordsChanged =
    draft.short !== initial.short ||
    draft.description !== initial.description ||
    draft.rules !== initial.rules;
  const changed =
    agent === undefined
      ? draft.name.trim() !== ""
      : wordsChanged ||
        draft.model !== initial.model ||
        draft.shared !== initial.shared ||
        draft.projects.join("\n") !== initial.projects.join("\n");
  const saveLabel =
    agent === undefined
      ? "Save as version 1"
      : wordsChanged
        ? `Save as version ${String(agent.version + 1)}`
        : "Save";

  const refused = new Map(
    result !== undefined && !result.ok
      ? result.errors.filter((e) => !edited.has(e.field)).map((e) => [e.field, e.reason])
      : [],
  );
  const errorOf = (field: string): string | undefined => tried.get(field) ?? refused.get(field);
  const others = [...refused.entries()].filter(
    ([field]) => !["name", "short", "description", "rules", "model"].includes(field),
  );

  const submit = (): void => {
    const errors = localErrors(draft);
    setTried(errors);
    if (errors.size > 0) return;
    // The model goes along only when it was changed (or for a new agent), so a words-only save never pins one.
    const body: LibraryDraft = {
      short: draft.short,
      description: draft.description,
      rules: draft.rules,
      projects: draft.projects,
      shared: draft.shared,
      ...(agent === undefined || draft.model !== initial.model ? { model: draft.model } : {}),
    };
    if (agent === undefined) onCreate({ ...body, name: draft.name.trim() });
    else onSave(agent.slug, body);
  };

  const addable = projects.filter((project) => !draft.projects.includes(project));
  return (
    <form
      className="agent-editor"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="editor-body">
        <Field name="Name" edited={agent === undefined && draft.name !== ""} error={errorOf("name")}>
          <label>
            Name
            <input
              type="text"
              value={agent === undefined ? draft.name : (displayName ?? draft.name)}
              readOnly={agent !== undefined}
              placeholder="What threads call it, for example iOS builder"
              maxLength={40}
              onChange={(event) => {
                set("name", event.target.value);
              }}
            />
          </label>
        </Field>
        <Field
          name="Short line"
          count={`${String(draft.short.length)} / ${String(LIMITS.short)}`}
          hint="Shown on the card"
          edited={draft.short !== initial.short}
          error={errorOf("short")}
        >
          <label>
            Short line
            <input
              type="text"
              placeholder="Builds approved specs, test first"
              value={draft.short}
              onChange={(event) => {
                set("short", event.target.value);
              }}
            />
          </label>
        </Field>
        <Field
          name="Description"
          count={`${String(draft.description.length)} / ${String(LIMITS.description)}`}
          hint="Plain text"
          edited={draft.description !== initial.description}
          error={errorOf("description")}
        >
          <label>
            Description
            <textarea
              rows={3}
              placeholder="What this agent does, in a sentence or two"
              value={draft.description}
              onChange={(event) => {
                set("description", event.target.value);
              }}
            />
          </label>
        </Field>
        <Field
          name="Rules"
          count={`${(byteLength(draft.rules) / 1024).toFixed(1)} KB / 8 KB`}
          hint="Plain text"
          edited={draft.rules !== initial.rules}
          error={errorOf("rules")}
        >
          <label>
            Rules
            <textarea
              rows={10}
              placeholder={"## Role\nWho the agent is.\n\n## Mission\nWhat it is for."}
              value={draft.rules}
              onChange={(event) => {
                set("rules", event.target.value);
              }}
            />
          </label>
          <button
            type="button"
            className="editor-small"
            onClick={() => {
              set(
                "rules",
                draft.rules === "" ? FOUR_HEADINGS : `${draft.rules.replace(/\s*$/, "")}\n\n${FOUR_HEADINGS}`,
              );
            }}
          >
            Add the four headings
          </button>
        </Field>
        <Field name="Model" error={errorOf("model")}>
          <div role="radiogroup" aria-labelledby="editor-model-label" className="editor-pills">
            <p id="editor-model-label" className="editor-label">
              Model
            </p>
            {(LIBRARY_MODELS.includes(draft.model) ? LIBRARY_MODELS : [draft.model, ...LIBRARY_MODELS]).map(
              (id) => (
                <label key={id} className={draft.model === id ? "editor-pill on" : "editor-pill"}>
                  <input
                    type="radio"
                    name="agent-model"
                    value={id}
                    checked={draft.model === id}
                    onChange={() => {
                      set("model", id);
                    }}
                  />
                  {modelWords(id)}
                </label>
              ),
            )}
          </div>
          <p className="editor-hint">Opus or Fable would need your OK each time</p>
        </Field>
        <Field name="Recommended for">
          <p className="editor-label">Recommended for</p>
          <ul className="editor-chips">
            {draft.projects.map((project) => (
              <li key={project}>
                <span>{project}</span>
                <button
                  type="button"
                  aria-label={`Remove ${project}`}
                  onClick={() => {
                    set(
                      "projects",
                      draft.projects.filter((one) => one !== project),
                    );
                  }}
                >
                  ×
                </button>
              </li>
            ))}
            {addable.length > 0 && (
              <li className="editor-add">
                <select
                  aria-label="Add a project"
                  value=""
                  onChange={(event) => {
                    if (event.target.value !== "") set("projects", [...draft.projects, event.target.value]);
                  }}
                >
                  <option value="">+ Add a project</option>
                  {addable.map((project) => (
                    <option key={project} value={project}>
                      {project}
                    </option>
                  ))}
                </select>
              </li>
            )}
          </ul>
        </Field>
        <Field name="Share">
          <div className="editor-switch-row">
            <button
              type="button"
              role="switch"
              id="editor-share"
              aria-checked={draft.shared}
              aria-label="Share with all projects"
              className="editor-switch"
              onClick={() => {
                set("shared", !draft.shared);
              }}
            />
            <label htmlFor="editor-share">Share with all projects</label>
          </div>
          <p className="quiet">Anyone with the library address can read this. Keep private details out.</p>
        </Field>
        {others.map(([field, reason]) => (
          <p key={field} className="editor-error" role="alert">
            {reason}
          </p>
        ))}
      </div>
      <div className="editor-foot">
        <div className="editor-foot-row">
          <button type="button" className="editor-cancel" onClick={onCancel}>
            Cancel
          </button>
          {agent?.hasDefault === true && (
            <button
              type="button"
              className="editor-small"
              onClick={() => {
                onReset(agent.slug);
              }}
            >
              Use the default
            </button>
          )}
          <button type="submit" className="primary" disabled={!changed}>
            {saveLabel}
          </button>
          {agent !== undefined && (
            <button
              type="button"
              className="editor-history"
              disabled={onHistory === undefined}
              onClick={onHistory}
            >
              History
            </button>
          )}
        </div>
        <p className="editor-note">Threads that start from now on will read this version.</p>
      </div>
    </form>
  );
}
