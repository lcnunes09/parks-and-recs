import type { LibraryDetail, LibraryDraft, LibraryResult } from "@parks-and-recs/core";
import { useState } from "react";

const LIMITS = { short: 90, description: 240, rulesBytes: 8 * 1024 };
const SONNET = "claude-sonnet-5-5";
const MODELS: readonly { readonly id: string; readonly label: string }[] = [
  { id: SONNET, label: "Sonnet 5.5" },
  { id: "claude-haiku-5-5", label: "Haiku 5.5" },
];
const FOUR_HEADINGS = "## Role\n\n## Mission\n\n## Core directives\n\n## Workflow\n";

export interface AgentEditorProps {
  /** The agent being edited; left out for a new one. */
  readonly agent: LibraryDetail | undefined;
  /** The projects the office knows, for "Recommended for". */
  readonly projects: readonly string[];
  /** The office's last answer to a save, create or reset; a refusal shows under its field. */
  readonly result: LibraryResult | undefined;
  readonly onSave: (slug: string, draft: LibraryDraft) => void;
  readonly onCreate: (draft: LibraryDraft) => void;
  readonly onReset: (slug: string) => void;
  readonly onCancel: () => void;
}

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

/** What is wrong with the draft that the page can tell at once, in the same fixed words the office uses. */
function localErrors(draft: { short: string; description: string; rules: string }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (draft.short.length > LIMITS.short)
    errors["short"] = `Too long. ${String(LIMITS.short)} characters at most.`;
  if (draft.description.length > LIMITS.description)
    errors["description"] = `Too long. ${String(LIMITS.description)} characters at most.`;
  if (byteLength(draft.rules) > LIMITS.rulesBytes) errors["rules"] = "Too long. 8 KB at most.";
  return errors;
}

function Field({
  name,
  count,
  error,
  children,
}: {
  readonly name: string;
  readonly count?: string;
  readonly error?: string | undefined;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="editor-field" data-testid="field" data-name={name}>
      {children}
      {count !== undefined && <span className="editor-count">{count}</span>}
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
  projects,
  result,
  onSave,
  onCreate,
  onReset,
  onCancel,
}: AgentEditorProps) {
  const initial = {
    name: agent?.name ?? "",
    short: agent?.short ?? "",
    description: agent?.description ?? "",
    rules: agent?.rules ?? "",
    model: agent?.model ?? SONNET,
    projects: agent?.projects ?? [],
    shared: agent?.shared ?? true,
  };
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState<Record<string, string>>({});
  const set = <K extends keyof typeof initial>(key: K, value: (typeof initial)[K]): void => {
    setDraft((now) => ({ ...now, [key]: value }));
    setTried({});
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
    result !== undefined && !result.ok ? result.errors.map((e) => [e.field, e.reason]) : [],
  );
  const errorOf = (field: string): string | undefined => tried[field] ?? refused.get(field);
  const others = [...refused.entries()].filter(
    ([field]) => !["name", "short", "description", "rules", "model"].includes(field),
  );

  const submit = (): void => {
    const errors = localErrors(draft);
    setTried(errors);
    if (Object.keys(errors).length > 0) return;
    const body: LibraryDraft = {
      short: draft.short,
      description: draft.description,
      rules: draft.rules,
      projects: draft.projects,
      shared: draft.shared,
      model: draft.model,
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
      <Field name="Name" error={errorOf("name")}>
        <label>
          Name
          <input
            type="text"
            value={draft.name}
            readOnly={agent !== undefined}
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
        error={errorOf("short")}
      >
        <label>
          Short line
          <input
            type="text"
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
        error={errorOf("description")}
      >
        <label>
          Description
          <textarea
            rows={3}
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
        error={errorOf("rules")}
      >
        <label>
          Rules
          <textarea
            rows={10}
            value={draft.rules}
            onChange={(event) => {
              set("rules", event.target.value);
            }}
          />
        </label>
        <button
          type="button"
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
        <label>
          Model
          <select
            value={draft.model}
            onChange={(event) => {
              set("model", event.target.value);
            }}
          >
            {MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label}
              </option>
            ))}
          </select>
        </label>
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
        </ul>
        {addable.length > 0 && (
          <select
            aria-label="Add a project"
            value=""
            onChange={(event) => {
              if (event.target.value !== "") set("projects", [...draft.projects, event.target.value]);
            }}
          >
            <option value="">Add a project</option>
            {addable.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field name="Share">
        <button
          type="button"
          role="switch"
          aria-checked={draft.shared}
          aria-label="Share with all projects"
          className="editor-switch"
          onClick={() => {
            set("shared", !draft.shared);
          }}
        >
          Share with all projects: {draft.shared ? "on" : "off"}
        </button>
        <p className="quiet">Anyone with the library address can read this. Keep private details out.</p>
      </Field>
      {others.map(([field, reason]) => (
        <p key={field} className="editor-error" role="alert">
          {reason}
        </p>
      ))}
      <div className="editor-foot">
        {agent?.hasDefault === true && (
          <button
            type="button"
            onClick={() => {
              onReset(agent.slug);
            }}
          >
            Use the default
          </button>
        )}
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" disabled={!changed}>
          {saveLabel}
        </button>
      </div>
    </form>
  );
}
