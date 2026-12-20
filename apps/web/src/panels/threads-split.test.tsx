import { fireEvent, render, screen } from "@testing-library/react";
import type { ThreadBoard } from "@parks-and-recs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { ThreadsPanel, type ThreadsPanelProps } from "./ThreadsPanel.tsx";
import { SPLIT_KEY } from "./split-storage.ts";

const NO_THREADS: ThreadBoard = { lone: [], waiting: [] };
const COLUMN = 700;

/** jsdom has no layout, so the column is given a height: 700 pixels shared by the parts. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(COLUMN);
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderPanel(over: Partial<ThreadsPanelProps> = {}) {
  const props: ThreadsPanelProps = {
    rows: [named("builder", "Leo", "Builder", { state: "thinking" })],
    features: [],
    threads: NO_THREADS,
    names: {},
    now: Date.UTC(2026, 11, 20, 12, 0),
    count: 0,
    onSelect: () => undefined,
    onOpenYou: () => undefined,
    ceoLook: CEO_LOOK,
    ...over,
  };
  return render(
    <div>
      <ThreadsPanel {...props} />
    </div>,
  );
}

const handle = () => screen.getByRole("separator", { name: "Resize Threads and Chat" });
const panel = () => screen.getByRole("complementary", { name: "Threads" });
const threadsHeight = () => panel().style.getPropertyValue("--threads-height");

describe("the Threads panel and its split handle", () => {
  it("starts at 60 / 40 of the room and says so", () => {
    renderPanel();
    // Room: 700 - the folded row (44), no handle row in this test (no style sheet).
    expect(threadsHeight()).toBe(`${String(Math.round((COLUMN - 44) * 0.6))}px`);
    expect(handle().getAttribute("aria-valuenow")).toBe("60");
  });

  it("moves with the keyboard and remembers the share on this computer", () => {
    renderPanel();
    const before = Number.parseFloat(threadsHeight());
    fireEvent.keyDown(handle(), { key: "ArrowDown" });
    expect(Number.parseFloat(threadsHeight())).toBe(before + 16);
    expect(localStorage.getItem(SPLIT_KEY)).not.toBeNull();
  });

  it("restores the saved share at the next visit", () => {
    localStorage.setItem(SPLIT_KEY, "70");
    renderPanel();
    expect(threadsHeight()).toBe(`${String(Math.round((COLUMN - 44) * 0.7))}px`);
    expect(handle().getAttribute("aria-valuenow")).toBe("70");
  });

  it("ignores a damaged saved share", () => {
    localStorage.setItem(SPLIT_KEY, "400");
    renderPanel();
    expect(handle().getAttribute("aria-valuenow")).toBe("60");
  });

  it("resets to 60 / 40 on Enter and forgets the saved share", () => {
    localStorage.setItem(SPLIT_KEY, "70");
    renderPanel();
    fireEvent.keyDown(handle(), { key: "Enter" });
    expect(handle().getAttribute("aria-valuenow")).toBe("60");
    expect(localStorage.getItem(SPLIT_KEY)).toBeNull();
  });

  it("keeps the share when Free takes the turn from Chat", () => {
    localStorage.setItem(SPLIT_KEY, "65");
    const { rerender } = renderPanel({ turn: "chat" });
    const chat = threadsHeight();
    rerender(
      <div>
        <ThreadsPanel
          rows={[]}
          features={[]}
          threads={NO_THREADS}
          names={{}}
          now={Date.UTC(2026, 11, 20, 12, 0)}
          count={0}
          onSelect={() => undefined}
          onOpenYou={() => undefined}
          ceoLook={CEO_LOOK}
          turn="free"
        />
      </div>,
    );
    expect(threadsHeight()).toBe(chat);
    expect(handle().textContent).toContain("Free");
  });

  it("does not move when a thread starts waiting on you", () => {
    const { rerender } = renderPanel();
    const before = threadsHeight();
    rerender(
      <div>
        <ThreadsPanel
          rows={[named("builder", "Leo", "Builder", { state: "blocked" })]}
          features={[]}
          threads={NO_THREADS}
          names={{}}
          now={Date.UTC(2026, 11, 20, 12, 0)}
          count={1}
          onSelect={() => undefined}
          onOpenYou={() => undefined}
          ceoLook={CEO_LOOK}
        />
      </div>,
    );
    expect(threadsHeight()).toBe(before);
  });

  it("hides the handle when the window is too short for the smallest sizes", () => {
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
    renderPanel();
    expect(screen.queryByRole("separator", { name: "Resize Threads and Chat" })).toBeNull();
    expect(threadsHeight()).toBe("110px");
  });
});
