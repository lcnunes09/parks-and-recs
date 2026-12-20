import { fireEvent, render, screen } from "@testing-library/react";
import { pullRequestLines, type PullRequestHealthStatus } from "@parks-and-recs/core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PullRequestLinesView } from "./PullRequestLines.tsx";

const R = "o/r";
type Status = PullRequestHealthStatus;
const lines = (
  refs: string[],
  states: Record<string, "open" | "merged" | "closed"> = {},
  health: Record<string, Status> = {},
) =>
  pullRequestLines(
    refs,
    new Map(Object.entries(states).map(([k, state]) => [k, { state }])),
    new Map(Object.entries(health)),
  );
const many = (open: number, merged = 0, closed = 0) => {
  const refs: string[] = [];
  const states = new Map<string, "open" | "merged" | "closed">();
  let n = 100;
  const add = (state: "open" | "merged" | "closed", count: number) => {
    for (let i = 0; i < count; i += 1) {
      const ref = `${R}#${String(n)}`;
      refs.push(ref);
      states.set(ref, state);
      n += 1;
    }
  };
  add("open", open);
  add("merged", merged);
  add("closed", closed);
  return pullRequestLines(refs, new Map([...states].map(([k, state]) => [k, { state }])), new Map());
};

describe("one line per pull request (show-one-line-per-pull-request)", () => {
  it("draws exactly the single-line look for one pull request", () => {
    const { container } = render(
      <PullRequestLinesView lines={lines([`${R}#7`], {}, { [`${R}#7`]: "failing" })} />,
    );
    expect(container.querySelectorAll(".pr-line")).toHaveLength(1);
    expect(screen.getByRole("link").getAttribute("aria-label")).toBe("PR 7, Checks failing");
    expect(container.querySelector(".pr-chip")?.textContent).toBe("Checks failing");
    expect(container.querySelector("button")).toBeNull();
  });

  it("draws open lines newest first, each with its own chip and its own link", () => {
    const { container } = render(
      <PullRequestLinesView
        lines={lines([`${R}#1`, `${R}#2`], {}, { [`${R}#1`]: "ready", [`${R}#2`]: "conflicts" })}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["PR 2", "PR 1"]);
    expect(links[0]?.getAttribute("href")).toBe("https://github.com/o/r/pull/2");
    expect(links[1]?.getAttribute("href")).toBe("https://github.com/o/r/pull/1");
    expect([...container.querySelectorAll(".pr-chip")].map((c) => c.textContent)).toEqual([
      "Needs an update from main",
      "Ready to merge",
    ]);
  });

  it("leaves the chips off when the row already says Ready to merge", () => {
    const { container } = render(
      <PullRequestLinesView
        lines={lines([`${R}#1`, `${R}#2`], {}, { [`${R}#1`]: "ready", [`${R}#2`]: "ready" })}
        hideReady
      />,
    );
    expect(container.querySelector(".pr-chip")).toBeNull();
  });

  it("shows a repository name only when the lines span repositories", () => {
    const one = render(<PullRequestLinesView lines={lines([`${R}#1`, `${R}#2`])} />);
    expect(one.container.querySelector(".pr-repo")).toBeNull();
    one.unmount();
    const two = render(<PullRequestLinesView lines={lines([`${R}#2`, "p/relay#1"])} />);
    expect([...two.container.querySelectorAll(".pr-repo")].map((e) => e.textContent)).toEqual(["r", "relay"]);
  });

  it("folds the ended ones into one quiet line that opens in place and closes again", () => {
    const { container } = render(
      <PullRequestLinesView
        lines={lines([`${R}#1`, `${R}#2`, `${R}#3`], {
          [`${R}#1`]: "merged",
          [`${R}#2`]: "open",
          [`${R}#3`]: "closed",
        })}
      />,
    );
    const folded = screen.getByRole("button", { name: /1 merged · 1 closed/ });
    expect(folded.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryAllByRole("link")).toHaveLength(1);
    fireEvent.click(folded);
    expect(folded.getAttribute("aria-expanded")).toBe("true");
    const ended = container.querySelectorAll(".pr-ended");
    expect([...ended].map((e) => e.textContent)).toEqual(["PR 3closed", "PR 1merged"]);
    fireEvent.click(folded);
    expect(container.querySelectorAll(".pr-ended")).toHaveLength(0);
  });

  it("shows only the folded line when every pull request ended", () => {
    const { container } = render(
      <PullRequestLinesView lines={lines([`${R}#1`], { [`${R}#1`]: "merged" })} />,
    );
    expect(container.querySelectorAll(".pr-line")).toHaveLength(0);
    expect(screen.getByRole("button").textContent).toBe("1 merged");
  });

  it("caps at three lines with a counted tail line, named in full for a screen reader", () => {
    const { container } = render(<PullRequestLinesView lines={many(4, 2)} />);
    expect(container.querySelectorAll(".pr-line:not(.pr-ended)")).toHaveLength(2);
    const tail = screen.getByRole("button", { name: "Show 2 more open and 2 merged pull requests" });
    expect(tail.textContent).toBe("+2 more open · 2 merged");
  });

  it("opens every pull request in place from the tail line, and can fold back", () => {
    const { container } = render(<PullRequestLinesView lines={many(4, 2)} />);
    fireEvent.click(screen.getByRole("button", { name: /more open/ }));
    expect(container.querySelectorAll(".pr-line:not(.pr-ended)")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer pull requests" }));
    expect(container.querySelectorAll(".pr-line:not(.pr-ended)")).toHaveLength(2);
  });

  it("sets its targets and spacing in the style sheet: at least 24px tall, spaced, and no animation", () => {
    const css = readFileSync(resolve(__dirname, "../styles.css"), "utf8");
    const block = css.slice(css.indexOf("/* One line per pull request"));
    expect(block).toMatch(/\.pr-lines[\s\S]*min-height:\s*24px/);
    expect(block.slice(0, block.indexOf("/* end one line per pull request"))).not.toMatch(
      /transition|animation/,
    );
  });

  it("draws nothing for a row with no pull requests", () => {
    const { container } = render(<PullRequestLinesView lines={lines([])} />);
    expect(container.firstChild).toBeNull();
  });
});
