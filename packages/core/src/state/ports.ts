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
}

export interface Roster {
  agents(): readonly RosterAgent[];
}
