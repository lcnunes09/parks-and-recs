import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArchiveLink } from "./ArchiveLink.tsx";
import { ArchiveTab } from "./ArchiveTab.tsx";
import type { ArchivedRow, PanelRow } from "../office-model/index.ts";

const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const NOW = at(19, 12);
const make = (
  n: number,
  when = at(19, 10),
  reason: ArchivedRow["reason"] = "quiet",
  over: Partial<PanelRow> = {},
): ArchivedRow => ({
  row: {
    key: `thread:s${String(n)}`,
    title: `Thing ${String(n)}`,
    project: "parks-and-recs",
    phase: "needs",
    state: "needs",
    stateWords: "Asked you a question",
    steps: [],
    links: {},
    ...over,
  },
  reason,
  at: when,
});
const view = (archived: readonly ArchivedRow[]) => <ArchiveTab archived={archived} names={{}} now={NOW} />;
const chip = (name: string) => screen.getByRole("button", { name });

describe("the Archive page", () => {
  it("puts its title above the box, like the other pages, with the box holding the filters and rows", () => {
    const { container } = render(view([make(1)]));
    const heading = screen.getByRole("heading", { name: "Archive" });
    const card = container.querySelector(".archive-card");
    expect(card).not.toBeNull();
    expect(card?.contains(heading)).toBe(false);
    expect(card?.contains(screen.getByText(/1 item, newest first/))).toBe(false);
    expect(card?.contains(chip("All projects"))).toBe(true);
  });

  it("says what it is, how many it holds, and what each row was, why and when", () => {
    render(view([make(1)]));
    expect(screen.getByRole("heading", { name: "Archive" })).toBeTruthy();
    expect(screen.getByText(/1 item, newest first/)).toBeTruthy();
    expect(
      screen.getByText(
        /Work that no longer needs you\. It comes back by itself if its thread speaks again\./,
      ),
    ).toBeTruthy();
    expect(screen.getByText("Thing 1")).toBeTruthy();
    expect(screen.getByText("Was: Asked you a question")).toBeTruthy();
    expect(within(screen.getByRole("listitem")).getByText("No news for 4 hours")).toBeTruthy();
    expect(screen.getByText("Archived 2 h ago")).toBeTruthy();
  });

  it("groups rows under Today, Yesterday and Earlier, newest first, and skips empty groups", () => {
    render(view([make(1, at(19, 10)), make(2, at(18, 9)), make(3, at(10, 9)), make(4, at(9, 9))]));
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Today", "Yesterday", "Earlier"]);
    expect(
      screen.getAllByRole("listitem").map((li) => li.querySelector(".archive-name")?.textContent),
    ).toEqual(["Thing 1", "Thing 2", "Thing 3", "Thing 4"]);
  });

  it("draws no heading for a day that holds nothing", () => {
    render(view([make(1, at(19, 10))]));
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Today"]);
  });

  it("links to the pull request and the thread, and has no button but the filters and Show more", () => {
    const linked = make(1, at(19, 10), "merged", {
      links: {
        pullRequest: { href: "https://github.com/o/r/pull/7", badge: "PR 7", key: "o/r#7" },
        thread: "https://t/1",
      },
    });
    render(view([linked]));
    expect(screen.getByRole("link", { name: "PR 7" }).getAttribute("href")).toBe(
      "https://github.com/o/r/pull/7",
    );
    expect(screen.getByRole("link", { name: "Thread" }).getAttribute("href")).toBe("https://t/1");
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names).not.toContain("Approve");
    expect(names.filter((n) => /allow|approve|clear|dismiss|bring back/i.test(n))).toEqual([]);
  });

  it("filters by project and by reason, starting on All, and counts what it shows", () => {
    render(
      view([
        make(1, at(19, 10), "quiet", { project: "a" }),
        make(2, at(19, 9), "merged", { project: "a" }),
        make(3, at(19, 8), "quiet", { project: "b" }),
      ]),
    );
    expect(chip("All projects").getAttribute("aria-pressed")).toBe("true");
    expect(chip("Any reason").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(chip("a"));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(/2 of 3 items/)).toBeTruthy();
    fireEvent.click(chip("Pull request merged"));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Thing 2")).toBeTruthy();
  });

  it("offers the four reasons in the owner's words", () => {
    render(view([make(1)]));
    expect(screen.queryByRole("button", { name: "Thread ended" })).toBeNull();
    for (const name of [
      "No news for 4 hours",
      "Release published",
      "Pull request merged",
      "Pull request closed",
    ]) {
      expect(chip(name)).toBeTruthy();
    }
  });

  it("says when nothing matches and Show all puts both filters back on All", () => {
    render(view([make(1, at(19, 10), "quiet", { project: "a" })]));
    fireEvent.click(chip("Pull request closed"));
    expect(screen.getByText("Nothing matches these filters")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getByText("Thing 1")).toBeTruthy();
    expect(chip("Any reason").getAttribute("aria-pressed")).toBe("true");
  });

  it("says when nothing is archived, and draws no filters", () => {
    render(view([]));
    expect(screen.getByText("Nothing archived")).toBeTruthy();
    expect(screen.getByText("Work that no longer needs you will show here.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the newest 20, then Show N more adds the next 20", () => {
    const many = Array.from({ length: 34 }, (_, i) => make(i + 1, at(19, 10) - i * 60_000));
    render(view(many));
    expect(screen.getAllByRole("listitem")).toHaveLength(20);
    fireEvent.click(screen.getByRole("button", { name: "Show 14 more" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(34);
    expect(screen.queryByRole("button", { name: /show \d+ more/i })).toBeNull();
  });

  it("lets a row leave when its thread speaks again, with the filters unchanged", () => {
    const one = make(1, at(19, 10), "quiet", { project: "a" });
    const two = make(2, at(19, 9), "quiet", { project: "a" });
    const { rerender } = render(view([one, two]));
    fireEvent.click(chip("a"));
    rerender(view([two]));
    expect(screen.queryByText("Thing 1")).toBeNull();
    expect(chip("a").getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps rows inside a list per day for screen readers", () => {
    render(view([make(1)]));
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("the Archive link in the column", () => {
  it("draws nothing when nothing is archived", () => {
    const { container } = render(<ArchiveLink count={0} onOpen={() => undefined} />);
    expect(container.innerHTML).toBe("");
  });

  it("is one quiet line with the count that opens the page", () => {
    let opened = 0;
    render(
      <ArchiveLink
        count={4}
        onOpen={() => {
          opened += 1;
        }}
      />,
    );
    const link = screen.getByRole("button", { name: /^Archive/ });
    expect(link.textContent).toContain("4");
    fireEvent.click(link);
    expect(opened).toBe(1);
  });
});
