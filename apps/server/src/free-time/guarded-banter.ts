import type { SaidLine } from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";

/** What the guard needs from the fun desk, and from free-time choices. */
export interface BanterSource {
  banter(request: BanterRequest): Promise<readonly SaidLine[] | undefined>;
}
export interface ChatGuard {
  /** Whether free choice is on (both switches). Off, the guard does nothing. */
  on(): boolean;
  /** How many more local lines this pair may say now (pair and hour limits together). */
  chatLeft(a: string, b: string): number;
  chatSaid(a: string, b: string): void;
  chatLine(text: string): string | undefined;
}

/**
 * Keeps the chat between free agents calm when the local model writes it (local-free-time-choices): none while
 * the hour's limits are used up, every local line checked again (length, unsuitable, links, commands, paths) and
 * counted. Lines from the paid writer, and everything while free choice is off, pass exactly as before.
 */
export function guardedBanter(source: BanterSource, guard: ChatGuard): BanterSource {
  return {
    async banter(request) {
      const [first, second] = request.speakers;
      const pair = first !== undefined && second !== undefined ? ([first, second] as const) : undefined;
      if (!guard.on() || pair === undefined) return source.banter(request);
      let room = guard.chatLeft(...pair);
      if (room <= 0) return undefined;
      const lines = await source.banter(request);
      if (lines === undefined) return undefined;
      const kept: SaidLine[] = [];
      for (const line of lines) {
        if (line.source !== "local") {
          kept.push(line);
          continue;
        }
        if (room <= 0) continue;
        const text = guard.chatLine(line.text);
        if (text === undefined) continue;
        room -= 1;
        guard.chatSaid(...pair);
        kept.push({ ...line, text });
      }
      return kept.length === 0 ? undefined : kept;
    },
  };
}
