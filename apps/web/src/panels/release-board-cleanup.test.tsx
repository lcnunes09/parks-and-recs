import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NO_RELEASES,
  parseReleasesView,
  releaseNeedsYou,
  shortHistory,
  type ReleaseEntry,
  type ReleasesView,
} from "../office-model/index.ts";
import type { InstallView } from "../office-model/release-install.ts";
import { ReleaseBoard } from "./ReleaseBoard.tsx";
import { ReleaseCard, SETTLED_CARD_MS } from "./ReleaseCard.tsx";

const REPO = "o/parks-and-recs";
const NEXT = "o/next-game";
const NOW = Date.parse("2026-12-20T12:00:00Z");

const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: REPO,
  version: "v0.19.0",
  sha: "a".repeat(40),
  notes: "n",
  state: "ready",
  checks: [],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

const install = (status: InstallView["status"]): InstallView => ({
  tag: "v0.18.0",
  status,
  publishedAt: NOW - 60_000,
  watching: true,
  busy: false,
});

const row = (version: string, at: number, repo = REPO) => ({
  at,
  action: "publish",
  repo,
  version,
  approval: "card",
  result: "published",
  link: `https://github.com/${repo}/releases/tag/${version}`,
});

const view = (change: Partial<ReleasesView> = {}): ReleasesView => ({
  ...NO_RELEASES,
  projects: [REPO, NEXT],
  ...change,
});

const board = (v: ReleasesView) =>
  render(<ReleaseBoard view={v} onReview={vi.fn()} onRelease={vi.fn()} onClose={vi.fn()} now={NOW} />);

describe("the Latest release block", () => {
  const latest = {
    [REPO]: {
      version: "v0.18.0",
      at: NOW - 3_600_000,
      link: `https://github.com/${REPO}/releases/tag/v0.18.0`,
      install: install("ready"),
    },
    [NEXT]: { version: "v0.3.1", at: NOW - 86_400_000 },
  };

  it("shows one block for each project that has a release, with the version, time and link", () => {
    board(view({ latest, computerName: "Home PC" }));
    const group = screen.getByRole("region", { name: "Latest release" });
    const blocks = within(group).getAllByRole("listitem");
    expect(blocks).toHaveLength(2);
    expect(within(blocks[0] as HTMLElement).getByText("v0.18.0")).toBeTruthy();
    expect(within(blocks[0] as HTMLElement).getByText(/^Published /)).toBeTruthy();
    expect(
      within(blocks[0] as HTMLElement)
        .getByRole("link", { name: /Open/ })
        .getAttribute("href"),
    ).toBe(`https://github.com/${REPO}/releases/tag/v0.18.0`);
  });

  it("says the install status in words, not only by an icon", () => {
    for (const [status, words] of [
      ["installed", "Installed"],
      ["ready", "Ready: run parks-update"],
      ["missing", "Did not appear"],
      ["building", "Building the install file"],
    ] as const) {
      const { unmount } = board(
        view({
          latest: { [REPO]: { version: "v0.18.0", at: NOW, install: install(status) } },
          computerName: "Home PC",
        }),
      );
      expect(screen.getByText(`Home PC · ${words}`)).toBeTruthy();
      unmount();
    }
  });

  it("is left out when no project has a release", () => {
    board(view());
    expect(screen.queryByRole("region", { name: "Latest release" })).toBeNull();
    expect(screen.queryByText("Latest release")).toBeNull();
  });

  it("never counts in the waiting number", () => {
    board(view({ latest }));
    expect(screen.queryByText(/\d+ waiting for you/)).toBeNull();
  });
});

describe("empty sections stay out", () => {
  it("a calm board shows Now and nothing else", () => {
    board(view());
    expect(screen.getByText("Nothing waiting for you.")).toBeTruthy();
    for (const name of ["Held", "History", "Latest release", "Unknown thread asked for a release"])
      expect(screen.queryByRole("region", { name })).toBeNull();
    expect(screen.queryByText("Nothing held.")).toBeNull();
    expect(screen.queryByText("No releases yet.")).toBeNull();
  });

  it("shows Held with its count only when something is held", () => {
    board(view({ held: [entry({ id: "h", state: "held" })] }));
    const held = screen.getByRole("region", { name: "Held" });
    expect(within(held).getByRole("button", { name: "Release this now" })).toBeTruthy();
    expect(screen.getByText("1 held")).toBeTruthy();
  });
});

describe("History is short", () => {
  const releases = [
    row("v0.18.0", 8),
    row("v0.17.0", 7),
    row("v0.16.1", 6),
    row("v0.16.0", 5),
    row("v0.15.0", 4),
    row("v0.14.0", 3),
  ];
  const withHistory = (rows = releases) =>
    view({
      history: rows,
      latest: { [REPO]: { version: "v0.18.0", at: 8 } },
    });

  it("leaves the latest out and shows the three before it, newest first", () => {
    const { shown, older } = shortHistory(withHistory());
    expect(shown.map((r) => r.version)).toEqual(["v0.17.0", "v0.16.1", "v0.16.0"]);
    expect(older.map((r) => r.version)).toEqual(["v0.15.0", "v0.14.0"]);
  });

  it("has a Show older (N) button with a text name that opens the rest", () => {
    board(withHistory());
    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(within(history).getByRole("button", { name: "Show older (2)" }));
    expect(within(history).getAllByRole("listitem")).toHaveLength(5);
    expect(within(history).queryByRole("button", { name: /Show older/ })).toBeNull();
  });

  it("has no button for three or fewer", () => {
    board(withHistory(releases.slice(0, 4)));
    expect(screen.queryByRole("button", { name: /Show older/ })).toBeNull();
  });

  it("keeps projects apart: each project's own latest is left out", () => {
    const v = view({
      history: [row("v0.18.0", 9), row("v0.3.1", 8, NEXT), row("v0.17.0", 7), row("v0.3.0", 6, NEXT)],
      latest: { [REPO]: { version: "v0.18.0", at: 9 }, [NEXT]: { version: "v0.3.1", at: 8 } },
    });
    expect(shortHistory(v).shown.map((r) => r.version)).toEqual(["v0.17.0", "v0.3.0"]);
  });
});

describe("the block for a thread the office does not know", () => {
  const held = {
    id: "a",
    repo: REPO,
    version: "v0.19.0",
    thread: "e266f3aaaa",
    role: "release keeper",
    at: NOW - 600_000,
    reason: { code: "never-heard" as const },
  };

  it("reads in plain words with Look at the card and Dismiss", () => {
    board(view({ asked: [held] }));
    const group = screen.getByRole("region", { name: "Unknown thread asked for a release" });
    expect(
      within(group).getByText(
        "A thread asked for a release, but your office has not seen it before. Nothing is released unless you open the card and press Release.",
      ),
    ).toBeTruthy();
    expect(within(group).getByText("Says it is the Release keeper")).toBeTruthy();
    expect(within(group).getByRole("button", { name: "Look at the card" })).toBeTruthy();
    expect(within(group).getByRole("button", { name: "Dismiss" })).toBeTruthy();
  });

  it("never uses the words recognised or opens by itself", () => {
    board(view({ asked: [held] }));
    expect(document.body.textContent).not.toMatch(/recognised|opens by itself/i);
  });
});

describe("reading the office's view", () => {
  const raw = {
    open: [{ ...entry(), settled: { at: NOW, link: "https://github.com/o/r/releases/tag/v0.19.0" } }],
    held: [],
    done: [],
    latest: {
      [REPO]: { version: "v0.18.0", at: NOW, link: "http://example.com/x", install: install("ready") },
      "not a repo": { version: "v1.0.0", at: 1 },
    },
  };

  it("reads latest and settled, dropping odd links and odd keys", () => {
    const parsed = parseReleasesView(raw);
    expect(parsed?.open[0]?.settled).toEqual({
      at: NOW,
      link: "https://github.com/o/r/releases/tag/v0.19.0",
    });
    expect(Object.keys(parsed?.latest ?? {})).toEqual([REPO]);
    const mine = Object.values(parsed?.latest ?? {})[0];
    expect(mine).not.toHaveProperty("link");
    expect(mine?.install?.status).toBe("ready");
  });

  it("does not count a settled card as waiting for you", () => {
    const parsed = parseReleasesView(raw);
    expect(parsed === undefined ? [] : releaseNeedsYou(parsed)).toEqual([]);
  });
});

describe("the Release card of a version that is already out", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const settled = entry({
    settled: { at: NOW - 60_000, link: `https://github.com/${REPO}/releases/tag/v0.19.0` },
  });

  it("drops Release and Not now, reads Already published and offers Open release", () => {
    render(<ReleaseCard entry={settled} onPress={vi.fn()} onClose={vi.fn()} now={NOW} />);
    expect(screen.getAllByText(/Already published/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Release$|Release this|Not now|Check again/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Open release/ }).getAttribute("href")).toBe(
      `https://github.com/${REPO}/releases/tag/v0.19.0`,
    );
  });

  it("closes by itself after ten seconds, asking the office to close it once", () => {
    const onPress = vi.fn();
    const onClose = vi.fn();
    render(<ReleaseCard entry={settled} onPress={onPress} onClose={onClose} now={NOW} />);
    act(() => {
      vi.advanceTimersByTime(SETTLED_CARD_MS - 1);
    });
    expect(onClose).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith({ action: "close-settled", id: "r1" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a redraw does not restart the ten seconds", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ReleaseCard entry={settled} onPress={vi.fn()} onClose={onClose} now={NOW} />,
    );
    act(() => {
      vi.advanceTimersByTime(6_000);
    });
    rerender(<ReleaseCard entry={{ ...settled }} onPress={vi.fn()} onClose={onClose} now={NOW + 1} />);
    act(() => {
      vi.advanceTimersByTime(4_000);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a card of a version that is not out keeps its buttons and never closes by itself", () => {
    const onClose = vi.fn();
    render(<ReleaseCard entry={entry()} onPress={vi.fn()} onClose={onClose} now={NOW} />);
    expect(screen.getByRole("button", { name: /Release/ })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(SETTLED_CARD_MS * 3);
    });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("a settled card on the board", () => {
  it("is not listed as waiting for you and is not counted", () => {
    const settled = entry({ settled: { at: NOW - 60_000 } });
    board(view({ open: [settled] }));
    expect(screen.getByText("Nothing waiting for you.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Review/ })).toBeNull();
    expect(screen.queryByText(/\d+ waiting for you/)).toBeNull();
  });

  it("does not hide a card that still waits, beside a settled one", () => {
    board(view({ open: [entry({ id: "a", settled: { at: NOW } }), entry({ id: "b", version: "v0.20.0" })] }));
    expect(screen.getByText("1 waiting for you")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Review release" })).toHaveLength(1);
  });
});

describe("the header's quiet held count", () => {
  it("adds the versions you held and the requests from unknown threads", () => {
    board(
      view({
        held: [entry({ id: "h", state: "held" })],
        asked: [
          {
            id: "a",
            repo: REPO,
            thread: "t1",
            role: "release keeper",
            at: NOW,
            reason: { code: "never-heard" },
          },
          {
            id: "b",
            repo: REPO,
            thread: "t2",
            role: "release keeper",
            at: NOW,
            reason: { code: "never-heard" },
          },
        ],
      }),
    );
    expect(screen.getByText("3 held")).toBeTruthy();
  });
});
