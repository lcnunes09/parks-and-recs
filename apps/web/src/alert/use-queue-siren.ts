import { GLANCE_FIRST_SECONDS, glanceLooking, shouldChime, type NeedsYouAlerts } from "@parks-and-recs/core";
import { useEffect, useRef, useState } from "react";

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
  /** The office has sent its first picture. Before that the count is a placeholder, so it is ignored. */
  readonly heard: boolean;
  readonly settings: NeedsYouAlerts;
  readonly clock?: () => number;
  /** Plays the chime; replaced in tests. */
  readonly play?: () => void;
}

/**
 * What the page adds to the siren lamp: whether her avatar is looking at the screen (about 20 seconds when asks
 * first wait, then a few seconds each minute) and the optional chime on a rise. The timing is this window's own,
 * from the moment it saw the count leave 0; nothing is stored or sent. A page load is not news: asks already
 * waiting at the first reading neither chime nor make her stare, she just glances at the next minute.
 * `glancing` is its own state, so the page draws again only when it changes, not every second.
 */
export function useQueueSiren({
  count,
  heard,
  settings,
  clock = Date.now,
  play = playChime,
}: QueueSirenInput): {
  readonly glancing: boolean;
} {
  const [glancing, setGlancing] = useState(false);
  const before = useRef<number | undefined>(undefined);
  const first = useRef(true);
  const latest = useRef({ settings, play });
  latest.current = { settings, play };
  const waiting = heard && count > 0;

  useEffect(() => {
    if (!heard) return;
    if (shouldChime({ before: before.current, now: count, settings: latest.current.settings, at: clock() })) {
      latest.current.play();
    }
    before.current = count;
  }, [count, heard, clock]);

  useEffect(() => {
    if (!waiting) {
      // The first picture showed nothing waiting: whatever comes next is news.
      if (heard) first.current = false;
      setGlancing(false);
      return;
    }
    // Asks that were already waiting when the page opened count as having waited past the first look.
    const start = first.current ? clock() - GLANCE_FIRST_SECONDS * 1000 : clock();
    first.current = false;
    const update = () => {
      setGlancing(glanceLooking(clock() - start));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [waiting, heard, clock]);

  return { glancing };
}
