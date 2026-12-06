/** The office's port when OFFICE_PORT is not set: the same default as the office server. */
export const DEFAULT_PORT = 4317;

/**
 * The office's port from OFFICE_PORT, the setting the office server itself reads. A value the server would refuse
 * (not a whole number from 1024 to 65535) falls back to the default, so the updater never prints a broken address.
 */
export function officePort(env: Readonly<Record<string, string | undefined>>): number {
  const raw = env.OFFICE_PORT;
  const port = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(port) && port >= 1024 && port <= 65_535 ? port : DEFAULT_PORT;
}

/**
 * The last line of update, restart and rollback: the plain address on this computer, never the key. Update logs
 * get pasted into chats and issues, so only `office:open` (parks-open) prints the private link.
 */
export function addressLine(env: Readonly<Record<string, string | undefined>>): string {
  return `Your office: http://localhost:${String(officePort(env))}/. New browser? Run parks-open.`;
}
