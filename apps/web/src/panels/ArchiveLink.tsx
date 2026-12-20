/**
 * The one quiet line the left column keeps for the Archive (clear-stale-approvals, drawing section 14.1): the last
 * line inside the scrolling Threads area, so it adds no height to the fixed-height column. It opens the Archive
 * page, and nothing is drawn while the Archive is empty.
 */
export function ArchiveLink({ count, onOpen }: { readonly count: number; readonly onOpen: () => void }) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      className="archive-link"
      aria-label={`Archive, ${String(count)} items. Open the page`}
      onClick={onOpen}
    >
      <span aria-hidden="true">▸</span>
      <span className="archive-link-title">Archive</span>
      <span className="archive-count">{count}</span>
    </button>
  );
}
