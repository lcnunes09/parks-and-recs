/**
 * What to call an agent. Agents have a personal name ("Leo") and a job ("Builder"). Every panel and the name tag
 * ask these helpers, so no screen can drift from another.
 */
export interface Named {
  /** The row's title: the job, or a cloud session's name. */
  readonly title: string;
  readonly member: { readonly name?: string; readonly title?: string; readonly role?: string };
}

/** The personal name, else the job title (older rosters have no name). */
export function nameOf(row: Named): string {
  return row.member.name ?? row.title;
}

/** The job in small print beside the name; nothing when the name already is the job, so it is not said twice. */
export function roleOf(row: Named): string | undefined {
  return row.member.name === undefined ? undefined : (row.member.title ?? row.title);
}

/** The card's line under the heading: "Builder · Writes the code". */
export function cardRoleOf(row: Named): string | undefined {
  const parts = [roleOf(row), row.member.role].filter((part) => part !== undefined);
  return parts.length === 0 ? undefined : parts.join(" · ");
}

/** Formats a departed extra teammate id ("extra:nova" -> "Nova", "extra:patch-bot" -> "Patch bot"). */
export function friendlyId(agentId: string): string {
  if (!agentId.startsWith("extra:")) return agentId;
  const raw = agentId.slice("extra:".length).replace(/[-_]+/g, " ").trim();
  if (raw.length === 0) return agentId;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/** For lookups that may miss (an agent that left the roster): the name, else a friendly id. */
export function nameOrId(row: Named | undefined, agentId: string): string {
  return row === undefined ? friendlyId(agentId) : nameOf(row);
}
