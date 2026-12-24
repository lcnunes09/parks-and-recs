import type { LibraryAddressView } from "@parks-and-recs/core";
import { useEffect, useRef, useState } from "react";

export interface LibraryAddressStripProps {
  /** What the office said; undefined until it answers. */
  readonly view: LibraryAddressView | undefined;
  /** How many agents are shared with all projects. */
  readonly shared: number;
  /** Makes a new address. Called only after the owner confirms. */
  readonly onReplace: () => void;
}

/** The first four characters of the address word, then dots: the page never shows the whole address. */
export function maskedWord(address: string): string {
  const word = address.split("/").at(-1) ?? "";
  return `${word.slice(0, 4)}••••••`;
}

/**
 * A quiet strip at the top of Details: "Shared library", how many agents it holds, the masked address, Copy and
 * Replace address. Replacing asks first, on a card of its own, because the old address stops working at once. Copy
 * puts the whole address on the clipboard; it is never drawn in full.
 */
export function LibraryAddressStrip({ view, shared, onReplace }: LibraryAddressStripProps) {
  const [copied, setCopied] = useState<"yes" | "no" | undefined>();
  const [asking, setAsking] = useState(false);
  const askRef = useRef<HTMLDivElement>(null);
  const replaceRef = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  // Opening the question moves focus onto its card; closing it puts focus back on the button that opened it.
  useEffect(() => {
    if (asking) askRef.current?.focus();
    else if (wasAsking.current) replaceRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);
  const address = view?.state === "ready" ? view.address : undefined;
  return (
    <div className="library-address-wrap">
      <div className="library-address" aria-label="Library address">
        <b className="library-address-title">Shared library</b>
        {address === undefined ? (
          <span className="quiet">
            {view === undefined
              ? "Reading the library address..."
              : view.state === "needs-sharing"
                ? "The library address needs sharing: connect this computer to your relay first."
                : "The library address is not available right now. The relay did not answer."}
          </span>
        ) : (
          <>
            <span className="library-address-count">
              {`${String(shared)} ${shared === 1 ? "agent" : "agents"} shared`}
            </span>
            <code className="library-address-url">{maskedWord(address)}</code>
            {!asking && (
              <span className="library-address-actions">
                {copied !== undefined && (
                  <span role="status" className="library-address-said">
                    {copied === "yes" ? "Copied" : "Could not copy"}
                  </span>
                )}
                <button
                  type="button"
                  className="agent-link"
                  onClick={() => {
                    void navigator.clipboard.writeText(address).then(
                      () => {
                        setCopied("yes");
                      },
                      () => {
                        setCopied("no");
                      },
                    );
                  }}
                >
                  Copy
                </button>
                <button
                  ref={replaceRef}
                  type="button"
                  className="agent-link"
                  onClick={() => {
                    setAsking(true);
                  }}
                >
                  Replace address
                </button>
              </span>
            )}
          </>
        )}
      </div>
      {asking && (
        <div
          ref={askRef}
          tabIndex={-1}
          className="library-address-ask"
          role="alertdialog"
          aria-labelledby="library-address-ask-title"
        >
          <h3 id="library-address-ask-title">Replace the library address?</h3>
          <p>
            The old address stops working at once. Every cloud project must paste the new line before its
            threads can read the library again. Copy the new line from Connections.
          </p>
          <div className="library-address-ask-buttons">
            <button
              type="button"
              className="library-address-go"
              onClick={() => {
                setAsking(false);
                setCopied(undefined);
                onReplace();
              }}
            >
              Replace address
            </button>
            <button
              type="button"
              className="library-address-keep"
              onClick={() => {
                setAsking(false);
              }}
            >
              Keep the old one
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
