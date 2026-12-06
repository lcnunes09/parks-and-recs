import type { RosterAgent } from "./ports.ts";

/**
 * Cloud work shows as the roster team at their own desks (cloud-work-at-desks). An older reporter still sends a
 * cloud main session as `cloud:<short session id>`; the office counts it as the main-session agent (Sam), so
 * nothing breaks while cloud environments pick up the new hooks.
 */
export const CLOUD_CREW_PREFIX = "cloud:";
/** A cloud session quiet for this long stops counting toward its teammate's status. */
export const CLOUD_QUIET_MS = 30 * 60_000;

/** True for an agent id from an older cloud reporter. */
export function isCloudCrew(agentId: string): boolean {
  return agentId.startsWith(CLOUD_CREW_PREFIX);
}

/** The roster agent that shows main sessions (kind "main-session"), if the roster has one. */
export function mainAgentOf(agents: readonly RosterAgent[]): string | undefined {
  return agents.find((agent) => agent.kind === "main-session")?.id;
}
