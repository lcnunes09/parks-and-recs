import { unreadWords } from "@parks-and-recs/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PullRequestLine } from "./PullRequestLine.tsx";
import { PullRequestLinesView } from "./PullRequestLines.tsx";

const PR = { href: "https://github.com/o/r/pull/21", badge: "PR 21" };
const REASONS = ["repo-refused", "checks-refused", "read-failed", "not-yet", "not-reading", "draft"] as const;

describe("the Checks not read line (say-when-pr-checks-unread)", () => {
  it("is a button named with its reason, in plain muted text with a dotted icon", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} unread="read-failed" />);
    const note = screen.getByRole("button", { name: `Checks not read: ${unreadWords("read-failed")}` });
    expect(note.textContent).toBe("Checks not read");
    expect(note.className).toContain("pr-unread");
    expect(note.querySelector("svg")).not.toBeNull();
    // Not a chip: no chip element at all, so it can never look like a result.
    expect(container.querySelector(".pr-chip")).toBeNull();
  });

  it("gives each of the six reasons its own fixed sentence", () => {
    for (const reason of REASONS) {
      const r = render(<PullRequestLine pullRequest={PR} unread={reason} />);
      fireEvent.focus(screen.getByRole("button", { name: /Checks not read/ }));
      expect(screen.getByRole("tooltip").textContent).toBe(unreadWords(reason));
      r.unmount();
    }
  });

  it("shows the line for a draft with the badge's normal pill, and no chip", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} unread="draft" />);
    expect(screen.getByRole("link", { name: "PR 21" })).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Checks not read: Draft: checks are not read." }),
    ).toBeDefined();
    expect(container.querySelector(".pr-chip")).toBeNull();
  });

  it("opens on hover and focus, and closes on leave and blur, without adding a row", () => {
    render(<PullRequestLine pullRequest={PR} unread="not-yet" />);
    const note = screen.getByRole("button", { name: /Checks not read/ });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(note);
    expect(screen.getByRole("tooltip")).toBeDefined();
    fireEvent.mouseLeave(note);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(note);
    expect(screen.getByRole("tooltip")).toBeDefined();
    fireEvent.blur(note);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens on a tap and closes on a tap elsewhere or Escape", () => {
    render(
      <div>
        <PullRequestLine pullRequest={PR} unread="not-yet" />
        <p>elsewhere</p>
      </div>,
    );
    const note = screen.getByRole("button", { name: /Checks not read/ });
    // A phone sends a hover, then the click, for one tap: it must end up open, not toggled shut.
    fireEvent.mouseEnter(note);
    fireEvent.click(note);
    expect(screen.getByRole("tooltip")).toBeDefined();
    fireEvent.pointerDown(screen.getByText("elsewhere"));
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(note);
    expect(screen.getByRole("tooltip")).toBeDefined();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("is not shown next to a status chip, and the chip keeps its place", () => {
    render(<PullRequestLine pullRequest={PR} status="conflicts" unread="not-yet" />);
    expect(screen.queryByRole("button", { name: /Checks not read/ })).toBeNull();
    expect(screen.getByText("Needs an update from main")).toBeDefined();
  });

  it("shows nothing for a pull request that was read", () => {
    render(<PullRequestLine pullRequest={PR} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is never in a live region and never animates", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} unread="not-yet" />);
    expect(container.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
    expect(container.querySelector("animate, animateTransform, [style*=animation]")).toBeNull();
  });
});

describe("one line per pull request keeps its own note", () => {
  const line = (number: number, extra: object = {}) => ({
    ref: `o/r#${String(number)}`,
    number,
    repoName: "r",
    ...extra,
  });
  it("shows a note on each open line that has one, and none on the folded tail", () => {
    render(
      <PullRequestLinesView
        lines={{
          open: [line(3, { unread: "not-yet" }), line(1, { unread: "read-failed" })],
          ended: [{ ref: "o/r#0", number: 0, repoName: "r", kind: "merged" }],
          merged: 1,
          closed: 0,
          spansRepos: false,
        }}
      />,
    );
    expect(screen.getAllByRole("button", { name: /Checks not read/ })).toHaveLength(2);
  });
});
