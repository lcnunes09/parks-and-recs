import type { ConnectionStatus } from "../live/office-connection.ts";

/** Shown while the office is away; it disappears by itself once the office is back. */
export function OfflineBanner({ status }: { readonly status: ConnectionStatus }) {
  if (status !== "offline") return null;
  return (
    <div className="offline" role="alert">
      The office is offline, reconnecting…
    </div>
  );
}
