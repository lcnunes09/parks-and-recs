/**
 * "A new version is ready" (say-when-pr-checks-unread): a quiet status that floats at the top of the page, with an
 * outlined Reload pill. The page never reloads by itself, because a reload would lose a half-typed chat message or an
 * open card. It takes no focus, has no Dismiss (it stays true until the reload), and is not part of Needs you.
 */
export function NewVersionNote({
  unsentChat,
  onReload,
}: {
  /** The Chat box holds text that is not sent yet; the note then says a reload loses it. */
  readonly unsentChat: boolean;
  readonly onReload: () => void;
}) {
  return (
    <div className="new-version" role="status" aria-live="polite">
      <span className="new-version-title">
        <svg
          width="13"
          height="13"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M10 6a4 4 0 1 1-1.2-2.8M10 1.8v2.4H7.6" />
        </svg>
        A new version is ready
      </span>
      <button type="button" className="new-version-reload" onClick={onReload}>
        Reload
      </button>
      {unsentChat && <span className="new-version-sub">Your unsent chat message will be lost.</span>}
    </div>
  );
}
