import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHARE,
  FOLDED_ROW,
  OPEN_MIN,
  SHARE_MAX,
  SHARE_MIN,
  THREADS_MIN,
  columnSizes,
  shareFor,
} from "./left-column-sizes.ts";

/** What the parts under the summary line can share, in pixels. */
const COLUMN = 600;
/** The room Threads and the open part split: the column without the folded row. */
const ROOM = COLUMN - FOLDED_ROW;

describe("columnSizes: how the fixed-height left column shares its height", () => {
  it("uses the numbers of the spec: 60 / 40 to start, 110 / 170 / 100 pixel smallest sizes, 44 pixel rows", () => {
    expect(DEFAULT_SHARE).toBe(0.6);
    expect(THREADS_MIN).toBe(110);
    expect(OPEN_MIN).toEqual({ chat: 170, free: 100 });
    expect(FOLDED_ROW).toBe(44);
    expect(SHARE_MIN).toBe(0.1);
    expect(SHARE_MAX).toBe(0.9);
  });

  it("starts at 60 / 40 of the room and the parts add up to the column", () => {
    const sizes = columnSizes({ column: COLUMN, open: "chat", share: DEFAULT_SHARE });
    expect(sizes.threads).toBe(Math.round(ROOM * 0.6));
    expect(sizes.chat).toBe(ROOM - sizes.threads);
    expect(sizes.free).toBe(FOLDED_ROW);
    expect(sizes.threads + sizes.free + sizes.chat).toBe(COLUMN);
    expect(sizes.scrolls).toBe(false);
    expect(sizes.handleVisible).toBe(true);
  });

  it("folds the one that is not open to a single 44 pixel row and keeps the share when they swap", () => {
    const chat = columnSizes({ column: COLUMN, open: "chat", share: 0.65 });
    const free = columnSizes({ column: COLUMN, open: "free", share: 0.65 });
    expect(chat.free).toBe(44);
    expect(free.chat).toBe(44);
    expect(free.threads).toBe(chat.threads);
    expect(free.free).toBe(chat.chat);
  });

  it("does not grow Threads for waiting rows: only the share counts", () => {
    const sizes = columnSizes({ column: COLUMN, open: "chat", share: 0.5 });
    expect(sizes.threads).toBe(Math.round(ROOM * 0.5));
  });

  it("keeps its proportions when the window gets taller", () => {
    const small = columnSizes({ column: 600, open: "chat", share: 0.7 });
    const tall = columnSizes({ column: 1000, open: "chat", share: 0.7 });
    expect(small.threads / (600 - 44)).toBeCloseTo(0.7, 1);
    expect(tall.threads / (1000 - 44)).toBeCloseTo(0.7, 1);
  });

  it("stops Threads at its smallest size", () => {
    const sizes = columnSizes({ column: 400, open: "chat", share: 0.1 });
    expect(sizes.threads).toBe(THREADS_MIN);
    expect(sizes.limit).toBe("threads");
  });

  it("stops Chat at 170 and Free at 100, and says which part is at its smallest", () => {
    const chat = columnSizes({ column: 480, open: "chat", share: 0.9 });
    expect(chat.chat).toBe(OPEN_MIN.chat);
    expect(chat.threads).toBe(480 - FOLDED_ROW - OPEN_MIN.chat);
    expect(chat.limit).toBe("lower");
    const free = columnSizes({ column: 480, open: "free", share: 0.9 });
    expect(free.free).toBe(OPEN_MIN.free);
    expect(free.limit).toBe("lower");
  });

  it("counts a size within a pixel of a limit as at the limit, whatever fractions the page measured", () => {
    // A share that rounds to a pixel short of the largest Threads still says Chat is at its smallest.
    const near = columnSizes({ column: 600.4, open: "chat", share: 0.9, openMin: 140.6 });
    expect(near.limit).toBe("lower");
    const room = 600 - FOLDED_ROW;
    const shy = columnSizes({ column: 600, open: "chat", share: (room - OPEN_MIN.chat - 0.6) / room });
    expect(shy.threads).toBe(room - OPEN_MIN.chat - 1);
    expect(shy.limit).toBe("lower");
    expect(columnSizes({ column: 600, open: "chat", share: 0.1 }).limit).toBe("threads");
    expect(columnSizes({ column: 600, open: "chat", share: 0.6 }).limit).toBeUndefined();
  });

  it("uses the open part's measured smallest size instead of the spec's number when the page has one", () => {
    const sizes = columnSizes({ column: 480, open: "chat", share: 0.9, openMin: 148 });
    expect(sizes.chat).toBe(148);
    expect(sizes.threads).toBe(480 - FOLDED_ROW - 148);
  });

  it("leaves room for the handle row, and the parts and the handle add up to the column", () => {
    const sizes = columnSizes({ column: COLUMN, open: "chat", share: 0.6, handle: 16 });
    expect(sizes.threads).toBe(Math.round((COLUMN - FOLDED_ROW - 16) * 0.6));
    expect(sizes.threads + 16 + sizes.free + sizes.chat).toBe(COLUMN);
    const phone = columnSizes({ column: COLUMN, open: "chat", share: 0.9, handle: 44 });
    expect(phone.chat).toBe(OPEN_MIN.chat);
    expect(phone.threads + 44 + phone.free + phone.chat).toBe(COLUMN);
  });

  it("clamps a share that is out of range before using it", () => {
    expect(columnSizes({ column: 1000, open: "chat", share: 7 }).share).toBeLessThanOrEqual(SHARE_MAX);
    expect(columnSizes({ column: 1000, open: "chat", share: -1 }).share).toBeGreaterThanOrEqual(SHARE_MIN);
  });

  it("reports the smallest and largest Threads in this window", () => {
    const sizes = columnSizes({ column: 600, open: "chat", share: 0.6 });
    expect(sizes.min).toBe(110);
    expect(sizes.max).toBe(600 - 44 - 170);
    expect(sizes.shareMin).toBeCloseTo(110 / 556, 5);
    expect(sizes.shareMax).toBeCloseTo(386 / 556, 5);
  });

  it("reports the share it really used, so a clamped share is announced truthfully", () => {
    const sizes = columnSizes({ column: 480, open: "chat", share: 0.9 });
    expect(sizes.share).toBeCloseTo(sizes.threads / (480 - FOLDED_ROW), 5);
  });

  it("hides the handle only when the smallest sizes of every part do not fit", () => {
    const smallest = THREADS_MIN + OPEN_MIN.chat + FOLDED_ROW;
    expect(columnSizes({ column: smallest, open: "chat", share: 0.6 })).toMatchObject({
      handleVisible: true,
      scrolls: false,
    });
    const short = columnSizes({ column: smallest - 1, open: "chat", share: 0.6 });
    expect(short.handleVisible).toBe(false);
    expect(short.scrolls).toBe(true);
    expect(short).toMatchObject({ threads: THREADS_MIN, chat: OPEN_MIN.chat, free: FOLDED_ROW });
  });

  it("scrolls the column in a window too short for the floors, with Free open", () => {
    const short = columnSizes({ column: 200, open: "free", share: 0.6 });
    expect(short.scrolls).toBe(true);
    expect(short).toMatchObject({ threads: THREADS_MIN, free: OPEN_MIN.free, chat: FOLDED_ROW });
  });

  describe("shareFor: a pixel height as a share of the room", () => {
    it("turns pixels into a fraction of the room", () => {
      expect(shareFor(300, COLUMN)).toBeCloseTo(300 / ROOM, 5);
    });
    it("is the default when there is no room yet", () => {
      expect(shareFor(300, 0)).toBe(DEFAULT_SHARE);
    });
  });
});
