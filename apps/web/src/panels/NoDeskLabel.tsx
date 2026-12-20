/**
 * The small label in the room for threads that work with no desk (show-working-threads-without-desk). It adds no
 * character, does not move, and is not there at zero. Pressing it takes the owner to the first such row.
 */
export function NoDeskLabel({ count, onOpen }: { readonly count: number; readonly onOpen: () => void }) {
  if (count <= 0) return null;
  return (
    <button type="button" className="no-desk-label" onClick={onOpen}>
      {`${String(count)} working, no desk yet`}
    </button>
  );
}
