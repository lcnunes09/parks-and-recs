import { useEffect, useRef, useState } from "react";
import {
  installLook,
  installWords,
  type InstallLookName,
  type InstallView,
} from "../office-model/release-install.ts";

export interface InstallStatusProps {
  readonly install: InstallView;
  /** What Check again sends: the done card's id, or the project's name from the table. */
  readonly target?: string;
  readonly onCheck?: (target: string) => void;
  /** False when the window cannot send presses (as in tests): the button is disabled. */
  readonly canPress?: boolean;
  /** This computer's own name, for "Installed on". */
  readonly computerName?: string;
  /** The table's cell: no line under the heading and no link to the build. */
  readonly compact?: boolean;
  readonly now?: number;
}

/** How long a press waits for the office to say it started reading, before the button comes back. */
const GIVE_UP_MS = 60_000;

const ICONS: Record<InstallLookName, string> = {
  building: "M10 2.5a7.5 7.5 0 0 1 7.5 7.5 M10 10 M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15",
  ready: "M6 10.4l2.7 2.7L14 7.6",
  missing: "M10 6v4.6",
  installed: "M6.8 8.7l2.2 2.2 4.2-4.2",
  offline: "M4 17L16 3.5",
  refused: "M7 9V6.8a3 3 0 0 1 6 0V9",
};

/** One icon per look, drawn as outlines in the text colour. Hidden from a screen reader: the words say it. */
export function Icon({ look }: { readonly look: InstallLookName }) {
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const };
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={look === "building" ? "install-spin" : undefined}
    >
      {look === "building" && (
        <>
          <circle cx="10" cy="10" r="7.5" {...stroke} strokeOpacity=".3" />
          <path d="M10 2.5a7.5 7.5 0 0 1 7.5 7.5" {...stroke} />
        </>
      )}
      {look === "ready" && (
        <>
          <circle cx="10" cy="10" r="8" {...stroke} />
          <path d={ICONS.ready} {...stroke} strokeLinejoin="round" />
        </>
      )}
      {look === "installed" && (
        <>
          <rect x="2.5" y="3" width="15" height="11" rx="2" {...stroke} />
          <path d="M7 17.5h6M10 14v3.5" {...stroke} />
          <path d={ICONS.installed} {...stroke} strokeLinejoin="round" />
        </>
      )}
      {look === "missing" && (
        <>
          <circle cx="10" cy="10" r="8" {...stroke} strokeDasharray="3.6 2.6" />
          <path d={ICONS.missing} {...stroke} />
          <circle cx="10" cy="13.7" r="1.2" fill="currentColor" />
        </>
      )}
      {look === "offline" && (
        <>
          <path
            d="M5.5 14.5a3.6 3.6 0 0 1-.4-7.2A5 5 0 0 1 14.8 6.6 3.9 3.9 0 0 1 14.5 14.5z"
            {...stroke}
            strokeLinejoin="round"
          />
          <path d={ICONS.offline} {...stroke} />
        </>
      )}
      {look === "refused" && (
        <>
          <rect x="4" y="9" width="12" height="8" rx="2" {...stroke} />
          <path d={ICONS.refused} {...stroke} />
        </>
      )}
    </svg>
  );
}

/**
 * The quiet "ready to install" status of a published release. The Release card and the Releases table both draw
 * this one block, so the words, the icon and Check again can never differ. It is information only: it adds nothing
 * to Needs you, makes no sound and never uses the orange of something waiting on you.
 */
export function InstallStatus({
  install,
  target,
  onCheck,
  canPress = true,
  computerName,
  compact = false,
  now,
}: InstallStatusProps) {
  const [pressed, setPressed] = useState(false);
  const [justChecked, setJustChecked] = useState(false);
  const wasBusy = useRef(install.busy);
  const lastLook = useRef(install.lastLookAt);

  // The office says it is reading (busy), then that it is done: only then does the result line replace the usual one.
  // A later look by the office itself (not a press) brings the usual line back.
  useEffect(() => {
    if (install.busy) {
      setPressed(false);
      setJustChecked(false);
    } else if (wasBusy.current) {
      setJustChecked(true);
    } else if (lastLook.current !== install.lastLookAt) {
      setJustChecked(false);
    }
    wasBusy.current = install.busy;
    lastLook.current = install.lastLookAt;
  }, [install.busy, install.lastLookAt]);

  useEffect(() => {
    if (!pressed) return undefined;
    const timer = setTimeout(() => {
      setPressed(false);
    }, GIVE_UP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [pressed]);

  const words = installWords(install, {
    now: now ?? Date.now(),
    ...(computerName === undefined ? {} : { computerName }),
    justChecked,
  });
  const look = installLook(words.look);
  const working = words.busy || pressed;
  const foot = pressed && !words.busy ? "Reading the release on GitHub…" : words.foot;

  return (
    <div
      className={`install-status ${look.tone}${look.dashed ? " dashed" : ""}${compact ? " compact" : ""}`}
      role="status"
      aria-live="polite"
      aria-busy={working ? "true" : undefined}
    >
      <span className="ic">
        <Icon look={words.look} />
      </span>
      <div>
        <b>{words.heading}</b>
        {!compact && <div className="sub">{words.sub}</div>}
        {foot !== undefined && <div className="ft">{foot}</div>}
        {((words.link && !compact) || words.check) && (
          <div className="ac">
            {words.link && !compact && install.buildUrl !== undefined && (
              <a href={install.buildUrl} target="_blank" rel="noreferrer">
                Open the build on GitHub ↗
              </a>
            )}
            {words.check &&
              (working ? (
                <button type="button" className="install-check" disabled aria-busy="true">
                  <span className="spinner" aria-hidden="true" />
                  Checking…
                </button>
              ) : (
                <button
                  type="button"
                  className="install-check primary"
                  disabled={!canPress || onCheck === undefined || target === undefined}
                  onClick={() => {
                    if (target === undefined) return;
                    setPressed(true);
                    onCheck?.(target);
                  }}
                >
                  Check again
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
