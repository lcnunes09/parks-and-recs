import { useState, type SyntheticEvent } from "react";
import type { ConnectionRow, ConnectionState, Connections } from "@parks-and-recs/core";
import { ReleaseLines, type ReleaseLinesProps } from "./ReleaseLines.tsx";
import { reportedWords, silentWords, STATE_WORDS, usedWords } from "../office-model/connection-words.ts";

export interface ConnectionsCardProps {
  readonly connections: Connections;
  readonly now: number;
  /** Puts a name on your list of cloud environments. Left out (as in tests), the card offers no Add. */
  readonly onAddEnvironment?: (name: string) => void;
  /** A phone gets 44px taps and full-width Copy buttons (see the styles). */
  readonly phone?: boolean;
  /** The clipboard, so tests can watch it. */
  readonly clipboard?: Pick<Clipboard, "writeText">;
  /** The release group: one line per project that asked for a release (rosa-connect-new-repos). */
  readonly release?: ReleaseLinesProps;
}

const GROUPS: readonly {
  readonly kind: ConnectionRow["kind"];
  readonly title: string;
  readonly note?: string;
}[] = [
  { kind: "computer-app", title: "This computer" },
  { kind: "project", title: "Projects on this computer" },
  { kind: "cloud-environment", title: "Cloud environments" },
  {
    kind: "cloud-project",
    title: "Cloud projects: standing rules",
    note: "The office cannot see whether these are already there, so no state is shown.",
  },
];

const bad = (row: ConnectionRow): boolean =>
  row.state === "not-connected" || row.state === "silent" || row.state === "never-heard";

/** What the row says when it is not connected: a closed list, never text from outside. */
function whyWords(row: ConnectionRow): string | undefined {
  switch (row.reason) {
    case "app-not-connected":
      return row.label.includes("Windows")
        ? "Not connected: the Windows app keeps its own settings."
        : "Not connected: setup has not been run for this app.";
    case "windows-no-folder":
      return "Not connected yet: no Windows settings folder was found.";
    case "never-reported":
      return "Not connected: used on this computer but has never reported.";
    case "hooks-off-in-project":
      return "Not connected: hooks are switched off in this project.";
    default:
      return undefined;
  }
}

const hasLibraryLine = (row: ConnectionRow): boolean =>
  row.kind === "cloud-project" && row.fix !== undefined && LIBRARY_LINE.test(row.fix.text);

/** The button's words: with the library line it says so, and after a copy it offers Copy again. */
function copyWords(row: ConnectionRow, copied: boolean): string {
  if (hasLibraryLine(row)) return copied ? "Copy again" : "Copy rules and library line";
  if (copied) return "Copied";
  return row.kind === "cloud-project" ? "Copy rules" : "Copy";
}

/** The line that holds the owner's library address in a copy for a cloud project. */
const LIBRARY_LINE = /^Agent library: (\S+)$/m;

/** The preview of what is copied: the same text, with the address word cut to four characters and dots. */
function maskedPreview(text: string): string {
  return text.replace(LIBRARY_LINE, (_line, address: string) => `Agent library: ${maskedAddress(address)}`);
}

function maskedAddress(address: string): string {
  const cut = address.lastIndexOf("/") + 1;
  return `${address.slice(0, cut)}${address.slice(cut, cut + 4)}••••••`;
}

/** What to do after Copy, said in the row (never in a pop-up). */
function afterCopyWords(row: ConnectionRow): string {
  if (row.kind === "cloud-project") return `Copied. Paste it into ${row.label}'s instructions in Claude.`;
  if (row.kind === "cloud-environment")
    return "Copied. Paste it into this environment's setup script, then start a thread there.";
  if (row.reason === "never-reported")
    return "Copied. Paste it in Ubuntu, then start a new thread in that project.";
  return "Copied. Paste it in Ubuntu. It shows exactly what it will change and asks first.";
}

const BLOCKED = "Copy is blocked here. Select the line and copy it yourself.";
const HOOKS_OFF_NOTE =
  "The office leaves this alone. Switch them back on in that project's settings if you want it here.";

type Shape = "tick" | "ring-dash" | "ring-clock" | "ring-question" | "ring-dashed-plus" | "doc";

const SHAPE: Readonly<Record<ConnectionState, Shape>> = {
  connected: "tick",
  "not-connected": "ring-dash",
  silent: "ring-clock",
  "never-heard": "ring-question",
  "not-on-list": "ring-dashed-plus",
};

/**
 * One small mark per state. Each has its own shape as well as its own words, so none depends on colour; only the
 * tick is green, and the rest are the card's slate. Never the orange of an ask.
 */
function Mark({ shape }: { readonly shape: Shape }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 18 18",
    "aria-hidden": true,
    "data-shape": shape,
  } as const;
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" } as const;
  switch (shape) {
    case "tick":
      return (
        <svg {...common} className="mark-ok">
          <circle cx="9" cy="9" r="8" fill="currentColor" />
          <path
            d="M5.2 9.4l2.4 2.4 5-5.2"
            fill="none"
            stroke="#fff"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "ring-dash":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="7.2" {...stroke} />
          <path d="M5.6 9h6.8" {...stroke} />
        </svg>
      );
    case "ring-clock":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="7.2" {...stroke} />
          <path d="M9 5v4.3l2.8 1.6" {...stroke} strokeLinejoin="round" />
        </svg>
      );
    case "ring-question":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="7.2" {...stroke} />
          <path d="M7 7.2a2.1 2.1 0 1 1 3.1 1.8c-.7.4-1.1.8-1.1 1.6M9 12.6v.1" {...stroke} />
        </svg>
      );
    case "ring-dashed-plus":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="7.2" {...stroke} strokeDasharray="2.6 2.4" />
          <path d="M9 6v6M6 9h6" {...stroke} />
        </svg>
      );
    case "doc":
      return (
        <svg {...common}>
          <rect x="3.6" y="2.6" width="10.8" height="12.8" rx="2" {...stroke} strokeWidth={1.7} />
          <path d="M6.4 7h5.2M6.4 9.8h5.2M6.4 12.4h3" {...stroke} strokeWidth={1.5} />
        </svg>
      );
  }
}

/**
 * The Connections card in the Control tower (section 13 of the Team Area Threads design): which computers, apps,
 * projects and cloud environments the office is hearing from, each with a copyable fix. Housekeeping, not a request:
 * slate, never the orange of an ask, and never part of the Needs you count.
 */
export function ConnectionsCard({
  connections,
  now,
  onAddEnvironment,
  phone = false,
  clipboard,
  release,
}: ConnectionsCardProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<{ readonly key: string; readonly blocked: boolean } | undefined>(
    undefined,
  );
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  const { rows, notConnectedCount, everythingConnected, rulesBehind, thisComputer } = connections;
  // Until this computer's own look has answered, nothing is claimed about it (no green line). A short pill in the
  // header, the full sentence in the body.
  const computerPill =
    thisComputer === "checking" ? "Checking…" : thisComputer === "unreadable" ? "Not checked" : undefined;
  const computerLine =
    thisComputer === "checking"
      ? "Checking this computer…"
      : thisComputer === "unreadable"
        ? "Could not check this computer just now. Trying again soon."
        : undefined;
  const keyOf = (row: ConnectionRow): string => `${row.kind}:${row.label}`;
  const copy = (row: ConnectionRow) => {
    const text = row.fix?.text;
    if (text === undefined) return;
    void (clipboard ?? navigator.clipboard).writeText(text).then(
      () => {
        setCopied({ key: keyOf(row), blocked: false });
      },
      () => {
        setCopied({ key: keyOf(row), blocked: true });
      },
    );
  };
  const addNamed = (event: SyntheticEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") return;
    onAddEnvironment?.(trimmed);
    setName("");
    setNaming(false);
  };

  const waitingCount = rows.filter((r) => r.state === "not-on-list").length;
  const summary =
    notConnectedCount > 0 ? (
      <span className="conn-sum" aria-label={`${String(notConnectedCount)} not connected`}>
        {notConnectedCount} not connected
      </span>
    ) : waitingCount > 0 ? (
      <span className="conn-sum">{waitingCount} waiting for your list</span>
    ) : computerPill !== undefined ? (
      <span className="conn-sum">{computerPill}</span>
    ) : (
      <span className="conn-sum ok">Everything is connected</span>
    );
  const head = (
    <>
      <div className="conn-head">
        <h3>Connections</h3>
        {summary}
      </div>
      <p className="conn-priv">
        Folder names and times only. Nothing from inside your sessions is read, and none of it leaves this
        computer.
      </p>
      {computerLine !== undefined && (notConnectedCount > 0 || waitingCount > 0) && (
        <p className="conn-priv">{computerLine}</p>
      )}
    </>
  );

  if (everythingConnected && !open) {
    return (
      <section className={`connections-card${phone ? " phone" : ""}`} aria-label="Connections">
        {head}
        <p className="conn-calm">
          <b>{computerLine ?? "Everything is connected"}</b>
        </p>
        {release !== undefined && <ReleaseLines {...release} />}
        {rows.length > 0 && thisComputer === undefined && (
          <button
            type="button"
            className="conn-more"
            aria-expanded={false}
            onClick={() => {
              setOpen(true);
            }}
          >
            Show all {rows.length}
          </button>
        )}
      </section>
    );
  }

  const renderRow = (row: ConnectionRow) => {
    const key = keyOf(row);
    const mine = copied?.key === key ? copied : undefined;
    const isRules = row.kind === "cloud-project";
    const why = whyWords(row);
    // A not-connected row says why on its own line; the others say their state beside the name.
    const stateText =
      row.state === "not-connected"
        ? undefined
        : row.state === "silent" && row.lastHeard !== undefined
          ? silentWords(row.lastHeard, now)
          : STATE_WORDS[row.state];
    const lastLine =
      row.kind === "project" && row.lastHeard !== undefined
        ? usedWords(row.lastHeard, now)
        : row.lastHeard !== undefined
          ? reportedWords(row.lastHeard, now)
          : undefined;
    return (
      <li key={key} className="conn-row" {...(isRules ? {} : { "data-state": row.state })}>
        <span className="conn-mark">
          <Mark shape={isRules ? "doc" : SHAPE[row.state]} />
        </span>
        <div>
          <div className="conn-l1">
            <b>{row.label}</b>
            {!isRules && stateText !== undefined && <span className="conn-state">{stateText}</span>}
          </div>
          {why !== undefined && <div className="conn-why">{why}</div>}
          {lastLine !== undefined && <div className="conn-l2">{lastLine}</div>}
          {row.state === "connected" && row.kind === "computer-app" && row.lastHeard === undefined && (
            <div className="conn-l2">Reporting</div>
          )}
          {row.reason === "windows-no-folder" && row.note !== undefined && (
            <div className="conn-l2">{row.note}</div>
          )}
          {row.reason === "hooks-off-in-project" && <div className="conn-fix quiet">{HOOKS_OFF_NOTE}</div>}
          {isRules && row.note !== undefined && <p className="conn-l2">{row.note}</p>}
          {isRules && row.fix !== undefined && (
            <p className="conn-l2">
              Paste into this project's instructions; cloud threads do not read your personal file.
            </p>
          )}
          {row.fix !== undefined && (
            <div className="conn-fix">
              {!isRules && <span className="conn-where">{row.fix.where}</span>}
              {!isRules && (
                <code className="conn-code" tabIndex={0}>
                  {row.fix.text}
                </code>
              )}
              <div className="conn-act">
                <button
                  type="button"
                  className="conn-copy"
                  aria-pressed={mine !== undefined && !mine.blocked}
                  aria-label={isRules ? `Copy rules for ${row.label}` : `Copy the fix for ${row.label}`}
                  onClick={() => {
                    copy(row);
                  }}
                >
                  {copyWords(row, mine !== undefined && !mine.blocked)}
                </button>
              </div>
              {mine !== undefined && (
                <p className="conn-after" role="status">
                  {mine.blocked ? BLOCKED : afterCopyWords(row)}
                </p>
              )}
              {isRules && (
                <details className="conn-sample">
                  <summary>
                    {hasLibraryLine(row) ? `What gets copied for ${row.label}` : "What it says"}
                  </summary>
                  <pre>{maskedPreview(row.fix.text)}</pre>
                </details>
              )}
            </div>
          )}
          {row.canAdd === true && onAddEnvironment !== undefined && (
            <div className="conn-act">
              <button
                type="button"
                className="conn-copy"
                onClick={() => {
                  onAddEnvironment(row.label);
                }}
              >
                Add to my list
              </button>
            </div>
          )}
        </div>
      </li>
    );
  };

  const envRows = rows.filter((row) => row.kind === "cloud-environment");
  return (
    <section className={`connections-card${phone ? " phone" : ""}`} aria-label="Connections">
      {head}
      {GROUPS.map((group) => {
        const groupRows = rows
          .filter((row) => row.kind === group.kind)
          .sort((a, b) => Number(bad(b)) - Number(bad(a)));
        if (groupRows.length === 0 && group.kind !== "cloud-environment") return null;
        return (
          <div key={group.kind} className="conn-group">
            <h4>{group.title}</h4>
            {group.note !== undefined && <p className="conn-gnote">{group.note}</p>}
            {group.kind === "cloud-project" && rulesBehind.length > 0 && (
              <p className="conn-gnote">{`These projects still need the rules: ${rulesBehind.join(", ")}`}</p>
            )}
            {groupRows.length === 0 ? (
              <p className="conn-gnote">
                No cloud environments named yet. Name the ones you use so the office can tell you if one goes
                quiet.
              </p>
            ) : (
              <ul className="conn-list">{groupRows.map(renderRow)}</ul>
            )}
            {group.kind === "cloud-environment" &&
              onAddEnvironment !== undefined &&
              (naming || envRows.length === 0) && (
                <form className="conn-form" onSubmit={addNamed}>
                  <input
                    type="text"
                    aria-label="Environment name"
                    placeholder="Environment name, as it shows in Claude"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                    }}
                  />
                  <button type="submit" className="conn-copy">
                    Add
                  </button>
                </form>
              )}
          </div>
        );
      })}
      {release !== undefined && <ReleaseLines {...release} />}
      <p className="conn-foot">
        {connections.footnote}{" "}
        {onAddEnvironment !== undefined && (
          <button
            type="button"
            className="conn-link"
            onClick={() => {
              setNaming(true);
            }}
          >
            Name an environment
          </button>
        )}
      </p>
      {everythingConnected && (
        <button
          type="button"
          className="conn-more"
          aria-expanded
          onClick={() => {
            setOpen(false);
          }}
        >
          Hide the list
        </button>
      )}
    </section>
  );
}
