import { glanceLooking, shouldChime, type NeedsYouAlerts } from "@parks-and-recs/core";
import { useEffect, useRef, useState } from "react";
import { waitingSince } from "../office-model/index.ts";

/** One soft, short two-note chime. Silent where the browser has no audio (and until the page has been used). */
export function playChime(): void {
  const Audio = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (Audio === undefined) return;
  try {
    const context = new Audio();
    const start = context.currentTime;
    [660, 880].forEach((hz, i) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.08, start + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.18 + 0.4);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start + i * 0.18);
      oscillator.stop(start + i * 0.18 + 0.45);
    });
    window.setTimeout(() => void context.close(), 1500);
  } catch {
    // A browser that refuses audio stays silent; the siren is a light first.
  }
}

export interface QueueSirenInput {
  /** The Needs you count, the one number everything reads. */
  readonly count: number;
  readonly settings: NeedsYouAlerts;
  readonly clock?: () => number;
  /** Plays the chime; replaced in tests. */
  readonly play?: () => void;
}

/**
 * What the page adds to the siren lamp: whether her avatar is looking at the screen (about 20 seconds when asks
 * first wait, then a few seconds each minute) and the optional chime on a rise. The timing is this window's own,
 * from the moment it saw the count leave 0; nothing is stored or sent.
 */
export function useQueueSiren({ count, settings, clock = Date.now, play = playChime }: QueueSirenInput): {
  readonly glancing: boolean;
} {
  const [since, setSince] = useState<number | undefined>(() => waitingSince(undefined, count, clock()));
  // Only a once-a-second nudge to draw again, so the glance starts and ends on time.
  const [, setTick] = useState(0);
  const before = useRef<number | undefined>(undefined);
  const latest = useRef({ settings, play });
  latest.current = { settings, play };

  useEffect(() => {
    setSince((was) => waitingSince(was, count, clock()));
  }, [count, clock]);

  useEffect(() => {
    if (shouldChime({ before: before.current, now: count, settings: latest.current.settings, at: clock() })) {
      latest.current.play();
    }
    before.current = count;
  }, [count, clock]);

  useEffect(() => {
    if (count <= 0) return;
    const timer = setInterval(() => {
      setTick((n) => n + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [count]);

  return { glancing: count > 0 && since !== undefined && glanceLooking(clock() - since) };
}
