import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArchiveMenu } from "./ArchiveMenu.tsx";
import type { ArchivedRow, PanelRow } from "../office-model/index.ts";

const NOW = Date.UTC(2026, 11, 19, 12);
const HOUR = 3_600_000;
const make = (n: number, over: Partial<PanelRow> = {}): ArchivedRow => ({
  row: {
    key: `thread:s${String(n)}`,
    title: `Thing ${String(n)}`,
    project: "parks-and-recs",
    state: "needs",
    stateWords: "Asked you a question",
    steps: [],
    links: {},
    ...over,
  } as PanelRow,
  reason: "quiet",
  at: NOW - 2 * HOUR - n * 60_000,
});
const open = () => fireEvent.click(screen.getByRole("button", { name: /^archive/i }));

describe("the Archive menu", () => {
  it("shows nothing when nothing is archived", () => {
    const { container } = render(<ArchiveMenu archived={[]} names={{}} now={NOW} />);
    expect(container.innerHTML).toBe("");
  });

  it("starts closed with its count, and opens to the hint, title, project, last state, why and when", () => {
    render(<ArchiveMenu archived={[make(1)]} names={{}} now={NOW} />);
    const button = screen.getByRole("button", { name: /^archive/i });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.textContent).toContain("1");
    open();
    expect(screen.getByText(/comes back by itself if its thread speaks again/)).toBeTruthy();
    expect(screen.getByText("Thing 1")).toBeTruthy();
    expect(screen.getByText("Was: Asked you a question")).toBeTruthy();
    expect(screen.getByText(/No news for 4 hours · Archived 2 h ago/)).toBeTruthy();
  });

  it("links to the pull request and the thread, and has no other button", () => {
    const linked = make(1, {
      links: { pullRequest: { href: "https://github.com/o/r/pull/7", badge: "PR 7" }, thread: "https://t/1" },
    });
    render(<ArchiveMenu archived={[linked]} names={{}} now={NOW} />);
    open();
    expect(screen.getByRole("link", { name: "PR 7" }).getAttribute("href")).toBe(
      "https://github.com/o/r/pull/7",
    );
    expect(screen.getByRole("link", { name: "Thread" }).getAttribute("href")).toBe("https://t/1");
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("shows the newest 8 and the rest behind Show N more", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => make(i + 1));
    render(<ArchiveMenu archived={twelve} names={{}} now={NOW} />);
    open();
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show 4 more" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /show .* more/i })).toBeNull();
  });
});
