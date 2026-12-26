import type { AgentEvent } from "@parks-and-recs/core";
import type { AppendResult } from "../event-log/event-log.ts";
import { RelayCollector, startCollecting, type NotesPage } from "./relay-collector.ts";
import { RelayForwarder, startForwarding } from "./relay-forwarder.ts";
import { RelayListener, type LineHandlers, type LineSocket } from "./relay-listener.ts";
import type { Sharing } from "./sharing.ts";

export interface ConnectRelayDeps {
  /** Present when this office shares with your other computers (one-office); left out, it only collects. */
  readonly sharing?: Sharing;
  /** The office's normal way in for a note. */
  readonly record: (event: AgentEvent) => AppendResult;
  readonly now: () => number;
  /** Tells you something in the office's log. */
  readonly say: (message: string) => void;
  readonly fetchNotes: (after: number) => Promise<NotesPage>;
  readonly send: (notes: object[]) => Promise<void>;
  /** Opens the line the relay says "there is news" on (cloud-status-in-real-time). Left out, the office only asks. */
  readonly openLine?: (handlers: LineHandlers) => LineSocket;
  /** The relay says the hired list changed (new-agents-join-office). */
  readonly onHiresNews?: () => void;
  /** The relay says release requests changed (release-requests). */
  readonly onReleaseRequestsNews?: () => void;
  /** Called when what the Cloud crew panel should say changes (the relay started or stopped refusing). */
  readonly onCloudCrewChange?: () => void;
  /** Takes in a page of notes as one piece of work (see the collector). */
  readonly batch?: (run: () => void) => void;
}

/** The office log's lines when the relay starts and stops refusing. They never contain the key or address. */
export const REFUSED_LINE =
  "The relay refused this office's read key (OFFICE_RELAY_READ_KEY). Cloud work won't show until it matches the relay's READ_KEY. See docs/cloud-crew.md.";
/** News on the line is gathered for this long, so a burst of notes makes one ask. */
export const GATHER_MS = 1_000;
export const LISTENING_LINE = "Listening to the relay for cloud news.";
export const LINE_DROPPED_LINE = "The line to the relay dropped. Asking every few seconds until it is back.";
export const ACCEPTED_AGAIN_LINE = "The relay accepts this office's read key again.";

export interface RelayConnection {
  /** The way in for notes from this computer's hooks: records them, then sends new ones on when sharing. */
  readonly record: (event: AgentEvent) => AppendResult;
  /** True while the relay refuses this office's read key. */
  readonly refused: () => boolean;
  /** True while the line to the relay is open (news arrives on it, so asking can be rare). */
  readonly lineUp: () => boolean;
  stop(): void;
}

/**
 * Wires the office to your relay: always collects (cloud work, and your other computers' work), and when sharing
 * is set up also sends this computer's notes, once it has checked that no other computer uses its name.
 */
export function connectRelay(deps: ConnectRelayDeps): RelayConnection {
  const { sharing } = deps;
  const forwarder = sharing && new RelayForwarder({ sharing, send: deps.send, now: deps.now });
  let listener: RelayListener | undefined;
  const collector = new RelayCollector({
    listening: () => listener?.up === true,
    fetchNotes: deps.fetchNotes,
    record: deps.record,
    now: deps.now,
    ...(deps.batch ? { batch: deps.batch } : {}),
    onRefusedChange: (refused) => {
      deps.say(refused ? REFUSED_LINE : ACCEPTED_AGAIN_LINE);
      deps.onCloudCrewChange?.();
    },
    ...(sharing && forwarder
      ? {
          own: sharing,
          onCaughtUp: () => {
            forwarder.allow();
          },
          onSameName: () => {
            forwarder.refuse();
            deps.say(
              `Another computer already shares as "${sharing.device}". Set OFFICE_DEVICE in office.env to a different name, then restart the office.`,
            );
          },
        }
      : {}),
  });
  const collecting = startCollecting(collector);
  if (deps.openLine) {
    listener = new RelayListener({
      open: deps.openLine,
      // news: ask soon. Up or down: ask now, to catch up on what was missed, or to go back to asking every few seconds.
      onNews: () => {
        collecting.nudge(GATHER_MS);
      },
      ...(deps.onHiresNews !== undefined ? { onHiresNews: deps.onHiresNews } : {}),
      ...(deps.onReleaseRequestsNews !== undefined
        ? { onReleaseRequestsNews: deps.onReleaseRequestsNews }
        : {}),
      onChange: (up) => {
        deps.say(up ? LISTENING_LINE : LINE_DROPPED_LINE);
        collecting.nudge(0);
      },
    });
    listener.start();
  }
  const forwarding = forwarder && startForwarding(forwarder);

  return {
    refused: () => collector.refused,
    lineUp: () => listener?.up === true,
    record: (event) => {
      const result = deps.record(event);
      if (result === "recorded") forwarder?.enqueue(event);
      return result;
    },
    stop() {
      listener?.stop();
      collecting.stop();
      forwarding?.stop();
    },
  };
}
