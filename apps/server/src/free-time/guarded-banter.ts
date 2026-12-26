import type { SaidLine } from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";

/** What the guard needs from the fun desk, and from free-time choices. */
export interface BanterSource {
  banter(request: BanterRequest): Promise<readonly SaidLine[] | undefined>;
}
export interface ChatGuard {
  /** Whether free choice is on (both switches). Off, the guard does nothing. */
  on(): boolean;
  chatRoom(a: string, b: string): boolean;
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
      if (!guard.chatRoom(...pair)) return undefined;
      const lines = await source.banter(request);
      if (lines === undefined) return undefined;
      const kept: SaidLine[] = [];
      for (const line of lines) {
        if (line.source !== "local") {
          kept.push(line);
          continue;
        }
        const text = guard.chatLine(line.text);
        if (text === undefined) continue;
        guard.chatSaid(...pair);
        kept.push({ ...line, text });
      }
      return kept.length === 0 ? undefined : kept;
    },
  };
}
