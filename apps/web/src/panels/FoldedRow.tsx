import type { ReactNode } from "react";

export interface FoldedRowProps {
  /** What a screen reader hears: the title, what is inside and that pressing opens it. */
  readonly label: string;
  /** Pressing anywhere on the row opens the part and folds the other. */
  readonly onOpen: () => void;
  readonly children: ReactNode;
}

/**
 * The one-row form of a part of the left column (fixed-height-left-column): a button 44 pixels tall across the whole
 * column. Free and Chat both fold to this, so they fold, look and behave the same (no duplication). Nothing but a
 * press of the row opens it.
 */
export function FoldedRow({ label, onOpen, children }: FoldedRowProps) {
  return (
    <button type="button" className="folded-row" aria-expanded={false} aria-label={label} onClick={onOpen}>
      {children}
      <span className="chevron" aria-hidden="true">
        ▸
      </span>
    </button>
  );
}
