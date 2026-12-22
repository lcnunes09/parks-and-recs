import type { PullRequestReading, PullRequestRecord } from "@parks-and-recs/core";
import { act, cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextReadyList, type ReadyOwner } from "../office-model/index.ts";
import { ReadyToMergePill } from "./ReadyToMergePill.tsx";
import { useReadyToMerge } from "./use-ready-to-merge.ts";

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const MIN = 60_000;
const REPO = "me/office";
const rec = (number: number, state: PullRequestRecord["state"] = "open"): PullRequestRecord => ({
  repo: REPO,
  number,
  branch: "feat/x",
  state,
  ...(state === "open" ? { health: { merge: "clean" as const, checks: "passing" as const } } : {}),
});
const reading = (
  records: PullRequestRecord[],
  status: PullRequestReading["status"] = "connected",
): PullRequestReading => ({ status, records, checkedAt: NOW - 6 * MIN });
const listOf = (...numbers: number[]) =>
  nextReadyList([], { status: "connected", records: numbers.map((n) => rec(n)) });
const NO_OWNERS = new Map<string, ReadyOwner>();

const pill = (
  list: ReturnType<typeof listOf>,
  extra: Partial<Parameters<typeof ReadyToMergePill>[0]> = {},
) => (
  <ReadyToMergePill
    list={list}
    now={NOW}
    checkedAt={NOW - 6 * MIN}
    phone={false}
    owners={NO_OWNERS}
    pulse={0}
    {...extra}
  />
);

describe("ReadyToMergePill (ready-to-merge-pill 2.2, 2.3)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is not there at all when nothing is ready", () => {
    const { container } = render(pill([]));
    expect(container.firstChild).toBeNull();
  });

  it("reads '3 ready to merge' on a computer and '3 ready' on a phone", () => {
    const { rerender } = render(pill(listOf(1, 2, 3)));
    expect(screen.getByRole("button", { name: /3 ready to merge/ })).toBeDefined();
    rerender(pill(listOf(1, 2, 3), { phone: true }));
    expect(screen.getByRole("button", { name: /3 ready/ }).textContent).toContain("3 ready");
    expect(screen.queryByText(/ready to merge/)).toBeNull();
  });

  it("opens a short list: thread title or Pull request N, repository, read N min ago, GitHub link", () => {
    const owners = new Map<string, ReadyOwner>([
      [`${REPO}#3`, { title: "Fix main typecheck", thread: "https://claude.ai/thread/3" }],
    ]);
    render(pill(listOf(1, 3), { owners }));
    const button = screen.getByRole("button", { name: /2 ready to merge/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const list = document.getElementById(button.getAttribute("aria-controls") ?? "") as HTMLElement;
    expect(within(list).getByText("2 pull requests")).toBeDefined();
    expect(within(list).getByText("Fix main typecheck")).toBeDefined();
    expect(within(list).getByText("Pull request 1")).toBeDefined();
    expect(within(list).getAllByText(REPO)).toHaveLength(2);
    expect(within(list).getAllByText("read 6 min ago")).toHaveLength(2);
    const links = within(list).getAllByRole("link", { name: /Open on GitHub/ });
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      `https://github.com/${REPO}/pull/3`,
      `https://github.com/${REPO}/pull/1`,
    ]);
    for (const a of links) expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    expect(within(list).getByRole("link", { name: "Fix main typecheck" }).getAttribute("href")).toBe(
      "https://claude.ai/thread/3",
    );
  });

  it("says plainly what the office can and cannot know", () => {
    render(pill(listOf(1)));
    fireEvent.click(screen.getByRole("button", { name: /ready to merge/ }));
    expect(screen.getByText(/only pull requests it has read from GitHub/)).toBeDefined();
    expect(screen.getByText(/can take a few minutes/)).toBeDefined();
  });

  it("shows four of eight, then '+4 more' reveals the rest", () => {
    render(pill(listOf(1, 2, 3, 4, 5, 6, 7, 8)));
    fireEvent.click(screen.getByRole("button", { name: /8 ready to merge/ }));
    expect(screen.getAllByRole("link", { name: /Open on GitHub/ })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "+4 more" }));
    expect(screen.getAllByRole("link", { name: /Open on GitHub/ })).toHaveLength(8);
    expect(screen.queryByRole("button", { name: /more/ })).toBeNull();
  });

  it("closes on Escape and returns focus to the pill", () => {
    render(pill(listOf(1)));
    const button = screen.getByRole("button", { name: /ready to merge/ });
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("closes when you press outside it", () => {
    render(
      <div>
        <p>elsewhere</p>
        {pill(listOf(1))}
      </div>,
    );
    const button = screen.getByRole("button", { name: /ready to merge/ });
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByText("elsewhere"));
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows Merged on an entry that was just merged, and does not count it", () => {
    const first = listOf(1, 2);
    const merged = nextReadyList(first, {
      status: "connected",
      records: [rec(1, "merged"), rec(2)],
    });
    render(pill(merged));
    const button = screen.getByRole("button", { name: /1 ready to merge/ });
    fireEvent.click(button);
    expect(screen.getByText("Merged")).toBeDefined();
    expect(screen.getByText("1 pull request")).toBeDefined();
  });

  it("stays while only a merged one remains, reading Merged, then goes with the next reading", () => {
    const merged = nextReadyList(listOf(1), { status: "connected", records: [rec(1, "merged")] });
    const { container, rerender } = render(pill(merged));
    expect(screen.getByRole("button", { name: /Merged/ })).toBeDefined();
    rerender(pill(nextReadyList(merged, { status: "connected", records: [rec(1, "merged")] })));
    expect(container.firstChild).toBeNull();
  });

  it("pulses once, softly, with no live region, and the class goes when the animation ends", () => {
    const { container, rerender } = render(pill(listOf(1), { pulse: 0 }));
    const button = screen.getByRole("button", { name: /ready to merge/ });
    expect(button.className).not.toContain("pulse");
    rerender(pill(listOf(1, 2), { pulse: 1 }));
    expect(button.className).toContain("pulse");
    // The class is cleared when the animation ends, or by the backstop timer where no end event comes.
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(button.className).not.toContain("pulse");
    expect(container.querySelector("[aria-live]")).toBeNull();
    expect(container.querySelector('[role="status"],[role="alert"]')).toBeNull();
  });
});

describe("useReadyToMerge (2.4, 2.5, 1.3)", () => {
  const run = (initial: PullRequestReading) =>
    renderHook(({ r }) => useReadyToMerge(r), { initialProps: { r: initial } });

  it("does not pulse on the first reading", () => {
    const { result } = run(reading([rec(1), rec(2)]));
    expect(result.current.list).toHaveLength(2);
    expect(result.current.pulse).toBe(0);
  });

  it("pulses once when a pull request newly becomes ready", () => {
    const { result, rerender } = run(reading([rec(1)]));
    act(() => {
      rerender({ r: reading([rec(1), rec(2)]) });
    });
    expect(result.current.pulse).toBe(1);
    act(() => {
      rerender({ r: reading([rec(1), rec(2)]) });
    });
    expect(result.current.pulse).toBe(1);
  });

  it("does not pulse when an old reading comes back with the same ones, then again with new ones it does", () => {
    const { result, rerender } = run(reading([rec(1)]));
    act(() => {
      rerender({ r: reading([rec(1)], "old") });
    });
    expect(result.current.list).toEqual([]);
    act(() => {
      rerender({ r: reading([rec(1)]) });
    });
    expect(result.current.pulse).toBe(0);
  });

  it("keeps Merged for one reading only, and is empty when GitHub cannot be read", () => {
    const { result, rerender } = run(reading([rec(1), rec(2)]));
    act(() => {
      rerender({ r: reading([rec(1, "merged"), rec(2)]) });
    });
    expect(result.current.list.map((e) => [e.number, e.merged])).toEqual([
      [2, false],
      [1, true],
    ]);
    act(() => {
      rerender({ r: reading([rec(1, "merged"), rec(2)]) });
    });
    expect(result.current.list.map((e) => e.number)).toEqual([2]);
    act(() => {
      rerender({ r: reading([rec(2)], "not_connected") });
    });
    expect(result.current.list).toEqual([]);
  });
});

describe("N not read in the Ready to merge list (say-when-pr-checks-unread)", () => {
  const open = (extra: Partial<Parameters<typeof ReadyToMergePill>[0]> = {}) => {
    render(pill(listOf(1, 2), extra));
    fireEvent.click(screen.getByRole("button", { name: /ready to merge/ }));
  };

  it("ends the list with a plain '1 not read' line when one was not read and some are ready", () => {
    open({ notRead: 1 });
    const note = screen.getByText("1 not read");
    expect(note.closest("a, button")).toBeNull();
    expect(note.parentElement?.querySelector("svg")).not.toBeNull();
  });

  it("says nothing when everything was read", () => {
    open({ notRead: 0 });
    expect(screen.queryByText(/not read/)).toBeNull();
    cleanup();
    open();
    expect(screen.queryByText(/not read/)).toBeNull();
  });

  it("keeps the pill hidden when nothing is ready, even if some were not read", () => {
    const { container } = render(pill([], { notRead: 3 }));
    expect(container.firstChild).toBeNull();
  });
});
