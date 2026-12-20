import { describe, expect, it } from "vitest";
import { columnSizes, FOLDED_ROW, OPEN_MIN, THREADS_MIN, THREADS_SHARE } from "./left-column-sizes.ts";

/** What the parts under the summary line can share, in pixels. */
const COLUMN = 600;

describe("columnSizes: how the fixed-height left column shares its height", () => {
  it("uses the numbers of the spec: 45% for Threads, 110 / 170 / 100 pixels as smallest sizes, 44 pixel rows", () => {
    expect(THREADS_SHARE).toBe(0.45);
    expect(THREADS_MIN).toBe(110);
    expect(OPEN_MIN).toEqual({ chat: 170, free: 100 });
    expect(FOLDED_ROW).toBe(44);
  });

  describe("the three heights always fill the column", () => {
    const cases = [
      { column: 900, threadsNeed: 80, waitingNeed: 0 },
      { column: 900, threadsNeed: 2000, waitingNeed: 0 },
      { column: 600, threadsNeed: 300, waitingNeed: 0 },
      { column: 600, threadsNeed: 2000, waitingNeed: 500 },
      { column: 440, threadsNeed: 2000, waitingNeed: 900 },
      { column: 330, threadsNeed: 2000, waitingNeed: 900 },
    ];
    for (const open of ["chat", "free"] as const) {
      it.each(cases)(`with ${open} open: %j`, (input) => {
        const sizes = columnSizes({ ...input, open });
        expect(sizes.scrolls).toBe(false);
        expect(sizes.threads + sizes.free + sizes.chat).toBe(input.column);
        expect(sizes.threads).toBeGreaterThanOrEqual(THREADS_MIN);
        expect(open === "chat" ? sizes.chat : sizes.free).toBeGreaterThanOrEqual(
          open === "chat" ? OPEN_MIN.chat : OPEN_MIN.free,
        );
      });
    }
  });

  it("folds the one that is not open to a single 44 pixel row", () => {
    expect(columnSizes({ column: COLUMN, threadsNeed: 200, waitingNeed: 0, open: "chat" }).free).toBe(44);
    expect(columnSizes({ column: COLUMN, threadsNeed: 200, waitingNeed: 0, open: "free" }).chat).toBe(44);
  });

  it("gives Threads what its rows need when that is small, and the open part the rest", () => {
    const sizes = columnSizes({ column: COLUMN, threadsNeed: 200, waitingNeed: 0, open: "chat" });
    expect(sizes).toEqual({ threads: 200, free: 44, chat: 356, scrolls: false });
  });

  it("never lets Threads grow past 45% of the column when nothing waits", () => {
    const sizes = columnSizes({ column: COLUMN, threadsNeed: 5000, waitingNeed: 0, open: "chat" });
    expect(sizes.threads).toBe(Math.round(COLUMN * THREADS_SHARE));
  });

  it("takes the height the waiting rows need when that is more than 45%", () => {
    const sizes = columnSizes({ column: COLUMN, threadsNeed: 5000, waitingNeed: 380, open: "chat" });
    expect(sizes.threads).toBe(380);
    expect(sizes.chat).toBe(COLUMN - 380 - 44);
  });

  it("keeps 45% when the waiting rows need less than that", () => {
    const sizes = columnSizes({ column: COLUMN, threadsNeed: 5000, waitingNeed: 100, open: "chat" });
    expect(sizes.threads).toBe(Math.round(COLUMN * THREADS_SHARE));
  });

  it("holds Threads back only by the smallest size of the open part and the folded row", () => {
    const chat = columnSizes({ column: 480, threadsNeed: 5000, waitingNeed: 900, open: "chat" });
    expect(chat.chat).toBe(OPEN_MIN.chat);
    expect(chat.threads).toBe(480 - OPEN_MIN.chat - FOLDED_ROW);
    const free = columnSizes({ column: 480, threadsNeed: 5000, waitingNeed: 900, open: "free" });
    expect(free.free).toBe(OPEN_MIN.free);
    expect(free.threads).toBe(480 - OPEN_MIN.free - FOLDED_ROW);
  });

  it("uses the open part's measured smallest size instead of the spec's number when the page has one", () => {
    const sizes = columnSizes({
      column: 480,
      threadsNeed: 5000,
      waitingNeed: 900,
      open: "chat",
      openMin: 148,
    });
    expect(sizes.chat).toBe(148);
    expect(sizes.threads).toBe(480 - 148 - FOLDED_ROW);
  });

  it("never gives Threads less than its own smallest size, even with nothing to show", () => {
    expect(columnSizes({ column: COLUMN, threadsNeed: 10, waitingNeed: 0, open: "chat" }).threads).toBe(
      THREADS_MIN,
    );
  });

  it("says the column scrolls only when the smallest sizes of every part do not fit", () => {
    const smallest = THREADS_MIN + OPEN_MIN.chat + FOLDED_ROW;
    expect(columnSizes({ column: smallest, threadsNeed: 900, waitingNeed: 900, open: "chat" }).scrolls).toBe(
      false,
    );
    const short = columnSizes({ column: smallest - 1, threadsNeed: 900, waitingNeed: 900, open: "chat" });
    expect(short.scrolls).toBe(true);
    expect(short).toMatchObject({ threads: THREADS_MIN, chat: OPEN_MIN.chat, free: FOLDED_ROW });
  });

  it("scrolls the column in a window too short for the floors, with Free open", () => {
    const short = columnSizes({ column: 200, threadsNeed: 900, waitingNeed: 0, open: "free" });
    expect(short.scrolls).toBe(true);
    expect(short).toMatchObject({ threads: THREADS_MIN, free: OPEN_MIN.free, chat: FOLDED_ROW });
  });
});
