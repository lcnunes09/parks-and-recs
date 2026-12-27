import { looksLikeSecret } from "../events/secret-detector.ts";
import { looksUnsafe } from "../local-fun/unsafe.ts";
import { FREE_TIME } from "./config.ts";
import { screenWish } from "./wish.ts";

const HOUR = 3_600_000;

/** One line, plain text, at most 100 characters; anything unsuitable, with a link, command or path is dropped. */
export function checkChatLine(text: string): string | undefined {
  const line = text.trim();
  if (line === "" || line.length > FREE_TIME.chatChars || /[\r\n]/.test(line)) return undefined;
  if (looksUnsafe(line) || looksLikeSecret(line) || screenWish(line) === "refuse") return undefined;
  return line;
}

/** When two agents spoke, for the hourly limits. Names only, never the words. */
export type ChatLog = readonly { readonly pair: string; readonly at: number }[];

const pairOf = (a: string, b: string) => [a, b].sort().join("|");
const lastHour = (log: ChatLog, now: number) => log.filter((entry) => now - entry.at < HOUR);

/** True while both limits have room: 12 lines an hour overall and 3 per pair. */
export function chatRoom(log: ChatLog, a: string, b: string, now: number): boolean {
  const recent = lastHour(log, now);
  if (recent.length >= FREE_TIME.chatPerHour) return false;
  return recent.filter((entry) => entry.pair === pairOf(a, b)).length < FREE_TIME.chatPerPair;
}

export const recordChat = (log: ChatLog, a: string, b: string, now: number): ChatLog => [
  ...lastHour(log, now),
  { pair: pairOf(a, b), at: now },
];

/** How many more lines this pair may say now: the smaller of what the pair and the hour still allow. */
export function chatLeft(log: ChatLog, a: string, b: string, now: number): number {
  const recent = lastHour(log, now);
  const pair = recent.filter((entry) => entry.pair === pairOf(a, b)).length;
  return Math.max(0, Math.min(FREE_TIME.chatPerHour - recent.length, FREE_TIME.chatPerPair - pair));
}

/** The overall limit is used up: the chat shows one quiet "paused for this hour" line. */
export const chatPaused = (log: ChatLog, now: number): boolean =>
  lastHour(log, now).length >= FREE_TIME.chatPerHour;

/** When the pause ends (the oldest counted line is an hour old), or nothing while chat is not paused. */
export function chatPausedUntil(log: ChatLog, now: number): number | undefined {
  if (!chatPaused(log, now)) return undefined;
  const oldest = Math.min(...lastHour(log, now).map((entry) => entry.at));
  return oldest + HOUR;
}
