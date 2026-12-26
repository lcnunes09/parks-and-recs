import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import { addToDiary, clearDiary, diaryHas, diarySummary, EMPTY_DIARY, normaliseLabel } from "./diary.ts";

const at = (minutes: number) => minutes * 60_000;

describe("diary", () => {
  it("normalises labels so repeats merge", () => {
    expect(normaliseLabel("  Feed the DUCKS!! ")).toBe("feed the ducks");
  });

  it("adds a new entry with a count of one", () => {
    const diary = addToDiary(EMPTY_DIARY, { label: "Feed the ducks", category: "walk" }, at(1));
    expect(diary).toEqual([
      {
        label: "Feed the ducks",
        key: "feed the ducks",
        category: "walk",
        count: 1,
        firstAt: at(1),
        lastAt: at(1),
      },
    ]);
  });

  it("merges repeats: counts them and updates the time", () => {
    let diary = addToDiary(EMPTY_DIARY, { label: "Feed the ducks", category: "walk" }, at(1));
    diary = addToDiary(diary, { label: "feed the ducks!", category: "walk" }, at(9));
    expect(diary).toHaveLength(1);
    expect(diary[0]).toMatchObject({ count: 2, firstAt: at(1), lastAt: at(9) });
  });

  it("keeps at most 20 entries and drops the oldest", () => {
    let diary = EMPTY_DIARY;
    for (let i = 0; i < FREE_TIME.diaryKept + 5; i += 1) {
      diary = addToDiary(diary, { label: `thing ${String(i)}`, category: "other" }, at(i));
    }
    expect(diary).toHaveLength(FREE_TIME.diaryKept);
    expect(diaryHas(diary, "thing 0")).toBe(false);
    expect(diaryHas(diary, `thing ${String(FREE_TIME.diaryKept + 4)}`)).toBe(true);
  });

  it("clearing empties it", () => {
    const diary = addToDiary(EMPTY_DIARY, { label: "nap", category: "rest" }, at(1));
    expect(clearDiary(diary)).toEqual([]);
  });

  it("the prompt summary lists the last five and up to three favourites", () => {
    let diary = EMPTY_DIARY;
    for (let i = 0; i < 8; i += 1)
      diary = addToDiary(diary, { label: `thing ${String(i)}`, category: "other" }, at(i));
    for (const label of [
      "thing 1",
      "thing 1",
      "thing 2",
      "thing 2",
      "thing 3",
      "thing 3",
      "thing 0",
      "thing 0",
    ]) {
      diary = addToDiary(diary, { label, category: "other" }, at(20));
    }
    const summary = diarySummary(diary);
    expect(summary.recent).toHaveLength(5);
    expect(summary.favourites).toHaveLength(3);
    expect(summary.favourites).not.toContain("thing 5");
  });

  it("an empty diary gives an empty summary", () => {
    expect(diarySummary(EMPTY_DIARY)).toEqual({ recent: [], favourites: [] });
  });
});
