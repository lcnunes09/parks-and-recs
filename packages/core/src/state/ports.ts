/**
 * The engine depends on these small interfaces, not on Date.now() or a file
 * (Dependency Inversion). Tests pass fakes; the server will pass real ones.
 */
export interface Clock {
  now(): Date;
}

export interface RosterAgent {
  readonly id: string;
  /** Scheduled agents (like the Inbox Manager) start clocked out between shifts. */
  readonly scheduled: boolean;
  /** What kind of worker this is, for example "claude-code-subagent". Optional for older callers. */
  readonly kind?: string;
  /** The agent's personal name, for example "Kenji". */
  readonly name?: string;
  /** The agent's job, for example "QA tester". */
  readonly title?: string;
  /** One line about what the agent does. */
  readonly role?: string;
  readonly look?: AgentLook;
  /** Up to three personal items on the agent's desk. */
  readonly desk?: readonly string[];
  /** The definition file named in the roster, such as "team/agents/builder.md". */
  readonly definition?: string;
  /** Steps that wait for the owner's sign-off, such as "merge-to-main". */
  readonly signOff?: readonly string[];
}

/** How an agent's character looks. Colours are plain hex values; every field is optional. */
export interface AgentLook {
  readonly skin?: string;
  readonly hair?: string;
  readonly style?: string;
  readonly accessory?: string;
  readonly shirt?: string;
}

export interface Roster {
  agents(): readonly RosterAgent[];
}
