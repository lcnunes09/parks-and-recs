import type { ReleaseHistoryRow } from "./releases.ts";

/** The three reasons besides Published (clean-up-stale-release-cards). */
export type ReasonWord = "Published" | "Replaced" | "Superseded" | "Expired";

export interface HistoryWords {
  /** The word in the chip: it always shows, so colour is never the only signal. */
  readonly chip: ReasonWord;
  /** The line about the version: "v0.23.1 replaced by v0.23.2". */
  readonly line: string;
  /** One quiet sentence under it. Empty for Published. */
  readonly sentence: string;
}

/** The old stop reason a card had, kept after "Stopped with no action for 3 days." */
const EXPIRED = "Stopped with no action for 3 days.";

/** What one History line says, in plain words, for the four reasons (release-board History). */
export function historyWords(row: ReleaseHistoryRow): HistoryWords {
  if (row.closed === undefined) return { chip: "Published", line: row.version, sentence: "" };
  const by = row.byVersion === undefined ? "" : ` by ${row.byVersion}`;
  switch (row.closed) {
    case "replaced":
      return {
        chip: "Replaced",
        line: `${row.version} replaced${by}`,
        sentence: "A newer card took its place.",
      };
    case "superseded":
      return {
        chip: "Superseded",
        line: `${row.version} superseded${by}`,
        sentence: "A newer version went out.",
      };
    case "expired":
      return {
        chip: "Expired",
        line: `${row.version} expired`,
        sentence: row.stopReason === undefined ? EXPIRED : `${EXPIRED} ${row.stopReason}`,
      };
  }
}
