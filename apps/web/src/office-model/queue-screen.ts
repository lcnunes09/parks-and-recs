import type { ScreenAsk } from "@parks-and-recs/core";
import type { PanelRow, ProjectGroup } from "./thread-panel.ts";

/** The kind of ask in a few words, from the row's own facts. Never the thread's text: the office never reads it. */
export function askKindWords(row: PanelRow): string {
  if (row.ask?.kind === "allow") return "Needs your OK";
  if (row.ask?.kind === "question") return "Has a question";
  if (row.approvalStep !== undefined) return `Approve ${row.approvalStep}`;
  return "Needs you";
}

/**
 * The asks the wall screen can list, in the order Needs you lists them: every row waiting on her, longest wait first,
 * a row with no wait time after those. Only a title and a kind leave this function.
 */
export function screenAsksOf(groups: readonly ProjectGroup[]): ScreenAsk[] {
  return groups
    .flatMap((g) => g.rows)
    .filter((r) => r.phase === "needs")
    .map((r, index) => ({ r, index }))
    .sort((a, b) => (a.r.since ?? Infinity) - (b.r.since ?? Infinity) || a.index - b.index)
    .map(({ r }) => ({
      title: r.titleMissing === true || r.title.trim() === "" ? "Untitled thread" : r.title,
      kind: askKindWords(r),
    }));
}

/**
 * When asks started waiting, as this window saw it: set the moment the count rises from nothing, kept while it stays
 * above nothing, cleared when nothing waits. Nothing is stored; a refreshed window starts counting again.
 */
export function waitingSince(before: number | undefined, count: number, now: number): number | undefined {
  if (count <= 0) return undefined;
  return before ?? now;
}
