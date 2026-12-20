import type { AgentEvent } from "../events/index.ts";
import {
  applyEvent,
  emptyEngineState,
  waitingFrom,
  type Clock,
  type EngineState,
  type Roster,
  type WaitingThread,
} from "../state/index.ts";
import type { PullRequestRecord } from "./pull-requests.ts";
import { chatRowsFrom, loneRowsFrom, type ChatRow, type LoneRow } from "./features.ts";

/** What the Threads views need beyond the team list: threads with no feature, and threads waiting in line. */
export interface ThreadBoard {
  /** Open threads that belong to no feature, each a one-step row. */
  readonly lone: readonly LoneRow[];
  /** Threads waiting for a teammate with their role, oldest first (first in line first). */
  readonly waiting: readonly WaitingThread[];
  /** The project's own chats: not work threads, so they never ask for a role (absent when there are none). */
  readonly chats?: readonly ChatRow[];
}

/** Both lists from one engine state, so they always agree with the team list. */
export function threadBoardFrom(
  engine: EngineState,
  clock: Clock,
  roster: Roster,
  names: ReadonlyMap<string, string> = new Map(),
  records: readonly PullRequestRecord[] = [],
): ThreadBoard {
  const chats = chatRowsFrom(engine, clock);
  return {
    lone: loneRowsFrom(engine, clock, roster, names, records),
    waiting: waitingFrom(engine, clock, roster),
    ...(chats.length > 0 ? { chats } : {}),
  };
}

/** The same answer from a list of notes, for tests and replays. */
export function deriveThreadBoard(events: Iterable<AgentEvent>, clock: Clock, roster: Roster): ThreadBoard {
  let engine = emptyEngineState();
  for (const event of events) engine = applyEvent(engine, event);
  return threadBoardFrom(engine, clock, roster);
}
