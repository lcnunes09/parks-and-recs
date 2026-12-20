import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PullRequestLine, healthWords } from "./PullRequestLine.tsx";

const PR = { href: "https://github.com/o/r/pull/243", badge: "PR 243" };

describe("the pull request line (show-pull-request-health)", () => {
  it("has one set of words for each status", () => {
    expect(healthWords("conflicts")).toBe("Needs an update from main");
    expect(healthWords("failing")).toBe("Checks failing");
    expect(healthWords("ready")).toBe("Ready to merge");
  });

  it("shows the badge as a link to the pull request and the chip right after it", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} status="failing" />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe(PR.href);
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.textContent).toBe("PR 243");
    const chip = container.querySelector(".pr-chip");
    expect(chip?.textContent).toBe("Checks failing");
    expect(link.compareDocumentPosition(chip as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("is quiet information: not a link or button, no tab stop, no hover text, no live region", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} status="ready" />);
    const chip = container.querySelector(".pr-chip") as HTMLElement;
    expect(chip.tagName).toBe("SPAN");
    expect(chip.closest("a,button")).toBeNull();
    expect(chip.hasAttribute("tabindex")).toBe(false);
    expect(chip.hasAttribute("title")).toBe(false);
    expect(container.querySelector("[aria-live],[role=status],[role=alert]")).toBeNull();
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("reads as one phrase for a screen reader, with the chip left out of the second reading", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} status="ready" />);
    expect(screen.getByRole("link").getAttribute("aria-label")).toBe("PR 243, Ready to merge");
    expect((container.querySelector(".pr-chip") as HTMLElement).getAttribute("aria-hidden")).toBe("true");
  });

  it("each status has its own icon and tint class, never the orange of something waiting on her", () => {
    const seen = new Set<string>();
    for (const status of ["conflicts", "failing", "ready"] as const) {
      const { container, unmount } = render(<PullRequestLine pullRequest={PR} status={status} />);
      const chip = container.querySelector(".pr-chip") as HTMLElement;
      expect(chip.className).toContain(`pr-${status}`);
      seen.add(container.querySelector("svg")?.innerHTML ?? "");
      unmount();
    }
    expect(seen.size).toBe(3);
  });

  it("still draws the line, badge alone, when there is no status, so the row does not change height", () => {
    const { container } = render(<PullRequestLine pullRequest={PR} />);
    expect(container.querySelector(".pr-line")).not.toBeNull();
    expect(container.querySelector(".pr-chip")).toBeNull();
    expect(screen.getByRole("link").getAttribute("aria-label")).toBeNull();
  });

  it("leaves the chip off when the row's own line already says Ready to merge, but keeps the others", () => {
    const ready = render(<PullRequestLine pullRequest={PR} status="ready" hideReady />);
    expect(ready.container.querySelector(".pr-chip")).toBeNull();
    ready.unmount();
    const failing = render(<PullRequestLine pullRequest={PR} status="failing" hideReady />);
    expect(failing.container.querySelector(".pr-chip")?.textContent).toBe("Checks failing");
  });
});
