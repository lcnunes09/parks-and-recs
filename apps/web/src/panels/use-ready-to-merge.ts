import type { PullRequestReading } from "@parks-and-recs/core";
import { useEffect, useRef, useState } from "react";
import { hasNewArrival, nextReadyList, type ReadyListEntry } from "../office-model/index.ts";

export interface ReadyToMerge {
  /** Ready pull requests (newest first), then any just merged; empty when GitHub cannot be trusted. */
  readonly list: readonly ReadyListEntry[];
  /** Goes up by one each time a pull request newly becomes ready, so the pill can pulse once. */
  readonly pulse: number;
}

/**
 * The ready-to-merge list for the top bar (spec: ready-to-merge-pill). Each new reading from GitHub gives the next
 * list: a merge is shown once as "Merged", then dropped. Nothing is stored on disk. The first trusted reading never
 * pulses (what was already ready when the office opened is not news), and a reading that cannot be trusted clears
 * the list and forgets what was known, so numbers never outlive their reading.
 */
export function useReadyToMerge(reading: PullRequestReading): ReadyToMerge {
  const [state, setState] = useState<ReadyToMerge>(() => ({
    list: nextReadyList([], reading),
    pulse: 0,
  }));
  const known = useRef<ReadonlySet<string> | undefined>(undefined);
  const latest = useRef(state.list);
  const first = useRef(true);

  useEffect(() => {
    // The first render already built its list from this reading; only learn what was ready, without a pulse.
    const next =
      first.current && reading.status === "connected"
        ? latest.current
        : nextReadyList(latest.current, reading);
    first.current = false;
    latest.current = next;
    const arrived = reading.status === "connected" && hasNewArrival(known.current, next);
    known.current =
      reading.status === "connected"
        ? new Set(next.filter((entry) => !entry.merged).map((entry) => entry.key))
        : undefined;
    setState((before) => ({ list: next, pulse: arrived ? before.pulse + 1 : before.pulse }));
  }, [reading]);

  return state;
}
