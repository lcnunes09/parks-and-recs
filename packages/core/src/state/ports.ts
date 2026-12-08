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
  /** The model this agent is set to work on, and whether that is its own or the team default. */
  readonly model?: ModelChoice;
  /** A scheduled agent's shifts (each one cloud scheduled task), each with its own model. */
  readonly shifts?: readonly Shift[];
  /** The area of work that is not code this agent handles, such as "Email": its project name when it reports none. */
  readonly area?: string;
  /** True for a hired agent that has sent no note yet: the office shows it as new, never as working or late (new-agents-join-office). */
  readonly newHire?: true;
}

/** A model id as the roster sets it: the agent's (or shift's) own, or the team default. */
export interface ModelChoice {
  readonly id: string;
  readonly source: "agent" | "team-default";
}

/** One shift of a scheduled agent: its name in the office, the scheduled task it runs, and its model. */
export interface Shift {
  readonly name: string;
  readonly task: string;
  readonly model: ModelChoice;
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
  /** The owner's order for giving new threads a teammate (`thread_order` in the team list), when they set one. */
  threadOrder?(): readonly string[];
  /** The most extra teammates hired at once (`max_extras` in the team list); work beyond it waits in view. */
  maxExtras?(): number;
}
