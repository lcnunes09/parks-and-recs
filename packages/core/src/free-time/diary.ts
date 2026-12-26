import { FREE_TIME } from "./config.ts";
import type { Category } from "./categories.ts";

/**
 * One agent's short diary: the cleaned activity, never the model's raw answer or the prompt. Repeats merge by
 * the normalised label; the oldest entries drop out past the limit. The diary only goes back to the local model.
 */
export interface DiaryEntry {
  readonly label: string;
  /** The label with case and punctuation removed, the merge key. */
  readonly key: string;
  readonly category: Category;
  readonly count: number;
  readonly firstAt: number;
  readonly lastAt: number;
}

export type Diary = readonly DiaryEntry[];
export const EMPTY_DIARY: Diary = [];

export function normaliseLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const diaryHas = (diary: Diary, label: string): boolean =>
  diary.some((entry) => entry.key === normaliseLabel(label));

export function addToDiary(
  diary: Diary,
  activity: { readonly label: string; readonly category: Category },
  now: number,
): Diary {
  const key = normaliseLabel(activity.label);
  if (key === "") return diary;
  const found = diary.find((entry) => entry.key === key);
  const next = found
    ? diary.map((entry) => (entry === found ? { ...entry, count: entry.count + 1, lastAt: now } : entry))
    : [
        ...diary,
        { label: activity.label, key, category: activity.category, count: 1, firstAt: now, lastAt: now },
      ];
  // Oldest by last mention first, so the entries kept are the most recent.
  return [...next].sort((a, b) => a.lastAt - b.lastAt).slice(-FREE_TIME.diaryKept);
}

export const clearDiary = (_diary: Diary): Diary => EMPTY_DIARY;

/** What the prompt may say about the past: labels only, the last five and up to three most repeated. */
export function diarySummary(diary: Diary): {
  readonly recent: readonly string[];
  readonly favourites: readonly string[];
} {
  const byTime = [...diary].sort((a, b) => b.lastAt - a.lastAt);
  const recent = byTime.slice(0, FREE_TIME.diaryRecent).map((entry) => entry.label);
  const favourites = [...diary]
    .filter((entry) => entry.count > 1)
    .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
    .slice(0, FREE_TIME.diaryFavourites)
    .map((entry) => entry.label);
  return { recent, favourites };
}
