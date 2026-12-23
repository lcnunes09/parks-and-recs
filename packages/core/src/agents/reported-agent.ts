/** A name a thread may report for its library agent: plain, at most 40 characters (shared-agent-library). */
export const REPORTED_AGENT_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/;

/** The highest agent version a thread may report. The hooks and the event schema both use this one number. */
export const MAX_REPORTED_AGENT_VERSION = 1_000_000;

/** The agent a thread says it followed: always a name and a version together, never one alone. */
export interface ReportedAgent {
  readonly name: string;
  readonly version: number;
}

/** `iOS builder@3`: a plain name, an at sign and a whole version. Anything else gives nothing, as a whole. */
export function parseReportedAgent(value: string): ReportedAgent | undefined {
  const at = value.lastIndexOf("@");
  if (at < 1) return undefined;
  const name = value.slice(0, at).trim();
  const digits = value.slice(at + 1).trim();
  if (!REPORTED_AGENT_NAME.test(name) || !/^\d{1,7}$/.test(digits)) return undefined;
  const version = Number(digits);
  return version >= 1 && version <= MAX_REPORTED_AGENT_VERSION ? { name, version } : undefined;
}

/** The key two spellings of an agent's name share: lower case, one space between words. */
export const agentKeyOf = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();
