import type { AgentEvent } from "@parks-and-recs/core";

/** "recorded" for a new note; "duplicate" when a note with the same id is already in the history. */
export type AppendResult = "recorded" | "duplicate";

/**
 * The office's history: append-only and the single source of truth. Everything else (live states,
 * windows) is rebuilt from it. HTTP code depends on this interface, never on SQLite (Dependency Inversion).
 */
export interface EventLog {
  append(event: AgentEvent, receivedAt: Date): AppendResult;
  /** Every recorded note, in the order it arrived. */
  replay(): Iterable<AgentEvent>;
  /** True when the history can be read right now; used by the health check. */
  isReadable(): boolean;
  close(): void;
}
