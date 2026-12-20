export interface FoldHeaderProps {
  readonly title: string;
  readonly open?: boolean;
  /** Left out, the heading is only its title: no arrow, no count, nothing to press (the drawing's Threads and Chat). */
  readonly onToggle?: () => void;
  /** A number badge after the title; orange when something waits for you. */
  readonly count?: number;
  readonly urgent?: boolean;
  /** What a screen reader says for the badge ("3 new"), when the number alone is not clear. */
  readonly countLabel?: string;
  /** A word shown after the number ("9 new"), for a count that is not self-explanatory when folded. */
  readonly countWord?: string;
  /** Marks the heading button that takes focus after a tap opens its part (Free and Chat take turns). */
  readonly turnHead?: boolean;
}

/**
 * The clickable header of a section in the left column (prototype v4): a chevron, the title and an
 * optional count. One component for every section, so they all fold the same way (no duplication).
 */
export function FoldHeader({
  title,
  open = true,
  onToggle,
  count,
  urgent = false,
  countLabel,
  countWord,
  turnHead = false,
}: FoldHeaderProps) {
  if (onToggle === undefined) {
    return (
      <h2 className="fold-header">
        <span className="fold-title">{title}</span>
      </h2>
    );
  }
  return (
    <h2 className="fold-header">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        {...(turnHead ? { "data-turn-head": true } : {})}
      >
        <span className="chevron" aria-hidden="true">
          {open ? "▾" : "▸"}
        </span>
        {title}
        {count !== undefined && (
          <span
            className={urgent ? "count" : "count calm"}
            {...(countLabel === undefined ? {} : { "aria-label": countLabel })}
          >
            {count}
            {countWord === undefined ? null : ` ${countWord}`}
          </span>
        )}
      </button>
    </h2>
  );
}
