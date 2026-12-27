import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  askedLineWords,
  askedWhen,
  cardKind,
  nameOf,
  NO_MODEL_RULES,
  projectColour,
  projectOf,
  shortThreadId,
  waitedWords,
  type AskedBy,
  type ReleaseEntry,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { InstallStatus } from "./InstallStatus.tsx";
import { ModelChip } from "./ModelRule.tsx";

/** What a press on the card can be. Release is the only one that publishes; the office checks everything again. */
export type ReleasePress =
  | { readonly action: "release" | "not-now" | "check-again"; readonly id: string }
  /** Sent by the card of an already published version when its ten seconds are up. Publishes nothing. */
  | { readonly action: "close-settled"; readonly id: string }
  | { readonly action: "edit"; readonly id: string; readonly version?: string; readonly notes?: string };

/** Check again on the install status: one read of the release's files. Quiet, never a publish. */
export type InstallPress = { readonly action: "check-install"; readonly id: string };

/** What a press can be, from the card or from the board's held list. Only the owner's own press counts. */
export type AskedPress = { readonly action: "open-anyway" | "dismiss"; readonly id: string };

/** Not now on a connect card: holds it for a day. The id is the project's own name ("owner/name"). */
export type ConnectPress = { readonly action: "connect-not-now"; readonly id: string };

export interface ReleaseCardProps {
  readonly entry: ReleaseEntry;
  /** Rosa's row, for her portrait and role; the card still works without it. */
  readonly rosa?: AgentRow | undefined;
  readonly onPress: (press: ReleasePress | InstallPress) => void;
  readonly onClose: () => void;
  /** False when the window cannot send presses (as in tests): the buttons that send are disabled. */
  readonly canPress?: boolean;
  /** The time now, for "Today 10:41 AM". Left out, the clock. */
  readonly now?: number;
  /** This computer's own name, for "Installed on {name}" in the install status. */
  readonly computerName?: string;
}

/** How long the card waits for the office's answer before it gives the buttons back (the office is slow, never silent). */
const GIVE_UP_MS = 60_000;

/** What each press says while the office works on it: the button's new label and the line under the card. */
function working(action: ReleasePress["action"]): { readonly label: string; readonly line: string } {
  switch (action) {
    case "close-settled":
      return { label: "Closing…", line: "Closing this card." };
    case "check-again":
      return { label: "Checking…", line: "Checking with GitHub. This can take a few seconds." };
    case "release":
      return { label: "Publishing…", line: "Publishing the release on GitHub. This can take a few seconds." };
    case "not-now":
      return { label: "Putting aside…", line: "Putting this release aside." };
    case "edit":
      return { label: "Saving…", line: "Saving your changes and checking them again." };
  }
}

const LINK = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g;

/** One line of notes: the pull request links are real links, but only to https addresses. */
function noteLine(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const at = match.index;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <a key={at} href={match[2]} target="_blank" rel="noreferrer">
        {(match[1] ?? "").replace(/^#/, "#")}
      </a>,
    );
    last = at + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  // A link that was not https stays as plain words, brackets removed.
  return parts.map((p) => (typeof p === "string" ? p.replaceAll(/\[([^\]]+)\]\([^)]*\)/g, "$1") : p));
}

/** The notes as plain groups and bullets. Anything else is shown as a plain line. */
function Notes({ text }: { readonly text: string }) {
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const out: ReactNode[] = [];
  let bullets: ReactNode[] = [];
  const flush = (key: number) => {
    if (bullets.length > 0) out.push(<ul key={`u${String(key)}`}>{bullets}</ul>);
    bullets = [];
  };
  lines.forEach((line, i) => {
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet !== null) {
      bullets.push(<li key={i}>{noteLine(bullet[1] ?? "")}</li>);
      return;
    }
    flush(i);
    out.push(
      <h4 key={i} className="notes-group">
        {line.replace(/^#+\s*/, "")}
      </h4>,
    );
  });
  flush(lines.length);
  return <div className="release-notes">{out}</div>;
}

function Checks({ entry, title }: { readonly entry: ReleaseEntry; readonly title: string }) {
  const bad = entry.checks.filter((c) => !c.ok).length;
  return (
    <section className="release-section" aria-label={title}>
      <h3>
        {title}
        {entry.state === "ready" && (
          <span className="aside">{bad === 0 ? "all passed" : `${String(bad)} not passed`}</span>
        )}
        {entry.state === "stopped" && entry.readAt !== undefined && (
          <span className="aside">
            read at {new Date(entry.readAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })},
            not checked again yet
          </span>
        )}
      </h3>
      <ul className="release-checks">
        {entry.checks.map((check) => (
          <li key={check.id} className={check.ok ? "ok" : "no"}>
            <span className="tick" aria-hidden="true">
              {check.ok ? "✓" : "✗"}
            </span>
            <span>
              <span className="sr-only">{check.ok ? "Passed: " : "Not passed: "}</span>
              {check.reason}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const MAIL = (
  <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
    <rect x="2.5" y="4" width="13" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
    <path
      d="M3.5 5.5l5.5 4.2 5.5-4.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Who asked for this card through the relay: a quiet slate block, never the orange of something that waits on you.
 * It reports what the office could match, never a judgement. A card opened on this computer has no block.
 */
function AskedByBlock({
  asked,
  rosa,
  now,
}: {
  readonly asked: AskedBy;
  readonly rosa: AgentRow | undefined;
  readonly now: number;
}) {
  const who = rosa !== undefined ? `${nameOf(rosa)} · ${rosa.member.title}` : "Rosa · Release keeper";
  const when = askedWhen(asked.at, now);
  return (
    <section
      className={asked.recognised ? "release-section asked-by" : "release-section asked-by not-recognised"}
      aria-label="Asked by"
    >
      <h3>Asked by</h3>
      <div className="asked-box">
        <p className="asked-who">
          {MAIL}
          <span>{asked.recognised ? who : "A thread that says it is the Release keeper"}</span>
          {!asked.recognised && <span className="asked-mark">Not recognised</span>}
          {asked.recognised && asked.threadLink !== undefined && (
            <a className="asked-link" href={asked.threadLink} target="_blank" rel="noreferrer">
              Thread
            </a>
          )}
        </p>
        <p className="asked-when">
          {"Thread "}
          <span className="mono">{shortThreadId(asked.thread)}</span>
          {` · ${when}`}
        </p>
        <p className="asked-for">{askedLineWords(asked.version, waitedWords(asked.at, asked.pickedUpAt))}</p>
        {asked.line !== undefined && (
          <p className="asked-said">
            <span>Said by the thread (not checked):</span>
            <q>{`“${asked.line}”`}</q>
          </p>
        )}
      </div>
      {!asked.recognised && (
        <p className="asked-why">
          Your office has never heard from this thread. You opened the card anyway. Check the version and the
          notes before you press Release.
        </p>
      )}
    </section>
  );
}

/** A button's words, with a small spinner in front while it is the press the office is working on. */
function Label({ busy, text }: { readonly busy: boolean; readonly text: string }) {
  return (
    <>
      {busy && <span className="spinner" aria-hidden="true" />}
      {text}
    </>
  );
}

const shortSha = (sha: string): string => sha.slice(0, 7);

/** How long a card for an already published version stays before it closes by itself. */
export const SETTLED_CARD_MS = 10_000;

/** A card for a version that is already out: no Release, no Not now, one line, and it closes by itself. */
function SettledCard({
  entry,
  rosa,
  onPress,
  onClose,
  now,
}: Pick<ReleaseCardProps, "entry" | "rosa" | "onPress" | "onClose" | "now">) {
  const project = projectOf(entry.repo);
  const settled = entry.settled;
  const { id } = entry;
  // The latest callbacks, so a redraw of the window never restarts the ten seconds.
  const latest = useRef({ onPress, onClose });
  latest.current = { onPress, onClose };
  useEffect(() => {
    // The office closes the card for good; a second window sending the same press changes nothing.
    const timer = setTimeout(() => {
      latest.current.onPress({ action: "close-settled", id });
      latest.current.onClose();
    }, SETTLED_CARD_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [id]);
  const published =
    settled === undefined
      ? ""
      : new Date(settled.at).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });
  return (
    <section
      className="release-card done settled"
      role="dialog"
      aria-label={`Release ${entry.version} · already published`}
    >
      <header className="release-head">
        {rosa !== undefined && <Avatar row={rosa} />}
        <div>
          <h2>{`Release ${entry.version}`}</h2>
          <p className="chips">
            <ProjectChip name={project} colour={projectColour(project)} />
            <span className="chip">
              {rosa !== undefined ? `${nameOf(rosa)} · ${rosa.member.title}` : "Rosa · Release keeper"}
            </span>
          </p>
        </div>
        <span className="state-chip done">Already published</span>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>
      {entry.askedBy !== undefined && (
        <AskedByBlock asked={entry.askedBy} rosa={rosa} now={now ?? Date.now()} />
      )}
      <p className="release-box good" role="status">
        <strong>Already published.</strong>
        {` ${entry.version} went out ${published}. Nothing is left to do. This card closes by itself.`}
      </p>
      {settled?.link !== undefined && (
        <div className="release-buttons">
          <a className="button" href={settled.link} target="_blank" rel="noreferrer">
            Open release ↗
          </a>
        </div>
      )}
    </section>
  );
}

/**
 * The Release card (rosa-releases-any-project, the approved prototype): who and what, the version, the notes,
 * one line per check, what publishing will start, a plain promise, then the buttons. Release is the only way to
 * publish from here and is disabled unless every check has a tick. The card only sends your press; the office
 * runs every check again before it publishes anything.
 */
export function ReleaseCard(props: ReleaseCardProps) {
  return props.entry.settled === undefined ? <LiveReleaseCard {...props} /> : <SettledCard {...props} />;
}

function LiveReleaseCard({
  entry,
  rosa,
  onPress,
  onClose,
  canPress = true,
  now,
  computerName,
}: ReleaseCardProps) {
  const kind = cardKind(entry);
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(entry.version);
  const [notes, setNotes] = useState(entry.notes);
  const project = projectOf(entry.repo);
  // A press waits for the office's answer, which arrives as a fresh card (a new `entry`). Until then the card is busy.
  const [waiting, setWaiting] = useState<{
    readonly action: ReleasePress["action"];
    readonly entry: ReleaseEntry;
  }>();
  const busy = waiting !== undefined && waiting.entry === entry ? waiting.action : undefined;
  useEffect(() => {
    if (busy === undefined) return undefined;
    const timer = setTimeout(() => {
      setWaiting(undefined);
    }, GIVE_UP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [busy]);
  // Not now puts the release aside: the office answers with the same release held on Rosa's board, so the card has
  // nothing left to say and closes (a held release opened later from the board stays open).
  const putAside = waiting?.action === "not-now" && waiting.entry !== entry && entry.state === "held";
  useEffect(() => {
    if (putAside) onClose();
  }, [putAside, onClose]);
  const send = (next: ReleasePress) => {
    if (busy !== undefined) return;
    setWaiting({ action: next.action, entry });
    onPress(next);
  };
  const press = (action: "release" | "not-now" | "check-again") => {
    send({ action, id: entry.id });
  };
  /** One button's label: its own words, or what is happening when it is the one that was pressed. */
  const label = (action: ReleasePress["action"], idle: string): string =>
    busy === action ? working(action).label : idle;
  const allPassed = entry.checks.length > 0 && entry.checks.every((c) => c.ok);
  const title =
    kind === "done"
      ? `Released ${entry.version}`
      : kind === "stopped"
        ? `Release ${entry.version} · stopped`
        : kind === "not-connected"
          ? `Release ${entry.version} · not connected`
          : `Release ${entry.version}`;
  const chip =
    kind === "ready"
      ? "Needs you"
      : kind === "done"
        ? "Done"
        : kind === "stopped"
          ? "Stopped"
          : "Not connected";

  return (
    <section
      className={`release-card ${kind}${busy === undefined ? "" : " busy"}`}
      role="dialog"
      aria-label={title}
      aria-busy={busy !== undefined}
    >
      <header className="release-head">
        {rosa !== undefined && <Avatar row={rosa} />}
        <div>
          <h2>{title}</h2>
          <p className="chips">
            <ProjectChip name={project} colour={projectColour(project)} />
            <span className="chip">
              {rosa !== undefined ? `${nameOf(rosa)} · ${rosa.member.title}` : "Rosa · Release keeper"}
            </span>
            {rosa !== undefined && <ModelChip row={rosa} rules={NO_MODEL_RULES} />}
          </p>
        </div>
        <span className={`state-chip ${kind}`}>{chip}</span>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </header>

      {entry.askedBy !== undefined && (
        <AskedByBlock asked={entry.askedBy} rosa={rosa} now={now ?? Date.now()} />
      )}

      {kind === "done" && (
        <>
          <p className="release-box good">
            <strong>Published.</strong> {entry.version} is out on GitHub.
          </p>
          {entry.install !== undefined && (
            <section className="install-section" aria-label="Install file">
              <h5>Install file</h5>
              <InstallStatus
                install={entry.install}
                target={entry.id}
                canPress={canPress}
                onCheck={(id) => {
                  onPress({ action: "check-install", id });
                }}
                {...(computerName === undefined ? {} : { computerName })}
                {...(now === undefined ? {} : { now })}
              />
            </section>
          )}
          {entry.link !== undefined && (
            <p>
              <a href={entry.link} target="_blank" rel="noreferrer">
                Open the release ↗
              </a>
            </p>
          )}
          <div className="release-buttons">
            <button type="button" className="primary" onClick={onClose}>
              Done
            </button>
          </div>
        </>
      )}

      {kind === "stopped" && (
        <>
          <p className="release-box bad">
            <strong>Rosa published nothing.</strong> {entry.reason}
          </p>
          <Checks entry={entry} title="Checks" />
          {entry.link !== undefined && (
            <p className="release-box calm">
              <strong>Saved as a draft</strong> on GitHub. It has no tag and publishes nothing until you press
              Publish there.{" "}
              <a href={entry.link} target="_blank" rel="noreferrer">
                Open the draft ↗
              </a>
            </p>
          )}
          <div className="release-buttons">
            <button
              type="button"
              className="primary"
              disabled={busy !== undefined}
              onClick={() => {
                press("check-again");
              }}
            >
              <Label busy={busy === "check-again"} text={label("check-again", "Check again")} />
            </button>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                press("not-now");
              }}
            >
              <Label busy={busy === "not-now"} text={label("not-now", "Not now")} />
            </button>
          </div>
        </>
      )}

      {kind === "not-connected" && (
        <>
          <p className="release-box bad">
            <strong>{`Rosa cannot release in ${project} yet.`}</strong> One step is missing, so she published
            nothing there.
          </p>
          <Checks entry={entry} title="To connect it" />
          <p className="release-box calm">{`Her notes for ${entry.version} are ready to copy and paste into GitHub yourself.`}</p>
          <div className="release-buttons">
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                void navigator.clipboard.writeText(entry.notes);
              }}
            >
              Copy notes
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy !== undefined}
              onClick={() => {
                press("check-again");
              }}
            >
              <Label busy={busy === "check-again"} text={label("check-again", "Check again")} />
            </button>
          </div>
        </>
      )}

      {kind === "ready" && !editing && (
        <>
          <section className="release-section" aria-label="Version">
            <h3>Version</h3>
            <p className="release-version">{entry.version}</p>
            <p className="quiet">
              {entry.suggested ? "Suggested by Rosa from the kinds of change." : "Chosen by you."}
              {entry.lastTag !== undefined && ` Last release ${entry.lastTag}.`}
            </p>
          </section>
          <section className="release-section" aria-label="Notes">
            <h3>Notes</h3>
            <Notes text={entry.notes} />
          </section>
          <Checks entry={entry} title="Checks" />
          {(entry.releaseWorkflows.length > 0 || entry.immutableReleases) && (
            <section className="release-section" aria-label="What it will start">
              <h3>What it will start</h3>
              <p className="release-box warn">
                {entry.releaseWorkflows.length > 0 && (
                  <>
                    <strong>Publishing will start these in the project:</strong>{" "}
                    {entry.releaseWorkflows.map((w) => `"${w}"`).join(", ")}. Rosa cannot undo them.{" "}
                  </>
                )}
                {entry.immutableReleases &&
                  `This project's releases are immutable, so ${entry.version} can never be reused.`}
              </p>
            </section>
          )}
          <p className="release-box calm">
            {`Rosa will add the tag ${entry.version} at commit ${shortSha(entry.sha)} and publish the release. She does nothing else: no merging, no code, no branches.`}
          </p>
          <div className="release-buttons">
            <button
              type="button"
              className="primary"
              disabled={!allPassed || !canPress || busy !== undefined}
              onClick={() => {
                press("release");
              }}
            >
              <Label busy={busy === "release"} text={label("release", `Release ${entry.version}`)} />
            </button>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                setEditing(true);
              }}
            >
              Edit notes or version
            </button>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                press("not-now");
              }}
            >
              <Label busy={busy === "not-now"} text={label("not-now", "Not now")} />
            </button>
          </div>
        </>
      )}

      {kind === "ready" && editing && (
        <>
          <section className="release-section">
            <label className="field">
              <span className="label">Version</span>
              <input
                value={version}
                maxLength={40}
                onChange={(event) => {
                  setVersion(event.target.value);
                }}
              />
            </label>
            <label className="field">
              <span className="label">Notes</span>
              <textarea
                value={notes}
                rows={10}
                maxLength={20000}
                onChange={(event) => {
                  setNotes(event.target.value);
                }}
              />
            </label>
            <p className="quiet">
              Rosa checks the new version and scans the notes again after you save. Release stays unavailable
              until both pass.
            </p>
          </section>
          <div className="release-buttons">
            <button
              type="button"
              className="primary"
              disabled={busy !== undefined}
              onClick={() => {
                send({
                  action: "edit",
                  id: entry.id,
                  ...(version !== entry.version ? { version } : {}),
                  ...(notes !== entry.notes ? { notes } : {}),
                });
                setEditing(false);
              }}
            >
              <Label busy={busy === "edit"} text={label("edit", "Save changes")} />
            </button>
            <button
              type="button"
              disabled={busy !== undefined}
              onClick={() => {
                setVersion(entry.version);
                setNotes(entry.notes);
                setEditing(false);
              }}
            >
              Back to the card
            </button>
          </div>
        </>
      )}
      {busy !== undefined && (
        <p className="release-working" role="status">
          <span className="spinner" aria-hidden="true" />
          {working(busy).line}
        </p>
      )}
    </section>
  );
}
