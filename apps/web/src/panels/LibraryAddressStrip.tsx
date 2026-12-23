import type { LibraryAddressView } from "@parks-and-recs/core";
import { useState } from "react";

export interface LibraryAddressStripProps {
  /** What the office said; undefined until it answers. */
  readonly view: LibraryAddressView | undefined;
  /** Makes a new address. Called only after the owner confirms. */
  readonly onReplace: () => void;
}

const WORDS = {
  waiting: "Reading the library address...",
  "needs-sharing": "The library address needs sharing: connect this computer to your relay first.",
  unavailable: "The library address is not available right now. The relay did not answer.",
} as const;

/**
 * A quiet strip at the top of Details: the library address, Copy, and Replace address. Replacing asks first,
 * because the old address stops working at once.
 */
export function LibraryAddressStrip({ view, onReplace }: LibraryAddressStripProps) {
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const address = view?.state === "ready" ? view.address : undefined;
  return (
    <div className="library-address" aria-label="Library address">
      {address === undefined ? (
        <p className="quiet">
          {view === undefined
            ? WORDS.waiting
            : view.state === "needs-sharing"
              ? WORDS["needs-sharing"]
              : WORDS.unavailable}
        </p>
      ) : (
        <>
          <span className="library-address-label">Library address</span>
          <code className="library-address-url">{address}</code>
          <button
            type="button"
            className="agent-link"
            onClick={() => {
              void navigator.clipboard.writeText(address).then(() => {
                setCopied(true);
              });
            }}
          >
            Copy
          </button>
          <button
            type="button"
            className="agent-link"
            onClick={() => {
              setAsking(true);
            }}
          >
            Replace address
          </button>
          {copied && (
            <span role="status" className="library-address-said">
              Copied
            </span>
          )}
        </>
      )}
      {asking && (
        <div className="library-address-ask" role="alertdialog" aria-label="Replace the library address?">
          <p>
            The old address stops working at once. Every cloud project must paste the new line before its
            threads can read the library again.
          </p>
          <button
            type="button"
            className="editor-small"
            onClick={() => {
              setAsking(false);
              setCopied(false);
              onReplace();
            }}
          >
            Replace it
          </button>
          <button
            type="button"
            className="editor-small"
            onClick={() => {
              setAsking(false);
            }}
          >
            Keep this one
          </button>
        </div>
      )}
    </div>
  );
}
