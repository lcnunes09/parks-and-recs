import type { ConnectionState } from "@parks-and-recs/core";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The word for each state. The card pairs it with a shape, so no state depends on colour. */
export const STATE_WORDS: Readonly<Record<ConnectionState, string>> = {
  connected: "Connected",
  "not-connected": "Not connected",
  silent: "Silent",
  "never-heard": "Not heard from yet",
  "not-on-list": "Not on your list",
};

const plural = (n: number, one: string): string => `${String(n)} ${one}${n === 1 ? "" : "s"}`;

/** "Last reported 2 min ago": minutes under an hour, hours under a day, then the weekday and time (local time). */
export function reportedWords(at: number, now: number): string {
  const elapsed = Math.max(0, now - at);
  if (elapsed < MINUTE) return "Last reported just now";
  if (elapsed < HOUR) return `Last reported ${String(Math.floor(elapsed / MINUTE))} min ago`;
  if (elapsed < DAY) return `Last reported ${plural(Math.floor(elapsed / HOUR), "hour")} ago`;
  const when = new Date(at);
  const day = when.toLocaleDateString("en-US", { weekday: "long" });
  const time = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `Last reported ${day} ${time}`;
}

/** "Silent for 3 days": the real count, in hours when under a day. */
export function silentWords(lastHeard: number, now: number): string {
  const elapsed = Math.max(0, now - lastHeard);
  return elapsed < DAY
    ? `Silent for ${plural(Math.floor(elapsed / HOUR), "hour")}`
    : `Silent for ${plural(Math.floor(elapsed / DAY), "day")}`;
}

/** "Used today 9:40 AM", "Used yesterday", then the weekday and time: when a project folder was last used. */
export function usedWords(at: number, now: number): string {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const time = new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (at >= startOfToday) return `Used today ${time}`;
  if (at >= startOfToday - DAY) return "Used yesterday";
  const day = new Date(at).toLocaleDateString("en-US", { weekday: "long" });
  return `Used ${day} ${time}`;
}
