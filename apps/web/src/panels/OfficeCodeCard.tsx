import { useEffect, useRef, useState } from "react";
import type { CodeResult, OfficeCodeView } from "../office-model/index.ts";

/** What the card can ask the office to do. Left out (as in tests), the card only shows its state. */
export interface OfficeCodeActions {
  /** Asks for the code; resolves with it, or null when there is none. Kept only while it is on screen. */
  readonly reveal: () => Promise<string | null>;
  readonly setApproval: (on: boolean) => void;
  /** Your Approve or Refuse on a computer that asked to join. */
  readonly answer: (id: string, answer: "approve" | "refuse") => void;
  readonly make: (what: "new" | "change-keys") => void;
}

export interface OfficeCodeCardProps {
  readonly view: OfficeCodeView;
  readonly actions?: OfficeCodeActions;
  /** What came of the last "Make a new code" or "Change the keys". */
  readonly result?: CodeResult | undefined;
  /** A phone shows the card without Show or Copy: the code is for a computer you sit at. */
  readonly phone?: boolean;
  /** How long Show keeps the code on screen. */
  readonly showMs?: number;
  /** The clipboard, so tests can watch it. */
  readonly clipboard?: Pick<Clipboard, "writeText">;
}

export const SHOW_MS = 30_000;
/** The dots stand for a code, not for its length: a fixed row. */
const DOTS = "•".repeat(24);
const TERMINAL_HINT = "In a terminal in the office folder: npm run office:code";

/**
 * The Office code card in the Control tower (section 9 of the Team Area Threads design). The code is hidden as dots,
 * Show reveals it for 30 seconds, Copy works while it is hidden and leaves it on the clipboard. The page never keeps
 * the code: it is dropped when the time is up, the card closes, or the window goes away.
 */
export function OfficeCodeCard({
  view,
  actions,
  result,
  phone = false,
  showMs = SHOW_MS,
  clipboard,
}: OfficeCodeCardProps) {
  const [shown, setShown] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hide = () => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
    setShown(undefined);
  };
  // A new code or the code going away drops anything on screen; so does leaving the page.
  useEffect(() => {
    hide();
  }, [view.state, result]);
  useEffect(() => hide, []);

  const show = () => {
    void actions?.reveal().then((code) => {
      if (code === null) {
        setNotice("No code to show.");
        return;
      }
      setNotice(undefined);
      setShown(code);
      if (timer.current !== undefined) clearTimeout(timer.current);
      timer.current = setTimeout(hide, showMs);
    });
  };
  const copy = () => {
    void actions?.reveal().then(async (code) => {
      if (code === null) {
        setNotice("No code to copy.");
        return;
      }
      try {
        await (clipboard ?? navigator.clipboard).writeText(code);
        setNotice("Copied. It stays on your clipboard until you copy something else.");
      } catch {
        setNotice("Your browser would not copy it. Press Show and copy it by hand.");
      }
    });
  };

  return (
    <section className="office-code" aria-label="Office code">
      <h3>Office code</h3>
      {view.state === "no-relay" && (
        <p className="lede">
          Your office is not shared with other computers yet. Run setup again and say yes to sharing; then
          this card makes a code that your other computers use to join.
        </p>
      )}
      {view.state === "no-code" && (
        <>
          <p className="lede">
            This office shares, but has no code yet. Make one so a new computer of yours can join.
          </p>
          {actions !== undefined && !phone && (
            <button
              type="button"
              onClick={() => {
                actions.make("new");
              }}
            >
              Make a code
            </button>
          )}
          <p className="hint">{TERMINAL_HINT}</p>
        </>
      )}
      {view.state === "ready" && (
        <>
          <p className="lede">
            A new computer of yours pastes this code during setup to join this office. Treat it like a
            password.
          </p>
          <p className="code-line" aria-live="polite">
            <code aria-label={shown === undefined ? "Code hidden" : "Office code"}>{shown ?? DOTS}</code>
            {!phone && actions !== undefined && (
              <>
                {shown === undefined ? (
                  <button type="button" onClick={show}>
                    Show
                  </button>
                ) : (
                  <button type="button" onClick={hide}>
                    Hide
                  </button>
                )}
                <button type="button" onClick={copy}>
                  Copy
                </button>
              </>
            )}
          </p>
          {shown !== undefined && <p className="hint">It hides again in 30 seconds.</p>}
          <label className="switch-line">
            <input
              type="checkbox"
              role="switch"
              checked={view.approval}
              onChange={(event) => {
                actions?.setApproval(event.target.checked);
              }}
              disabled={actions === undefined}
            />
            <span>Ask me before a computer joins</span>
          </label>
          <p className="hint">
            {view.approval
              ? "A computer with the code waits in Needs you until you approve it."
              : "Off: anyone who has the code joins at once, so keep it private."}
          </p>
          {actions !== undefined && !phone && (
            <p className="code-actions">
              <button
                type="button"
                onClick={() => {
                  actions.make("new");
                }}
              >
                Make a new code
              </button>
              <button
                type="button"
                onClick={() => {
                  actions.make("change-keys");
                }}
              >
                Change the keys
              </button>
            </p>
          )}
          {view.joined.length > 0 && (
            <p className="hint quiet-info">
              Joined without asking: {view.joined.map((j) => j.name).join(", ")}.
            </p>
          )}
        </>
      )}
      {notice !== undefined && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}
      {result !== undefined && (
        <p className="hint" role="status">
          {result.ok
            ? result.what === "new"
              ? "New code made. The old one no longer works."
              : "Keys changed. Your other computers join again with the code."
            : `That did not work${result.why !== undefined ? `: ${result.why}` : ""}. ${TERMINAL_HINT}`}
        </p>
      )}
    </section>
  );
}
