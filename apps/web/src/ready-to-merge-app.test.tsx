import type { PullRequestRecord } from "@parks-and-recs/core";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "./App.tsx";
import { createOfficeStore } from "./store/office-store.ts";

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const REPO = "me/office";
const team = [
  { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];
const ready = (number: number): PullRequestRecord => ({
  repo: REPO,
  number,
  branch: `feat/${String(number)}`,
  state: "open",
  health: { merge: "clean", checks: "passing" },
});

function office(numbers: readonly number[], waiting: readonly string[] = []) {
  const store = createOfficeStore();
  store.getState().apply({
    type: "snapshot",
    team,
    agents: team.map(({ agentId }) =>
      waiting.includes(agentId)
        ? { agentId, state: "blocked" as const, since: NOW - 60_000 }
        : { agentId, state: "idle" as const },
    ),
  });
  setReading(store, numbers);
  return store;
}
function setReading(
  store: ReturnType<typeof createOfficeStore>,
  numbers: readonly number[],
  status = "connected",
) {
  store.getState().apply({
    type: "pull_requests",
    pullRequests: { status: status as "connected", records: numbers.map(ready), checkedAt: NOW - 3 * 60_000 },
  });
}

beforeEach(() => {
  document.title = "Parks & Recs office";
});

describe("The ready-to-merge pill in the app (ready-to-merge-pill)", () => {
  it("is in the top bar on every page, and hidden with none ready", () => {
    const { unmount } = render(<App store={office([])} clock={() => NOW} />);
    expect(screen.queryByRole("button", { name: /ready to merge/ })).toBeNull();
    unmount();

    render(<App store={office([5, 6, 7])} clock={() => NOW} />);
    for (const page of [/Office/, /Projects/, /Board/, /Archive/, /Tokens/, /Control tower/]) {
      fireEvent.click(screen.getByRole("tab", { name: page }));
      expect(screen.getByRole("button", { name: /3 ready to merge/ })).toBeDefined();
    }
  });

  it("reads '3 ready' on a phone", () => {
    render(<App store={office([5, 6, 7])} clock={() => NOW} narrow />);
    expect(screen.getByRole("button", { name: /3 ready/ }).textContent).toBe("3 ready");
  });

  it("puts the count in the tab title next to, never added to, the needs-you count", () => {
    render(<App store={office([5, 6, 7], ["builder", "reviewer"])} clock={() => NOW} />);
    expect(document.title).toBe("(2) ✓ 3 · Parks & Recs office");
  });

  it("has a tab title with only the ready part when nothing needs you, and drops it at none", () => {
    const store = office([5, 6, 7]);
    render(<App store={store} clock={() => NOW} />);
    expect(document.title).toBe("✓ 3 · Parks & Recs office");
    act(() => {
      setReading(store, []);
    });
    expect(document.title).toBe("Parks & Recs office");
  });

  it("fails closed: no pill and no tab count when GitHub cannot be read or the reading is old", () => {
    const store = office([5]);
    render(<App store={store} clock={() => NOW} />);
    for (const status of ["old", "not_connected"]) {
      act(() => {
        setReading(store, [5], status);
      });
      expect(screen.queryByRole("button", { name: /ready/ })).toBeNull();
      expect(document.title).toBe("Parks & Recs office");
    }
  });

  it("never counts as Needs you, the summary line or the Needs you button", () => {
    const store = office([]);
    const { container } = render(<App store={store} clock={() => NOW} />);
    const summaryBefore = container.querySelector(".summary [role='status']")?.textContent;
    fireEvent.click(screen.getByRole("tab", { name: /Board/ }));
    const needsYouBefore = screen.queryByRole("button", { name: /^Needs you/ });
    act(() => {
      setReading(store, [1, 2, 3, 4, 5, 6, 7, 8]);
    });
    expect(screen.getByRole("button", { name: /8 ready to merge/ })).toBeDefined();
    expect(screen.queryByRole("button", { name: /^Needs you/ })).toBe(needsYouBefore);
    fireEvent.click(screen.getByRole("tab", { name: /Office/ }));
    expect(container.querySelector(".summary [role='status']")?.textContent).toBe(summaryBefore);
    expect(document.title).not.toMatch(/^\(\d+\)/);
  });

  it("names the owning thread's title in the list, and 'Pull request N' otherwise", () => {
    const store = office([5, 6]);
    store.getState().apply({
      type: "features",
      features: [
        {
          project: "me",
          name: "role-seating",
          stage: "build",
          steps: [{ stage: "build", seen: true, teammate: "builder", working: true }],
          working: ["builder"],
          holder: "builder",
          lastSeenAt: NOW,
          pullRequest: `${REPO}#5`,
        },
      ],
    });
    render(<App store={store} clock={() => NOW} />);
    const button = screen.getByRole("button", { name: /2 ready to merge/ });
    fireEvent.click(button);
    const list = document.getElementById(button.getAttribute("aria-controls") ?? "") as HTMLElement;
    expect(within(list).getByText("Pull request 6")).toBeDefined();
    expect(within(list).queryByText("Pull request 5")).toBeNull();
    expect(within(list).getAllByText("read 3 min ago")).toHaveLength(2);
  });
});
