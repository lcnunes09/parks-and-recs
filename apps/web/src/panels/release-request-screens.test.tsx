import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  NO_RELEASES,
  type AskedBy,
  type HeldRequest,
  type ReleaseEntry,
  type ReleasesView,
} from "../office-model/index.ts";
import { ReleaseBoard } from "./ReleaseBoard.tsx";
import { ReleaseCard } from "./ReleaseCard.tsx";
import { ReleaseRows } from "./ReleaseRows.tsx";
import { ReleasesTable } from "./ReleasesTable.tsx";

const NOW = new Date(2026, 11, 20, 15, 0).getTime();
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const HOUR = 60 * 60 * 1_000;

const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: "o/parks-and-recs",
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "## New\n- A thing",
  state: "ready",
  checks: [{ id: "main-green", ok: true, reason: "The main line passes its required checks." }],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

const asker = (change: Partial<AskedBy> = {}): AskedBy => ({
  thread: "7f3a91bc22",
  role: "release keeper",
  at: at(20, 10, 41),
  pickedUpAt: at(20, 10, 41) + 6 * HOUR,
  recognised: true,
  threadLink: "https://claude.ai/code/session_abc123",
  version: "v0.17.0",
  ...change,
});

const held = (id: string, change: Partial<HeldRequest> = {}): HeldRequest => ({
  id,
  repo: "o/parks-and-recs",
  version: "v0.17.0",
  thread: `${id}3a91bc22`,
  role: "release keeper",
  at: at(20, 10, 41),
  reason: { code: "never-heard" },
  ...change,
});

const view = (change: Partial<ReleasesView> = {}): ReleasesView => ({
  ...NO_RELEASES,
  projects: ["o/parks-and-recs"],
  ...change,
});

const BANNED = /verified|trusted|authenticated|unauthori[sz]ed|suspicious|blocked|rejected|attacker/i;

describe("the Release card's Asked by block", () => {
  const card = (e: ReleaseEntry) =>
    render(<ReleaseCard entry={e} onPress={vi.fn()} onClose={vi.fn()} now={NOW} />);

  it("says who asked, when, for what and how long it waited, with a link to the thread", () => {
    card(entry({ askedBy: asker() }));
    const block = screen.getByRole("region", { name: "Asked by" });
    expect(within(block).getByText("Rosa · Release keeper")).toBeTruthy();
    expect(within(block).getByRole("link", { name: "Thread" }).getAttribute("href")).toBe(
      "https://claude.ai/code/session_abc123",
    );
    expect(within(block).getByText(/Today 10:41/)).toBeTruthy();
    expect(within(block).getByText("Asked for v0.17.0 · Waited 6 h for your computer")).toBeTruthy();
  });

  it("sits between the title and the version", () => {
    card(entry({ askedBy: asker() }));
    const order = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(order.indexOf("Asked by")).toBeGreaterThanOrEqual(0);
    expect(order.indexOf("Asked by")).toBeLessThan(order.indexOf("Version"));
  });

  it("says any version when none was asked for, and nothing about waiting for five minutes or less", () => {
    const { version: _v, ...none } = asker({ pickedUpAt: at(20, 10, 41) + 5 * 60_000 });
    card(entry({ askedBy: none }));
    expect(screen.getByText("Asked for any version")).toBeTruthy();
    expect(screen.queryByText(/Waited/)).toBeNull();
  });

  it("quotes a line the thread wrote as plain, unchecked text", () => {
    card(entry({ askedBy: asker({ line: "Main is green <b>and</b> the notes are ready." }) }));
    expect(screen.getByText("Said by the thread (not checked):")).toBeTruthy();
    expect(screen.getByText(/“Main is green <b>and<\/b> the notes are ready\.”/)).toBeTruthy();
    expect(document.querySelector("b")).toBeNull();
  });

  it("marks an asker that was not recognised: no teammate, no thread link, a short id and a plain warning", () => {
    card(entry({ askedBy: asker({ recognised: false, threadLink: undefined as never }) }));
    const block = screen.getByRole("region", { name: "Asked by" });
    expect(within(block).getByText("A thread that says it is the Release keeper")).toBeTruthy();
    expect(within(block).getByText("Not recognised")).toBeTruthy();
    expect(within(block).queryByText(/Rosa/)).toBeNull();
    expect(within(block).queryByRole("link")).toBeNull();
    expect(within(block).getByText("7f3a91")).toBeTruthy();
    expect(within(block).queryByText(/7f3a91bc/)).toBeNull();
    expect(block.className).toContain("not-recognised");
    expect(
      within(block).getByText(
        "Your office has never heard from this thread. You opened the card anyway. Check the version and the notes before you press Release.",
      ),
    ).toBeTruthy();
  });

  it("keeps the block on a stopped card, in the same place", () => {
    card(entry({ state: "stopped", reason: "Main is not green.", askedBy: asker() }));
    const block = screen.getByRole("region", { name: "Asked by" });
    expect(within(block).getByText("Rosa · Release keeper")).toBeTruthy();
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings[0]).toBe("Asked by");
  });

  it("has no block on a card opened on this computer", () => {
    card(entry());
    expect(screen.queryByRole("region", { name: "Asked by" })).toBeNull();
  });

  it("uses the quiet look, and never says verified, trusted or suspicious", () => {
    card(entry({ askedBy: asker({ recognised: false }) }));
    const block = screen.getByRole("region", { name: "Asked by" });
    expect(block.className).not.toMatch(/need|warn|bad/);
    expect(block.textContent).not.toMatch(BANNED);
  });
});

describe("the column row of a release opened from a request", () => {
  const rows = (e: ReleaseEntry) => render(<ReleaseRows entries={[e]} onReview={vi.fn()} now={NOW} />);

  it("has one quiet line saying who asked and when", () => {
    rows(entry({ askedBy: asker() }));
    expect(screen.getByText("Asked by Rosa · 10:41 AM")).toBeTruthy();
  });

  it("says a thread that was not recognised asked", () => {
    rows(entry({ askedBy: asker({ recognised: false }) }));
    expect(screen.getByText("Asked by a thread that was not recognised")).toBeTruthy();
  });

  it("has no such line for a card opened on this computer", () => {
    rows(entry());
    expect(screen.queryByText(/Asked by/)).toBeNull();
  });
});

describe("Rosa's board: askers the office does not recognise", () => {
  const board = (v: ReleasesView, onAskedPress = vi.fn()) => {
    render(
      <ReleaseBoard
        view={v}
        onReview={vi.fn()}
        onRelease={vi.fn()}
        onClose={vi.fn()}
        onAskedPress={onAskedPress}
        now={NOW}
      />,
    );
    return onAskedPress;
  };

  it("draws nothing for the list when nothing is held: no heading, count or empty message", () => {
    board(view());
    expect(screen.queryByText(/Asked, not recognised/)).toBeNull();
    expect(screen.queryByText(/\d+ held/)).toBeNull();
  });

  it("shows the header count and the group with its hint", () => {
    board(view({ open: [entry()], asked: [held("a"), held("b")] }));
    expect(screen.getByText("1 waiting for you · 2 held")).toBeTruthy();
    const group = screen.getByRole("region", { name: "Asked, not recognised" });
    expect(within(group).getByRole("heading", { name: /Asked, not recognised/ })).toBeTruthy();
    expect(
      within(group).getByText(
        "These asked for a release, but your office does not know who is asking. Nothing opens by itself.",
      ),
    ).toBeTruthy();
    expect(within(group).getAllByRole("listitem")).toHaveLength(2);
  });

  it("draws a row: title, claim, short id, one reason, the line it wrote, and the footnote", () => {
    board(
      view({
        asked: [
          held("a", {
            line: "Main is green and the notes are ready.",
            reason: { code: "role-differs", reported: "builder" },
          }),
        ],
      }),
    );
    const row = screen.getByRole("listitem", { name: /Release v0\.17\.0/ });
    expect(within(row).getByText("Release v0.17.0")).toBeTruthy();
    expect(within(row).getByText("Claims to be the Release keeper")).toBeTruthy();
    expect(within(row).getByText("a3a91b")).toBeTruthy();
    expect(within(row).getByText("This thread reported as Builder, not Release keeper.")).toBeTruthy();
    expect(within(row).getByText("Said by the thread (not checked):")).toBeTruthy();
    expect(within(row).getByText("“Main is green and the notes are ready.”")).toBeTruthy();
    expect(
      within(row).getByText("Opening the card only shows it. Nothing is published until you press Release."),
    ).toBeTruthy();
  });

  it("titles a request for any version", () => {
    const { version: _v, ...any } = held("a");
    board(view({ asked: [any] }));
    expect(screen.getByText("Release, any version")).toBeTruthy();
  });

  it("opens the card anyway with one press, no question first, then says where it went", () => {
    const onAskedPress = board(view({ asked: [held("a")] }));
    fireEvent.click(screen.getByRole("button", { name: "Open the card anyway" }));
    expect(onAskedPress).toHaveBeenCalledWith({ action: "open-anyway", id: "a" });
    expect(screen.queryByRole("dialog", { name: /sure/i })).toBeNull();
    expect(
      screen.getByText("Card opened. It waits in Needs you. Nothing is published until you press Release."),
    ).toBeTruthy();
  });

  it("dismisses with one press, no question first, then says the thread was told", () => {
    const onAskedPress = board(view({ asked: [held("a")] }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onAskedPress).toHaveBeenCalledWith({ action: "dismiss", id: "a" });
    expect(screen.getByText("Dismissed. The thread was told it was not accepted.")).toBeTruthy();
    expect(screen.queryByText(/are you sure/i)).toBeNull();
  });

  it("keeps the answer on screen after the office removes the row", () => {
    const onAskedPress = vi.fn();
    const props = { onReview: vi.fn(), onRelease: vi.fn(), onClose: vi.fn(), onAskedPress, now: NOW };
    const { rerender } = render(<ReleaseBoard view={view({ asked: [held("a"), held("b")] })} {...props} />);
    fireEvent.click(
      within(screen.getAllByRole("listitem")[0] as HTMLElement).getByRole("button", { name: "Dismiss" }),
    );
    rerender(<ReleaseBoard view={view({ asked: [held("b")] })} {...props} />);
    expect(screen.getByText("Dismissed. The thread was told it was not accepted.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(1);
  });

  it("shows the first five of many, then asks, and says what was dropped", () => {
    const many = Array.from({ length: 12 }, (_, i) => held(`m${String(i).padStart(2, "0")}`));
    board(view({ asked: many, askedDropped: 2 }));
    expect(screen.getAllByRole("button", { name: "Open the card anyway" })).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Show 7 more" }));
    expect(screen.getAllByRole("button", { name: "Open the card anyway" })).toHaveLength(12);
    expect(
      screen.getByText(
        "2 older requests were dropped to keep this list short. Their threads were told they were not accepted.",
      ),
    ).toBeTruthy();
  });

  it("cannot press without a way to send presses", () => {
    render(
      <ReleaseBoard
        view={view({ asked: [held("a")] })}
        onReview={vi.fn()}
        onRelease={vi.fn()}
        onClose={vi.fn()}
        now={NOW}
      />,
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Open the card anyway" }).disabled).toBe(
      true,
    );
  });

  it("writes expired and dismissed requests as quiet history lines, with no buttons", () => {
    board(
      view({
        history: [
          {
            at: at(20, 9),
            action: "request",
            repo: "o/parks-and-recs",
            version: "v0.16.2",
            result: "expired",
            askedAt: at(19, 9, 12),
          },
          {
            at: at(20, 8),
            action: "request",
            repo: "o/parks-and-recs",
            result: "dismissed",
            reason: "claimed Release keeper · thread 7f3a91",
            askedAt: at(20, 7),
          },
        ],
      }),
    );
    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getByText(/Request expired · asked Yesterday 9:12/)).toBeTruthy();
    expect(
      within(history).getByText("Request dismissed · claimed Release keeper · thread 7f3a91"),
    ).toBeTruthy();
    expect(within(history).queryByRole("button")).toBeNull();
  });

  it("never uses a word that judges the asker", () => {
    board(view({ asked: [held("a", { reason: { code: "project-differs" } })], history: [] }));
    expect(document.body.textContent).not.toMatch(BANNED);
  });
});

describe("the Releases table in the Control tower: requests line", () => {
  const table = (v: ReleasesView) => render(<ReleasesTable view={v} onOpenBoard={vi.fn()} />);

  it("says how many are held and how many were refused today", () => {
    table(view({ asked: [held("a"), held("b")], refusedToday: 3 }));
    expect(screen.getByText("Requests · 2 held · 3 refused today")).toBeTruthy();
  });

  it("leaves out the part that is zero, and the whole line when both are", () => {
    const { unmount } = table(view({ refusedToday: 3 }));
    expect(screen.getByText("Requests · 3 refused today")).toBeTruthy();
    unmount();
    table(view({ asked: [held("a")] }));
    expect(screen.getByText("Requests · 1 held")).toBeTruthy();
    expect(screen.queryByText(/refused/)).toBeNull();
  });

  it("draws no line when nothing is held or refused", () => {
    table(view());
    expect(screen.queryByText(/^Requests/)).toBeNull();
  });
});
